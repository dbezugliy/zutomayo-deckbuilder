# Creates the key that signs one app and, with -Repo, adds it to GitHub as two secrets.
# Safe to repeat: an existing key is never replaced. The key and password are never printed.
param(
    [Parameter(Mandatory)][ValidatePattern('^[a-z][a-z0-9]*$')][string]$Slug,
    [Parameter(Mandatory)][ValidatePattern('^[\w .-]+$')][string]$Name,
    [ValidatePattern('^[\w.-]+/[\w.-]+$')][string]$Repo,
    [string]$Folder = (Join-Path ([Environment]::GetFolderPath('UserProfile')) ".$Slug")
)
$ErrorActionPreference = 'Stop'
$store = Join-Path $Folder 'release.jks'

if (Test-Path $store) {
    Write-Host "A key already exists in $Folder. Keeping it."
} else {
    # JAVA_HOME can point to a Java version that has since been replaced, so only accept a keytool that is really there.
    $places = @()
    if ($env:JAVA_HOME) { $places += Join-Path $env:JAVA_HOME 'bin\keytool.exe' }
    $places += Get-Command keytool -CommandType Application -ErrorAction SilentlyContinue | ForEach-Object { $_.Source }
    if ($env:ProgramFiles) {
        $places += "$env:ProgramFiles\Android\Android Studio\jbr\bin\keytool.exe"
        $places += Get-ChildItem "$env:ProgramFiles\Java\*\bin\keytool.exe" -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }
    }
    $keytool = $places | Where-Object { Test-Path $_ } | Select-Object -First 1
    if (-not $keytool) { throw 'No Java found. Install Android Studio or a JDK, then run this again.' }
    New-Item -ItemType Directory -Force $Folder | Out-Null

    $bytes = New-Object byte[] 24
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $pass = ($bytes | ForEach-Object { $_.ToString('x2') }) -join ''
    $env:APP_KEY_PASS = $pass
    try {
        $ErrorActionPreference = 'Continue'   # keytool reports progress on stderr
        & $keytool -genkeypair -keystore $store -storetype PKCS12 -alias $Slug -keyalg RSA -keysize 4096 -validity 36500 -dname "CN=$Name" -storepass:env APP_KEY_PASS -keypass:env APP_KEY_PASS
    } finally {
        $ErrorActionPreference = 'Stop'
        Remove-Item Env:APP_KEY_PASS
    }
    if (-not (Test-Path $store)) { throw 'keytool could not create the key.' }

    $ascii = [Text.Encoding]::ASCII
    [IO.File]::WriteAllText((Join-Path $Folder 'signing.properties'), "KEYSTORE_FILE=$($store -replace '\\','/')`nKEYSTORE_PASSWORD=$pass`n", $ascii)
    [IO.File]::WriteAllText((Join-Path $Folder 'KEYSTORE_PASSWORD.txt'), $pass, $ascii)
    [IO.File]::WriteAllText((Join-Path $Folder 'KEYSTORE_BASE64.txt'), [Convert]::ToBase64String([IO.File]::ReadAllBytes($store)), $ascii)
    Write-Host "Created the signing key in $Folder"
}

if ($Repo) {
    $gh = (Get-Command gh -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source
    if (-not $gh) { throw "The key is ready, but the GitHub CLI (gh) is not installed, so the secrets were not added." }
    foreach ($secret in 'KEYSTORE_BASE64', 'KEYSTORE_PASSWORD') {
        $file = Join-Path $Folder "$secret.txt"
        if (-not (Test-Path $file)) { throw "$file is missing, so the secrets were not added." }
        # gh drops the line break that PowerShell adds when piping.
        [IO.File]::ReadAllText($file) | & $gh secret set $secret --repo $Repo
        if ($LASTEXITCODE -ne 0) { throw "GitHub did not accept $secret. Check 'gh auth status'." }
    }
    Write-Host "Added KEYSTORE_BASE64 and KEYSTORE_PASSWORD to $Repo."
} else {
    Write-Host "Next: add KEYSTORE_BASE64 and KEYSTORE_PASSWORD as repository secrets, from the matching .txt files."
}
Write-Host "Back up $Folder somewhere private. Without this key the app can't be updated."

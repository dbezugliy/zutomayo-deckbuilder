#!/usr/bin/env bash
# Creates the Android signing key and the 4 GitHub secrets that release builds use.
#
#   bash make-signing-secrets.sh            create the key, write the secrets to a file
#   bash make-signing-secrets.sh --upload   also add them to GitHub (needs a logged-in `gh`)
#
# Works on macOS, Linux and Windows (Git Bash). Needs only openssl.
# Run it once. Every update must be signed with the same key, or Android refuses it.
set -euo pipefail
umask 077

REPO="dbezugliy/zutomayo-deckbuilder"
OUT="${ZUTOMAYO_SIGNING_DIR:-$HOME/zutomayo-signing}"
ALIAS="zutomayo"

command -v openssl >/dev/null || { echo "openssl is not installed." >&2; exit 1; }
UPLOAD=0
case "${1:-}" in
  "") ;;
  --upload) UPLOAD=1 ;;
  *) echo "Unknown option: $1" >&2; exit 1 ;;
esac
if [ "$UPLOAD" = 1 ]; then
  command -v gh >/dev/null || { echo "--upload needs the GitHub CLI: https://cli.github.com" >&2; exit 1; }
  gh auth status >/dev/null 2>&1 || { echo "Run 'gh auth login' first." >&2; exit 1; }
fi

mkdir -p "$OUT"
cd "$OUT"   # relative file names below keep Windows' native openssl happy

if [ -e release.p12 ]; then
  [ -s github-secrets.txt ] || { echo "$OUT/release.p12 exists but github-secrets.txt does not. Not overwriting your key." >&2; exit 1; }
  echo "Signing key already exists; reusing it."
else
  PASS="$(openssl rand -hex 24)"
  export PASS
  trap 'rm -f key.pem cert.pem release.p12.tmp' EXIT
  MSYS_NO_PATHCONV=1 openssl req -x509 -newkey rsa:4096 -sha256 -days 36500 -nodes \
    -keyout key.pem -out cert.pem -subj "/CN=Zutomayo Deckbuilder" 2>/dev/null
  openssl pkcs12 -export -inkey key.pem -in cert.pem -name "$ALIAS" \
    -out release.p12.tmp -passout env:PASS
  cat > github-secrets.txt <<EOF
ANDROID_KEYSTORE_BASE64=$(openssl base64 -A -in release.p12.tmp)
ANDROID_KEYSTORE_PASSWORD=$PASS
ANDROID_KEY_ALIAS=$ALIAS
ANDROID_KEY_PASSWORD=$PASS
EOF
  mv release.p12.tmp release.p12
fi

if [ "$UPLOAD" = 1 ]; then
  while IFS= read -r line; do
    printf '%s' "${line#*=}" | gh secret set "${line%%=*}" --repo "$REPO"
  done < github-secrets.txt
  echo "All 4 secrets added to $REPO."
else
  echo
  echo "Add each of these at https://github.com/$REPO/settings/secrets/actions/new"
  echo "Name = the part before the first '='. Secret = everything after it."
  echo
  cat github-secrets.txt
fi
echo
echo "Saved in: $OUT"
echo "Back that folder up somewhere private. If you lose it, you can't update the app without reinstalling."

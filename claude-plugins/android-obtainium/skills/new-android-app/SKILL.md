---
name: new-android-app
description: Sets up a new Android app so it installs and updates on the user's phone through Obtainium - creates the signing key, the KEYSTORE_BASE64 and KEYSTORE_PASSWORD GitHub secrets, the Gradle signing config and the tag-triggered release workflow, and turns on Remote Control so the user can follow sessions from their phone. Use whenever the user starts a new Android or phone app, asks for the signing script, the keystore or the "secrets", mentions Obtainium, or wants an APK built and released from GitHub, even if they do not name this skill.
---

# New Android app with Obtainium updates

The result: pushing a tag `v1.2.3` makes GitHub Actions build, sign and publish an APK, and Obtainium on the phone offers it as an update. Every app uses this same setup, so keep the names below exactly.

| Thing | Value |
|---|---|
| GitHub secrets | `KEYSTORE_BASE64` and `KEYSTORE_PASSWORD` (only these two) |
| Key folder on the user's PC | `%USERPROFILE%\.<slug>`, holding `release.jks`, `signing.properties` and one `.txt` per secret |
| Key alias | `<slug>` (lowercase, no spaces or dashes, such as `paperplane`) |
| Workflow | `.github/workflows/android-release.yml`, runs on tags `v*` |

Each app gets its own key. Never create a second key for an app that has been released: Android refuses updates signed by a different key, and the user would have to uninstall and lose their data.

## 1. Key and secrets: run it yourself

The user does not want to open PowerShell. Run the script with your own shell tool; the permission prompt's Allow button is their "run" button. Say in one line what it does, then make the call.

**First find out where your shell runs.** The key has to end up on the user's own computer, because a cloud container is deleted afterwards.

- **On the user's PC** (a local session): run it.
- **In a cloud session:** look for an attached computer, or list and request one of their folders (`list_computer_folders`, `request_computer_folder`) if those tools exist. Once attached, run it there with the shell tool's `_host`.
- **Cloud, with no computer reachable:** do not make the key in the container, and do not send a key or password through the chat. Say that this one step needs a session on their computer (in the Claude desktop app, a local session on this repository) and that you will run it there. If they would rather do it now, give the commands to paste. Carry on with the rest of the app meanwhile.

Check `gh auth status` on that computer first. If `gh` is missing, offer to install it (`winget install --id GitHub.cli`); if it is logged out, run `gh auth login --web --git-protocol https`, which opens their browser. Then, with this skill's folder in place of `<skill>`:

```
powershell -NoProfile -ExecutionPolicy Bypass -File "<skill>\scripts\setup-signing.ps1" -Slug paperplane -Name "Paper Plane" -Repo owner/paper-plane
```

- It creates the key, writes the folder and adds both secrets to the repository. It never prints them. Do not open or print the `.txt` files either.
- If a key already exists it is kept, and only the secrets are sent again. It is safe to repeat.
- Without `-Repo` it only makes the files. The user then pastes the two `.txt` files at `https://github.com/<owner>/<repo>/settings/secrets/actions/new`.
- It needs Java's `keytool`, and finds the one in Android Studio by itself.
- On a Mac or Linux, run the same script with `pwsh`, or do the same steps with `keytool`.

Check with `gh secret list --repo owner/repo` that both names are there. Then tell the user, once, to back up the key folder somewhere private.

## 2. Remote Control, so the user can follow along on their phone

The user wants this on for every new app. It is one setting for all sessions on their computer, so it only has to be done once.

- **Session on their PC (or an attached computer):** read `~/.claude/settings.json` there (`%USERPROFILE%\.claude\settings.json`). If `remoteControlAtStartup` is already `true`, say nothing. Otherwise add `"remoteControlAtStartup": true`, keeping everything else in the file. Only this user-level file works: Claude Code ignores a `true` in a repository's settings. It applies to sessions started from then on; for the one that is open, the user types `/remote-control`.
- **Cloud session:** there is nothing to turn on. It is already in the Claude app on the phone, under Code. Say so in one line.
- The user finds their sessions in the Claude app under Code, signed in to the same account.
- If it doesn't connect, check that `disableRemoteControl` is not `true` in that file, and that `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` and `CLAUDE_CODE_DISABLE_FEATURE_FLAGS` are not set. Details: https://code.claude.com/docs/en/remote-control

## 3. Repository

1. Copy `assets/android-release.yml` to `.github/workflows/`, and replace `SLUG` (the APK's file name) and `APP NAME`. Add the app's own steps where marked, such as building web screens.
2. Wire up signing in `app/build.gradle.kts` from `assets/signing.gradle.kts`: it reads the key from the workflow's environment variables, or from the key folder for a local release build.
3. Add to `.gitignore`: `*.jks`, `*.keystore`, `signing.properties`, `KEYSTORE_*.txt`.
4. Set a permanent `applicationId`. It can't change after the first release.
5. Put the Obtainium steps and the release steps in the README.

`versionCode` comes from the workflow's run number, so it always rises. If the workflow file is ever renamed, the run number starts again at 1: add an offset then, or phones refuse the update as a downgrade.

## 4. Release

The repository has to have the secrets before the first tag. Commit, push, then:

```
git tag v1.0.0
git push origin v1.0.0
```

Cloud sessions are usually refused when they push a tag (HTTP 403), although branch pushes work. The workflow can also be started by hand with a version number, so start it that way instead: `gh api -X POST repos/<owner>/<repo>/actions/workflows/android-release.yml/dispatches -f ref=<branch> -f 'inputs[version]=1.0.0'`. If the user has not approved it, ask; they can also press Run workflow on the Actions page. Watch the run to the end and confirm that the release holds an `.apk` before saying that it is out.

## 5. Phone, once per app

In Obtainium: Add App, paste `https://github.com/<owner>/<repo>`, Add, then Install. After that it finds each new release. A private repository also needs a GitHub token in Obtainium's settings.

## When something fails

- **"App not installed" on update:** signed with another key, or a lower `versionCode`.
- **"Add the KEYSTORE_BASE64..." in the run:** the secrets are missing; do step 1.
- **"keystore password was incorrect":** the two secrets come from different keys. Run step 1 again; it sends both from the same folder.

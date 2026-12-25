# Blockers

| What | Effect | What was done instead |
|---|---|---|
| `dl.google.com` is refused by this environment's network policy (HTTP 403). It serves the Android SDK and Google's Maven repository. | The normal Gradle build of a Capacitor project cannot run here. | The APK is put together with the same official tools from hosts that are allowed: aapt, zipalign and apksigner from Ubuntu, R8/D8 from Google's R8 bucket on `storage.googleapis.com`, the Android framework classes from Maven Central, AndroidX libraries from Microsoft's NuGet packages, Capacitor's Android source from npm. The normal Capacitor/Gradle project is kept in `android/`, ready to build elsewhere. |
| No `/dev/kvm`, and no Android system images (same host). | An Android emulator cannot run here. | The APK is checked with aapt and apksigner, and the same web build is tested in Chromium at phone size with the network switched off. |
| `git push` is refused by GitHub with HTTP 403: "Claude doesn't have GitHub access to Ranasinghe77/G--GAME for your organization". The Claude GitHub App is not installed on the repository. Only the repository's owner can change that, at https://claude.ai/connect-github. | Nothing could be pushed when this was written. | Every story is committed locally on `claude/youthful-tesla-cse53y`, and each new story makes one normal push attempt, so everything goes up as soon as access exists. The app and a bundle of the whole repository are also sent in the chat. |

## Solved: pushing to GitHub (25 December 2026)

The pushes were refused because the Claude GitHub App was not installed on the account that owns the repository. The owner installed it, and `main` and `claude/youthful-tesla-cse53y` are both pushed.

# Signing key for the sideloaded Android app

`orbit.keystore` signs the APK that the "Build Android app" workflow publishes,
so each new build installs over the previous one instead of needing an
uninstall. It uses the standard debug passwords (`android` / `androiddebugkey`).

It is only for installing the app directly from GitHub. Before publishing on
Google Play, create a private upload key, store it as the repository secret
`ANDROID_KEYSTORE_BASE64` (the workflow prefers it), and never commit it.

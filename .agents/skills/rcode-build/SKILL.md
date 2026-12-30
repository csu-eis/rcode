---
name: rcode-build
description: Build and verify an RCode Android ARM64 preview APK or Linux x64 CLI archive on an authorized Linux builder over SSH (for example gcr-sandbox), including uncommitted source changes, then download the artifacts. Use for RCode 打包、远程构建、交叉编译、APK or Linux CLI requests.
---

# RCode remote builds

Default to **Android ARM64 APK only**. Build the Linux CLI only when explicitly requested.
Use the user's SSH host, never an
inferred third-party builder. Do not push, publish, restart the running server, or use
live RCode/T3 state. A Linux x64 host builds the CLI natively and cross-compiles the
Android native libraries for `arm64-v8a`. macOS packaging still needs a Mac.

## Stage the current checkout

1. Check `git status --short`, the pinned versions in `package.json`, and
   `.github/workflows/rcode-build.yml`. Ask before sending private code to a new host.
   Confirm Android SDK/NDK license acceptance before first installation.
2. Check `ssh -o BatchMode=yes HOST 'uname -sm; df -h "$HOME"; free -h'`. Use a private,
   executable filesystem with at least 30 GiB free for a cold build of both targets.
   Make a fresh directory with `umask 077; mktemp -d "$HOME/rcode-build.XXXXXXXX"`.
   Record the exact absolute path as `B`. Never clean other users' files to make room.
3. Make `src`, `output`, `logs`, `tools`, `cache` and `tmp` inside `B`. From the local
   repo root, review the file set and transfer the **working files**, not `git archive
   HEAD` (which loses pending changes). Use a trusted host alias and a simple absolute
   path returned by `mktemp`, without whitespace or shell metacharacters:

   ```bash
   set -o pipefail
   git ls-files -z -- ':(top,glob)*' apps/mobile apps/web apps/server packages patches \
     .agents/skills/rcode-build/scripts/build.sh \
     assets native scripts third-party-licenses oxlint-plugin-t3code \
     infra/task-cache/src/remoteCache.ts apps/desktop/gnome-extension/bundle.json \
     ':(glob)apps/*/package.json' \
     ':(glob)apps/mobile-nitro/Modules/*/package.json' ':(glob)infra/*/package.json' \
     evals/package.json ':!**/.env*' ':!.env*' ':!**/.npmrc' ':!.npmrc' \
     ':!**/*.pem' ':!**/*.key' ':!**/*.jks' ':!**/*.p12' ':!**/*.keystore' |
     COPYFILE_DISABLE=1 tar -czf - --null -T - |
     ssh "$HOST" "tar --no-same-owner -xzf - -C '$B/src'"
   ```

   Include reviewed, necessary new files separately and omit deleted paths if needed.
   Keep `native/libghostty-vt`: Android compiles against its headers and the web
   license manifest reads its `LICENSE`. The Linux archive builder imports the desktop
   GNOME bundle manifest even though it does not build Electron.
   Never send `.git`, `.repos`, `node_modules`, credentials, signing keys, pairing
   codes or app data. Compare SHA-256 of the lockfile and representative changed files.

## Prepare the builder

On the remote host set these variables in **every** build shell, substituting the recorded
absolute scratch path for `B`. Keep toolchains outside `src`.

```bash
export HOME="$B" TMPDIR="$B/tmp" XDG_CACHE_HOME="$B/cache" CI=true
export JAVA_HOME="$B/tools/jdk" ANDROID_HOME="$B/tools/android" GRADLE_USER_HOME="$B/cache/gradle"
export ANDROID_SDK_ROOT="$ANDROID_HOME" CARGO_HOME="$B/tools/cargo" RUSTUP_HOME="$B/tools/rustup"
export PATH="$B/tools/node/bin:$B/src/node_modules/.bin:$B/tools/js/node_modules/.bin:$JAVA_HOME/bin:$ANDROID_HOME/cmdline-tools/latest/bin:$CARGO_HOME/bin:$PATH"
export npm_config_nodedir="$B/tools/node"
cd "$B/src"
```

Use an official Node binary matching `engines.node` with SEA support, matching pnpm and
Vite+ versions, and put them on `PATH`. Verify checksums. Do not replace system tools.
If npm installed pnpm 12 with `--ignore-scripts`, its shell fallback can print a version
in Bash but `vp install --prod` cannot execute it. Run
`npm rebuild --prefix "$B/tools/js" pnpm --ignore-scripts=false` and check
`file -L "$(command -v pnpm)"` reports an ELF executable.

- **Android**: JDK 17, Android command-line tools, `ANDROID_HOME`, `platform-tools`,
  build tools, NDK and CMake. Check `sdkmanager --list` and React Native's
  `gradle/libs.versions.toml`: API 37 is **`platforms;android-37.0`**, not
  `platforms;android-37`. Current build tools are `37.0.0`, NDK `27.1.12297006`,
  CMake `3.22.1`. Use `sdkmanager --licenses` only with the user's approval.
- **CLI**: Ubuntu x86_64, recent stable Rust supporting edition 2024, GNU tar/find,
  C/C++ compiler, Python 3, `libatomic1`, `dpkg-query` and `patchelf`. If unavailable,
  `apt-get download patchelf` and `dpkg-deb -x` into `tools` need no system install.

From `B/src` install only the Android workspace and root tooling:

```bash
pnpm install --frozen-lockfile --filter @t3tools/monorepo --filter @t3tools/mobile...
```

For an explicitly requested Linux CLI, use `--filter t3... --filter @t3tools/web...
--filter @t3tools/scripts...` instead of the mobile filter. Do not change
the lockfile to work around missing packages. Check registry access and use a trusted
mirror only if necessary. Keep build logs in `B/logs`. Bound build time and workers.

## Produce and verify

Run the [build helper](scripts/build.sh) in the staged source root, once per requested
target. Transfer the script separately if the skill hasn't been committed yet. Do not
overwrite a script while the builder is running it.

```bash
bash .agents/skills/rcode-build/scripts/build.sh android
```

For an explicitly requested CLI, run the same script with `linux` instead of `android`.

Download only verified files from `B/output` into a new local directory. The Linux
archive is named `t3-<version>-linux-x64.tar.gz`; its executable is `t3-linux-x64/t3`.
Renaming the downloaded archive to `rcode-…` does not change its contents. The APK's
`versionName` and the CLI's `apps/server/package.json` version are independent. Compare
`sha256sum` on Linux to `shasum -a 256` on macOS before reporting paths, sizes, ABI,
signing type and any missing verification. The preview APK is not production-signed;
do not uninstall an existing application to work around a signature mismatch.
Use `test-t3-mobile` if device verification is requested. Archive smoke testing does
not prove a model login. After verification remove only the exact private staging
directory created for this build, unless the user asked to retain it.

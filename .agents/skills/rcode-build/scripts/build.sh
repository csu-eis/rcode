#!/usr/bin/env bash
set -euo pipefail
umask 077

root=$(pwd -P)
[[ -f apps/server/package.json && -f apps/mobile/package.json && -f pnpm-lock.yaml ]] ||
  { echo "Run from the staged RCode source root" >&2; exit 1; }
[[ $(uname -sm) == 'Linux x86_64' ]] || { echo "Expected Linux x86_64" >&2; exit 1; }
[[ $(node -p 'process.versions.node') == "$(node -p 'require("./package.json").engines.node')" ]] ||
  { echo "Use the Node version pinned in package.json" >&2; exit 1; }
export PATH="$root/node_modules/.bin:$PATH"
APP_VERSION=$(node -p 'require("./apps/server/package.json").version')
export APP_VERSION
out="$(dirname "$root")/output"
mkdir -p "$out"

case "${1:-android}" in
  android)
    : "${ANDROID_HOME:?Set ANDROID_HOME}" "${JAVA_HOME:?Set JAVA_HOME}"
    export APP_VARIANT=preview T3CODE_MOBILE_UPDATES_ENABLED=1 EXPO_NO_TELEMETRY=1
    export EXPO_NO_GIT_STATUS=1 NODE_ENV=production
    cd apps/mobile
    timeout -k 10 300 node_modules/.bin/expo prebuild --platform android --no-install
    cd android
    timeout -k 30 3600 ./gradlew :app:assembleRelease --no-daemon --max-workers=2 \
      -PreactNativeArchitectures=arm64-v8a --console=plain
    apk=app/build/outputs/apk/release/app-release.apk
    tools=$(find "$ANDROID_HOME/build-tools" -mindepth 1 -maxdepth 1 -type d | sort -V | tail -1)
    "$tools/apksigner" verify --verbose --print-certs "$apk"
    "$tools/zipalign" -c -P 16 4 "$apk"
    badging=$("$tools/aapt" dump badging "$apk")
    grep -E "^(package:|native-code:|application-label:)" <<<"$badging"
    grep -q "^package: name='com.t3tools.t3code.preview'" <<<"$badging"
    grep -qx "native-code: 'arm64-v8a'" <<<"$badging"
    mobile_version=$(sed -n "s/^package: .*versionName='\([^']*\)'.*/\1/p" <<<"$badging")
    [[ $mobile_version =~ ^[0-9]+([.][0-9]+)*$ ]]
    artifact="$out/rcode-$mobile_version-android-arm64-preview.apk"
    cp "$apk" "$artifact"
    ;;
  linux)
    timeout -k 10 300 cargo build --locked --release --jobs 3 --manifest-path native/resource-monitor/Cargo.toml
    monitor="$(dirname "$root")/monitor"
    mkdir -p "$monitor/linux-x64"
    cp native/resource-monitor/target/release/t3-resource-monitor "$monitor/linux-x64/"
    timeout -k 10 600 vp run --filter t3 build
    timeout -k 10 300 node apps/server/scripts/cli.ts build-exe --verbose
    timeout -k 10 600 node scripts/build-cli-archive.ts --platform linux --arch x64 \
      --version "$APP_VERSION" --resource-monitor-dir "$monitor" --output-dir "$out"
    artifact="$out/t3-$APP_VERSION-linux-x64.tar.gz"
    timeout -k 10 180 node scripts/smoke-cli-archive.ts --archive "$artifact" --expect-version "$APP_VERSION"
    ;;
  *) echo 'Usage: build.sh android|linux' >&2; exit 2 ;;
esac

sha256sum "$artifact"

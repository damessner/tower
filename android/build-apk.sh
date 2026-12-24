#!/bin/bash
# Build tower.apk without Gradle: aapt2 -> javac -> d8 -> zipalign -> apksigner.
# Works in GitHub Actions and locally.
#
# Env overrides:
#   VERSION_CODE / VERSION_NAME   default 4 / 1.3
#   KEYSTORE_PATH                 default: ./debug.keystore next to this script
#                                 (generated if missing — signature will differ
#                                 from previous installs, reinstall required)
#   KEYSTORE_PASSWORD             default: android
#   KEY_ALIAS                     default: androiddebugkey
#   OUTPUT_APK                    default: ./tower.apk at repo root
#   ANDROID_SDK_ROOT / ANDROID_HOME, JAVA_HOME
set -euo pipefail

ANDROID_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$ANDROID_DIR/.." && pwd)"
APP="$ANDROID_DIR/app"
OUT="$ANDROID_DIR/build"
VERSION_CODE="${VERSION_CODE:-4}"
VERSION_NAME="${VERSION_NAME:-1.3}"
KEYSTORE_PATH="${KEYSTORE_PATH:-$ANDROID_DIR/debug.keystore}"
KEYSTORE_PASSWORD="${KEYSTORE_PASSWORD:-android}"
KEY_ALIAS="${KEY_ALIAS:-androiddebugkey}"
OUTPUT_APK="${OUTPUT_APK:-$REPO_ROOT/tower.apk}"

# Local fallback: Muse's user-space toolchain.
if [ -z "${JAVA_HOME:-}" ] && [ -d "$HOME/workspace/tower-apk/tooling/jdk" ]; then
  export JAVA_HOME="$HOME/workspace/tower-apk/tooling/jdk"
fi
SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
if [ -z "$SDK" ] && [ -d "$HOME/workspace/tower-apk/tooling/android-sdk" ]; then
  SDK="$HOME/workspace/tower-apk/tooling/android-sdk"
fi
if [ -z "$SDK" ]; then echo "Android SDK not found (set ANDROID_SDK_ROOT)" >&2; exit 1; fi
if [ -n "${JAVA_HOME:-}" ]; then export PATH="$JAVA_HOME/bin:$PATH"; fi

BT="$(ls -d "$SDK"/build-tools/*/ | sort -V | tail -1)"
BT="${BT%/}"
ANDROID_JAR="$SDK/platforms/android-34/android.jar"
[ -f "$ANDROID_JAR" ] || ANDROID_JAR="$(ls "$SDK"/platforms/*/android.jar | sort -V | tail -1)"
echo "build-tools: $BT"
echo "android.jar: $ANDROID_JAR"
echo "version: $VERSION_NAME ($VERSION_CODE)"

if [ ! -f "$APP/assets/index.html" ]; then
  echo "Missing $APP/assets/index.html — build + inline the game first:" >&2
  echo "  npm ci && npx tsc --noEmit && npx vite build --base=./ && python3 scripts/inline_dist.py" >&2
  exit 1
fi

rm -rf "$OUT"; mkdir -p "$OUT/classes" "$OUT/dex" "$OUT/res-compiled"

"$BT/aapt2" compile --dir "$APP/res" -o "$OUT/res-compiled/res.zip"
"$BT/aapt2" link -o "$OUT/tower-unsigned.apk" \
  -I "$ANDROID_JAR" \
  --manifest "$APP/AndroidManifest.xml" \
  -A "$APP/assets" \
  "$OUT/res-compiled/res.zip" \
  --min-sdk-version 26 --target-sdk-version 34 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME"

javac --release 8 -encoding UTF-8 -classpath "$ANDROID_JAR" \
  -d "$OUT/classes" "$APP/src/at/damessner/tower/MainActivity.java"

"$BT/d8" --lib "$ANDROID_JAR" --min-api 26 --output "$OUT/dex" \
  $(find "$OUT/classes" -name '*.class')

(cd "$OUT/dex" && zip -q "$OUT/tower-unsigned.apk" classes.dex)
"$BT/zipalign" -f 4 "$OUT/tower-unsigned.apk" "$OUT/tower-aligned.apk"

if [ ! -f "$KEYSTORE_PATH" ]; then
  echo "WARNING: no keystore at $KEYSTORE_PATH — generating an ephemeral debug key."
  echo "WARNING: this APK's signature differs from previous installs; uninstall first."
  keytool -genkeypair -keystore "$KEYSTORE_PATH" \
    -storepass "$KEYSTORE_PASSWORD" -keypass "$KEYSTORE_PASSWORD" \
    -alias "$KEY_ALIAS" -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=Android Debug,O=Android,C=US" >/dev/null 2>&1
fi

"$BT/apksigner" sign --ks "$KEYSTORE_PATH" --ks-pass "pass:$KEYSTORE_PASSWORD" \
  --key-pass "pass:$KEYSTORE_PASSWORD" --ks-key-alias "$KEY_ALIAS" \
  --out "$OUTPUT_APK" "$OUT/tower-aligned.apk"
echo "APK built: $OUTPUT_APK"

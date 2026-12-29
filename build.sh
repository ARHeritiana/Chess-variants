#!/usr/bin/env bash
# Builds a signed APK without Gradle: aapt + javac + dex + zipalign + apksigner.
#
# Either use the Android SDK (set ANDROID_HOME; needs build-tools and a platform, e.g.
#   sdkmanager "build-tools;34.0.0" "platforms;android-34"),
# or the Debian/Ubuntu packages:
#   sudo apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 openjdk-17-jdk-headless
#
# Signing: set KS_PASS to the keystore password (or KS_PASS_FILE to a file holding it). The key (release.keystore, or KS_FILE)
# is NOT in the repository (NEW_KEY=1 creates a throwaway one): keep it and its password to update an installed app.
set -euo pipefail
cd "$(dirname "$0")"
VERSION_CODE=${VERSION_CODE:-4}; VERSION_NAME=${VERSION_NAME:-2.1}
OUT=build; rm -rf $OUT; mkdir -p $OUT/classes $OUT/stubs

if [ -n "${ANDROID_HOME:-}" ] && ls "$ANDROID_HOME"/build-tools/*/aapt >/dev/null 2>&1; then
  BT=$(ls -d "$ANDROID_HOME"/build-tools/*/ | sort -V | tail -1)
  JAR=${ANDROID_JAR:-$(ls "$ANDROID_HOME"/platforms/android-*/android.jar | sort -V | tail -1)}
  AAPT=$BT/aapt; ZIPALIGN=$BT/zipalign; APKSIGNER=$BT/apksigner
  # the d8 in cmdline-tools is newer than the one in build-tools and copes with class files from recent JDKs
  D8=$ANDROID_HOME/cmdline-tools/latest/bin/d8; [ -x "$D8" ] || D8=$BT/d8
  dex() { "$D8" --release --min-api 21 --lib "$JAR" --output "$OUT" $(find $OUT/classes -name '*.class') app/listen-libs/*.jar; }
else
  JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
  AAPT=aapt; ZIPALIGN=zipalign; APKSIGNER=apksigner
  dex() { dalvik-exchange --dex --min-sdk-version=21 --output=$OUT/classes.dex $OUT/classes app/listen-libs/*.jar; }
fi

# compile-only stubs for newer APIs (app/src/stubs/README.md): on the classpath before android.jar, never packaged
javac --release 8 -nowarn -classpath "$JAR" -d $OUT/stubs $(find app/src/stubs -name '*.java')
# the Java side of the spoken-move engine (VoiceInput): Vosk's and JNA's classes. Their native libraries are downloaded.
(cd app/listen-libs && sha256sum -c --quiet SHA256SUMS)
LISTEN_JARS=$(ls app/listen-libs/*.jar)
javac --release 8 -nowarn -classpath "$OUT/stubs:$JAR:$(echo $LISTEN_JARS | tr ' ' ':')" -d $OUT/classes $(find app/src/main/java -name '*.java')
dex
"$AAPT" package -f -M app/src/main/AndroidManifest.xml -S app/src/main/res -A app/src/main/assets \
  -I "$JAR" --min-sdk-version 21 --target-sdk-version 34 --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" -F $OUT/unsigned.apk
(cd $OUT && "$AAPT" add unsigned.apk classes.dex >/dev/null)
# The live Kokoro voice (LiveService): its engine and ONNX Runtime's Java classes go in assets/live/engine.dex, loaded at
# run time with the native libraries of the downloaded voice pack. Needs the SDK's d8 (ONNX Runtime's classes are Java 17).
ORT_JAR=app/live-libs/onnxruntime-android-1.32.0-classes.jar
ORT_SHA=$(sed -n 's/^\([0-9a-f]\{64\}\)  .*classes.jar$/\1/p' app/live-libs/SHA256SUMS)
if [ -n "${D8:-}" ] && [ -x "${D8:-}" ]; then
  echo "$ORT_SHA  $ORT_JAR" | sha256sum -c --quiet -
  mkdir -p $OUT/live-classes $OUT/live-dex $OUT/assets/live
  javac --release 17 -nowarn -classpath "$ORT_JAR" -d $OUT/live-classes $(find app/src/live/java -name '*.java')
  (cd $OUT/live-classes && jar cf ../live.jar .)
  "$D8" --release --min-api 24 --lib "$JAR" --output $OUT/live-dex $OUT/live.jar "$ORT_JAR"
  mv $OUT/live-dex/classes.dex $OUT/assets/live/engine.dex
  (cd $OUT && "$AAPT" add unsigned.apk assets/live/engine.dex >/dev/null)
else
  echo "No d8 from the Android SDK: building without the live Kokoro voice" >&2
fi
"$ZIPALIGN" -f -p 4 $OUT/unsigned.apk $OUT/aligned.apk

if [ -z "${KS_PASS:-}" ] && [ -n "${KS_PASS_FILE:-}" ]; then KS_PASS=$(cat "$KS_PASS_FILE"); fi
: "${KS_PASS:?set KS_PASS (or KS_PASS_FILE) to the keystore password}"
export KS_PASS
KS=${KS_FILE:-release.keystore}
# A new key cannot update installed copies, so one is only created on request (forks, CI checks).
if [ ! -f "$KS" ]; then
  [ "${NEW_KEY:-}" = 1 ] || { echo "no keystore at $KS: point KS_FILE at the release key, or set NEW_KEY=1 for a throwaway one" >&2; exit 1; }
  keytool -genkeypair -keystore "$KS" -storepass:env KS_PASS -keypass:env KS_PASS \
    -alias cos -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Chess on Surfaces"
fi
"$APKSIGNER" sign --ks "$KS" --ks-pass env:KS_PASS --key-pass env:KS_PASS --out ChessVariants.apk $OUT/aligned.apk
"$APKSIGNER" verify ChessVariants.apk && echo "Built ChessVariants.apk ($VERSION_NAME, code $VERSION_CODE)"

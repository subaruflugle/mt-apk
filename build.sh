#!/usr/bin/env bash
# Builds the MT APK app with the Android tools from Ubuntu packages (no Gradle):
#   apt-get install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 default-jdk zip
set -euo pipefail
cd "$(dirname "$0")"
. <(sed -n 's/^\(APP_NAME\|VERSION_NAME\|VERSION_CODE\)=\(.*\)$/\1="\2"/p' app.properties)
# CI overrides these so that every release is newer than the last one.
VERSION_NAME=${BUILD_VERSION_NAME:-$VERSION_NAME}
VERSION_CODE=${BUILD_VERSION_CODE:-$VERSION_CODE}
: "${KEYSTORE:?set KEYSTORE to the signing .p12 file}" "${KEYSTORE_PASSWORD:?set KEYSTORE_PASSWORD}"
export KEYSTORE_PASSWORD
SDK=/usr/lib/android-sdk/platforms/android-23/android.jar
OUT=build; rm -rf "$OUT"; mkdir -p "$OUT"
mkdir -p "$OUT/sign/com/mtapk/builder" "$OUT/tools"
DX=$(command -v dalvik-exchange || command -v dx)

compile() { # name sourceDirs... (writes $OUT/name/classes.dex)
  local name=$1; shift
  mkdir -p "$OUT/$name/classes"
  javac -nowarn --release 8 -encoding UTF-8 -cp "$SDK" -d "$OUT/$name/classes" $(find "$@" -name '*.java')
  "$DX" --dex --output="$OUT/$name/classes.dex" "$OUT/$name/classes"
}

link() { # name manifest resDir extra-aapt2-args...
  local name=$1 manifest=$2 res=$3; shift 3
  mkdir -p "$OUT/$name/gen"
  aapt2 compile --dir "$res" -o "$OUT/$name/res.zip"
  aapt2 link -I "$SDK" --manifest "$manifest" --min-sdk-version 24 --target-sdk-version 35 \
    --java "$OUT/$name/gen" -o "$OUT/$name/base.apk" "$OUT/$name/res.zip" "$@"
}

# 1) template: the app every generated APK is made from
link template template/AndroidManifest.xml template/res --version-code 1 --version-name __MT_VERSION__
compile template template/java stub-ads/java stub-notify/java
(cd "$OUT/template" && zip -q -j base.apk classes.dex)

# 2) builder app
mkdir -p "$OUT/res" "$OUT/assets"
cp -r app/res/. "$OUT/res/"
printf '<resources><string name="app_name">%s</string></resources>\n' "$APP_NAME" > "$OUT/res/values/strings.xml"
cp -r app/assets/. "$OUT/assets/"
# the interface is carried encrypted too, so unpacking MT APK gives no readable page
(cd "$OUT/assets" && zip -qr ui.zip ui && rm -rf ui)
cp "$OUT/template/base.apk" "$OUT/assets/template.apk"
# the template with ad SDKs comes from Gradle (CI: see ads/); without it the app has no ads option
if [ -f ads-out/template-ads.apk ]; then cp ads-out/template-ads.apk "$OUT/assets/template-ads.apk"; else echo "note: no ads template, building without ads"; fi
# the same two templates with Firebase Messaging (CI: notify/ and notify-ads/); without them the app has no notifications option
if [ -f ads-out/template-notify.apk ]; then cp ads-out/template-notify.apk "$OUT/assets/template-notify.apk"; else echo "note: no notifications template, building without notifications"; fi
if [ -f ads-out/template-notify-ads.apk ]; then cp ads-out/template-notify-ads.apk "$OUT/assets/template-notify-ads.apk"; else echo "note: no notifications+ads template"; fi

# the templates are carried encrypted, and the certificate this build is signed with is written into
# the app: unpacking MT APK gives neither a readable template nor a copy that runs when re-signed
javac -nowarn --release 8 -d "$OUT/tools" core/com/mtapk/core/FileCipher.java tools/EncryptTemplates.java
CARRIED=""
for t in template template-ads template-notify template-notify-ads; do
  [ -f "$OUT/assets/$t.apk" ] && CARRIED="$CARRIED $OUT/assets/$t.apk"
done
[ -f "$OUT/assets/ui.zip" ] && CARRIED="$CARRIED $OUT/assets/ui.zip"
RESULT=$(java -cp "$OUT/tools" EncryptTemplates "$KEYSTORE" "$KEYSTORE_PASSWORD" "$OUT/assets" $CARRIED)
CERT_HASH=$(echo "$RESULT" | head -1)
echo "$RESULT" | tail -n +2
rm -f $CARRIED
printf 'package com.mtapk.builder;\n\n/** Written by build.sh: the certificate this build is signed with. */\nfinal class Sign {\n    static final String SHA256 = "%s";\n}\n' "$CERT_HASH" > "$OUT/sign/com/mtapk/builder/Sign.java"
[ -n "$CERT_HASH" ] && echo "signing certificate: $CERT_HASH" || echo "note: no certificate hash, the tamper check is off"
link app app/AndroidManifest.xml "$OUT/res" -A "$OUT/assets" --version-code "$VERSION_CODE" --version-name "$VERSION_NAME"
compile app app/java core "$OUT/app/gen" "$OUT/sign"
(cd "$OUT/app" && zip -q -j base.apk classes.dex)
zipalign -f 4 "$OUT/app/base.apk" "$OUT/app/aligned.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASSWORD --out "$OUT/mt-apk.apk" "$OUT/app/aligned.apk"
rm -f "$OUT"/mt-apk.apk.idsig
echo "built $OUT/mt-apk.apk ($APP_NAME $VERSION_NAME)"

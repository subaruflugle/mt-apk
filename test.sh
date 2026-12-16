#!/usr/bin/env bash
# Run after build.sh: makes sample apps and checks them with apksigner / zipalign / aapt2.
set -euo pipefail
cd "$(dirname "$0")"
T=build/test; rm -rf $T; mkdir -p $T/classes
javac -nowarn -encoding UTF-8 -d $T/classes core/com/mtapk/core/*.java test/PackagerTest.java
java -cp $T/classes PackagerTest build/template/base.apk app/res/drawable-nodpi/logo.png $T

check() { grep -qF -- "$2" <<<"$1" || { echo "FAIL: missing $2"; echo "$1"; exit 1; }; }
absent() { if grep -qF -- "$2" <<<"$1"; then echo "FAIL: unexpected $2"; exit 1; fi; }
for a in web html build/mt-apk; do
  f=$T/$a.apk; [ $a = build/mt-apk ] && f=build/mt-apk.apk
  apksigner verify --min-sdk-version 24 $f
  zipalign -c 4 $f
done
W=$(aapt2 dump badging $T/web.apk); H=$(aapt2 dump badging $T/html.apk)
check "$W" "package: name='com.example.websample' versionCode='7' versionName='2.5'"
check "$W" "application-label:'موقعي \\\"التجريبي\\\"'"
check "$W" "uses-permission: name='android.permission.INTERNET'"
check "$W" "uses-permission: name='android.permission.CAMERA'"
absent "$W" "RECORD_AUDIO"
check "$W" "launchable-activity: name='com.mtapk.template.MainActivity'"
check "$H" "package: name='a.b'"
absent "$H" "uses-permission:"
check "$(unzip -p $T/web.apk assets/config.json)" '"url":"https://example.com/?a=1&b=2"'
check "$(unzip -p $T/html.apk assets/site/index.html)" "MT APK"
echo "ALL CHECKS PASSED"

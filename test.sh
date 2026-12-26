#!/usr/bin/env bash
# Run after build.sh: makes sample apps and checks them with apksigner / zipalign / aapt2.
set -euo pipefail
cd "$(dirname "$0")"
T=build/test; rm -rf $T; mkdir -p $T/classes
javac -nowarn -encoding UTF-8 -d $T/classes core/com/mtapk/core/*.java test/PackagerTest.java
# a stand-in for the Gradle-built ads template: the same app plus what the ad SDKs add to a manifest
SDK=/usr/lib/android-sdk/platforms/android-23/android.jar
aapt2 compile --dir template/res -o $T/adsres.zip
aapt2 link -I $SDK --manifest test/ads-sample/AndroidManifest.xml --min-sdk-version 24 --target-sdk-version 35 \
  --version-code 1 --version-name __MT_VERSION__ -o $T/ads-template.apk $T/adsres.zip
aapt2 link -I $SDK --manifest test/notify-sample/AndroidManifest.xml --min-sdk-version 24 --target-sdk-version 35 \
  --version-code 1 --version-name __MT_VERSION__ -o $T/notify-template.apk $T/adsres.zip
java -cp $T/classes PackagerTest build/template/base.apk app/res/drawable-nodpi/logo.png $T $T/ads-template.apk $T/notify-template.apk

check() { grep -qF -- "$2" <<<"$1" || { echo "FAIL: missing $2"; echo "$1"; exit 1; }; }
absent() { if grep -qF -- "$2" <<<"$1"; then echo "FAIL: unexpected $2"; exit 1; fi; }
# the templates inside MT APK are carried encrypted, not as readable APKs
M=$(unzip -l build/mt-apk.apk | awk '{print $4}')
check "$M" "assets/template.apk.bin"
if grep -qx "assets/template.apk" <<<"$M"; then echo "FAIL: the template is readable in the app"; exit 1; fi
if [ "$(unzip -p build/mt-apk.apk assets/template.apk.bin | head -c 2)" = "PK" ]; then
  echo "FAIL: the carried template is not encrypted"; exit 1
fi
# the interface is carried encrypted too
check "$M" "assets/ui.zip.bin"
if grep -qx "assets/ui/index.html" <<<"$M"; then echo "FAIL: the interface is readable in the app"; exit 1; fi
if [ "$(unzip -p build/mt-apk.apk assets/ui.zip.bin | head -c 2)" = "PK" ]; then
  echo "FAIL: the carried interface is not encrypted"; exit 1
fi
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
X=$(aapt2 dump xmltree --file AndroidManifest.xml $T/web.apk); check "$X" "screenOrientation"
grep screenOrientation <<<"$X" | grep -q "=6$" || { echo "FAIL: web app is not landscape"; echo "$X" | grep screenOrientation; exit 1; }
grep screenOrientation <<<"$(aapt2 dump xmltree --file AndroidManifest.xml $T/html.apk)" | grep -q "=-1$" || { echo "FAIL: html app is not auto"; exit 1; }
A=$(aapt2 dump xmltree --file AndroidManifest.xml $T/ads.apk)
check "$A" 'A: package="com.example.adsample"'
check "$A" 'authorities'
check "$A" 'com.example.adsample.androidx-startup'
check "$A" 'com.example.adsample.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'
check "$A" 'ca-app-pub-3940256099942544~3347511713'
check "$A" 'com.mtapk.template.MainActivity'
check "$A" 'android.permission.WAKE_LOCK'
check "$A" 'android.permission.ACCESS_NETWORK_STATE'
absent "$A" 'android.permission.CAMERA'
absent "$A" '__MT_'
absent "$A" 'com.mtapk.template.androidx'
check "$(unzip -p $T/ads.apk assets/config.json)" '"ads":{"provider":"admob","appId":"ca-app-pub-3940256099942544~3347511713"'
check "$(unzip -p $T/ads.apk assets/config.json)" '"rewarded":"ca-app-pub-3940256099942544/5224354917"'
N=$(aapt2 dump xmltree --file AndroidManifest.xml $T/notify.apk)
check "$N" 'A: package="com.example.notifysample"'
check "$N" 'com.mtapk.template.MTService'
check "$N" 'com.example.notifysample.firebaseinitprovider'
check "$N" 'android.permission.POST_NOTIFICATIONS'
check "$N" 'android.permission.INTERNET'
check "$N" 'com.google.firebase.components.ComponentDiscoveryService'
absent "$N" '__MT_'
absent "$N" 'com.mtapk.template.firebaseinitprovider'
check "$(unzip -p $T/notify.apk assets/firebase.json)" '"projectId":"mt-sample"'
check "$(unzip -p $T/notify.apk assets/firebase.json)" '"senderId":"123456789012"'
apksigner verify --min-sdk-version 24 $T/notify.apk
zipalign -c 4 $T/notify.apk
# an app made without a Firebase config carries nothing of it
if unzip -l $T/web.apk | grep -q firebase.json; then echo "FAIL: a plain app has a Firebase config"; exit 1; fi
if aapt2 dump xmltree --file AndroidManifest.xml $T/web.apk | grep -q POST_NOTIFICATIONS; then echo "FAIL: a plain app asks for notifications"; exit 1; fi
L=$(unzip -l $T/locked.apk)
check "$L" "assets/site/app.bin"
absent "$L" "assets/site/index.html"
check "$(unzip -p $T/locked.apk assets/config.json)" '"protect":true'
check "$(unzip -p $T/locked.apk assets/config.json)" '"sig":"'
check "$(unzip -p $T/locked-site.apk assets/config.json)" '"sig":"'
absent "$(unzip -p $T/locked-site.apk assets/config.json)" '"protect":true'
apksigner verify --min-sdk-version 24 $T/locked.apk
zipalign -c 4 $T/locked.apk
S=$(aapt2 dump xmltree --file AndroidManifest.xml $T/startio.apk)
check "$S" 'A: package="com.example.startio"'
check "$S" '"203456789"'
check "$S" 'ca-app-pub-3940256099942544~3347511713'
apksigner verify --min-sdk-version 24 $T/ads.apk
zipalign -c 4 $T/ads.apk
# the real ads template (built by Gradle in CI) goes through the same engine
if [ -f ads-out/template-ads.apk ]; then
  mkdir -p $T/real
  java -cp $T/classes PackagerTest build/template/base.apk app/res/drawable-nodpi/logo.png $T/real ads-out/template-ads.apk
  R=$(aapt2 dump xmltree --file AndroidManifest.xml $T/real/ads.apk)
  check "$R" 'A: package="com.example.adsample"'
  check "$R" 'com.mtapk.template.MainActivity'
  absent "$R" '__MT_'
  if grep -E 'authorities|permission' <<<"$R" | grep -E '"com\.mtapk\.template\.[a-z-]+"|"com\.mtapk\.template\.[A-Z_]+"'; then echo "FAIL: a name still follows the template package"; exit 1; fi
  apksigner verify --min-sdk-version 24 $T/real/ads.apk
  zipalign -c 4 $T/real/ads.apk
  ls -l ads-out/template-ads.apk
fi
# the real notifications templates (built by Gradle in CI) go through the same engine
for t in notify notify-ads; do
  if [ -f ads-out/template-$t.apk ]; then
    mkdir -p $T/real-$t
    java -cp $T/classes PackagerTest build/template/base.apk app/res/drawable-nodpi/logo.png $T/real-$t ads-out/template-ads.apk ads-out/template-$t.apk
    R=$(aapt2 dump xmltree --file AndroidManifest.xml $T/real-$t/notify.apk)
    check "$R" 'A: package="com.example.notifysample"'
    check "$R" 'com.mtapk.template.MTService'
    check "$R" 'com.google.firebase.MESSAGING_EVENT'
    absent "$R" '__MT_'
    if grep -E 'authorities|permission' <<<"$R" | grep -E '"com\.mtapk\.template\.[a-z-]+"|"com\.mtapk\.template\.[A-Z_]+"'; then echo "FAIL: a name still follows the template package"; exit 1; fi
    apksigner verify --min-sdk-version 24 $T/real-$t/notify.apk
    zipalign -c 4 $T/real-$t/notify.apk
    ls -l ads-out/template-$t.apk
  fi
done
echo "ALL CHECKS PASSED"

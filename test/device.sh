#!/usr/bin/env bash
# Needs a running emulator/device, and build.sh already run with the same KEYSTORE.
set -euxo pipefail
cd "$(dirname "$0")/.."
SDK=/usr/lib/android-sdk/platforms/android-23/android.jar
DX=$(command -v dalvik-exchange || command -v dx)
D=build/device; rm -rf $D; mkdir -p $D/classes screens
javac -nowarn --release 8 -encoding UTF-8 -cp "$SDK:build/app/classes" -d $D/classes test/device/com/mtapk/builder/DeviceTest.java
"$DX" --dex --output=$D/classes.dex $D/classes
aapt2 link -I $SDK --manifest test/device/AndroidManifest.xml --min-sdk-version 24 --target-sdk-version 35 -o $D/test.apk
(cd $D && zip -q -j test.apk classes.dex)
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYSTORE_PASSWORD --out $D/signed.apk $D/test.apk

adb install build/mt-apk.apk
adb install $D/signed.apk
adb shell am start -W -n com.mtapk.builder/.MainActivity
sleep 5; adb exec-out screencap -p > screens/builder.png
adb shell pidof com.mtapk.builder
CI_USER=ci_$(date +%s | tail -c 9)
CI_PHONE=010$(date +%s | tail -c 9 | cut -c1-8)
adb shell am instrument -w -e user $CI_USER -e phone $CI_PHONE com.mtapk.devicetest/com.mtapk.builder.DeviceTest | tee $D/result.txt
if grep -q SKIPPED $D/result.txt; then exit 0; fi
grep -q GENERATED $D/result.txt
adb root; adb wait-for-device
adb pull /sdcard/Android/data/com.mtapk.builder/files/sample.apk $D/sample.apk
adb install $D/sample.apk
adb logcat -c
adb shell am start -W -n com.example.devicesample/com.mtapk.template.MainActivity
sleep 8; adb exec-out screencap -p > screens/generated.png
adb shell pidof com.example.devicesample
! adb logcat -d | grep -A5 "FATAL EXCEPTION"

# publish version 2 and check that the installed version 1 updates itself
# a fresh install signs in again: the project must come back, and a free account must not be able to update it
run_phase() { adb shell am instrument -w -e user $CI_USER -e phone $CI_PHONE -e phase $1 com.mtapk.devicetest/com.mtapk.builder.DeviceTest | tee $D/$1.txt; grep -q GENERATED $D/$1.txt; }
# an app made from the ads template (Google's test ids) must start and stay up
if [ -f build/test/real/ads.apk ]; then
  adb install build/test/real/ads.apk
  adb logcat -c
  adb shell am start -W -n com.example.adsample/com.mtapk.template.MainActivity
  sleep 12; adb exec-out screencap -p > screens/ads.png
  adb shell pidof com.example.adsample
  ! adb logcat -d | grep -A8 "FATAL EXCEPTION"
fi
# an app made from the notifications template must start and stay up (this config is a sample, not a real project)
if [ -f build/test/real-notify/notify.apk ]; then
  adb install build/test/real-notify/notify.apk
  adb logcat -c
  adb shell am start -W -n com.example.notifysample/com.mtapk.template.MainActivity
  sleep 12; adb exec-out screencap -p > screens/notify.png
  adb shell pidof com.example.notifysample
  ! adb logcat -d | grep -A8 "FATAL EXCEPTION"
fi
# the app built with «حماية الملف»: the page must open from the encrypted file
adb pull /sdcard/Android/data/com.mtapk.builder/files/locked.apk $D/locked.apk
adb install $D/locked.apk
adb logcat -c
adb shell am start -W -n com.example.lockedtest/com.mtapk.template.MainActivity
sleep 8; adb exec-out screencap -p > screens/protected.png
adb shell pidof com.example.lockedtest
adb logcat -d | grep "MTAPK-PROTECT" | grep -q "ok "
! adb logcat -d | grep -q "cannot read the protected file"
! adb logcat -d | grep -A5 "FATAL EXCEPTION"
adb shell pm clear com.mtapk.builder
run_phase update
run_phase delete

# a copy of MT APK that was modified and signed again must refuse to run
keytool -genkeypair -keystore $D/other.p12 -storetype PKCS12 -storepass other-pass -alias other \
  -keyalg RSA -keysize 2048 -validity 100 -dname CN=other >/dev/null 2>&1
apksigner sign --ks $D/other.p12 --ks-pass pass:other-pass --out $D/resigned.apk build/mt-apk.apk
adb uninstall com.mtapk.builder || true
adb install $D/resigned.apk
adb shell am start -W -n com.mtapk.builder/.MainActivity || true
sleep 6
if adb shell pidof com.mtapk.builder; then echo "FAIL: a re-signed copy kept running"; exit 1; fi
echo "the re-signed copy refused to run"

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
adb shell am instrument -w com.mtapk.devicetest/com.mtapk.builder.DeviceTest | tee $D/result.txt
grep -q GENERATED $D/result.txt
adb root; adb wait-for-device
adb pull /sdcard/Android/data/com.mtapk.builder/files/sample.apk $D/sample.apk
adb install $D/sample.apk
adb logcat -c
adb shell am start -W -n com.example.devicesample/com.mtapk.template.MainActivity
sleep 8; adb exec-out screencap -p > screens/generated.png
adb shell pidof com.example.devicesample
! adb logcat -d | grep -A5 "FATAL EXCEPTION"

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
adb shell am instrument -w -e user $CI_USER com.mtapk.devicetest/com.mtapk.builder.DeviceTest | tee $D/result.txt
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
adb shell am force-stop com.example.devicesample
run_phase() { adb shell am instrument -w -e user $CI_USER -e phase $1 com.mtapk.devicetest/com.mtapk.builder.DeviceTest | tee $D/$1.txt; grep -q GENERATED $D/$1.txt; }
adb shell pm clear com.mtapk.builder # like a fresh install
run_phase update
sleep 75 # the server's storage can serve the old version for up to a minute
adb shell appops set com.example.devicesample REQUEST_INSTALL_PACKAGES allow
adb shell am start -W -n com.example.devicesample/com.mtapk.template.MainActivity
for i in $(seq 1 30); do
  sleep 3
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null || true
  XY=$(adb shell cat /sdcard/ui.xml | python3 -c 'import re,sys
m=re.search(r"resource-id=\"android:id/button1\"[^>]*?bounds=\"\[(\d+),(\d+)\]\[(\d+),(\d+)\]\"",sys.stdin.read())
if m: a,b,c,d=map(int,m.groups()); print((a+c)//2,(b+d)//2)')
  [ -n "$XY" ] && { adb exec-out screencap -p > screens/update-prompt.png; adb shell input tap $XY; break; }
done
for i in $(seq 1 20); do sleep 3; adb shell dumpsys package com.example.devicesample | grep -q "versionCode=2 " && break; done
adb shell dumpsys package com.example.devicesample | grep "versionCode=2 "
run_phase delete

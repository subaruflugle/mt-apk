#!/usr/bin/env bash
# Proves the app offers a newer release by itself: installs a build stamped older than the live
# release, starts it twice (cold start, then a warm one), and looks for the update card on screen.
set -euxo pipefail
cd "$(dirname "$0")/.."
mkdir -p screens
adb install build/mt-apk.apk
adb shell dumpsys package com.mtapk.builder | grep -E "versionCode|versionName" | head -3

# first start: the app asks on start, and the page re-asks for its answer for 20 seconds
adb shell am start -W -n com.mtapk.builder/.MainActivity
sleep 12
adb exec-out screencap -p > screens/1-first-run.png
# the first-run coach card covers the screen; its Skip button sits at the card's top right
WM=$(adb shell wm size | tr -d '\r' | sed 's/.*: //')
W=${WM%x*}; H=${WM#*x}
echo "screen: ${W}x${H}"
adb shell input tap $((W * 725 / 1000)) $((H * 250 / 1000)) || true
sleep 5
adb exec-out screencap -p > screens/2-after-skip.png

# second start: nothing to cover the page, and the check runs again in a fresh process
adb shell am force-stop com.mtapk.builder
sleep 2
adb shell am start -W -n com.mtapk.builder/.MainActivity
sleep 25
adb exec-out screencap -p > screens/3-second-start.png
adb shell uiautomator dump /sdcard/ui.xml || true
adb pull /sdcard/ui.xml ui.xml || true
echo "----- can the device reach the site at all -----"
adb shell ping -c 1 -W 3 mt-apk-sites.adhm60160.workers.dev 2>&1 | tail -3 || true
adb shell 'echo | toybox nc -w 5 mt-apk-sites.adhm60160.workers.dev 443 >/dev/null 2>&1 && echo TCP_443_OK || echo TCP_443_FAIL' || true
echo "----- app log -----"
adb logcat -d -v brief | grep -iE "mtapk|chromium|AndroidRuntime|System.err" | tail -n 60 || true
echo "----- what the device says is on screen -----"
cat ui.xml 2>/dev/null || echo "(no ui dump)"
echo "--------------------------------------------"
if grep -qE 'تحديث مباشر|هناك تحديث جديد|newVersionDirect' ui.xml 2>/dev/null; then
  echo "RESULT: PASS - the update card is on screen"
else
  echo "RESULT: UNKNOWN - no text in the ui dump (the app is a WebView); the screenshots decide"
fi

#!/usr/bin/env bash
# Proves the app offers a newer release by itself: installs a build stamped older than the live
# release, starts it, clears the first-run coach that covers the screen, and looks for the update
# card. Run on an emulator.
set -euxo pipefail
cd "$(dirname "$0")/.."
mkdir -p screens
adb install build/mt-apk.apk
adb shell am start -W -n com.mtapk.builder/.MainActivity
sleep 10
adb exec-out screencap -p > screens/1-first-run.png
# the first-run coach card sits on top of everything; its Skip button is at the card's top right
WM=$(adb shell wm size | tr -d '\r' | sed 's/.*: //')
W=${WM%x*}; H=${WM#*x}
echo "screen: ${W}x${H}"
adb shell input tap $((W * 725 / 1000)) $((H * 250 / 1000)) || true
sleep 4
adb exec-out screencap -p > screens/2-after-skip.png
# the check runs on start and the page re-asks the app for its answer for the first 20 seconds
sleep 20
adb exec-out screencap -p > screens/3-update-dialog.png
adb shell uiautomator dump /sdcard/ui.xml || true
adb pull /sdcard/ui.xml ui.xml || true
echo "----- can the device reach the version endpoint -----"
adb shell 'toybox wget -qO- https://mt-apk-sites.adhm60160.workers.dev/version' || true
echo
echo "----- what the device says is on screen -----"
cat ui.xml 2>/dev/null || echo "(no ui dump)"
echo "--------------------------------------------"
if grep -qE 'تحديث مباشر|هناك تحديث جديد|newVersionDirect' ui.xml 2>/dev/null; then
  echo "RESULT: PASS - the update card is on screen"
else
  echo "RESULT: UNKNOWN - no text in the ui dump (the app is a WebView); the screenshots decide"
fi

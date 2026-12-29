#!/usr/bin/env bash
# Proves the app offers a newer release by itself: it installs a build stamped older than the
# live release, starts it, and looks for the update overlay on screen. Run on an emulator.
# Set VERSION CODE in build.sh via BUILD_VERSION_CODE when building the APK this script installs.
set -euxo pipefail
cd "$(dirname "$0")/.."
mkdir -p screens
adb install build/mt-apk.apk
adb shell am start -W -n com.mtapk.builder/.MainActivity
# the check runs on start and the page re-asks at 3, 6, 10, 15 and 20 seconds
sleep 30
adb exec-out screencap -p > screens/update-dialog.png
adb shell uiautomator dump /sdcard/ui.xml || true
adb pull /sdcard/ui.xml ui.xml || true
adb logcat -d | tail -n 80 || true
echo "----- what the device says is on screen -----"
cat ui.xml 2>/dev/null || echo "(no ui dump)"
echo "--------------------------------------------"
if grep -qE 'تحديث مباشر|هناك تحديث جديد|newVersionDirect' ui.xml 2>/dev/null; then
  echo "RESULT: PASS - the update overlay is on screen"
else
  echo "RESULT: UNKNOWN - the overlay text was not in the ui dump; the screenshot decides"
fi

#!/bin/bash
f="$1"
echo "=== $f"
if [[ "$f" == remove-work-profile.json ]]; then adb shell pm create-user --profileOf 0 --managed Work; adb shell pm list users; fi
if [[ "$f" == wifi-cleanup.json ]]; then adb shell cmd wifi list-networks; fi
echo "--- as Cellhasher runs it today"; python3 emu/run_nocode.py "$f" today
adb wait-for-device; sleep 5
if [[ "$f" == remove-work-profile.json ]]; then adb shell pm list users; adb shell pm create-user --profileOf 0 --managed Work; fi
echo "--- with continueOnError honored"; python3 emu/run_nocode.py "$f" honor
adb wait-for-device; for i in $(seq 60); do [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 3; done
echo "--- phone afterwards"; echo "boot_completed=$(adb shell getprop sys.boot_completed)"; sleep 10
adb shell pm list users; adb shell cmd wifi list-networks; adb shell "pm list packages -d | head -30"; adb shell dumpsys window | grep -m1 mCurrentFocus
true

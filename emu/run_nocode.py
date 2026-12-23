"""Run a no-code script against a phone with the same rules as Cellhasher's nocode_service.rs."""
import json, subprocess, sys, time
path, mode = sys.argv[1], sys.argv[2]  # mode: today | honor (honor continueOnError)
steps = json.load(open(path, encoding="utf-8-sig"))["commands"]
def adb(*a): return subprocess.run(["adb", *a], capture_output=True, text=True, timeout=600)
def expected_pm(cmd, o, e):
    if not cmd.strip().startswith(("pm uninstall", "pm disable-user", "pm enable")): return False
    t = (o + " " + e).lower()
    return any(s in t for s in ("not installed", "no such package", "system app", "cannot uninstall", "permission denied", "device policy", "unknown package", "illegalargumentexception")) or (not e.strip() and bool(o.strip()))
bad = 0
for i, s in enumerate(steps, 1):
    t = s["type"].lower()
    if t == "wait": time.sleep(int(s.get("duration", 1))); continue
    if t == "reboot":
        r = adb("reboot"); print(f"{i}/{len(steps)} reboot rc={r.returncode}"); break
    if t == "keyevent": args, label = ["input", "keyevent", str(s.get("keycode") or s.get("keyCode"))], "keyevent"
    elif t == "shell": args, label = s["command"].split(), s["command"]
    else: sys.exit(f"unhandled step type {t}")
    t0 = time.time(); r = adb("shell", *args); dt = time.time() - t0
    o, e = r.stdout.strip(), r.stderr.strip()
    if r.returncode and not (t == "shell" and expected_pm(label, o, e)):
        bad += 1
        print(f"FAIL {i}/{len(steps)} [{label}] rc={r.returncode} continueOnError={s.get('continueOnError')} :: {(e or o)[:200]}")
        if mode == "today" or not s.get("continueOnError"):
            print(f"STOPPED at step {i} of {len(steps)}"); sys.exit(1)
    elif dt > 20: print(f"SLOW {i} [{label}] {dt:.0f}s")
print(f"FINISHED all {len(steps)} steps, {bad} failed steps skipped")

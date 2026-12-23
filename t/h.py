import json, os, re, subprocess, sys, tempfile, urllib.request
A, B, C = "R3CRC071RZH", "R3CRC0697RY", "R3CRC085GGE"
L = "R3CR90AJCPF"
S = "https://raw.githubusercontent.com/lukewrightmain/cellhahser-scripts/"
M = "https://raw.githubusercontent.com/lukewrightmain/cellhasher-miners/"
adb = os.environ["adb_path"].strip('"')
d = tempfile.mkdtemp(); log = os.path.join(d, "ch_test.log")
kw = {"creationflags": 0x08000000} if os.name == "nt" else {}
def sh(*a): return subprocess.run([adb, *a], capture_output=True, text=True, errors="replace", **kw)
def note(t):
    with open(log, "a", encoding="utf-8", newline="\n") as f: f.write(t + "\n")
    sh("-s", L, "push", log, "/data/local/tmp/ch_test.log")
def get(u): return json.loads(urllib.request.urlopen(u.replace(" ", "%20"), timeout=30).read())
def run(name, src, devs, tee=None):
    if tee:
        for x in devs.split():
            for p in ("READ", "WRITE"): sh("-s", x, "shell", "pm", "grant", "com.termux", f"android.permission.{p}_EXTERNAL_STORAGE")
            sh("-s", x, "shell", "rm", "-f", f"/sdcard/Download/{tee}")
        src, n = re.subn(r"(usr/bin/bash\r?\n)", lambda m: m.group(1) + f"exec > >(tee /sdcard/Download/{tee}) 2>&1\n", src, count=1)
        assert n == 1
    p = os.path.join(d, "s.py"); open(p, "w", encoding="utf-8", newline="").write(src)
    try:
        r = subprocess.run([sys.executable, p], env={**os.environ, "devices": devs}, capture_output=True, timeout=400, **kw)
        out = (r.stdout + r.stderr).decode("utf-8", "replace"); rc = r.returncode
    except subprocess.TimeoutExpired: out, rc = "TIMEOUT", -1
    lines = [l for l in out.replace("\r", "\n").split("\n") if l.strip() and "Progress" not in l]
    note(f"## {name} [{devs}] exit={rc}\n" + "\n".join(l[:150] for l in lines[-9:]))
def busy(x):
    return sh("-s", x, "shell", "ps -A -o NAME | grep -E 'ccminer|xmrig|tnn|java|proot|cpuminer'").stdout.split()
note("start " + sys.version.split()[0] + " " + sys.platform)
b = {x: busy(x) for x in (A, B, C)}; note(f"mining now: {b}")
if any(b.values()): raise SystemExit("a phone is busy")
note("apps: " + str({x: sh("-s", x, "shell", "pm list packages | grep -E 'termux|acurast|unityapp'").stdout.split() for x in (A, B, C)}))
run("verus", get(M + "344abaa238a7b3901f1381f24da1460cde75d16b/Python-Verus.json")["minerType"]["installScript"], B, "ch_verus.log")
run("randomx", get(M + "6e77321ab85c6a1d3caa466144f8bb92571c302c/Python-XMR-RandomX.json")["minerType"]["installScript"], A, "ch_randomx.log")
run("repair", get(S + "b96fb1a6541ce7ca40cb6475b2660eec0041ad49/repair-termux.json")["pythonScript"], C, "ch_repair.log")
import time; time.sleep(100)
for x, f in ((B, "verus"), (A, "randomx"), (C, "repair")):
    o = sh("-s", x, "shell", f"grep -c 'default=N' /sdcard/Download/ch_{f}.log; grep -E 'Keeping|keep your|Installing new version|force-conf|ERROR|^E:|OK' /sdcard/Download/ch_{f}.log | tail -4; tail -n 4 /sdcard/Download/ch_{f}.log").stdout
    note(f"-- {f} {x}\n" + "\n".join(l[:140] for l in o.split("\n") if l.strip()))
note("done")

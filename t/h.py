import json, os, re, subprocess, sys, tempfile, urllib.request
A, B, C = "R3CR90AJCPF", "R3CRA0KPK9M", "R3CRB0726FZ"
S = "https://raw.githubusercontent.com/lukewrightmain/cellhahser-scripts/"
M = "https://raw.githubusercontent.com/lukewrightmain/cellhasher-miners/"
adb = os.environ["adb_path"].strip('"')
d = tempfile.mkdtemp(); log = os.path.join(d, "ch_test.log")
kw = {"creationflags": 0x08000000} if os.name == "nt" else {}
def sh(*a): return subprocess.run([adb, *a], capture_output=True, text=True, errors="replace", **kw)
def note(t):
    with open(log, "a", encoding="utf-8", newline="\n") as f: f.write(t + "\n")
    sh("-s", A, "push", log, "/data/local/tmp/ch_test.log")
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
paper = "papermc" in sh("-s", A, "shell", "ls /data/local/tmp").stdout; note(f"phone A had a Minecraft server: {paper}")
run("verus", get(M + "91329191f63968625f495b113cd12d44d2d3f8aa/Python-Verus.json")["minerType"]["installScript"], B, "ch_verus.log")
run("xelis", get(M + "8dca83a938fbca31a2599b7bca69cdec6ef79885/Python-XelisV3.json")["minerType"]["installScript"], C, "ch_xelis.log")
if not paper: run("minecraft", get(S + "af4959ef9ea8cee460ac28173e48aec6ccad81cf/Minecraft-Server-Install.json")["pythonScript"], A, "ch_mc.log")
run("acurast", get(S + "492c2951ad4b47531a61fbb2aa57da57e4adbfdd/acurast-install-update.json")["pythonScript"], f"{A} {B} {C}")
run("termux", get(S + "a2be76704683de03fc3227bdb283553c64a18fde/termux-install-update.json")["pythonScript"], "NOTAPHONE")
for x in (A, B, C): note(x + " acurast: " + sh("-s", x, "shell", "dumpsys package com.acurast.attested.executor.sbs.canary | grep -E 'versionName|lastUpdate'").stdout.replace("\n", " "))
note("done")

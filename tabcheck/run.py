"""Runs every Python script of the tab with real downloads and a stand-in ADB."""
import glob, json, os, stat, subprocess, sys, tempfile
here=os.path.dirname(os.path.abspath(__file__))
d=os.path.join(tempfile.mkdtemp(),"a dir"); os.mkdir(d)
fake=os.path.join(d,"fake.py")
open(fake,"w").write('''import sys
a=" ".join(sys.argv[1:])
if "BAD" in a:
    if "am start" in a: print("Error type 3\\nError: Activity class does not exist."); sys.exit(0)
    print("error: device 'BAD' not found",file=sys.stderr); sys.exit(1)
if " install " in a: print("Success")
elif "pm list" in a: print("package:com.termux")
elif "am start" in a: print("Starting: Intent")
''')
if os.name=="nt":
    adb=os.path.join(d,"adb.bat"); open(adb,"w").write(f'@"{sys.executable}" "{fake}" %*\n')
else:
    adb=os.path.join(d,"adb"); open(adb,"w").write(f'#!/bin/sh\nexec "{sys.executable}" "{fake}" "$@"\n'); os.chmod(adb,0o755)
bad=0
for f in sorted(glob.glob(os.path.join(here,"*.json"))):
    s=json.load(open(f,encoding="utf-8-sig"))["pythonScript"].replace("= __TERMUX_SSH_PASSWORD__",'= "x y"')
    s="import time as _t; _t.sleep=lambda *_:None\n"+s if "from __future__" not in s else s
    p=os.path.join(d,"temp_script.py"); open(p,"w",encoding="utf-8",newline="").write(s)
    for devs,want in (("OK1 OK2",0),("OK1 BAD",1)):
        r=subprocess.run([sys.executable,p],env={**os.environ,"devices":devs,"adb_path":adb},capture_output=True)
        ok=r.returncode==want; bad+=not ok
        print("PASS" if ok else "WRONG",os.path.basename(f),devs,"exit",r.returncode,flush=True)
        if not ok: print((r.stdout+r.stderr).decode("utf-8","replace")[-1800:].encode("ascii","replace").decode())
sys.exit(bool(bad))

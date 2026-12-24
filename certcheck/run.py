"""Runs the five scripts with real downloads, then with sites whose certificate is bad."""
import json, os, re, ssl, subprocess, sys, tempfile
print(sys.version, ssl.OPENSSL_VERSION, flush=True)
only_good = "good" in sys.argv
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
d=tempfile.mkdtemp(); log=os.path.join(d,"adb.log"); fake=os.path.join(d,"fake.py")
open(fake,"w").write(f'''import sys,os
a=sys.argv[1:]
open({log!r},"a").write(" ".join(a)+"\\n")
if "install" in a:
    p=a[-1]; ok=open(p,"rb").read(2)==b"PK"
    print("Success" if ok else "Failure not an apk")
elif "am" in a: print("Starting: Intent")
''')
if os.name=="nt":
    adb=os.path.join(d,"adb.bat"); open(adb,"w").write(f'@"{sys.executable}" "{fake}" %*\n')
else:
    adb=os.path.join(d,"adb"); open(adb,"w").write(f'#!/bin/sh\nexec "{sys.executable}" "{fake}" "$@"\n'); os.chmod(adb,0o755)
names=["Acurast (Canary-Lite)","Minecraft-Server-Install","Unity Install And Update","acurast-install-update","termux-install-update"]
B="https://%s.badssl.com/"
cases=[("good",None,None)]
if not only_good: cases+=[(k,k,None) for k in("self-signed","expired","wrong.host","untrusted-root")]+[("bad file",None,"expired")]
bad=0; shown=set()
for n in names:
    src=json.load(open(os.path.join(root,n+".json"),encoding="utf-8-sig"))["pythonScript"].replace("\r\n","\n")
    for label,rel,apk in cases:
        s=src
        if rel: s,c=re.subn(r'(?m)^(GITHUB_API_URL|UNITY_RELEASES_URL) = .*',lambda m:m[1]+' = "%s"'%(B%rel),s); assert c==1
        if apk:
            s=s.replace('asset["browser_download_url"]','"%s"'%(B%apk)).replace('UNITY_RELEASES_URL + encoded_filename','"%s"'%(B%apk)); assert s!=src
        p=os.path.join(d,"temp_script.py"); open(p,"w",encoding="utf-8").write("import time as _t; _t.sleep=lambda *_:None\n"+s)
        open(log,"w").close()
        r=subprocess.run([sys.executable,p],env={**os.environ,"devices":"PHONE1","adb_path":adb,"PYTHONIOENCODING":"utf-8"},capture_output=True)
        o=(r.stdout+r.stderr).decode("utf-8","replace"); inst=" install " in open(log).read()
        said="could not confirm that the download site is genuine" in o
        # get Minecraft's own exit code out of the way: only its Termux download matters here
        ok=(inst and not said and "Success" in o) if label=="good" else (said and not inst and r.returncode!=0)
        bad+=not ok
        print("PASS" if ok else "WRONG",n,"|",label,"| exit",r.returncode,"| installed",inst,"| certificate message",said,"| asked Windows","Asking Windows" in o,flush=True)
        if not ok or (label,n==names[0]) in {("self-signed",True)}: print(o[-2200:].encode("ascii","replace").decode(),flush=True)
sys.exit(bool(bad))

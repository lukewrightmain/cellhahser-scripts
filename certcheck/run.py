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
# Shared test machines run into GitHub's hourly limit, so their API calls are signed
PRE='''import time as _t, urllib.request as _u, os as _o
_t.sleep=lambda *_:None
_R=_u.Request
def _req(url,headers={}):
    r=_R(url,headers=headers)
    if url.startswith("https://api.github.com/"): r.add_unredirected_header("Authorization","Bearer "+_o.environ["GH_TOKEN"])
    return r
_u.Request=_req
'''
bad=0
for n in names:
    src=json.load(open(os.path.join(root,n+".json"),encoding="utf-8-sig"))["pythonScript"].replace("\r\n","\n")
    for label,rel,apk in cases:
        s=src
        if rel: s,c=re.subn(r'(?m)^(GITHUB_API_URL|UNITY_RELEASES_URL) = .*',lambda m:m[1]+' = "%s"'%(B%rel),s); assert c==1
        if apk:
            s=s.replace('selected_asset["browser_download_url"]','"%s"'%(B%apk)).replace('asset["browser_download_url"]','"%s"'%(B%apk)); assert s!=src or n.startswith("Unity")
        # Unity's own site does not answer, so its download step gets another real APK
        if n.startswith("Unity") and not rel:
            s,c=re.subn(r"= get_latest_unity_apk\(\)",lambda m:'= ("%s","u.apk")'%(B%apk if apk else "https://github.com/termux/termux-app/releases/download/v0.118.0/termux-app_v0.118.0+github-debug_arm64-v8a.apk"),s); assert c==1
        p=os.path.join(d,"temp_script.py"); open(p,"w",encoding="utf-8").write(PRE+s)
        for _ in range(6):  # badssl.com drops some connections
            open(log,"w").close()
            r=subprocess.run([sys.executable,p],env={**os.environ,"devices":"PHONE1","adb_path":adb,"PYTHONIOENCODING":"utf-8"},capture_output=True)
            o=(r.stdout+r.stderr).decode("utf-8","replace")
            if not re.search("reset by peer|timed out|forcibly closed|10060|EOF occurred",o): break
        inst=" install " in open(log).read()
        said="could not confirm that the download site is genuine" in o
        # get Minecraft's own exit code out of the way: only its Termux download matters here
        ok=(inst and not said and "uccess" in o) if label=="good" else (said and not inst and r.returncode!=0)
        bad+=not ok
        print("PASS" if ok else "WRONG",n,"|",label,"| exit",r.returncode,"| installed",inst,"| certificate message",said,"| asked Windows","Asking Windows" in o,flush=True)
        if not ok or (label,n==names[0]) in {("self-signed",True)}: print(o[-2200:].encode("ascii","replace").decode(),flush=True)
sys.exit(bool(bad))

import sys,time,tempfile,os
src=open(sys.argv[1]).read(); time.sleep=lambda *_:None
p=os.path.join(tempfile.gettempdir(),'stub.apk')
import re
def stub(*a): open(p,'w').write('x'); return p
g={'__name__':'x'}
# replace network parts only
src=src.replace('if __name__ == "__main__":','for _n in ("get_latest_unity_apk","get_latest_termux_apk"):\n    if _n in globals(): globals()[_n]=lambda: ("u","stub.apk")\nif "download_apk" in globals(): download_apk=_stub\nif True:')
g['_stub']=stub
exec(compile(src,sys.argv[1],'exec'),g)

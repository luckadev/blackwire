import os
from subprocess import check_output
from xml.etree import ElementTree
import re
import time

def cmd(*items):
    return check_output(['adb','-e',*items],timeout=12,text=True)

assert os.environ['RUNNER_ENVIRONMENT']=='github-hosted'
assert cmd('shell','getprop','ro.kernel.qemu').strip()=='1'
pkg='io.github.luckadev.blackwire.avdprobe.test'
cmd('shell','am','start','-W','-n',pkg+'/io.github.luckadev.blackwire.MainActivity')
for _ in range(8):
    time.sleep(.8)
    cmd('shell','uiautomator','dump','/sdcard/permission.xml')
    xml=ElementTree.fromstring(cmd('exec-out','cat','/sdcard/permission.xml'))
    cmd('shell','rm','-f','/sdcard/permission.xml')
    target=next((n for n in xml.iter('node') if n.get('package') in ('com.google.android.permissioncontroller','com.android.permissioncontroller') and n.get('resource-id','').endswith(':id/permission_allow_foreground_only_button')),None)
    if target is not None:
        x,y,r,b=map(int,re.findall(r'\d+',target.get('bounds')))
        cmd('shell','input','tap',str((x+r)//2),str((y+b)//2))
        break
else:
    raise SystemExit("No OS consent prompt")
for _ in range(18):
    time.sleep(.6)
    lines=cmd('logcat','-d','-v','raw','-s','BWMic:I').splitlines()
    if 'Complete' in lines:
        break
active=False
for s in lines:
    if re.fullmatch(r'System mute (true|false)|Input [17] samples \d+ rms [0-9.eE+-]+|Probe error \w+',s):
        print(s)
        if s.startswith('Input ') and float(s.split()[-1])>.001:
            active=True
assert active,"No signal from the Android audio system"

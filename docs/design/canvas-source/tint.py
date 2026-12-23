import re
s=open('kit.py',encoding='utf-8').read()
i=s.index("def i3(n, s=40, x=''):"); j=s.index("\n",i)
s=s[:i]+'''BLUE_, PEACH, LAV, ROSE, MINT, AQUA_, BUTTER, GREY_, SAND = '#EAF3FC', '#FFF1E5', '#F2EDFB', '#FDEDED', '#E8F6EE', '#E6F5F5', '#FFF6DC', '#EEF2F6', '#F8F2E6'
TINT = dict(doctors=BLUE_, medicines=PEACH, lab=LAV, ambulance=ROSE, video=MINT, homevisit=AQUA_, locker=BUTTER, helpdesk=GREY_, heart=ROSE, tooth=BLUE_, cream=AQUA_, bone=SAND, eye=BLUE_, babybottle=BUTTER, inhaler=MINT, brain=ROSE, thermometer=MINT, syringe=BLUE_, bandage=PEACH, clipboard=AQUA_, drop=ROSE, shield=AQUA_, package=SAND, xray=GREY_, monitor=LAV)
EDGE = 'box-sizing: border-box; border: 1px solid rgba(16,36,42,.06); '
def img3(n, s, x=''): return f'<img src="@td-{TD.get(n, n)}@" alt="" style="width: {s}px; height: {s}px; object-fit: contain; flex: none; display: block; {x}">'
def i3(n, s=40, x='', box=True):
    """3D image in a small pale box. box=False for map markers."""
    if not box: return img3(n, s, x)
    o = s + 4
    return f'<span style="width: {o}px; height: {o}px; border-radius: {max(10, int(o * .24))}px; background: {TINT[TD.get(n, n)]}; {EDGE}display: flex; align-items: center; justify-content: center; flex: none; {x}">{img3(n, int(o * .82))}</span>'
def tile(n, s=56, h=None):
    """3D image in a pale box as wide as its grid cell."""
    return f'<span style="height: {h or s + 16}px; border-radius: 14px; background: {TINT[TD.get(n, n)]}; {EDGE}display: flex; align-items: center; justify-content: center">{img3(n, s)}</span>\''''[:-1]+s[j:]
open('kit.py','w',encoding='utf-8').write(s)
n=0
for f in 'user1 user2 work ua ub pa ri'.split():
    t=open(f+'.py',encoding='utf-8').read()
    t,k=re.subn(r'f\'<span style="display: flex; justify-content: center">\{i3\(i, (\d+)\)\}</span>\'',lambda m:f'tile(i, {min(54,int(m[1]))})',t); n+=k
    # inside another f-string
    t,k=re.subn(r'<span style="display: flex; justify-content: center">\{i3\(i, (\d+)\)\}</span>',lambda m:'{tile(i, %d)}'%min(54,int(m[1])),t); n+=k
    t=re.sub(r'i3\("ambulance", (\d+)\)\}</(div|span)>',r'i3("ambulance", \1, box=False)}</\2>',t)
    if f=='user1':
        a='<span style="position: relative; display: flex; align-items: center; justify-content: center; height: 64px">{i3(i, 64)}'; assert a in t
        t=t.replace(a,'<span style="position: relative; display: block">{tile(i, 58, 72)}').replace('top: 0; right: -2px;','top: -6px; right: -4px;')
    if f=='user2': t=t.replace("i3('ambulance', 58, 'margin: -7px 2px')","i3('ambulance', 58, 'height: 46px')").replace("i3('hospital', 48, 'margin: -3px 7px')","i3('hospital', 58, 'height: 46px')")
    if f=='work': t=t.replace("3D images sit directly on white, with no box","Each 3D image sits in its own pale box").replace("{i3(i, 72)}","{i3(i, 68)}")
    open(f+'.py','w',encoding='utf-8').write(t)
print('grid tiles',n)

"""comp.py light|dark : TM on every version, name and tagline on the preview, then mp4 files."""
import sys,glob,os,subprocess
from concurrent.futures import ThreadPoolExecutor
from PIL import Image,ImageDraw,ImageFont
k=sys.argv[1];dark=k=='dark';src=sys.argv[2] if len(sys.argv)>2 else f'final_{k}';LAST=97;END=102
W,H=Image.open(f'{src}/{LAST:03d}.png').size;U=W/720
cl=lambda v:max(0,min(1,v));out=lambda t:1-(1-t)**4
def font(z,w):
    f=ImageFont.truetype('Inter.ttf',int(z*U*4)//4);f.set_variation_by_axes([min(32,max(14,z)),w]);return f
A='Happy Health 24';TR=-1.6*U
INK,ACC,SUB=((255,255,255),(255,82,87),(190,210,214)) if dark else ((16,36,42),(226,8,16),(86,108,114))
PX=1558/2*U/ (22*18/100)                       # screen pixels per scene unit at the logo
S=1.16/215*PX;LX,LY=W/2,H/2-.56*PX
def tm(im,a):
    q=4;r=28*S;L=Image.new('RGBA',(int(r*2*q)+8*q,)*2,(0,0,0,0));d=ImageDraw.Draw(L);c=L.size[0]/2;col=ACC if dark else (236,10,16)
    d.ellipse((c-r*q,c-r*q,c+r*q,c+r*q),outline=(*col,int(255*a)),width=round(2*S*q));f=ImageFont.truetype('Inter.ttf',int(25*S*q));f.set_variation_by_axes([14,560])
    d.text((c,c),'TM',font=f,fill=(*col,int(255*a)),anchor='mm');L=L.resize((L.size[0]//q,)*2,Image.LANCZOS)
    im.alpha_composite(L,(round(LX+(435.5-256)*S-L.size[0]/2),round(LY-(256-158.5)*S-L.size[1]/2)))
def job(f):
    F1,F2=font(66,650),font(26,450);n=min(f,LAST);im=Image.open(f'{src}/{n:03d}.png').convert('RGBA')
    a=cl((f-84)/12)
    if a>0: tm(im,a)
    im.convert('RGB').save(f'plain_{k}/{f:03d}.png')
    tot=F1.getlength(A)+TR*(len(A)-1);X0=(W-tot)/2;Y=H*.645
    for i,c in enumerate(A):
        t=out(cl((f-(56+i*1.05))/22))
        if t<=0 or c==' ': continue
        x=X0+(F1.getlength(A[:i+1])-F1.getlength(A[i])+TR*i if i else 0)
        L=Image.new('RGBA',(W,int(140*U)),(0,0,0,0));ImageDraw.Draw(L).text((x,100*U+26*U*(1-t)),c,font=F1,fill=(*(ACC if i>12 else INK),int(255*t)),anchor='ls');im.alpha_composite(L,(0,int(Y-100*U)))
    t=out(cl((f-76)/24))
    if t>0:
        L=Image.new('RGBA',(W,int(60*U)),(0,0,0,0));ImageDraw.Draw(L).text((W/2,30*U),'Care for your whole family',font=F2,fill=(*SUB,int(255*t)),anchor='mm');im.alpha_composite(L,(0,int(Y+20*U)))
    im.convert('RGB').save(f'named_{k}/{f:03d}.png')
for d in('plain','named'): os.makedirs(f'{d}_{k}',exist_ok=True)
fs=[f for f in range(1,END+1) if os.path.exists(f'{src}/{min(f,LAST):03d}.png')]
with ThreadPoolExecutor(6) as p: list(p.map(job,fs))
if len(fs)==END:
    for d,o in(('plain',f'splash-{k}-no-text.mp4'),('named',f'splash-{k}.mp4')):
        subprocess.run(['ffmpeg','-y','-v','error','-framerate','30','-i',f'{d}_{k}/%03d.png','-vf','tpad=stop_mode=clone:stop_duration=0.6,scale=out_color_matrix=bt709:out_range=tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-color_range','tv','-c:v','libx264','-pix_fmt','yuv420p','-crf','17','-preset','medium','-movflags','+faststart',o],check=True)
print(len(fs))

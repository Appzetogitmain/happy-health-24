"""Name and tagline over the ribbon frames. comp2.py SRC DST [notext]"""
import sys,glob,os
from PIL import Image,ImageDraw,ImageFont
src,dst=sys.argv[1:3]; dark=len(sys.argv)>3 and sys.argv[3]=='dark'; os.makedirs(dst,exist_ok=True)
fs=sorted(glob.glob(src+'/*.png'));W,H=Image.open(fs[0]).size;U=W/720
cl=lambda v:max(0,min(1,v));out=lambda t:1-(1-t)**4
def font(z,w):
    f=ImageFont.truetype('Inter.ttf',int(z*U*4)//4);f.set_variation_by_axes([min(32,max(14,z)),w]);return f
F1,F2=font(66,650),font(26,450); A='Happy Health 24'; TR=-1.6*U
INK,TEAL,SUB=((255,255,255),(124,226,220),(190,224,227)) if dark else ((16,36,42),(11,118,130),(86,108,114))
wd=[F1.getlength(c)+TR for c in A]; pr=[0]
for i in range(1,len(A)): pr.append(F1.getlength(A[:i+1])-F1.getlength(A[i])+TR*i)
tot=F1.getlength(A)+TR*(len(A)-1); X0=(W-tot)/2; Y=H*.645
for p in fs:
    f=int(os.path.basename(p)[:3]); im=Image.open(p).convert('RGBA')
    for i,c in enumerate(A):
        t=out(cl((f-(50+i*1.05))/22))
        if t<=0 or c==' ': continue
        L=Image.new('RGBA',(W,H),(0,0,0,0)); ImageDraw.Draw(L).text((X0+pr[i],Y+26*U*(1-t)),c,font=F1,fill=(*(TEAL if i>12 else INK),int(255*t)),anchor='ls'); im.alpha_composite(L)
    t=out(cl((f-70)/24))
    if t>0:
        L=Image.new('RGBA',(W,H),(0,0,0,0)); ImageDraw.Draw(L).text((W/2,Y+50*U),'Care for your whole family',font=F2,fill=(*SUB,int(255*t)),anchor='mm'); im.alpha_composite(L)
    im.convert('RGB').save(f'{dst}/{f:03d}.png')

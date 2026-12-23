"""Trim, add a small soft ground shadow, centre on a square transparent image."""
from PIL import Image,ImageDraw,ImageFilter
import sys,glob,os
src,dst,size=sys.argv[1],sys.argv[2],int(sys.argv[3]); os.makedirs(dst,exist_ok=True)
for f in glob.glob(src+'/*.png'):
    a=Image.open(f).convert('RGBA'); a=a.crop(a.getchannel('A').point(lambda v:255 if v>40 else 0).getbbox())
    S=size*2; k=S*.88/max(a.size); a=a.resize((int(a.width*k),int(a.height*k)),Image.LANCZOS)
    c=Image.new('RGBA',(S,S),(0,0,0,0)); x=(S-a.width)//2; y=int(S*.955)-a.height if a.height>S*.6 else (S-a.height)//2+int(S*.05)
    y=min(y,int(S*.955)-a.height); sh=Image.new('L',(S,S),0); b=y+a.height; w=a.width*.40
    ImageDraw.Draw(sh).ellipse((S/2-w,b-S*.045,S/2+w,b+S*.028),fill=95); sh=sh.filter(ImageFilter.GaussianBlur(S*.02))
    c=Image.merge('RGBA',[Image.new('L',(S,S),v) for v in (16,44,52)]+[sh]); c.alpha_composite(a,(x,y))
    c.resize((size,size),Image.LANCZOS).save(f'{dst}/{os.path.basename(f)}',optimize=True)

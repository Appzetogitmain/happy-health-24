from PIL import Image,ImageDraw
import glob,os
def mk(fs,out,c,s):
    r=-(-len(fs)//c);im=Image.new('RGB',(c*s,r*(s+16)),'white');d=ImageDraw.Draw(im)
    for i,f in enumerate(fs):
        a=Image.open(f);sz=a.size;a=a.convert('RGBA');a.thumbnail((s-6,s-6));x,y=i%c*s,i//c*(s+16);im.paste(a,(x,y),a);d.text((x,y+s),os.path.basename(f)[:20]+(f' {sz[0]}x{sz[1]}' if s>150 else ''),fill='black')
    im.save(out)
mk(sorted(glob.glob('ic/*.png')),'ic.png',12,100);mk(sorted(glob.glob('ph/*')),'ph.png',7,190)

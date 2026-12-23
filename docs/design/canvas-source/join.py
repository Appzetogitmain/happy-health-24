from PIL import Image
import sys
out,*fs=sys.argv[1:]
a=[Image.open(f+'.png').convert('RGB') for f in fs];c=Image.new('RGB',(max(x.width for x in a),sum(x.height for x in a)),'#777');y=0
for x in a:c.paste(x,(0,y));y+=x.height
k=min(1,2000/c.width);c.resize((int(c.width*k),int(c.height*k)),Image.LANCZOS).save(out+'.png')

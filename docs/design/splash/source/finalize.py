"""finalize.py light|dark : extend, add text, encode mp4 (with and without text) and webp"""
import sys,shutil,subprocess,glob,os
from concurrent.futures import ThreadPoolExecutor
k=sys.argv[1];src=f'final_{k}';ext=f'ext_{k}';os.makedirs(ext,exist_ok=True)
for f in range(1,99): shutil.copy(f'{src}/{min(f,92):03d}.png',f'{ext}/{f:03d}.png')
parts=[]
for j in range(4):
    d=f'{ext}_{j}';os.makedirs(d,exist_ok=True)
    for f in range(1+j,99,4): shutil.copy(f'{ext}/{f:03d}.png',d)
    parts.append(subprocess.Popen([sys.executable,'comp2.py',d,f'done_{k}']+(['dark'] if k=='dark' else [])))
for p in parts: p.wait()
enc=lambda d,o:subprocess.Popen(['ffmpeg','-y','-v','error','-framerate','30','-i',f'{d}/%03d.png','-vf','tpad=stop_mode=clone:stop_duration=0.7','-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-preset','medium','-movflags','+faststart',o])
e=[enc(f'done_{k}',f'ribbon-{k}.mp4'),enc(ext,f'ribbon-{k}-no-text.mp4')]
from PIL import Image
a=[Image.open(f).convert('RGB').resize((540,1168),Image.LANCZOS) for f in sorted(glob.glob(f'done_{k}/*.png'))];d=[33]*len(a);d[-1]=2600
a[0].save(f'ribbon-{k}.webp',save_all=True,append_images=a[1:],duration=d,loop=0,quality=86,method=3);a[-1].save(f'ribbon-{k}-end.jpg',quality=92)
for p in e: p.wait()

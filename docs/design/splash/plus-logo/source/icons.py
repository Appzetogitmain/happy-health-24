"""Every flat version of the logo, from paths.json (the traced client logo)."""
import json
P=json.load(open('paths.json'));RED='#FB0A11'
def mark(red=RED,white='#FFFFFF'): return f'<path d="{P["plus"]}" fill="{red}"/><path d="{P["heart"]}" fill="{white}"/><path d="{P["hand"]}" fill="{red}"/>'
def fit(k,b=None): t=256*(1-k); return f'<g transform="translate({t:.2f} {t:.2f}) scale({k})">{b or mark()}</g>'
svg=lambda b:f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="1024" height="1024">{b}</svg>'
bg=lambda r:f'<rect width="512" height="512" rx="{r}" fill="#FFFFFF"/>'
# reversed look: white plus, red heart, on red
rev=mark('#FFFFFF',RED)
F={'logo-mark':svg(mark()),'app-icon':svg(bg(0)+fit(.90)),'logo-tile':svg(bg(116)+fit(.90)),'android-foreground':svg(fit(.60)),
 'round':svg('<circle cx="256" cy="256" r="256" fill="#FFFFFF"/>'+fit(.80)),'alt-red':svg(f'<rect width="512" height="512" fill="{RED}"/>'+fit(.90,rev))}
for k,v in F.items(): open(f'icons/{k}.svg','w').write(v)
A={k:open(f'icons/{k}.svg').read() for k in F}
box=lambda k,z,r:f'<div style="width:{z}px;height:{z}px;border-radius:{r};overflow:hidden;box-shadow:0 1px 4px #0004">'+A[k].replace('width="1024" height="1024"',f'width="{z}" height="{z}"')+'</div>'
row=lambda c,b:f'<div style="background:{c};padding:28px;display:flex;gap:28px;align-items:center">{b}</div>'
r=''.join
b=r(box('app-icon',z,f'{z*.24}px') for z in(160,96,64,48,32))+r(box('app-icon',z,'50%') for z in(96,48))
open('icons.html','w').write('<body style="margin:0">'+row('#DDE5E8',b)+row('#10191C',b)+row('#DDE5E8',r(box('alt-red',z,f'{z*.24}px') for z in(160,96,64,48,32))))

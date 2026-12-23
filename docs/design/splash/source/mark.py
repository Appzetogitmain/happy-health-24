"""Vector ribbon heart from the splash curve."""
import math, os, subprocess, re
HT=[(-.36,-1.16),(-.10,-.95),(.24,-.67),(.66,-.27),(.99,.17),(1.06,.60),(.84,.93),(.50,.97),(.20,.74),(.015,.45)]
P=[(2*HT[0][0]-HT[1][0],2*HT[0][1]-HT[1][1])]+HT+[(2*HT[-1][0]-HT[-2][0],2*HT[-1][1]-HT[-2][1])]
C=[]
for i in range(1,len(P)-2):
    a,b,c,d=P[i-1:i+3]
    for k in range(12):
        t=k/12;C.append(tuple(.5*(2*b[q]+(c[q]-a[q])*t+(2*a[q]-5*b[q]+4*c[q]-d[q])*t*t+(3*b[q]-3*c[q]+d[q]-a[q])*t**3) for q in(0,1)))
C.append(HT[-1]);n=len(C);L=[];R=[]
for i,(x,y) in enumerate(C):
    a,b=C[max(0,i-1)],C[min(n-1,i+1)];dx,dy=b[0]-a[0],b[1]-a[1];l=math.hypot(dx,dy);g=i/(n-1);w=.245*(1-.34*max(0,(g-.6)/.4)**1.6)
    L.append((x-dy/l*w,y+dx/l*w));R.append((x+dy/l*w,y-dx/l*w))
def path(sx,S,cx,cy):
    q=[(cx+sx*x*S,cy-(y+.06)*S) for x,y in L+R[::-1]];return 'M'+'L'.join(f'{x:.2f} {y:.2f}' for x,y in q)+'z'
def cut(S,cx,cy,g):   # thin gap so the front ribbon reads as being on top
    return f'<path d="{path(1,S,cx,cy)}" fill="none" stroke="{g}" stroke-width="{S*.085:.2f}" stroke-linejoin="round"/>'
def mark(S,cx,cy,back,front,gap): return f'<path d="{path(-1,S,cx,cy)}" fill="{back}"/>'+cut(S,cx,cy,gap)+f'<path d="{path(1,S,cx,cy)}" fill="{front}"/>'
def svg(body,w=48,h=48): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w*10}" height="{h*10}">{body}</svg>'
TILE='#0B6B78'
if __name__=='__main__':
    icon=lambda r:f'<rect width="48" height="48" rx="{r}" fill="{TILE}"/>'+mark(13.6,24,24,'#FFFFFF','#86E3DC',TILE)
    F={'app-icon':svg(icon(0)),'logo-tile':svg(icon(11)),'logo-mark':svg(mark(17,24,24,'#22AFA9','#075864','#FFFFFF')),'logo-mark-on-dark':svg(mark(17,24,24,'#FFFFFF','#5FD6CF','#084C57')),'logo-one-colour':svg(mark(17,24,24,'#10242A','#10242A','#FFFFFF')),'android-foreground':svg(mark(10.2,24,24,'#FFFFFF','#86E3DC',TILE))}
    for k,v in F.items(): open(f'logo/{k}.svg','w').write(v)
    h='<body style="margin:0;background:#fff;font-family:sans-serif">'
    row=lambda bg,k,zs:f'<div style="background:{bg};padding:18px;display:flex;gap:24px;align-items:center">'+''.join(f'<img src="logo/{k}.svg" width="{z}" height="{z}">' for z in zs)+'</div>'
    open('logo.html','w').write(h+row('#fff','logo-tile',(180,88,48,36,24))+row('#084C57','logo-tile',(180,88,48,36,24))+row('#fff','logo-mark',(180,88,48,24))+row('#084C57','logo-mark-on-dark',(180,88,48,24))+row('#fff','logo-one-colour',(88,24)))

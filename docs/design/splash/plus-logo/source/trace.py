"""Trace the client's logo: exact plus, plus smooth outlines for the white heart and the hand."""
import sys;sys.path.insert(0,'pylib')
import cv2,numpy as np,json
from potrace import Bitmap
im=cv2.imread('client-logo.png').astype(float)
red=np.clip((255-im[:,:,1])/245,0,1)
U=8;big=cv2.GaussianBlur(cv2.resize(red,None,fx=U,fy=U,interpolation=cv2.INTER_CUBIC),(0,0),3)
yy,xx=np.mgrid[0:512*U,0:512*U]/U
xx=xx+.5/U-0;yy=yy+.5/U
CX=CY=256;H=215;A=68
def cap(u,v): return np.hypot(np.maximum(abs(u)-(H-A),0),v)<=A
def cross(g=0): return (np.hypot(np.maximum(abs(xx-CX)-(H-A),0),yy-CY)<=A+g)|(np.hypot(np.maximum(abs(yy-CY)-(H-A),0),xx-CX)<=A+g)
m=(big>.5).astype(np.uint8);n,l,st,c=cv2.connectedComponentsWithStats(m)
idx=lambda x,y:l[int(y*U),int(x*U)]
main=l==idx(100,256);hand=l==idx(260,310)
d=(cross()!=main);print('px that differ outside the heart box',d[:, :160*U].sum()/U/U,d[:,345*U:].sum()/U/U,d[:185*U].sum()/U/U)
inl=cross(2)&~main
# keep only the real white shape, not 1px slivers on the rim
inl=cv2.morphologyEx(inl.astype(np.uint8),cv2.MORPH_OPEN,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(U*2+1,)*2))
n2,l2,st2,_=cv2.connectedComponentsWithStats(inl);k=1+np.argmax(st2[1:,4]);inl=l2==k
inl=inl|hand
def trace(b,flip=False):
    b=b.astype(np.uint8);ys,xs=np.where(b)
    o=[]
    for cv in Bitmap(b.astype(bool)).trace(turdsize=200,alphamax=1.15,opttolerance=1.2):
        s=[('M',cv.start_point)]
        for g in cv.segments: s.append(('L',g.c,g.end_point) if g.is_corner else ('C',g.c1,g.c2,g.end_point))
        o.append(s)
    return o
f=lambda p:(p.x/U,p.y/U)
out={}
for nm,b in(('heart',inl),('hand',hand)):
    t=trace(b);print(nm,len(t),[len(s) for s in t])
    out[nm]=[[ [q[0]]+[f(p) for p in q[1:]] for q in s] for s in t[1:]]
for s in out['heart']:            # stay inside the plus
    for q in s: q[1:]=[(184.4 if y>322.5 and x<189 and y<414 else x,y) for x,y in q[1:]]
json.dump(out,open('logo.json','w'))
def dstr(ss): return ''.join(q[0]+' '.join(f'{x:.2f} {y:.2f}' for x,y in q[1:])+(' ' if q[0]=='M' else '') if q[0]!='L' else 'L'+' L'.join(f'{x:.2f} {y:.2f}' for x,y in q[1:]) for s in ss for q in s)+'z'
P=dict(heart=dstr(out['heart']),hand=dstr(out['hand']),
 plus='M188 109a68 68 0 0 1 136 0v79h79a68 68 0 0 1 0 136h-79v79a68 68 0 0 1-136 0v-79h-79a68 68 0 0 1 0-136h79z')
json.dump(P,open('paths.json','w'),indent=1)

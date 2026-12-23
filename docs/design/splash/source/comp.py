"""Put rendered frames on the brand background with glow, pulse rings and the name. comp.py SRC DST"""
import sys, glob, os, math
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops
import numpy as np
src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True)
fs = sorted(glob.glob(src + '/*.png')); W, H = Image.open(fs[0]).size; U = W / 720
CY = H * (.5 - .95 / 8.47)                      # heart centre on screen
y, x = np.mgrid[0:H, 0:W]; d = np.sqrt(((x - W / 2) / (W * .95)) ** 2 + ((y - CY) / (H * .52)) ** 2).clip(0, 1)[..., None]
A, B = np.array([14, 122, 136.]), np.array([5, 52, 61.])
BG = Image.fromarray((A + (B - A) * (d ** .85) + np.random.default_rng(1).normal(0, .8, (H, W, 1))).clip(0, 255).astype('uint8'))
DARK = Image.new('RGB', (W, H), (4, 40, 47))
cl = lambda v: max(0, min(1, v)); pr = lambda f, a, b: cl((f - a) / (b - a)); out = lambda t: 1 - (1 - t) ** 3
def font(z, w):
    f = ImageFont.truetype('Inter.ttf', int(z * U)); ax = f.get_variation_axes(); f.set_variation_by_axes([w if 'eight' in str(a.get('name')) else min(a['maximum'], max(a['minimum'], z)) for a in ax]); return f
F1, F2 = font(62, 800), font(27, 500)
def text(im, s, f, cy, a, dy, track=0):
    if a <= 0: return
    L = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(L).text((W / 2, cy + dy * U), s, font=f, fill=(255, 255, 255, int(255 * a)) if f is F1 else (205, 236, 239, int(255 * a)), anchor='mm'); im.alpha_composite(L)
for p in fs:
    f = int(os.path.basename(p)[:3]); fg = Image.open(p).convert('RGBA')
    im = Image.blend(DARK, BG, out(pr(f, 20, 56))).convert('RGBA')
    for c, n in ((45, 22), (87, 20), (93, 20)):                        # pulse rings
        t = pr(f, c, c + n)
        if 0 < t < 1:
            S = 2; r = (150 + 420 * out(t)) * U; L = Image.new('L', (W, H), 0); ImageDraw.Draw(L).ellipse((W / 2 - r, CY - r, W / 2 + r, CY + r), outline=int(120 * (1 - t) ** 1.4), width=max(2, int(7 * U * (1 - t) + 1)))
            im.paste(Image.new('RGBA', (W, H), (150, 240, 238, 255)), (0, 0), L.filter(ImageFilter.GaussianBlur(1.2 * U)))
    g = 1 - pr(f, 46, 58)
    if g > 0:                                                         # glow of the line
        al = fg.getchannel('A'); gl = Image.merge('RGB', [al.point(lambda v, k=k: int(v * k * g)) for k in (.25, .82, .80)])
        base = im.convert('RGB')
        for r, w in ((7, .9), (24, .9)): base = ImageChops.add(base, gl.filter(ImageFilter.GaussianBlur(r * U)).point(lambda v, w=w: int(v * w)))
        im = base.convert('RGBA')
    else:                                                             # soft shadow under everything
        al = fg.getchannel('A').filter(ImageFilter.GaussianBlur(16 * U)).point(lambda v: int(v * .30)); sh = Image.new('RGBA', (W, H), (2, 26, 31, 255)); L = Image.new('L', (W, H), 0); L.paste(al, (0, int(20 * U))); im.paste(sh, (0, 0), L)
    im.alpha_composite(fg)
    t1, t2 = pr(f, 68, 82), pr(f, 75, 90); Y = H * .735
    text(im, 'Happy Health 24', F1, Y, out(t1), 34 * (1 - out(t1))); text(im, 'One heartbeat, every care', F2, Y + 62 * U, out(t2), 24 * (1 - out(t2)))
    im.convert('RGB').save(f'{dst}/{f:03d}.png')
print(len(fs), W, H)

"""Happy Health 24 animated splash. blender --background --python splash.py -- OUT PHOTO WIDTH SPP f1,f2,.. | a-b[:step]"""
import bpy, math, sys, os, time
from mathutils import Vector, Matrix, Euler
AR = sys.argv[sys.argv.index('--') + 1:]
OUT, WID, SPP, FR = AR[0], int(AR[2]), int(AR[3]), AR[4]
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, 'icons.py'), encoding='utf-8').read().split('for n in ONLY:')[0]
sys.argv = ['x', '--', OUT, AR[1], '100', str(SPP), 'none']
__file__ = os.path.join(here, 'icons.py'); exec(src)

s = reset(); MC.clear()
s.render.resolution_x = WID; s.render.resolution_y = int(WID * 1558 / 720 / 2) * 2
s.render.use_persistent_data = True
W_ = next(n for n in s.world.node_tree.nodes if n.type == 'BACKGROUND'); W_.inputs[1].default_value = .42
HZ = .95; K = .86                                  # heart height on screen, heart scale

# --- service models, each baked to one mesh under an empty
def grab(fn):
    old = set(s.objects); cam = FN[fn](); new = [o for o in s.objects if o not in old]
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    for o in s.objects: o.select_set(False)
    ms = [o for o in new if o.type in ('MESH', 'CURVE')]; pts = []
    baked = []
    for o in ms:
        ev = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg); me.transform(ev.matrix_world)
        b = bpy.data.objects.new('b', me); s.collection.objects.link(b); baked.append(b); pts += [v.co.copy() for v in me.vertices]
    for o in new: bpy.data.objects.remove(o)
    lo = Vector([min(p[i] for p in pts) for i in range(3)]); hi = Vector([max(p[i] for p in pts) for i in range(3)]); c = (lo + hi) / 2; r = max((p - c).length for p in pts)
    root = bpy.data.objects.new(fn, None); s.collection.objects.link(root)
    cx, cy, cz = cam; turn = -math.pi / 2 - math.atan2(cy, cx); el = math.atan2(cz - c.z, math.hypot(cx, cy))
    base = Euler((el * .9, 0, 0)).to_matrix().to_4x4() @ Matrix.Rotation(turn, 4, 'Z') @ Matrix.Scale(1 / r, 4) @ Matrix.Translation(-c)
    for b in baked: b.data.transform(base); b.parent = root
    return root
ITEMS = [(grab(n), z) for n, z in (('doctors', .58), ('medicines', .55), ('ambulance', .56), ('lab', .54), ('homevisit', .57), ('video', .56))]

# --- heart and cross
hp = lambda a: (16 * math.sin(a) ** 3 / 15, (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) / 15)
heart = bpy.data.objects.new('heart', None); s.collection.objects.link(heart); heart.location = (0, 0, HZ)
def puffy(depth, m, n=160, rings=34):
    """Soft inflated heart: outlines shrink towards the middle while the surface rises."""
    import bmesh
    me = bpy.data.meshes.new('ph'); bm = bmesh.new(); pts = [hp(2 * math.pi * i / n) for i in range(n)]; cz = .08
    def ring(t, sg):
        k = math.cos(t * math.pi / 2); y = sg * depth * math.sin(t * math.pi / 2) ** .82
        sm = t * .75                                   # blend to an ellipse so the crease fades out
        out_ = []
        for q, (x, z) in enumerate(pts):
            a = 2 * math.pi * q / n; ex_, ez_ = .95 * math.sin(a), .80 * math.cos(a)
            out_.append(bm.verts.new((((1 - sm) * x + sm * ex_) * k, y, cz + ((1 - sm) * (z - cz) + sm * ez_) * k)))
        return out_
    rim = ring(0, 1)
    for sg in (-1, 1):
        prev = rim
        for g in range(1, rings):
            cur = ring(g / rings, sg)
            for q in range(n): bm.faces.new((prev[q], prev[(q + 1) % n], cur[(q + 1) % n], cur[q]))
            prev = cur
        c = bm.verts.new((0, sg * depth, cz))
        for q in range(n): bm.faces.new((prev[q], prev[(q + 1) % n], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    ob = add(me, m, par=heart); sm_ = ob.modifiers.new('s', 'SMOOTH'); sm_.iterations = 3; sm_.factor = .4; return ob
h = puffy(.62, mat('#F4FAFB', .16, coat=1))
crs = bpy.data.objects.new('cr', None); s.collection.objects.link(crs); crs.parent = heart; crs.location = (0, -.60, .06)
a_, b_ = .17, .46
o = prism([(-a_, b_), (a_, b_), (a_, a_), (b_, a_), (b_, -a_), (a_, -a_), (a_, -b_), (-a_, -b_), (-a_, -a_), (-b_, -a_), (-b_, a_), (-a_, a_)], .22, mat('#07909E', .18, coat=1), bevel=.05, par=crs)

# --- one line: flat, heartbeat, then the heart outline
k2 = K * 1.05; P_ = []
def seg(pts, n=14):
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        for i in range(n): P_.append((x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n))
by = -.12
seg([(-2.9, by), (-1.15, by), (-.98, by + .13), (-.82, by), (-.62, by), (-.46, by - .3), (-.2, by + 1.12), (.06, by - .72), (.22, by + .16), (.34, by), (.52, by)])
ex, ez = hp(math.pi / 2); ex *= k2; ez *= k2
for i in range(24):                                 # bend up into the right side of the heart
    t = i / 24; x = (1 - t) ** 2 * .52 + 2 * t * (1 - t) * ex + t * t * ex; z = (1 - t) ** 2 * by + 2 * t * (1 - t) * by + t * t * ez; P_.append((x, z))
join = len(P_)
for i in range(241): x, z = hp(math.pi / 2 - 2 * math.pi * i / 240); P_.append((x * k2, z * k2))
L = [0]
for p, q in zip(P_, P_[1:]): L.append(L[-1] + math.hypot(q[0] - p[0], q[1] - p[1]))
TOT = L[-1]; S0 = L[join] / TOT
def at(u):
    d = max(0, min(1, u)) * TOT; i = next((j for j in range(1, len(L)) if L[j] >= d), len(L) - 1); f = (d - L[i - 1]) / max(1e-6, L[i] - L[i - 1])
    return (P_[i - 1][0] + (P_[i][0] - P_[i - 1][0]) * f, P_[i - 1][1] + (P_[i][1] - P_[i - 1][1]) * f)
cu = bpy.data.curves.new('ln', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .034; cu.bevel_resolution = 6; cu.use_fill_caps = True
sp = cu.splines.new('POLY'); sp.points.add(len(P_) - 1)
for q, p in zip(sp.points, P_): q.co = (p[0], -.05, p[1] + HZ, 1)
cu.bevel_factor_mapping_start = cu.bevel_factor_mapping_end = 'SPLINE'
line = bpy.data.objects.new('line', cu); s.collection.objects.link(line); cu.materials.append(mat('#9FF3EE', .3, emit=2.2))
dot = lathe([(math.sin(R(a)), math.cos(R(a))) for a in range(0, 181, 10)], mat('#FFFFFF', .3, emit=5), n=32)

# --- lights, camera
def aim(o, t): o.rotation_euler = (t - o.location).to_track_quat('-Z', 'Y').to_euler()
C = Vector((0, 0, HZ))
for pos, pw, sz, cl in (((-4, -6, 6), 390, 4, (1, .97, .93)), ((5, -4, 2), 90, 4, (.85, .97, 1)), ((2, 5, 5), 520, 3, (.7, 1, 1)), ((0, -9, -1), 40, 5, (1, 1, 1))):
    ld = bpy.data.lights.new('a', 'AREA'); ld.energy = pw; ld.size = sz; ld.color = cl; q = bpy.data.objects.new('a', ld); s.collection.objects.link(q); q.location = C + Vector(pos); aim(q, C)
cd = bpy.data.cameras.new('c'); cd.lens = 85; cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 36; co = bpy.data.objects.new('c', cd); s.collection.objects.link(co); co.location = (0, -20, 0); co.rotation_euler = (R(90), 0, 0); s.camera = co

# --- timing
cl = lambda x: max(0, min(1, x))
pr = lambda f, a, b: cl((f - a) / (b - a))
io = lambda t: t * t * (3 - 2 * t)
out = lambda t: 1 - (1 - t) ** 3
def back(t, k=1.9): return 1 + (k + 1) * (t - 1) ** 3 + k * (t - 1) ** 2 if t > 0 else 0
def beat(f, c): d = f - c; return math.exp(-d * .42) * math.sin(min(d, 7.5) * .42) if d > 0 else 0
def pose(f):
    hd = io(pr(f, 0, 42)) * .985 + .015 * pr(f, 38, 43); tl = S0 * io(pr(f, 17, 43))
    cu.bevel_factor_end = max(.0005, hd); cu.bevel_factor_start = min(tl, hd - .0004); fade = 1 - io(pr(f, 45, 53)); cu.bevel_depth = .034 * fade + 1e-4; line.hide_render = fade < .02
    x, z = at(hd); d = .075 * (1 - pr(f, 42, 46)) * cl(f / 3); dot.location = (x, -.09, z + HZ); dot.scale = (d, d, d); dot.hide_render = d < .002
    g = back(pr(f, 41, 56), 1.5); bt = 1 + .16 * beat(f, 86) + .09 * beat(f, 92.5)
    heart.hide_render = g <= .01; e = max(.001, g * K * bt); heart.scale = (e, e * (.25 + .75 * pr(f, 43, 56)), e); heart.rotation_euler = (0, 0, R(-34) * (1 - out(pr(f, 41, 64))))
    h.hide_render = o.hide_render = g <= .01
    c = back(pr(f, 49, 62), 2.1); crs.scale = [max(.001, c)] * 3; crs.rotation_euler = (0, R(-180) * (1 - out(pr(f, 49, 64))), 0)
    for i, (root, sz) in enumerate(ITEMS):
        a, b2 = 50 + i * 1.6, 82 + i * 1.0; p = pr(f, a, b2); q = out(p); fi = R(90 - 60 * i) + R(285) * (1 - q) ** 1.15
        rad = back(pr(f, a, b2 - 6), 1.1); tilt = R(90) * io(pr(f, a + 4, b2)); rx, rz = 1.40 * rad, 1.82 * rad
        u, v = rx * math.cos(fi), math.sin(fi)
        root.location = (u, -v * 1.75 * rad * math.cos(tilt) * -1 + 1.5 * (1 - pr(f, a, a + 13)), HZ - .02 + v * rz * math.sin(tilt) + .62 * math.cos(tilt) * math.sin(fi) * rad + .18 * math.cos(tilt) * math.cos(fi) + .035 * math.sin(f * .16 + i) * pr(f, b2, b2 + 8))
        z_ = sz * back(pr(f, a, a + 15), 1.2) * (1 + .03 * beat(f, 88)); root.scale = [max(.001, z_)] * 3; root.rotation_euler = (0, 0, R(-330) * (1 - q))
        for ch in root.children: ch.hide_render = z_ < .01
fr = []
for part in FR.split(','):
    if '-' in part: rg, *st = part.split(':'); a, b3 = map(int, rg.split('-')); fr += list(range(a, b3 + 1, int(st[0]) if st else 1))
    else: fr.append(int(part))
os.makedirs(OUT, exist_ok=True); t0 = time.time()
for f in fr:
    s.cycles.seed = 7; pose(f); s.render.filepath = os.path.join(OUT, f'{f:03d}.png'); bpy.ops.render.render(write_still=True)
print('DONE', len(fr), round(time.time() - t0, 1), flush=True)

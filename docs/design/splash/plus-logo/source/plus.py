"""Two red satin ribbons fly in and become the plus, white fills the heart, the hand opens.
blender -b --python plus.py -- OUT WIDTH SPP FRAMES light|dark"""
import bpy, math, sys, os, time, json, heapq
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]; OUT, WID, SPP, FR, TH = os.path.abspath(A[0]), int(A[1]), int(A[2]), A[3], A[4]
R = math.radians; HERE = os.path.dirname(os.path.abspath(__file__))
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
s.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for d in p.devices: d.use = d.type == 'OPTIX'
s.cycles.device = 'GPU'; s.cycles.samples = SPP; s.cycles.adaptive_threshold = .06; s.cycles.adaptive_min_samples = 6; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPTIX' if '--optix' in sys.argv else 'OPENIMAGEDENOISE'; s.cycles.denoising_use_gpu = True; s.render.use_persistent_data = True; s.cycles.max_bounces = 4; s.cycles.diffuse_bounces = 2; s.cycles.glossy_bounces = 2; s.cycles.caustics_reflective = False
s.render.resolution_x = WID; s.render.resolution_y = int(WID * 1558 / 720 / 2) * 2; s.render.resolution_percentage = 100
s.view_settings.view_transform = 'Standard'; s.render.image_settings.file_format = 'PNG'
def lin(h):
    h = h.lstrip('#'); o = []
    for i in (0, 2, 4): c = int(h[i:i + 2], 16) / 255; o.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return (*o, 1)
DARK = TH == 'dark'
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs[0].default_value = lin('#20343A') if DARK else (1, 1, 1, 1); bg.inputs[1].default_value = .35 if DARK else .40
def mat(nm, col, rough, coat, emit=0):
    m = bpy.data.materials.new(nm); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = lin(col); b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .12
    if emit: b.inputs['Emission Color'].default_value = lin(col); b.inputs['Emission Strength'].default_value = emit
    return m, nt, b
mw, _, bw = mat('wall', '#0D1B1F' if DARK else '#F6F9F9', .9, 0); bw.inputs['Specular IOR Level'].default_value = .1
me = bpy.data.meshes.new('wall'); me.from_pydata([(-20, .95, -20), (20, .95, -20), (20, .95, 20), (-20, .95, 20)], [], [(0, 1, 2, 3)]); wl = bpy.data.objects.new('wall', me); s.collection.objects.link(wl); me.materials.append(mw)

# logo pixels -> scene units. The plus is 430 px across, arms 136 px wide.
U = 1.16 / 215; X = lambda x: (x - 256) * U; Z = lambda y: (256 - y) * U
H, HW = 215 * U, 68 * U
rig = bpy.data.objects.new('rig', None); s.collection.objects.link(rig); CZ = .56; rig.location = (0, 0, CZ)
RED = '#F0060D'

# ---- ribbons: a long sweep from off screen that ends as one straight, round-ended bar
def spline(pts, n):
    P = [Vector(q) for q in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; o = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for k in range(n):
            t = k / n; o.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - 3 * c + d - a) * t ** 3))
    return o + [P[-2]]
def resample(P, n):
    L = [0]
    for a, b in zip(P, P[1:]): L.append(L[-1] + (b - a).length)
    o = []; j = 0
    for i in range(n):
        d = L[-1] * i / (n - 1)
        while j < len(L) - 2 and L[j + 1] < d: j += 1
        o.append(P[j].lerp(P[j + 1], (d - L[j]) / max(1e-9, L[j + 1] - L[j])))
    return o, L[-1]
N = 1400
def ribbon(name, lead, axis, y, cols, ph):
    bar = [(-H + 2 * H * i / 6, y, 0) if axis == 'x' else (0, y, -H + 2 * H * i / 6) for i in range(7)]
    p0, p1, p2 = [Vector(q) for q in lead]; p3 = Vector(bar[0])     # one smooth curve that meets the bar in line
    lead_ = [(1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3 for t in [i / 400 for i in range(400)]]
    full, LT = resample(lead_ + [p3, Vector(bar[-1])], N); FH = 2 * H / LT
    m, nt, b = mat(name, RED, .34, .30); b.inputs['Specular IOR Level'].default_value = .30; vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; nt.links.new(vc.outputs[0], b.inputs['Base Color'])
    M, K = 300, 17; me = bpy.data.meshes.new(name)
    me.from_pydata([(0, 0, 0)] * (M * K), [], [(i * K + j, i * K + j + 1, (i + 1) * K + j + 1, (i + 1) * K + j) for i in range(M - 1) for j in range(K - 1)]); me.materials.append(m)
    o = bpy.data.objects.new(name, me); s.collection.objects.link(o); o.parent = rig
    for q in me.polygons: q.use_smooth = True
    so = o.modifiers.new('t', 'SOLIDIFY'); so.thickness = .05; so.offset = 0
    at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); c0, c1 = [lin(c) for c in cols]
    # stations along the bar, packed closely in the round ends
    us = []; c = HW / (2 * H); E = 60
    for i in range(E): us.append(c * (1 - math.cos(math.pi / 2 * i / E)))
    for i in range(M - 2 * E): us.append(c + (1 - 2 * c) * i / (M - 2 * E - 1))
    for i in range(E - 1, -1, -1): us.append(1 - c * (1 - math.cos(math.pi / 2 * i / E)))
    for i, u in enumerate(us):
        for j in range(K): at.data[i * K + j].color = [c0[k] + (c1[k] - c0[k]) * u for k in range(4)]
    def upd(head, loose):
        b.inputs['Coat Weight'].default_value = .30 * (1 - loose) ** 2; b.inputs['Roughness'].default_value = .34 + .12 * loose
        """head: 0..1 along the path. loose: 1 = twisting in the air, 0 = flat."""
        so.thickness = .008 + .042 * (1 - loose); full_l = FH * (1 + .55 * loose); tail = head - full_l; co = []; LN = full_l * LT
        for u in us:
            f = max(0, min(1, tail + full_l * u)) * (N - 1); k = min(N - 2, int(f)); P = full[k].lerp(full[k + 1], f - k)
            a_, b_ = full[max(0, k - 4)], full[min(N - 1, k + 4)]; T = (b_ - a_).normalized()
            n = Vector((T.z, 0, -T.x)); n = n.normalized() if n.length > 1e-4 else Vector((1, 0, 0))
            th = loose * (R(64) * math.sin(u * 3.6 + head * 5 + ph) + R(10))
            W_ = n * math.cos(th) + Vector((0, 1, 0)) * math.sin(th); W_ = (W_ - T * W_.dot(T)).normalized(); up = W_.cross(T)
            if up.y > 0: up = -up                       # towards the camera
            e = min(u, 1 - u) * LN; rr = 1 - loose; hw = HW * (1 - .30 * loose) * ((1 - rr) + rr * math.sqrt(max(0, 1 - max(0, 1 - e / HW) ** 2))) + 1e-5
            for j in range(K):
                v = math.sin((j / (K - 1) * 2 - 1) * math.pi / 2); edge = 1 - (v * hw / HW) ** 2 - rr * max(0, 1 - e / HW) ** 2
                q = P + W_ * (v * hw) + up * ((.012 + .058 * (1 - loose) ** 2) * max(0, edge) ** .6); co += [q.x, q.y, q.z]
        me.vertices.foreach_set('co', co); me.update()
    return o, upd
S1 = [(-4.2, -3.2, -3.6), (-3.6, -2.0, -.9), (-2.5, .02, 0)]
S2 = [(3.4, -3.4, -5.0), (.9, -2.2, -4.2), (0, -.01, -2.7)]
r1, u1 = ribbon('across', S1, 'x', .02, ('#D4000A', '#F2040E'), 0); r2, u2 = ribbon('up', S2, 'z', -.01, ('#D4000A', '#F2040E'), 1.4)

# ---- white heart and red hand: solid shapes cut from the traced logo
LG = json.load(open(os.path.join(HERE, 'logo.json')))
def shape(name, m, y, depth, bev):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = depth; cu.bevel_depth = bev; cu.bevel_resolution = 4; cu.offset = -bev; pts_all = []
    for path in LG[name]:
        pts = []; cur = path[0][1]
        for q in path:
            if q[0] == 'M': pts.append(tuple(q[1])); cur = q[1]
            elif q[0] == 'L':
                for e in q[1:]: pts.append(tuple(e)); cur = e
            else:
                a, b, c, d = cur, *q[1:]
                for i in range(1, 7): t = i / 6; pts.append(tuple((1 - t) ** 3 * a[k] + 3 * (1 - t) ** 2 * t * b[k] + 3 * (1 - t) * t * t * c[k] + t ** 3 * d[k] for k in (0, 1)))
                cur = d
        o_ = []
        for q in pts:
            if not o_ or math.dist(o_[-1], q) > .35: o_.append(q)
        if math.dist(o_[0], o_[-1]) < .35: o_.pop()
        sp = cu.splines.new('POLY'); sp.points.add(len(o_) - 1); sp.use_cyclic_u = True; pts_all.append(o_)
        for a, q in zip(sp.points, o_): a.co = (X(q[0]), Z(q[1]), 0, 1)
    cu.materials.append(m); o = bpy.data.objects.new(name, cu); s.collection.objects.link(o); o.parent = rig; o.rotation_euler = (R(90), 0, 0); o.location = (0, y, 0)
    return o, pts_all[0]
def flood(m, nt, b, poly, start):
    """Reveal map: how far each spot is from `start`, walking inside the shape. White then flows in like liquid."""
    n = 256; x0, x1 = min(q[0] for q in poly) - 4, max(q[0] for q in poly) + 4; y0, y1 = min(q[1] for q in poly) - 4, max(q[1] for q in poly) + 4
    ins = [[False] * n for _ in range(n)]
    for r in range(n):
        y = y0 + (y1 - y0) * (r + .5) / n; xs = sorted(a[0] + (y - a[1]) / (b_[1] - a[1]) * (b_[0] - a[0]) for a, b_ in zip(poly, poly[1:] + poly[:1]) if (a[1] > y) != (b_[1] > y))
        for a, b_ in zip(xs[::2], xs[1::2]):
            for c in range(n):
                if a <= x0 + (x1 - x0) * (c + .5) / n <= b_: ins[r][c] = True
    sx, sy = (x1 - x0) / n, (y1 - y0) / n; INF = 1e9; D = [[INF] * n for _ in range(n)]
    r0, c0 = min(((r, c) for r in range(n) for c in range(n) if ins[r][c]), key=lambda q: (x0 + q[1] * sx - start[0]) ** 2 + (y0 + q[0] * sy - start[1]) ** 2); D[r0][c0] = 0; hq = [(0, r0, c0)]
    nb = [(i, j, math.hypot(i * sy, j * sx)) for i in range(-3, 4) for j in range(-3, 4) if math.gcd(i, j) == 1]
    while hq:
        d, r, c = heapq.heappop(hq)
        if d > D[r][c]: continue
        for i, j, l in nb:
            a, e = r + i, c + j
            if 0 <= a < n and 0 <= e < n and ins[a][e] and d + l < D[a][e]: D[a][e] = d + l; heapq.heappush(hq, (d + l, a, e))
    mx = max(v for r in D for v in r if v < INF)
    for _ in range(6):                                    # carry values past the edge so the rim follows
        N_ = [r[:] for r in D]
        for r in range(n):
            for c in range(n):
                if D[r][c] >= INF:
                    k = [D[a][e] for a in range(max(0, r - 1), min(n, r + 2)) for e in range(max(0, c - 1), min(n, c + 2)) if D[a][e] < INF]
                    if k: N_[r][c] = sum(k) / len(k)
        D = N_
    im = bpy.data.images.new('flood', n, n, float_buffer=True, is_data=True); px = []
    for r in range(n - 1, -1, -1):
        for v in D[r]: g = min(1, v / mx); px += [g, g, g, 1]
    im.pixels.foreach_set(px); im.pack()
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = im; ti.extension = 'EXTEND'; lt = nt.nodes.new('ShaderNodeMath'); lt.operation = 'LESS_THAN'
    mp.inputs['Scale'].default_value = (1 / ((x1 - x0) * U), 1 / ((y1 - y0) * U), 1); mp.inputs['Location'].default_value = (-X(x0) / ((x1 - x0) * U), -Z(y1) / ((y1 - y0) * U), 0)
    nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], ti.inputs[0]); nt.links.new(ti.outputs[0], lt.inputs[0]); nt.links.new(lt.outputs[0], b.inputs['Alpha']); return lt.inputs[1]
m1, n1, b1 = mat('white', '#FFFFFF', .35, .25, .12 if not DARK else .05); heart, hp = shape('heart', m1, -.075, .03, .010); f1 = flood(m1, n1, b1, hp, (190, 410))
m2, n2, b2 = mat('hand', '#DC040D', .34, .30); b2.inputs['Specular IOR Level'].default_value = .30; hand, dp = shape('hand', m2, -.125, .018, .009); f2 = flood(m2, n2, b2, dp, (252, 328))
beat_rig = bpy.data.objects.new('beat', None); s.collection.objects.link(beat_rig); beat_rig.parent = rig
heart.parent = hand.parent = beat_rig

def aim(o, t): o.rotation_euler = (t - o.location).to_track_quat('-Z', 'Y').to_euler()
C = Vector((0, 0, CZ))
def area(pos, pw, sz, col=(1, 1, 1)):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = pw; l.size = sz; l.shape = 'DISK'; l.color = col; o = bpy.data.objects.new('a', l); s.collection.objects.link(o); o.location = C + Vector(pos); aim(o, C); return o
key = area((-6.5, -11, 11), 2500 if DARK else 1500, 6.5); area((10, -10, 0), 860 if DARK else 640, 9); area((0, -12, -12), 320 if DARK else 560, 9); strip = area((0, -4.5, 0), 70, .7)
for o_ in s.objects:
    if o_.type == 'LIGHT' and o_ not in (key, strip): o_.visible_glossy = False
cd = bpy.data.cameras.new('c'); cd.lens = 100; cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 36; cam = bpy.data.objects.new('c', cd); s.collection.objects.link(cam); cam.location = (0, -22, 0); cam.rotation_euler = (R(90), 0, 0); s.camera = cam
cl = lambda x: max(0, min(1, x)); pr = lambda f, a, b: cl((f - a) / (b - a)); io = lambda t: t * t * t * (t * (6 * t - 15) + 10)
ease = lambda t: 1 - (1 - t) ** 3.4
beat = lambda f, c: math.exp(-(f - c) * .30) * math.sin((f - c) * .52) if f > c else 0
def pose(f):
    f += 5
    h1 = .02 + .98 * ease(pr(f, 0, 50)); h2 = .02 + .98 * ease(pr(f, 6, 56))
    u1(h1, 1 - io(pr(f, 6, 54))); u2(h2, 1 - io(pr(f, 12, 58)))
    q_ = R(-40) * (1 - io(pr(f, 8, 58))); g = 1 - io(pr(f, 26, 58)); r1.location.y = .16 * g; r2.location.y = -.30 * g; r1.rotation_euler = r2.rotation_euler = (0, q_, 0)     # an X that turns into the plus
    k = ease(pr(f, 18, 74)); z = 1 + .04 * (1 - k); rig.scale = (z, z, z); rig.rotation_euler = (0, 0, R(-18) * (1 - k))
    g = io(pr(f, 53, 80)) ** .9; f1.default_value = g * 1.02; heart.hide_render = g < .004
    g = ease(pr(f, 73, 91)); f2.default_value = g * 1.02; hand.hide_render = g < .004
    e = 1 + .05 * beat(f, 85) + .03 * beat(f, 93); beat_rig.scale = (e, 1, e)
    strip.location = C + Vector((-5 + 10 * io(pr(f, 60, 98)), -4.5, 1.2)); aim(strip, C); strip.visible_glossy = f > 54
fr = []
for part in FR.split(','):
    if '-' in part: rg, *st = part.split(':'); a, b = map(int, rg.split('-')); fr += list(range(a, b + 1, int(st[0]) if st else 1))
    else: fr.append(int(part))
os.makedirs(OUT, exist_ok=True); t0 = time.time()
for f in fr: s.cycles.seed = 3; pose(f); s.render.filepath = os.path.join(OUT, f'{f:03d}.png'); t1 = time.time(); print('posed', round(t1 - t0, 1)); bpy.ops.render.render(write_still=True)
print('DONE', len(fr), round(time.time() - t0, 1), flush=True)

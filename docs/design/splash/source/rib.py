"""Two satin ribbons flow in and become a heart. blender -b --python rib.py -- OUT WIDTH SPP FRAMES THEME"""
import bpy, math, sys, os, time
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]; OUT, WID, SPP, FR, TH = A[0], int(A[1]), int(A[2]), A[3], A[4]
R = math.radians
bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
s.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for d in p.devices: d.use = d.type == 'OPTIX'
s.cycles.device = 'GPU'; s.cycles.samples = SPP; s.cycles.use_denoising = True; s.render.use_persistent_data = True; s.cycles.max_bounces = 4; s.cycles.diffuse_bounces = 2; s.cycles.glossy_bounces = 2; s.cycles.caustics_reflective = False
s.render.resolution_x = WID; s.render.resolution_y = int(WID * 1558 / 720 / 2) * 2; s.render.resolution_percentage = 100
s.view_settings.view_transform = 'Standard'; s.render.image_settings.file_format = 'PNG'
def lin(h):
    h = h.lstrip('#'); o = []
    for i in (0, 2, 4): c = int(h[i:i + 2], 16) / 255; o.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return (*o, 1)
DARK = TH == 'dark'
w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs[0].default_value = lin('#0A4C58') if DARK else (1, 1, 1, 1); bg.inputs[1].default_value = .35 if DARK else .40
def mat(nm, rough, coat, sheen=.0):
    m = bpy.data.materials.new(nm); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .12; b.inputs['Sheen Weight'].default_value = sheen
    return m, nt, b
mw, _, bw = mat('wall', .9, 0); bw.inputs['Base Color'].default_value = lin('#063F4A' if DARK else '#F6F9F9'); bw.inputs['Specular IOR Level'].default_value = .1
me = bpy.data.meshes.new('wall'); me.from_pydata([(-20, .95, -20), (20, .95, -20), (20, .95, 20), (-20, .95, 20)], [], [(0, 1, 2, 3)]); wl = bpy.data.objects.new('wall', me); s.collection.objects.link(wl); me.materials.append(mw)

# ---- path of one ribbon: long sweep from off screen, then half of the heart
def spline(pts, n):
    P = [Vector(q) for q in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; o = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for k in range(n):
            t = k / n; o.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - 3 * c + d - a) * t ** 3))
    return o + [P[-2]]
HT = [(-.36, .04, -1.16), (-.10, .0, -.95), (.24, -.07, -.67), (.66, -.12, -.27), (.99, -.10, .17), (1.06, -.02, .60), (.84, .04, .93), (.50, .02, .97), (.20, -.06, .74), (.015, -.12, .45)]
LEAD = [(-3.4, -2.6, -4.6), (-2.7, -1.6, -3.4), (-1.75, -.7, -2.35), (-1.0, -.1, -1.72)]
def resample(P, n):
    L = [0]
    for a, b in zip(P, P[1:]): L.append(L[-1] + (b - a).length)
    o = []; j = 0
    for i in range(n):
        d = L[-1] * i / (n - 1)
        while j < len(L) - 2 and L[j + 1] < d: j += 1
        o.append(P[j].lerp(P[j + 1], (d - L[j]) / max(1e-9, L[j + 1] - L[j])))
    return o, L[-1]
N = 900; full, LT = resample(spline(LEAD + HT, 40), N); _, LH = resample(spline(HT, 40), 10); FH = LH / LT * 1.0   # share of the path that is the heart
def frame(i):
    a, b = full[max(0, i - 3)], full[min(N - 1, i + 3)]; t = (b - a).normalized(); return t
def ribbon(name, sx, off, cols):
    m, nt, b = mat(name, .30, .45, 0); vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'; nt.links.new(vc.outputs[0], b.inputs['Base Color'])
    M, K = 260, 11; me = bpy.data.meshes.new(name); V = [(0, 0, 0)] * (M * K); Fa = [(i * K + j, i * K + j + 1, (i + 1) * K + j + 1, (i + 1) * K + j) for i in range(M - 1) for j in range(K - 1)]
    me.from_pydata(V, [], Fa); me.materials.append(m); o = bpy.data.objects.new(name, me); s.collection.objects.link(o)
    for q in me.polygons: q.use_smooth = True
    so = o.modifiers.new('t', 'SOLIDIFY'); so.thickness = .028; so.offset = 0; bv = o.modifiers.new('b', 'BEVEL'); bv.width = .012; bv.segments = 3; bv.limit_method = 'ANGLE'; bv.angle_limit = R(50)
    at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); c0, c1, c2 = [lin(c) for c in cols]
    for i in range(M):
        u = i / (M - 1); c = [(c0[k] + (c1[k] - c0[k]) * u * 2) if u < .5 else (c1[k] + (c2[k] - c1[k]) * (u * 2 - 1)) for k in range(4)]
        for j in range(K): at.data[i * K + j].color = c
    def upd(head, wave):
        tail = max(0, head - FH); co = []
        for i in range(M):
            u = i / (M - 1); f = (tail + (head - tail) * u) * (N - 1); k = min(N - 2, int(f)); P = full[k].lerp(full[k + 1], f - k); T = frame(k)
            g = (f / (N - 1) - (1 - FH)) / FH                                   # place in the final heart, 0..1
            n = Vector((T.z, 0, -T.x)); n = n.normalized() if n.length > 1e-4 else Vector((1, 0, 0))
            th = R(16 + 20 * math.sin(max(0, min(1, g)) * math.pi) ** 2 + 26 * max(0, (g - .74) / .26) ** 1.5) + wave * math.sin(u * 7 + head * 12)
            W = n * math.cos(th) + Vector((0, 1, 0)) * math.sin(th); W = (W - T * W.dot(T)).normalized()
            ww = .250 * (1 - .42 * max(0, (g - .55) / .45) ** 1.6)
            for j in range(K):
                v = j / (K - 1) * 2 - 1; q = P + W * (v * ww) + W.cross(T) * (.035 * v * v); co += [q.x * sx, q.y + off, q.z]
        me.vertices.foreach_set('co', co); me.update()
    return o, upd
if DARK: C1, C2 = ('#0FA3A8', '#37D0CB', '#B9F5EF'), ('#E9FBFA', '#CFF3F0', '#8FDDD9')
else: C1, C2 = ('#04505C', '#067482', '#0FA0A8'), ('#14A39F', '#35BDB4', '#86DBD2')
r1, u1 = ribbon('care', 1, -.05, C1); r2, u2 = ribbon('patient', -1, .10, C2)
rig = bpy.data.objects.new('rig', None); s.collection.objects.link(rig); r1.parent = r2.parent = rig; CZ = .56; rig.location = (0, 0, CZ)
def aim(o, t): o.rotation_euler = (t - o.location).to_track_quat('-Z', 'Y').to_euler()
C = Vector((0, 0, CZ))
def area(pos, pw, sz, col=(1, 1, 1)):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = pw; l.size = sz; l.color = col; o = bpy.data.objects.new('a', l); s.collection.objects.link(o); o.location = C + Vector(pos); aim(o, C); return o
key = area((-6.5, -11, 11), 1900 if DARK else 1500, 6.5); area((10, -10, 0), 620 if DARK else 640, 9); area((0, -12, -12), 320 if DARK else 560, 9); strip = area((0, -4.5, 0), 70, .7)
for o_ in s.objects:
    if o_.type == 'LIGHT' and o_ not in (key, strip): o_.visible_glossy = False
cd = bpy.data.cameras.new('c'); cd.lens = 100; cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 36; cam = bpy.data.objects.new('c', cd); s.collection.objects.link(cam); cam.location = (0, -22, 0); cam.rotation_euler = (R(90), 0, 0); s.camera = cam
cl = lambda x: max(0, min(1, x)); pr = lambda f, a, b: cl((f - a) / (b - a)); io = lambda t: t * t * t * (t * (6 * t - 15) + 10)
def ease(t): return 1 - (1 - t) ** 3.4
def pose(f):
    h1 = .02 + .98 * ease(pr(f, 0, 52)); h2 = .02 + .98 * ease(pr(f, 7, 60))
    u1(h1, .30 * (1 - pr(f, 4, 58)) ** 1.4); u2(h2, .30 * (1 - pr(f, 10, 64)) ** 1.4); r1.hide_render = h1 < .03; r2.hide_render = h2 < .03
    k = ease(pr(f, 20, 78)); rig.rotation_euler = (0, 0, R(-16) * (1 - k)); z = .86 + .03 * (1 - k); rig.scale = (z, z, z)
    strip.location = C + Vector((-5 + 10 * io(pr(f, 50, 88)), -4.5, 1.2)); aim(strip, C)
fr = []
for part in FR.split(','):
    if '-' in part: a, b = map(int, part.split('-')); fr += list(range(a, b + 1))
    else: fr.append(int(part))
os.makedirs(OUT, exist_ok=True); t0 = time.time()
for f in fr: s.cycles.seed = 3; pose(f); s.render.filepath = os.path.join(OUT, f'{f:03d}.png'); bpy.ops.render.render(write_still=True)
print('DONE', len(fr), round(time.time() - t0, 1), flush=True)

import bpy, bmesh, math, sys, os, time
from mathutils import Vector
A = sys.argv[sys.argv.index('--') + 1:]
OUT, PHOTO, RES, SPP = A[0], A[1], int(A[2]), int(A[3]); ONLY = A[4].split(',')
R = math.radians

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    p = bpy.context.preferences.addons['cycles'].preferences
    try:
        p.compute_device_type = 'OPTIX'; p.get_devices()
        for d in p.devices: d.use = d.type == 'OPTIX'
        s.cycles.device = 'GPU'
    except Exception as e: print('CPU', e)
    s.cycles.samples = SPP; s.cycles.use_denoising = True
    s.cycles.film_transparent_glass = True
    s.render.film_transparent = True
    s.render.resolution_x = s.render.resolution_y = RES; s.render.resolution_percentage = 100
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.86, .93, 1, 1); bg.inputs[1].default_value = .5
    return s

def lin(h):
    h = h.lstrip('#'); o = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255; o.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return (*o, 1)
MC = {}
def mat(h, rough=.3, metal=0, trans=0, coat=0, emit=0, ior=1.45):
    k = (h, rough, metal, trans, coat, emit)
    if k in MC:
        try: MC[k].name; return MC[k]
        except ReferenceError: pass
    m = bpy.data.materials.new('m'); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = lin(h); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    b.inputs['Transmission Weight'].default_value = trans; b.inputs['Coat Weight'].default_value = coat; b.inputs['IOR'].default_value = ior
    if emit: b.inputs['Emission Color'].default_value = lin(h); b.inputs['Emission Strength'].default_value = emit
    MC[k] = m; return m
def add(me, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0, seg=5, par=None):
    o = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(o)
    for x in (m if isinstance(m, list) else [m]): me.materials.append(x)
    o.location = loc; o.rotation_euler = [R(a) for a in rot]
    for p in me.polygons: p.use_smooth = True
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = R(40); b.harden_normals = True
    if par: o.parent = par
    return o
def box(s, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=.05, par=None):
    me = bpy.data.meshes.new('b'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
    bm.to_mesh(me); bm.free(); return add(me, m, loc, rot, min(bevel, min(s) * .49), par=par)
def prism(pts, depth, m, loc=(0, 0, 0), rot=(0, 0, 0), bevel=.04, par=None):
    """Outline in x,z pushed along y."""
    me = bpy.data.meshes.new('p'); bm = bmesh.new()
    a = [bm.verts.new((x, -depth / 2, z)) for x, z in pts]; b = [bm.verts.new((x, depth / 2, z)) for x, z in pts]
    bm.faces.new(a); bm.faces.new(b[::-1]); n = len(pts)
    for i in range(n): bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return add(me, m, loc, rot, bevel, par=par)
def rrect(w, h, r, n=10):
    o = []
    for cx, cz, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1): a = R(a0 + 90 * i / n); o.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return o
def lathe(prof, m, loc=(0, 0, 0), rot=(0, 0, 0), n=96, par=None, split=None):
    """Profile of (radius, z). split(z) picks the material."""
    me = bpy.data.meshes.new('l'); bm = bmesh.new(); rings = []
    for r, z in prof: rings.append([bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)] if r > 1e-5 else [bm.verts.new((0, 0, z))])
    for j in range(len(rings) - 1):
        a, b = rings[j], rings[j + 1]
        for i in range(n):
            k = (i + 1) % n
            q = [a[i % len(a)], a[k % len(a)], b[k % len(b)], b[i % len(b)]]; u = []
            for v in q:
                if v not in u: u.append(v)
            if len(u) > 2:
                f = bm.faces.new(u)
                if split: f.material_index = split((prof[j][1] + prof[j + 1][1]) / 2)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return add(me, m, loc, rot, par=par)
def cyl(r, h, m, loc=(0, 0, 0), rot=(0, 0, 0), b=.04, par=None):
    b = min(b, r * .9, h * .49); q = [(r - b + b * math.sin(R(a)), b * math.cos(R(a))) for a in range(0, 91, 15)]
    top = [(x, h / 2 - b + z) for x, z in q]
    return lathe([(0, h / 2)] + top + [(x, -z) for x, z in top[::-1]] + [(0, -h / 2)], m, loc, rot, par=par)
def caps(r, h, m, loc, rot=(0, 0, 0), par=None):
    q = [(r * math.sin(R(a)), r * math.cos(R(a))) for a in range(0, 91, 6)]
    top = [(x, h / 2 + z) for x, z in q]
    return lathe(top + [(r, .02), (r * 1.025, .019), (r * 1.025, 0)] + [(r, -.001)] + [(x, -z) for x, z in top[::-1]], m, loc, rot, split=lambda z: 0 if z > 0 else 1, par=par)
def tube(pts, r, m, par=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 10; c.resolution_u = 24; c.use_fill_caps = True
    s = c.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1)
    for p, q in zip(s.bezier_points, pts): p.co = q; p.handle_left_type = p.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); c.materials.append(m); o.location = loc; o.rotation_euler = [R(a) for a in rot]
    if par: o.parent = par
    return o
def empty(loc=(0, 0, 0), rot=(0, 0, 0), s=1):
    o = bpy.data.objects.new('e', None); bpy.context.scene.collection.objects.link(o); o.location = loc; o.rotation_euler = [R(a) for a in rot]; o.scale = (s, s, s); return o
def cross(s, d, m, loc, rot=(0, 0, 0), par=None):
    a = s / 6; b = s / 2
    return prism([(-a, b), (a, b), (a, a), (b, a), (b, -a), (a, -a), (a, -b), (-a, -b), (-a, -a), (-b, -a), (-b, a), (-a, a)], d, m, loc, rot, .012, par)

TEAL, DEEP, AQUA, WHITE = '#0E7F8C', '#0A4C58', '#3FB8C0', '#E4EAEC'
pl = lambda h: mat(h, .28, coat=.5)
chrome = lambda: mat('#C3CCD2', .16, 1)

def GLASS():
    m = bpy.data.materials.new('glass'); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = lin('#CFE6EC'); b.inputs['Roughness'].default_value = .04; b.inputs['Alpha'].default_value = .1; b.inputs['Coat Weight'].default_value = 1
    return m
def doctors():
    e = empty(rot=(0, 0, 0)); t = mat(TEAL, .33, coat=.35); c = chrome(); k = mat('#1E2B31', .45)
    for s in (-1, 1):
        tube([(0, 0, .25), (s * .16, 0, .5), (s * .5, 0, .82), (s * .62, 0, 1.15)], .115, t, e)
        tube([(s * .6, 0, 1.08), (s * .66, 0, 1.45), (s * .56, -.02, 1.95), (s * .33, -.05, 2.2)], .065, c, e)
        caps(.1, .07, [k, k], (s * .27, -.05, 2.24), (0, s * -62, 0), e)
    tube([(0, 0, .34), (0, 0, 0), (-.12, -.02, -.5), (.12, -.05, -1.02), (.68, -.08, -1.08), (.98, -.08, -.62), (1.0, -.08, -.12)], .135, t, e)
    h = empty((1.0, -.1, .22), (78, 0, -14)); h.parent = e
    cyl(.4, .17, c, par=h, b=.06); cyl(.345, .06, mat('#D3DDE1', .3), (0, 0, .085), par=h, b=.02); cyl(.43, .07, k, (0, 0, .02), par=h, b=.03)
    cyl(.17, .18, c, (0, 0, -.14), par=h, b=.05); cyl(.07, .2, c, (0, -.42, 0), (90, 0, 0), par=h)
    e.rotation_euler = (0, R(-8), R(10)); return (0, -8, 1.6)
def medicines():
    b = empty((-.25, .35, 0)); am = mat('#E8731A', .08, trans=.55, coat=.3)
    lathe([(0, .02), (.6, .02), (.68, .1), (.68, 1.45), (.62, 1.6), (.5, 1.68), (.5, 1.8), (0, 1.8)], am, par=b)
    lathe([(0, 2.2), (.58, 2.2), (.63, 2.15), (.63, 1.74), (.6, 1.7), (0, 1.7)], pl(WHITE), par=b)
    for i in range(40): box((.02, .035, .4), pl('#E3E9EB'), (.628 * math.cos(i * math.pi / 20), .628 * math.sin(i * math.pi / 20), 1.95), (0, 0, i * 9), .006, b)
    lathe([(.69, .35), (.694, .36), (.694, 1.3), (.69, 1.31)], mat('#EDF2F3', .5), par=b)
    cross(.42, .05, mat(TEAL, .4), (0, -.7, .93), par=b); box((.6, .03, .06), mat('#B9C8CC', .5), (0, -.685, .55), par=b, bevel=.01)
    caps(.25, .55, [pl(TEAL), pl(WHITE)], (.72, -.62, .25), (90, 0, 58)); caps(.25, .55, [pl('#E5484D'), pl('#FFD9A0')], (-.5, -.85, .25), (90, 0, -38))
    cyl(.27, .15, pl(WHITE), (.25, -1.2, .08), b=.06); box((.4, .025, .01), mat('#C8D3D6', .5), (.25, -1.2, .158), (0, 0, 25), .004)
    return (.6, -8, 2.9)
def lab():
    def tb(x, y, tilt, cap, fill, lv, z=0):
        e = empty((x, y, z), (0, tilt, 0)); r = .27; rd = [(r * math.sin(R(a)), r - r * math.cos(R(a))) for a in range(0, 91, 10)]
        lathe(rd + [(r, 2.0), (r - .025, 2.0)] + [(q * (r - .025) / r, w + .025 if w < .2 else w) for q, w in rd[::-1]], GLASS(), par=e)
        ri = r - .04; lathe([(ri * math.sin(R(a)), .04 + ri - ri * math.cos(R(a))) for a in range(0, 91, 10)] + [(ri, lv), (0, lv)], mat(fill, .12, coat=.6), par=e)
        lathe([(0, 2.42), (.25, 2.42), (.32, 2.36), (.33, 1.9), (.3, 1.86), (.2, 1.86), (0, 1.86)], pl(cap), par=e)
        for i in range(28): box((.018, .03, .34), pl(cap), (.33 * math.cos(i * math.pi / 14), .33 * math.sin(i * math.pi / 14), 2.12), (0, 0, i * 360 / 28), .006, e)
        lathe([(r + .004, .75), (r + .006, .76), (r + .006, 1.4), (r + .004, 1.41)], mat('#EDF2F3', .5), par=e)
        for j, wd in enumerate((.03, .05, .02, .05, .03, .02)): box((wd * .5, .012, .3), mat('#1B2A30', .6), (-.13 + j * .05, -r * .985 + .0, 1.08), par=e, bevel=.002)
    tb(-.62, .1, -10, '#7A4BB5', '#A5121F', 1.62); tb(.02, -.12, 2, TEAL, '#B3131F', 1.5); tb(.66, .12, 13, '#E0A11B', '#E9B64A', 1.35)
    return (.3, -8, 2.0)
def ambulance():
    w = mat('#E9EEF0', .2, coat=1); red = mat('#D22F33', .25, coat=.8); g = mat('#15242B', .05, coat=1); k = mat('#22292D', .6); gy = mat('#8D989D', .4)
    prism([(-1.72, .32), (-1.74, .78), (-1.62, .93), (-1.18, 1.04), (-.78, 1.68), (-.6, 1.76), (1.66, 1.76), (1.72, 1.68), (1.72, .32)], 1.4, w, bevel=.09)
    box((3.5, 1.42, .16), k, (0, 0, .33), bevel=.05)
    for s in (-1, 1):
        y = s * .705
        prism([(-1.05, 1.07), (-.73, 1.56), (-.28, 1.56), (-.28, 1.07)], .03, g, (0, y, 0), bevel=.012)
        box((1.15, .03, .34), g, (.98, y, 1.4), bevel=.012)
        box((3.36, .03, .15), red, (.02, y, .84), bevel=.01); box((3.36, .03, .05), mat(TEAL, .25, coat=.8), (.02, y, .71), bevel=.01)
        cross(.5, .04, mat(TEAL, .25, coat=.8), (.1, y, 1.34)); box((.015, .02, 1.15), gy, (-.22, y, 1.02), bevel=.004); box((.015, .02, 1.15), gy, (.36, y, 1.02), bevel=.004)
        box((.17, .04, .05), gy, (-.38, y + s * .01, .98), bevel=.015); box((.1, .16, .2), k, (-1.02, s * .82, 1.16), bevel=.04)
        for x in (-1.08, 1.08):
            cyl(.42, .05, k, (x, s * .69, .36), (90, 0, 0), .02); cyl(.35, .26, mat('#1A1E20', .75), (x, s * .64, .35), (90, 0, 0), .07)
            cyl(.2, .28, chrome(), (x, s * .645, .35), (90, 0, 0), .04); cyl(.07, .3, gy, (x, s * .65, .35), (90, 0, 0), .02)
        box((.06, .3, .16), mat('#FFF4CF', .1, coat=1, emit=1.1), (-1.73, s * .48, .72), (0, -6, 0), .05); box((.05, .16, .34), mat('#E0282D', .15, coat=1, emit=.3), (1.72, s * .58, .9), bevel=.03)
    box((.04, 1.2, .78), g, (-.985, 0, 1.37), (0, 32, 0), .03); box((.06, .56, .13), k, (-1.74, 0, .72), bevel=.03); box((.1, 1.4, .2), gy, (-1.76, 0, .42), bevel=.06)
    cross(.3, .03, mat(TEAL, .25, coat=.8), (-1.42, 0, 1.005), (0, 14, 90)).rotation_euler = (R(90), 0, R(90)) if False else (R(-76), 0, R(-90))
    box((.2, 1.06, .06), k, (-.42, 0, 1.79), bevel=.02)
    for y, c in ((-.33, '#1E6BFF'), (.33, '#F0252B'), (0, '#FFFFFF')): box((.19, .34 if y else .24, .15), mat(c, .08, trans=.2, coat=1, emit=.75), (-.42, y, 1.89), bevel=.06)
    return (-5.6, -7.2, 3.1)
def video():
    e = empty(rot=(0, 0, 17)); bz = mat('#1B2428', .2, .6)
    prism(rrect(1.36, 2.7, .2), .16, bz, bevel=.035, par=e); prism(rrect(1.3, 2.64, .17), .165, mat('#05080A', .08, coat=1), bevel=.004, par=e)
    me = bpy.data.meshes.new('s'); p = rrect(1.22, 2.56, .14); me.from_pydata([(x, 0, z) for x, z in p], [], [tuple(range(len(p)))]); uv = me.uv_layers.new()
    asp = 300 / 340; hh = 2.56; ww = 1.22; sc = ww / (hh * asp)
    for l in me.loops: x, z = p[l.vertex_index]; uv.data[l.index].uv = (.5 + x / ww * sc, .5 + z / hh)
    m = bpy.data.materials.new('img'); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(PHOTO)
    nt.links.new(im.outputs[0], b.inputs['Base Color']); nt.links.new(im.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = .5; b.inputs['Roughness'].default_value = .35
    add(me, m, (0, -.087, 0), par=e)
    box((.36, .02, .08), mat('#05080A', .2), (0, -.09, 1.17), bevel=.035, par=e)
    cyl(.17, .05, mat('#E0282D', .25, coat=1, emit=.25), (-.02, -.12, -.95), (90, 0, 0), .02, e)
    for x in (-.4,): cyl(.13, .05, mat('#F5F8F9', .3, coat=.5), (x, -.12, -.95), (90, 0, 0), .02, e)
    v = empty((.74, -.62, -.84), (0, 0, 8)); gr = mat('#12A05A', .25, coat=1)
    box((.86, .34, .6), gr, par=v, bevel=.14); prism([(.46, -.1), (.46, .1), (.8, .27), (.8, -.27)], .28, gr, bevel=.05, par=v); cyl(.1, .06, mat(WHITE, .3), (-.16, -.17, 0), (90, 0, 0), .02, v)
    return (0, -8, .9)
def homevisit():
    w = mat('#EBE5D8', .5); r = mat(TEAL, .35, coat=.4); d = mat('#B8622B', .4, coat=.4); g = mat('#8FD0EA', .05, coat=1, emit=.25); tr = mat('#FFFFFF', .4)
    prism([(-1, 0), (-1, 1.15), (0, 2.05), (1, 1.15), (1, 0)], 1.5, w, (0, .4, 0), bevel=.03)
    L = 1.62; a = math.degrees(math.atan2(.9, 1))
    for s in (-1, 1): box((L, 1.86, .15), r, (s * .58, .4, 1.64), (0, s * a, 0), .05)
    box((.28, .3, .75), mat('#D9D3C7', .5), (.58, .75, 1.95), bevel=.03); box((.36, .38, .1), r, (.58, .75, 2.33), bevel=.03)
    box((.5, .08, .86), tr, (-.4, -.37, .43), bevel=.02); box((.42, .1, .8), d, (-.4, -.38, .41), bevel=.02); cyl(.035, .06, chrome(), (-.26, -.45, .42), (90, 0, 0), .01)
    box((.56, .08, .5), tr, (.45, -.37, .72), bevel=.02); box((.48, .1, .42), g, (.45, -.375, .72), bevel=.01); box((.03, .12, .42), tr, (.45, -.38, .72), bevel=.005); box((.48, .12, .03), tr, (.45, -.38, .72), bevel=.005)
    cyl(.24, .06, mat(WHITE, .3), (0, -.37, 1.45), (90, 0, 0), .02); cross(.3, .05, r, (0, -.42, 1.45)); box((2.3, 2.1, .08), mat('#DCE6E2', .6), (0, .3, -.04), bevel=.04)
    b = empty((.5, -1.15, 0), (0, 0, -10)); lt = mat('#C9353A', .35, coat=.5)
    box((.98, .46, .64), lt, (0, 0, .33), bevel=.13, par=b); box((1.0, .48, .04), mat('#8F2226', .4), (0, 0, .46), bevel=.01, par=b); cyl(.19, .04, mat(WHITE, .3), (0, -.235, .28), (90, 0, 0), .012, b); cross(.24, .04, lt, (0, -.262, .28), par=b).data.materials[0] = r
    tube([(-.2, 0, .62), (-.18, 0, .82), (0, 0, .88), (.18, 0, .82), (.2, 0, .62)], .038, mat('#8F2226', .4), b)
    return (2.3, -8, 3.2)
def locker():
    bk = mat(DEEP, .35, coat=.4); fr = mat(TEAL, .3, coat=.6); pa = mat('#EDF1F2', .55)
    prism([(-1.15, 0), (-1.15, 1.62), (-1.05, 1.74), (-.42, 1.74), (-.28, 1.56), (1.05, 1.56), (1.15, 1.46), (1.15, 0)], .1, bk, (0, .3, 0), bevel=.035)
    for i, (dx, z, a) in enumerate(((.1, 1.02, 3), (-.06, .95, -2))):
        e = empty((dx, .16 - i * .12, z), (0, a, 0)); box((1.8, .03, 1.75), pa, par=e, bevel=.008)
        if i:
            box((.5, .02, .07), mat(TEAL, .5), (-.52, -.018, .72), par=e, bevel=.004)
            for j in range(3): box((1.35 - j * .22, .02, .045), mat('#B4C4C8', .6), (-.1 - j * .11, -.018, .56 - j * .13), par=e, bevel=.004)
            tube([(-.02, -.03, .72), (.14, -.03, .72), (.2, -.03, .8), (.29, -.03, .6), (.36, -.03, .76), (.42, -.03, .72), (.66, -.03, .72)], .014, mat('#D22F33', .5), e)
    f = empty((0, -.2, 0), (14, 0, 0)); prism(rrect(2.3, 1.24, .12), .1, fr, (0, 0, .62), bevel=.035, par=f); cross(.4, .05, mat(WHITE, .3), (-.72, -.06, .62), par=f)
    k = empty((.72, -.72, .05), (0, 0, -8)); go = mat('#F0A81C', .24, .55, coat=.5); box((.84, .34, .68), go, (0, 0, .34), bevel=.11, par=k)
    tube([(-.25, 0, .6), (-.25, 0, .9), (-.17, 0, 1.08), (0, 0, 1.15), (.17, 0, 1.08), (.25, 0, .9), (.25, 0, .6)], .062, chrome(), k)
    cyl(.085, .04, mat('#4A3208', .4), (0, -.175, .4), (90, 0, 0), .01, k); box((.065, .04, .2), mat('#4A3208', .4), (0, -.175, .27), bevel=.01, par=k)
    return (.9, -8, 2.6)
def helpdesk():
    e = empty(rot=(0, 0, 24)); k = mat('#26343A', .35, coat=.4); s = mat('#141B1E', .7); t = mat(TEAL, .25, coat=.9)
    arc = lambda r, a0, a1, n=14: [(r * math.cos(R(a0 + (a1 - a0) * i / n)), 0, .5 + r * 1.06 * math.sin(R(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
    for y in (-.11, -.055, 0, .055, .11): tube([(x, y, z) for x, _, z in arc(1.06, 4, 176)], .052, k, e)
    for y in (-.1, 0, .1): tube([(x, y, z) for x, _, z in arc(.96, 42, 138)], .075, s, e)
    for q in (-1, 1):
        h = empty((q * 1.02, 0, .3), (0, q * 90, 0)); h.parent = e
        lathe([(0, -.06), (.22, -.06), (.28, -.2), (.4, -.2), (.47, -.13), (.47, -.04), (.4, .03), (0, .03)], s, par=h); cyl(.43, .18, k, (0, 0, .1), par=h, b=.06); cyl(.33, .06, t, (0, 0, .2), par=h, b=.025)
        box((.2, .34, .42), k, (q * 1.06, 0, .72), (0, 0, 0), .07, e)
    tube([(-1.1, -.16, .1), (-1.08, -.42, -.22), (-.86, -.86, -.5), (-.42, -1.06, -.56)], .035, chrome(), e); caps(.105, .17, [s, s], (-.32, -1.08, -.56), (0, 90, 8), e); cyl(.112, .05, t, (-.46, -1.05, -.56), (0, 90, 8), .015, e)
    return (0, -8, 1.9)

FN = dict(doctors=doctors, medicines=medicines, lab=lab, ambulance=ambulance, video=video, homevisit=homevisit, locker=locker, helpdesk=helpdesk)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'more.py'), encoding='utf-8').read())
for n in ONLY:
    t0 = time.time(); s = reset(); MC.clear(); cam = Vector(FN[n]())
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); P = []
    for o in s.objects:
        if o.type in ('MESH', 'CURVE'):
            ev = o.evaluated_get(dg); me = ev.to_mesh(); P += [ev.matrix_world @ v.co for v in me.vertices]; ev.to_mesh_clear()
    lo = Vector([min(p[i] for p in P) for i in range(3)]); hi = Vector([max(p[i] for p in P) for i in range(3)]); c = (lo + hi) / 2; rad = max((p - c).length for p in P)
    me = bpy.data.meshes.new('fl'); q = rad * 6; me.from_pydata([(-q, -q, 0), (q, -q, 0), (q, q, 0), (-q, q, 0)], [], [(0, 1, 2, 3)]); fl = bpy.data.objects.new('fl', me); s.collection.objects.link(fl); fl.location = (c.x, c.y, lo.z - .005); fl.is_shadow_catcher = True; fl.hide_render = True
    def aim(o, tgt): o.rotation_euler = (tgt - o.location).to_track_quat('-Z', 'Y').to_euler()
    for pos, pw, sz, cl in (((-3.2, -3.6, 5), 375, 3.2, (1, .97, .93)), ((4.5, -2, 3), 140, 3, (.9, .97, 1)), ((1.5, 4.5, 4.5), 260, 2.5, (1, 1, 1)), ((0, -6, .6), 34, 4, (1, 1, 1))):
        ld = bpy.data.lights.new('a', 'AREA'); ld.energy = pw * rad * rad / 2.6; ld.size = sz * rad / 1.6; ld.color = cl; lo_ = bpy.data.objects.new('a', ld); s.collection.objects.link(lo_); lo_.location = c + Vector(pos) * rad / 1.6; aim(lo_, c)
    cd = bpy.data.cameras.new('c'); cd.lens = 85; co = bpy.data.objects.new('c', cd); s.collection.objects.link(co); co.location = c + (cam - Vector((0, 0, c.z if n != 'video' else 0))).normalized() * rad / math.sin(math.atan(18 / 85)) * 1.12; aim(co, c); s.camera = co
    s.render.filepath = os.path.join(OUT, n + '.png'); bpy.ops.render.render(write_still=True); print('DONE', n, round(time.time() - t0, 1), flush=True)

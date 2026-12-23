# Run after icons.py helpers are loaded (see build.py)
from mathutils import noise
def meta(balls, m, res=.05, loc=(0, 0, 0), rot=(0, 0, 0)):
    """balls: (x,y,z,radius,(sx,sy,sz))"""
    mb = bpy.data.metaballs.new('mb'); mb.resolution = mb.render_resolution = res; mb.threshold = .6
    o = bpy.data.objects.new('mb', mb); bpy.context.scene.collection.objects.link(o)
    for x, y, z, r, s in balls:
        e = mb.elements.new(type='ELLIPSOID'); e.co = (x, y, z); e.radius = r * 2; e.size_x, e.size_y, e.size_z = s
    bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    n = add(me, m, loc, rot); sm = n.modifiers.new('s', 'SMOOTH'); sm.iterations = 12; sm.factor = .6; return n
def wave(pts, r, m, par=None, **k): # straight-line path
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6; c.use_fill_caps = True
    s = c.splines.new('POLY'); s.points.add(len(pts) - 1)
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); c.materials.append(m)
    if par: o.parent = par
    return o
def heart():
    p = []
    for i in range(72):
        a = 2 * math.pi * i / 72; p.append((16 * math.sin(a) ** 3 / 15, (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) / 15))
    e = empty((0, 0, 0), (0, 0, 14)); o = prism(p, .74, mat('#D8313B', .18, coat=1), bevel=0, par=e)
    b = o.modifiers.new('b', 'BEVEL'); b.width = .33; b.segments = 12; b.limit_method = 'ANGLE'; b.angle_limit = R(60)
    wave([(-1.0, -.42, .05), (-.5, -.42, .05), (-.34, -.42, .24), (-.18, -.42, -.42), (.04, -.42, .62), (.24, -.42, -.2), (.36, -.42, .05), (.95, -.42, .05)], .05, mat('#F4F7F8', .3, coat=.5), e); return (0, -8, .9)
def tooth():
    m = mat('#EEF0EA', .14, coat=1)
    meta([(-.42, -.16, .5, .62, (1, .9, 1)), (.42, -.16, .5, .62, (1, .9, 1)), (-.38, .28, .5, .58, (1, .9, 1)), (.38, .28, .5, .58, (1, .9, 1)), (0, 0, .25, .7, (1.1, .9, .9)), (-.46, 0, -.5, .42, (.8, .8, 1.5)), (.46, 0, -.5, .42, (.8, .8, 1.5)), (-.5, .02, -1.05, .3, (.7, .7, 1.4)), (.5, .02, -1.05, .3, (.7, .7, 1.4))], m, rot=(0, 0, 18)); return (0, -8, 1.8)
def bone():
    m = mat('#EDE6D6', .3, coat=.4); b = [(-1.22, 0, .3, .42, (1, .85, 1)), (-1.22, 0, -.3, .42, (1, .85, 1)), (1.22, 0, .3, .42, (1, .85, 1)), (1.22, 0, -.3, .42, (1, .85, 1))] + [(x / 4, 0, 0, .34, (1, 1, .9)) for x in range(-4, 5)]
    meta(b, m, rot=(0, -38, 12)); return (0, -8, .8)
def eye():
    e = empty((0, 0, 0), (0, 0, 20)); r = 1; q = [(r * math.sin(R(a)), r * math.cos(R(a))) for a in range(0, 181, 2)]
    o = lathe(q, [mat('#F1EFEC', .08, coat=1), mat('#0E7F8C', .12, coat=1), mat('#07090A', .05, coat=1), mat('#0A4C58', .12, coat=1)], rot=(90, 0, 0), par=e, split=lambda z: 2 if z > .972 else (1 if z > .875 else (3 if z > .855 else 0)))
    lathe([(.0, 1.1), (.2, 1.085), (.38, 1.02), (.52, .9), (.56, .83)], GLASS(), rot=(90, 0, 0), par=e); box((.12, .02, .09), mat('#FFFFFF', .2, emit=1), (-.2, -1.085, .24), (14, 0, 0), .03, e)
    return (0, -8, 1.4)
def brain():
    m = mat('#E79AA0', .3, coat=.5); root = empty((0, 0, 0), (0, 0, 52))
    for s in (-1, 1):
        me = bpy.data.meshes.new('br'); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=7, radius=1)
        for v in bm.verts:
            n = v.co.normalized(); w = Vector((n.x + 3 * s, n.y, n.z)); q = w * 2.1 + noise.noise_vector(w * 1.7) * .75
            g = min(1, abs(noise.noise(q)) / .17); g = g * g * (3 - 2 * g); d = .88 + .13 * g
            c = Vector((n.x * .62, n.y * 1.18, n.z * .86)) * d
            if c.z < -.35: c.z = -.35 + (c.z + .35) * .45
            if c.x * s < -.2: c.x = -s * (.2 + (abs(c.x) - .2) * .2)
            v.co = c
        bm.to_mesh(me); bm.free(); add(me, m, (s * .43, 0, 0), par=root)
    sph = lambda loc, sc: (lambda o: setattr(o, 'scale', sc))(lathe([(math.sin(R(a)) * (1 + .03 * math.cos(a * .9)), math.cos(R(a))) for a in range(0, 181, 3)], mat('#D57F88', .35, coat=.4), loc, par=root))
    sph((0, .82, -.42), (.52, .4, .3)); cyl(.17, .6, mat('#D57F88', .35, coat=.4), (0, .45, -.72), (-18, 0, 0), .08, root); return (0, -8, 2.2)
def cream():
    t = mat(TEAL, .25, coat=.9); w = mat('#EAEFF1', .22, coat=.8); b = empty((-.35, .25, 0))
    lathe([(0, 0), (.5, 0), (.57, .06), (.57, 1.45), (.5, 1.62), (.24, 1.7), (.24, 1.82), (0, 1.82)], w, par=b); lathe([(.574, .4), (.578, .41), (.578, 1.15), (.574, 1.16)], t, par=b)
    lathe([(0, 2.02), (.3, 2.02), (.33, 1.98), (.33, 1.76), (0, 1.76)], t, par=b); cyl(.07, .3, t, (0, 0, 2.12), par=b, b=.01); box((.36, .24, .13), t, (0, 0, 2.3), par=b, bevel=.05); box((.5, .11, .09), t, (.36, 0, 2.31), (0, 8, 0), .04, b)
    cross(.32, .04, w, (0, -.585, .78), par=b); j = empty((.6, -.5, 0))
    lathe([(0, 0), (.48, 0), (.54, .05), (.54, .38), (.5, .42), (0, .42)], w, par=j); lathe([(.5, .42), (.46, .4), (.0, .4)], w, par=j)
    lathe([(0, .74), (.06, .72), (.12, .63), (.24, .56), (.36, .5), (.45, .43), (0, .42)], mat('#FBE3D6', .35, coat=.4), par=j); return (.6, -8, 2.7)
def babybottle():
    e = empty((0, 0, 0), (0, 10, 0)); g = GLASS(); t = mat(TEAL, .25, coat=.9)
    lathe([(0, 0), (.48, 0), (.56, .08), (.56, .7), (.5, .95), (.56, 1.2), (.56, 1.6), (.46, 1.8), (.43, 1.86)], g, par=e); lathe([(0, .04), (.45, .04), (.52, .11), (.52, .7), (.46, .95), (.515, 1.18), (0, 1.18)], mat('#F4EEE2', .2, coat=.5), par=e)
    lathe([(0, 2.18), (.4, 2.18), (.52, 2.1), (.54, 1.8), (.5, 1.76), (0, 1.76)], t, par=e); lathe([(0, 2.78), (.08, 2.76), (.13, 2.68), (.12, 2.52), (.16, 2.42), (.3, 2.28), (.36, 2.17), (0, 2.16)], mat('#E9B47C', .2, coat=.7), par=e)
    for i in range(5): box((.16 if i % 2 else .26, .02, .035), t, (.18, -.545 if i != 2 else -.5, .35 + i * .28), par=e, bevel=.005)
    return (0, -8, 2.2)
def inhaler():
    t = mat(TEAL, .25, coat=.9); d = mat(DEEP, .3, coat=.6); e = empty((0, 0, 0), (0, 8, 28))
    prism(rrect(.82, 1.7, .22), .74, t, (0, 0, 1.0), bevel=.12, par=e); box((1.0, .62, .56), t, (-.62, 0, .36), (0, -12, 0), .16, e); cyl(.22, .1, d, (-1.12, 0, .26), (0, 78, 0), .03, e).scale = (1, 1.15, 1)
    box((.42, .64, .66), d, (-1.22, 0, .24), (0, -12, 0), .14, e); cyl(.3, 1.0, chrome(), (.02, 0, 2.0), par=e, b=.1); box((.5, .02, .7), mat('#EDF2F3', .4), (.04, -.375, 1.15), par=e, bevel=.06); cross(.3, .03, t, (.04, -.39, 1.15), par=e); return (-2, -8, 2.5)
def thermometer():
    e = empty((0, 0, 0), (0, -38, 0)); w = mat('#E9EEF0', .2, coat=.9); t = mat(TEAL, .25, coat=.9)
    prism([(-.3, -1.0), (.3, -1.0), (.34, .6), (.26, 1.25), (-.26, 1.25), (-.34, .6)], .28, w, bevel=.1, par=e); prism([(-.17, 1.2), (.17, 1.2), (.1, 2.0), (-.1, 2.0)], .2, t, bevel=.06, par=e); caps(.085, .22, [chrome(), chrome()], (0, 0, 2.08), par=e)
    box((.4, .03, .72), mat('#A9D9C9', .15, coat=1, emit=.25), (0, -.15, .3), par=e, bevel=.03); cyl(.13, .06, t, (0, -.15, -.6), (90, 0, 0), .02, e)
    for i, (x, z, wd, h) in enumerate(((.06, .52, .16, .03), (.06, .36, .16, .03), (-.02, .44, .03, .16), (.06, .2, .16, .03), (-.02, .1, .03, .18), (.14, .1, .03, .18), (.06, 0, .16, .03))): box((wd, .012, h), mat('#13343B', .4), (x - .04, -.17, z), par=e, bevel=.003)
    return (0, -8, .7)
def syringe():
    e = empty((0, 0, 0), (0, 45, 0)); w = mat('#E9EEF0', .25, coat=.6); t = mat(TEAL, .25, coat=.9)
    lathe([(.27, -.85), (.27, .75), (.14, .86), (.1, .9), (.1, 1.02)], GLASS(), par=e); lathe([(0, .7), (.23, .7), (.23, -.15), (0, -.15)], mat('#7CC9E8', .1, coat=.8), par=e); cyl(.235, .14, mat('#20292D', .5), (0, 0, -.22), par=e)
    cyl(.05, 1.2, w, (0, 0, -.88), par=e, b=.01); cyl(.3, .08, w, (0, 0, -1.5), par=e, b=.03); box((.95, .3, .08), w, (0, 0, -.87), par=e, bevel=.035); lathe([(0, 1.25), (.08, 1.24), (.12, 1.0), (0, 1.0)], t, par=e); cyl(.022, .8, chrome(), (0, 0, 1.6), par=e, b=.005)
    for i in range(7): box((.16 if i % 2 else .26, .01, .025), mat('#244047', .4), (.03, -.268, -.6 + i * .18), par=e, bevel=.002)
    return (0, -8, .6)
def bandage():
    k = mat('#E2A878', .55); p = mat('#F2DCC6', .6)
    for a, y in ((42, .1), (-42, -.1)):
        e = empty((0, y, 0), (0, a, 0)); prism(rrect(2.9, .86, .42), .14, k, bevel=.05, par=e); prism(rrect(.86, .8, .06), .16, p, bevel=.03, par=e)
        for s in (-1, 1):
            for i in range(3):
                for j in range(3): cyl(.032, .155, mat('#B97F52', .7), (s * (.68 + i * .2), 0, -.2 + j * .2), (90, 0, 0), .004, e)
    cross(.42, .05, mat(TEAL, .3, coat=.6), (0, -.22, 0)); return (0, -8, .9)
def clipboard():
    e = empty((0, 0, 0), (-6, 0, 16)); prism(rrect(1.7, 2.3, .12), .1, mat(TEAL, .3, coat=.6), (0, 0, 1.15), bevel=.035, par=e); box((1.46, .03, 1.96), mat('#EDF1F2', .55), (0, -.07, 1.08), par=e, bevel=.01)
    box((.74, .14, .24), chrome(), (0, -.08, 2.22), par=e, bevel=.05); cyl(.13, .12, chrome(), (0, -.04, 2.38), (90, 0, 0), .03, e)
    for i in range(4): box((.2, .03, .2), mat(GRN3, .3, coat=.5), (-.52, -.09, 1.72 - i * .42), par=e, bevel=.03); box((.8 - (i % 2) * .2, .02, .07), mat('#9FB1B6', .6), (.12 - (i % 2) * .1, -.09, 1.76 - i * .42), par=e, bevel=.005); box((.5, .02, .05), mat('#C6D2D5', .6), (-.03, -.09, 1.64 - i * .42), par=e, bevel=.005)
    return (0, -8, 2.2)
GRN3 = '#12A05A'
def drop():
    q = [(0, 1.5)] + [(.82 * math.sin(R(a)) * (math.sin(R(a / 2)) ** 1.5), .35 + 1.15 * math.cos(R(a)) - .5 * 0) for a in range(6, 180, 4)] + [(0, -.8)]
    lathe(q, mat('#C81E2B', .08, coat=1)); return (0, -8, 1.2)
def shield():
    f = lambda k: [(x * k, z * k) for x, z in ((0, 1.35), (.45, 1.14), (1.0, 1.02), (1.04, .3), (.9, -.36), (.55, -.92), (0, -1.35), (-.55, -.92), (-.9, -.36), (-1.04, .3), (-1.0, 1.02), (-.45, 1.14))]
    e = empty((0, 0, 0), (0, 0, 20)); prism(f(1), .34, chrome(), bevel=.1, par=e); prism(f(.87), .42, mat(TEAL, .22, coat=1), bevel=.07, par=e); wave([(-.42, -.25, .05), (-.1, -.25, -.3), (.48, -.25, .42)], .09, mat('#F4F7F8', .3, coat=.6), e); return (0, -8, 1.3)
def package():
    e = empty((0, 0, 0), (0, 0, 32)); c = mat('#C98F55', .6); box((1.7, 1.5, 1.2), c, (0, 0, .6), par=e, bevel=.03); box((.36, 1.51, 1.205), mat(TEAL, .3, coat=.6), (0, 0, .6), par=e, bevel=.02); box((.5, .02, .36), mat('#EDF2F3', .5), (-.54, -.755, .36), par=e, bevel=.01); cross(.22, .02, mat(TEAL, .4), (-.54, -.77, .38), par=e); return (0, -8, 4)
def xray():
    e = empty((0, 0, 0), (-6, 0, 18)); prism(rrect(1.9, 2.2, .12), .1, mat('#16242B', .3, coat=.8), (0, 0, 1.1), bevel=.035, par=e); box((1.7, .03, 2.0), mat('#0C3F55', .2, coat=1, emit=.25), (0, -.06, 1.1), par=e, bevel=.03); g = mat('#CDEFF7', .4, emit=.7)
    for i in range(6): box((.15, .02, .13), g, (0, -.085, 1.82 - i * .27), par=e, bevel=.03)
    for i in range(5):
        for s in (-1, 1): k = (.5, .62, .68, .66, .56)[i]; tube([(s * .08, -.085, 1.74 - i * .27), (s * k * .75, -.085, 1.78 - i * .27), (s * k, -.085, 1.56 - i * .27), (s * k * .55, -.085, 1.42 - i * .27)], .036, g, e)
    tube([(-.74, -.085, 1.94), (-.36, -.085, 1.99), (0, -.085, 1.92)], .045, g, e); tube([(.74, -.085, 1.94), (.36, -.085, 1.99), (0, -.085, 1.92)], .045, g, e); return (0, -8, 2)
def monitor():
    e = empty((0, 0, 0), (0, 0, 22)); w = mat('#DDE4E7', .3, coat=.5); box((2.3, .5, 1.6), w, (0, 0, 1.0), par=e, bevel=.12); box((1.6, .04, 1.2), mat('#07171D', .08, coat=1), (-.24, -.25, 1.02), par=e, bevel=.04); box((1.3, .7, .16), mat(DEEP, .35), (0, 0, .1), par=e, bevel=.05)
    z = lambda b, k: [(x, -.285, b + y * k) for x, y in ((-.96, 0), (-.7, 0), (-.63, .1), (-.56, -.14), (-.48, .42), (-.4, -.18), (-.33, 0), (-.05, 0), (.02, .1), (.09, -.14), (.17, .42), (.25, -.18), (.32, 0), (.46, 0))]
    wave(z(1.32, .55), .022, mat('#2EE08A', .3, emit=1.2), e); wave(z(1.0, .3), .02, mat('#3FC7F2', .3, emit=1.2), e); wave(z(.68, .35), .02, mat('#FFC23D', .3, emit=1.2), e)
    for i, c in enumerate((TEAL, '#D22F33', '#8D989D')): cyl(.12, .1, mat(c, .25, coat=.8), (.84, -.26, 1.4 - i * .38), (90, 0, 0), .03, e)
    tube([(-.6, 0, 1.75), (-.5, 0, 2.02), (.5, 0, 2.02), (.6, 0, 1.75)], .06, mat(DEEP, .35), e); return (0, -8, 2.2)
for f in (heart, tooth, bone, eye, brain, cream, babybottle, inhaler, thermometer, syringe, bandage, clipboard, drop, shield, package, xray, monitor): FN[f.__name__] = f

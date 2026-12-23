"""The places the predicaments happen in, each a small set on a round board. A place returns where pawns stand: the rescuer's spot first, then the others'."""
import math, random

import bmesh, bpy
from mathutils import Vector, noise
from kit import ball, box, cyl, cut, empty, fin, glow, lamp, mat, tube

G = 0.043  # the top of every board
STAND = (math.pi / 2, 0, 0)
WHITE, INK, GOLD = "f2ead9", "22262b", "d9a53a"


def slab(m, rx, ry, h, z, n=96, loc=(0, 0), par=None):
    o = cyl(m, 1, h, (*loc, z), par, n=n, bevel=0.004); o.scale = (rx, ry, 1); return o


def board(top, rx=0.47, ry=0.42, rough=0.9, bump=0.0, scale=60, coat=0):
    slab(mat("3c2416", 0.45, coat=0.3), rx, ry, 0.05, 0.012)
    slab(mat(top, rough, bump=bump, scale=scale, coat=coat), rx - 0.02, ry - 0.02, 0.05, G - 0.025)


def tree(x, y, k=1.0, snow=False, z=G):
    sp = mat("2f5b34", 0.9, bump=0.6, scale=50)
    cyl(mat("6b4a32", 0.8), 0.010*k, 0.05*k, (x, y, z+0.02*k), None)
    for t in range(4):
        cyl(sp, (0.062-0.012*t)*k, 0.075*k, (x, y, z+(0.07+0.045*t)*k), None, r2=0.004, n=18)
        if snow: cyl(mat("eef5fa", 0.6, sub=0.2), (0.046-0.010*t)*k, 0.055*k, (x, y, z+(0.083+0.045*t)*k), None, r2=0.003, n=18)


def leafy(x, y, k=1.0, apples=0):
    cyl(mat("6b4a32", 0.8, bump=0.4), 0.016*k, 0.13*k, (x, y, G+0.06*k), None, r2=0.011*k)
    g = mat("4f8a3a", 0.9, bump=0.9, scale=45)
    for dx, dy, dz, r in ((0, 0, 0.17, 0.075), (-0.05, 0.01, 0.145, 0.05), (0.052, 0, 0.15, 0.052), (0.01, -0.03, 0.205, 0.05)):
        ball(g, r*k, (x+dx*k, y+dy*k, G+dz*k), None)
    q = random.Random(4)
    for _ in range(apples):
        a = q.uniform(-1.1, 1.1); ball(mat("c8352b", 0.3, coat=0.5), 0.011*k, (x+0.075*k*math.sin(a), y-0.072*k*math.cos(a), G+q.uniform(0.13, 0.21)*k), None)


def window(x, y, z, w, h, par=None, lit="ffc46b", k=3.0, frame=WHITE):
    f = mat(frame, 0.6)
    box(f, (w+0.018, 0.012, h+0.018), (x, y, z), par, bevel=0.002)
    box(glow(lit, k), (w, 0.014, h), (x, y-0.001, z), par, bevel=0)
    box(f, (0.005, 0.016, h), (x, y-0.002, z), par, bevel=0); box(f, (w, 0.016, 0.005), (x, y-0.002, z), par, bevel=0)


def door(x, y, z, w, h, col, par=None, frame=WHITE):
    box(mat(frame, 0.6), (w+0.018, 0.012, h+0.009), (x, y, z+(h+0.009)/2), par, bevel=0.002)
    box(mat(col, 0.5, coat=0.2), (w, 0.014, h), (x, y-0.002, z+h/2), par, bevel=0.002)
    ball(mat(GOLD, 0.25, 1), 0.0055, (x+w*0.36, y-0.013, z+h*0.47), par)


def chair(x, y, col, r=0.0, k=1.0, z=G):
    e = empty(None, (x, y, z), (0, 0, r)); e.scale = (k,)*3; w = mat(col, 0.5, bump=0.2, scale=20)
    box(w, (0.075, 0.070, 0.010), (0, 0, 0.066), e, bevel=0.003)
    for sx in (-1, 1):
        for sy in (-1, 1): cyl(w, 0.0055, 0.066, (sx*0.030, sy*0.028, 0.033), e)
        cyl(w, 0.0055, 0.085, (sx*0.030, 0.030, 0.108), e)
    box(w, (0.072, 0.008, 0.030), (0, 0.030, 0.135), e, bevel=0.003)
    return e


def living():
    board("a9774a", rough=0.45, bump=0.2, scale=14, coat=0.25)
    slab(mat("b8453a", 0.95, bump=0.6, scale=120), 0.235, 0.155, 0.006, G+0.002, loc=(0, -0.10)); slab(mat("e9c98f", 0.95, bump=0.6, scale=120), 0.195, 0.120, 0.006, G+0.0035, loc=(0, -0.10))
    e = empty(None, (0, 0.27, G)); w = mat("4b8f8c", 0.85)
    box(w, (0.64, 0.02, 0.33), (0, 0, 0.165), e, bevel=0.003); box(mat(WHITE, 0.6), (0.64, 0.026, 0.022), (0, 0, 0.011), e, bevel=0.002)
    door(0.225, -0.012, 0, 0.105, 0.245, "8a4b2c", e); window(-0.20, -0.012, 0.215, 0.12, 0.12, e, "9cc4ff", 1.6)
    box(mat(GOLD, 0.3, 1), (0.09, 0.010, 0.07), (0.02, -0.013, 0.235), e, bevel=0.003); box(mat("dfe7d5", 0.7), (0.074, 0.012, 0.054), (0.02, -0.014, 0.235), e, bevel=0)
    ball(mat("c98f52", 0.6), 0.013, (0.02, -0.018, 0.237), e, (1, 0.3, 1))
    s = empty(None, (-0.03, 0.17, G)); c = mat("e0a030", 0.9, bump=0.5, scale=110)
    box(c, (0.33, 0.125, 0.06), (0, 0, 0.045), s, bevel=0.016); box(c, (0.33, 0.045, 0.145), (0, 0.055, 0.085), s, bevel=0.018)
    for q in (-1, 1): box(c, (0.045, 0.13, 0.10), (q*0.165, 0, 0.062), s, bevel=0.018); box(c, (0.135, 0.095, 0.03), (q*0.071, -0.012, 0.085), s, bevel=0.012)
    box(mat("2d62b8", 0.9, bump=0.5, scale=110), (0.06, 0.025, 0.06), (-0.105, 0.012, 0.128), s, rot=(-0.3, 0.25, 0), bevel=0.012)
    cyl(mat(INK, 0.4), 0.030, 0.008, (-0.285, 0.10, G+0.004), None); cyl(mat(INK, 0.4), 0.0045, 0.235, (-0.285, 0.10, G+0.12), None)
    cyl(glow("ffcf86", 4.5), 0.047, 0.055, (-0.285, 0.10, G+0.255), None, r2=0.030); lamp("POINT", None, (-0.285, 0.06, G+0.20), 1.6, (1, 0.68, 0.34), 0.03)
    cyl(mat("c9643f", 0.7), 0.022, 0.04, (0.315, 0.12, G+0.02), None, r2=0.028)
    for i in range(9): a = i*0.7; tube([(0.315, 0.12, G+0.035), (0.315+0.025*math.cos(a), 0.12+0.025*math.sin(a), G+0.105), (0.315+0.06*math.cos(a), 0.12+0.06*math.sin(a), G+0.10+0.012*(i % 3))], 0.0045, mat("3f7d3a", 0.7), None)
    return [(0.02, -0.10), (-0.17, -0.06), (0.19, -0.05), (-0.09, -0.21), (0.13, -0.21), (0.27, 0.03)]


def horse(x, y, r=0, k=1.0):
    e = empty(None, (x, y, G), (0, 0, r)); e.scale = (k,)*3; b = mat("a5622f", 0.55, coat=0.25); d = mat("3a2115", 0.7, bump=0.5, scale=70)
    ball(b, 0.06, (0, 0, 0.145), e, (1.45, 0.78, 0.85)); ball(b, 0.050, (-0.055, 0, 0.152), e, (1, 0.95, 1)); ball(b, 0.047, (0.055, 0, 0.152), e, (1, 0.95, 1))
    for sx in (-0.062, 0.062):
        for sy in (-0.026, 0.026): cyl(b, 0.012, 0.11, (sx, sy, 0.062), e, r2=0.017); cyl(d, 0.0145, 0.018, (sx, sy, 0.009), e)
    tube([(0.065, 0, 0.165), (0.095, 0, 0.215), (0.112, 0, 0.255)], 0.027, b, e); ball(b, 0.029, (0.120, 0, 0.262), e, (1.1, 0.85, 0.95)); ball(b, 0.021, (0.155, 0, 0.243), e, (1.25, 0.85, 0.9))
    for q in (-1, 1):
        cyl(b, 0.008, 0.028, (0.108, q*0.014, 0.297), e, r2=0.001); ball(mat("0d0a08", 0.2, coat=1), 0.0055, (0.134, q*0.022, 0.270), e); ball(d, 0.0035, (0.177, q*0.009, 0.247), e)
    for i in range(7): ball(d, 0.014, (0.098-0.011*i, 0, 0.292-0.017*i), e, (0.9, 0.55, 1.1))
    tube([(-0.10, 0, 0.17), (-0.135, 0, 0.15), (-0.140, 0, 0.08)], 0.012, d, e)
    return e


def street():
    board("6f747c", bump=0.5, scale=120)
    e = empty(None, (0, 0.235, G)); w = mat("d8b48a", 0.85, bump=0.2, scale=50)
    box(w, (0.52, 0.17, 0.52), (0, 0, 0.26), e, bevel=0.003); box(mat("5a5f68", 0.6), (0.54, 0.19, 0.016), (0, 0, 0.527), e, bevel=0.003)
    q = random.Random(8)
    for f in range(5):
        for i in range(5):
            x, z = -0.20+0.10*i, 0.055+0.101*f
            if f == 0 and i == 2: continue
            on = q.random() < 0.55; window(x, -0.087, z+0.008, 0.052, 0.056, e, "ffc46b" if on else "33465e", 2.8 if on else 0.35)
        if f: box(mat("b9936b", 0.8), (0.52, 0.176, 0.006), (0, 0, 0.101*f), e, bevel=0)
    door(0, -0.087, 0, 0.062, 0.088, "2f6b4f", e); box(mat("5a5f68", 0.6), (0.11, 0.05, 0.007), (0, -0.105, 0.100), e, bevel=0.002)
    box(mat("a9adb3", 0.9), (0.60, 0.055, 0.012), (0, 0.115, G+0.004), None, bevel=0.002)
    for x in (-0.25, 0.25): cyl(mat(INK, 0.4), 0.0045, 0.21, (x*1.14, 0.105, G+0.105), None); ball(glow("ffdca0", 6), 0.016, (x*1.14, 0.105, G+0.22), None)
    horse(-0.105, 0.035, -0.25, 1.05)
    return [(0.06, -0.07), (0.17, 0.02), (0.18, -0.15), (-0.15, -0.14), (0.0, -0.21), (0.26, -0.06)]


def ice():
    board("0c4a63", rough=0.08, bump=0.5, scale=7, coat=1); top = G+0.050
    m = mat("dff1f6", 0.32, bump=0.35, scale=16, sub=0.25, coat=0.3); N = 72; bm = bmesh.new(); rr = []
    for k in range(N):
        a = math.tau*k/N; rr.append(0.30*(1+0.13*noise.noise(Vector((math.cos(a)*1.3, math.sin(a)*1.3, 5)))+0.05*noise.noise(Vector((math.cos(a)*5, math.sin(a)*5, 2)))))
    R = [[bm.verts.new((q*rr[k]*1.08*math.cos(math.tau*k/N), q*rr[k]*0.92*math.sin(math.tau*k/N), z)) for k in range(N)] for q, z in ((0.93, 0), (1.02, 0.02), (1.0, 0.043), (0.965, 0.052))]
    for a, b in zip(R, R[1:]):
        for k in range(N): bm.faces.new((a[k], a[(k+1) % N], b[(k+1) % N], b[k]))
    bm.faces.new(R[-1]); fin(bm, m, "floe", None, (0, 0, G-0.002), (0, 0, 0.4))
    cyl(mat("062a3a", 0.05, coat=1), 0.045, 0.004, (0.13, -0.15, top), None)
    w = mat("c98f52", 0.55, bump=0.3, scale=20); e = empty(None, (-0.17, -0.12, top), (0, 0, 0.3)); box(w, (0.085, 0.085, 0.012), (0, 0, 0.075), e, bevel=0.003)
    for sx in (-1, 1):
        for sy in (-1, 1): cyl(w, 0.006, 0.075, (sx*0.033, sy*0.033, 0.037), e)
    cyl(mat("c0392b", 0.3, coat=0.6), 0.020, 0.075, (-0.075, -0.19, top+0.0375), None, bevel=0.003); cyl(mat("e8e4da", 0.35), 0.0165, 0.022, (-0.075, -0.19, top+0.086), None, bevel=0.003)
    for i, (x, y, r) in enumerate([(-0.36, -0.20, 0.05), (0.36, 0.16, 0.045), (0.38, -0.16, 0.035), (-0.33, 0.22, 0.04)]): cyl(m, r, 0.03, (x, y, G+0.008), None, rot=(0.05*(-1)**i, 0.05, i), n=7, bevel=0.006)
    return [(0.02, -0.01, top), (-0.08, 0.13, top), (0.17, 0.04, top), (0.07, 0.15, top), (-0.20, 0.08, top), (0.03, -0.17, top)]


def shore():
    board("0c4a63", rough=0.08, bump=0.5, scale=7, coat=1)
    bm = bmesh.new(); N = 80; rr = []
    for k in range(N):
        a = math.pi*2*k/N; rr.append(1+0.10*noise.noise(Vector((math.cos(a)*1.6, math.sin(a)*1.6, 3))))
    for m, s, z, h in ((mat("d9bd84", 0.95, bump=0.5, scale=150), 1.0, G+0.004, 0.014), (mat("5c8f42", 0.95, bump=0.9, scale=90), 0.90, G+0.012, 0.022)):
        bm = bmesh.new(); P = [(0.44*s*rr[k]*math.cos(math.tau*k/N), 0.235+0.17*s*rr[k]*math.sin(math.tau*k/N)) for k in range(N)]
        P = [(x, min(y, math.sqrt(max(0, 1-(x/0.445)**2))*0.395)) for x, y in P]
        lo = [bm.verts.new((x, y, z-h/2)) for x, y in P]; hi = [bm.verts.new((x, y, z+h/2)) for x, y in P]
        for k in range(N): bm.faces.new((lo[k], lo[(k+1) % N], hi[(k+1) % N], hi[k]))
        bm.faces.new(hi); fin(bm, m, "land", None, (0, 0, 0), (0, 0, 0), bevel=0.003)
    w = mat("b98a5a", 0.65, bump=0.4, scale=24); top = G+0.052
    for i in range(12): box(w, (0.215, 0.0275, 0.010), (0.02, 0.155-0.031*i, top-0.005), None, rot=(0, 0, 0.012*(-1)**i), bevel=0.002)
    for y in (0.13, -0.02, -0.17):
        for q in (-1, 1): cyl(mat("7a5636", 0.8, bump=0.4), 0.010, 0.095, (0.02+q*0.108, y, G+0.028), None, bevel=0.002)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.030, minor_radius=0.009, location=(0.128, -0.17, top+0.012), rotation=(0.1, math.pi/2, 0))
    o = bpy.context.object; o.data.materials.append(mat("d8562c", 0.4, coat=0.4)); [setattr(p, "use_smooth", True) for p in o.data.polygons]
    for x, y, r in ((-0.29, -0.13, 0.055), (-0.245, -0.165, 0.033), (0.31, -0.16, 0.036)):
        o = ball(mat("8a8f92", 0.9, bump=0.9, scale=30), r, (x, y, G-0.004), None, (1.15, 0.9, 0.62), n=14)
    for x, y, n in ((-0.21, 0.04, 9), (0.27, 0.03, 8)):
        for i in range(n):
            a = i*2.4; X, Y, h = x+0.012*math.sqrt(i)*math.cos(a), y+0.012*math.sqrt(i)*math.sin(a), 0.10+0.03*math.sin(i*1.7)
            cyl(mat("7d9a4a", 0.8), 0.0022, h, (X, Y, G+h/2), None, n=8); cyl(mat("5b3a24", 0.9), 0.0055, 0.026, (X, Y, G+h), None, n=12, bevel=0.002)
    tree(-0.33, 0.20, 1.15, z=G+0.02); tree(-0.23, 0.29, 0.9, z=G+0.02); tree(0.33, 0.21, 1.25, z=G+0.02); tree(0.22, 0.30, 0.85, z=G+0.02)
    cyl(mat("5b87b5", 0.35, 0.3), 0.017, 0.032, (0.085, 0.03, top+0.016), None, r2=0.021, bevel=0.001)
    return [(0.02, -0.10, top), (0.02, 0.06, top), (-0.13, 0.17, G+0.023), (0.17, 0.17, G+0.023), (-0.05, 0.26, G+0.023), (0.10, 0.27, G+0.023)]


def curtain(x0, x1, y, z0, z1, col, n=5, par=None):
    m = mat(col, 0.85, bump=0.2, scale=90); bm = bmesh.new(); K = 80
    r = [[bm.verts.new((x0+(x1-x0)*i/K, y+0.013*math.sin(math.tau*n*i/K), z)) for i in range(K+1)] for z in (z0, z1)]
    for i in range(K): bm.faces.new((r[0][i], r[0][i+1], r[1][i+1], r[1][i]))
    o = fin(bm, m, "curtain", par, (0, 0, 0), (0, 0, 0), smooth=True); s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = 0.004


def stage():
    board("5a3324", rough=0.6, bump=0.2)
    w = mat("c08a52", 0.4, bump=0.3, scale=16, coat=0.3); top = G+0.065
    box(mat("7a2430", 0.7), (0.64, 0.34, 0.06), (0, 0.10, G+0.030), None, bevel=0.003)
    for i in range(11): box(w, (0.66, 0.031, 0.010), (0, -0.063+0.0325*i, top-0.005), None, bevel=0.0015)
    for q in (-1, 1):
        cyl(mat(GOLD, 0.3, 0.8), 0.009, 0.40, (q*0.315, 0.235, top+0.20), None); curtain(q*0.31, q*0.17, 0.215, top, top+0.375, "a3202e", 4)
        for x in (0.09, 0.18, 0.27): cyl(glow("ffe0a0", 7), 0.010, 0.008, (q*x, -0.085, G+0.052), None, STAND)
    curtain(-0.175, 0.175, 0.255, top, top+0.375, "5c1626", 9); curtain(-0.32, 0.32, 0.205, top+0.325, top+0.40, "c22a38", 12)
    cyl(mat(GOLD, 0.3, 0.8), 0.007, 0.66, (0, 0.225, top+0.40), None, (0, math.pi/2, 0))
    k = mat(INK, 0.35, 0.4); cyl(k, 0.026, 0.006, (0.075, -0.045, top+0.003), None); cyl(k, 0.0035, 0.155, (0.075, -0.045, top+0.08), None)
    tube([(0.075, -0.045, top+0.155), (0.066, -0.040, top+0.168)], 0.006, k, None, smooth=False); ball(mat("a9b0b6", 0.35, 0.9, bump=0.6, scale=400), 0.012, (0.060, -0.036, top+0.176), None)
    for x in (-0.24, -0.08, 0.08, 0.24): chair(x, -0.235, "3f5a78", math.pi, 0.72)
    return [(0.0, 0.0, top), (0.17, 0.04, top), (-0.17, 0.04, top), (-0.09, 0.13, top), (0.11, 0.14, top), (-0.25, -0.02, top)]


def flower(x, y, z, r, col, par=None):
    ball(mat(col, 0.8), r, (x, y, z), par, (1, 0.8, 0.9), n=12)


def wedding():
    board("b07f55", rough=0.4, bump=0.2, scale=14, coat=0.3)
    box(mat("b2374a", 0.95, bump=0.5, scale=120), (0.15, 0.55, 0.004), (0, -0.05, G+0.002), None, bevel=0)
    q = random.Random(2); cols = ("f4c6cf", "fbf3e6", "e88a9a", "f7dba2")
    pts = [(-0.155, 0), (-0.155, 0.22)] + [(0.155*math.cos(math.radians(a)), 0.22+0.155*math.sin(math.radians(a))) for a in range(165, 0, -15)] + [(0.155, 0.22), (0.155, 0)]
    tube([(x, 0.22, G+z) for x, z in pts], 0.007, mat(WHITE, 0.5), None, smooth=False)
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        L = math.hypot(x1-x0, z1-z0)
        for i in range(max(2, int(L/0.013))):
            t = q.random(); flower(x0+(x1-x0)*t+q.uniform(-.014, .014), 0.22+q.uniform(-0.018, 0.010), G+max(0.01, z0+(z1-z0)*t+q.uniform(-.014, .014)), q.uniform(0.009, 0.017), q.choice(cols) if q.random() < 0.72 else "5b8a48")
    cyl(mat("fbf7ee", 0.9), 0.082, 0.085, (0.245, 0.09, G+0.0425), None, r2=0.074, bevel=0.003)
    ic = mat("fff8ec", 0.45, sub=0.3, coat=0.2); z = G+0.085
    for r, h in ((0.056, 0.042), (0.041, 0.038), (0.026, 0.034)):
        cyl(ic, r, h, (0.245, 0.09, z+h/2), None, bevel=0.004)
        for i in range(16): a = math.tau*i/16; ball(mat("f0a6b4", 0.5), 0.0055*(0.7+r*6), (0.245+r*math.cos(a), 0.09+r*math.sin(a), z+0.004), None, n=10)
        z += h
    ball(mat("d8354a", 0.3, coat=0.6), 0.010, (0.241, 0.088, z+0.009), None); ball(mat("d8354a", 0.3, coat=0.6), 0.010, (0.251, 0.088, z+0.009), None)
    for y in (0.0, -0.15): chair(-0.235, y, WHITE, -math.pi/2, 0.95); chair(0.235 if y else 0.33, y, WHITE, math.pi/2, 0.95)
    for i in range(60): box(mat(q.choice(cols), 0.8), (0.008, 0.006, 0.001), (q.uniform(-0.36, 0.36), q.uniform(-0.33, 0.15), G+0.0045), None, (0, 0, q.uniform(0, 3)), bevel=0)
    return [(0.0, -0.03), (-0.08, 0.13), (0.08, 0.13), (-0.13, -0.14), (0.13, -0.14), (0.0, -0.22)]


def garden():
    board("4d7a35", rough=0.95, bump=0.9, scale=90)
    e = empty(None, (-0.05, 0.20, G)); y_ = mat("d9b04a", 0.7, bump=0.3, scale=30); wh = mat(WHITE, 0.6)
    box(y_, (0.36, 0.20, 0.19), (0, 0, 0.095), e, bevel=0.003)
    for i in range(13): box(y_, (0.005, 0.006, 0.19), (-0.17+0.0283*i, -0.102, 0.095), e, bevel=0.001)
    for s in (-1, 1): box(wh, (0.012, 0.012, 0.19), (s*0.178, -0.100, 0.095), e, bevel=0.002)
    r = mat("8c3a2c", 0.7, bump=0.4, scale=30)
    for s in (-1, 1): box(r, (0.41, 0.155, 0.014), (0, s*0.062, 0.232), e, rot=(-s*0.72, 0, 0), bevel=0.003)
    for s in (-1, 1): cut([(-0.10, 0), (0.10, 0), (0, 0.088)], 0, y_, e, th=0.004).matrix_local = __import__("mathutils").Matrix.Translation((s*0.174, 0, 0.19)) @ __import__("mathutils").Euler((math.pi/2, 0, math.pi/2)).to_matrix().to_4x4()
    box(mat("a5654a", 0.8, bump=0.5), (0.04, 0.04, 0.09), (0.11, 0.03, 0.285), e, bevel=0.002)
    door(-0.04, -0.106, 0, 0.066, 0.135, "35566b", e); window(-0.125, -0.106, 0.105, 0.058, 0.062, e); window(0.085, -0.106, 0.105, 0.10, 0.062, e)
    box(mat("9aa0a5", 0.9), (0.09, 0.05, 0.012), (-0.04, -0.13, 0.006), e, bevel=0.003)
    for i in range(4): slab(mat("a7a59c", 0.95, bump=0.4), 0.028, 0.019, 0.006, G+0.001, n=9, loc=(-0.085+0.012*(i % 2), 0.035-0.062*i))
    leafy(0.27, 0.13, 1.25, 9)
    k = empty(None, (0.255, -0.045, G), (0, 0, -0.35)); red = mat("9b3428", 0.7, bump=0.3, scale=30)
    box(red, (0.085, 0.085, 0.06), (0, 0, 0.03), k, bevel=0.002); cut([(-0.0425, 0), (0.0425, 0), (0, 0.036)], -0.0385, red, k, th=0.004, loc=(0, 0.06))
    for s in (-1, 1): box(mat("3b4046", 0.6), (0.062, 0.10, 0.007), (s*0.024, 0, 0.082), k, rot=(0, s*0.70, 0), bevel=0.002)
    cyl(mat("0f0c0a", 1), 0.021, 0.004, (0, -0.0425, 0.032), k, STAND); box(mat("0f0c0a", 1), (0.042, 0.004, 0.032), (0, -0.0425, 0.016), k, bevel=0)
    for q in (-1, 1):
        for i in range(8):
            a = math.radians(188+i*9.5) if q < 0 else math.radians(352-i*9.5); X, Y = 0.415*math.cos(a), 0.365*math.sin(a)
            if abs(X) > 0.10: box(wh, (0.022, 0.006, 0.062), (X, Y, G+0.031), None, (0, 0, a+math.pi/2), bevel=0.002)
    q = random.Random(6)
    for i in range(16): x = -0.225+0.017*(i % 6)+q.uniform(-.004, .004) if i < 12 else q.uniform(0.02, 0.12); cyl(mat("3f7d3a", 0.8), 0.0018, 0.03, (x, 0.075, G+0.015), None, n=6); flower(x, 0.073, G+0.033, 0.0085, q.choice(("e25a4a", "f2c84b", "e78ab0")))
    return [(0.03, -0.06), (-0.20, 0.01), (0.14, 0.04), (-0.15, -0.15), (0.13, -0.17), (0.0, -0.21)]


def finish():
    board("4d7a35", rough=0.95, bump=0.9, scale=90)
    box(mat("4b4f57", 0.9, bump=0.5, scale=150), (0.40, 0.66, 0.006), (0, -0.02, G+0.002), None, bevel=0.002)
    for q in (-1, 1): box(mat("f3f1ea", 0.8), (0.007, 0.64, 0.007), (q*0.185, -0.02, G+0.002), None, bevel=0)
    for i in range(20):
        for j in range(3): box(mat("f3f1ea" if (i+j) % 2 else "15171a", 0.8), (0.0185, 0.0185, 0.008), (-0.176+0.0185*i, 0.055+0.0185*j, G+0.002), None, bevel=0)
    for q in (-1, 1): cyl(mat("d8562c", 0.4, coat=0.4), 0.013, 0.37, (q*0.215, 0.10, G+0.185), None); cyl(mat(INK, 0.5), 0.032, 0.012, (q*0.215, 0.10, G+0.006), None, bevel=0.003)
    box(mat("d8562c", 0.5), (0.46, 0.022, 0.10), (0, 0.10, G+0.34), None, bevel=0.004)
    for i in range(22):
        for j in range(4): box(mat("f3f1ea" if (i+j) % 2 else "15171a", 0.7), (0.0195, 0.003, 0.0195), (-0.205+0.0195*i, 0.088, G+0.311+0.0195*j), None, bevel=0)
    for q in (-1, 1):
        for i in range(4):
            y = 0.02-0.085*i; x = q*(0.235+0.0*i); cyl(mat("e8e4da", 0.4), 0.004, 0.06, (x, y, G+0.03), None)
            if i < 3: box(mat(("2d62b8", "f2b632", "2aa6a0")[i % 3], 0.6), (0.004, 0.075, 0.034), (x, y-0.0425, G+0.038), None, bevel=0.001)
    tube([(-0.205, -0.02, G+0.10), (-0.08, -0.055, G+0.093), (0.06, -0.06, G+0.090), (0.205, -0.02, G+0.10)], 0.004, mat("d12839", 0.5), None).scale = (1, 1, 1)
    leafy(-0.33, 0.12, 0.95); leafy(0.34, 0.10, 1.05); tree(-0.25, 0.27, 1.0); tree(0.24, 0.28, 1.2)
    return [(0.0, -0.13), (-0.12, 0.16), (0.11, 0.18), (0.0, 0.25), (-0.27, -0.09), (0.27, -0.09)]


def shop():
    board("d9d4c8", rough=0.35, coat=0.35)
    for i in range(-4, 5):
        for j in range(-4, 4):
            if (i+j) % 2 and (i*0.09/0.44)**2+((j+.5)*0.09/0.39)**2 < 0.80: box(mat("9fb7a5", 0.35, coat=0.35), (0.0895, 0.0895, 0.002), (i*0.09, (j+.5)*0.09, G+0.0005), None, bevel=0)
    q = random.Random(9); s = empty(None, (0, 0.25, G)); w = mat("e8e4da", 0.6)
    box(mat("35566b", 0.8), (0.60, 0.014, 0.38), (0, 0.045, 0.19), s, bevel=0.002)
    for z in (0.012, 0.10, 0.19, 0.28): box(w, (0.60, 0.085, 0.010), (0, 0, z), s, bevel=0.002)
    for x in (-0.30, 0, 0.30): box(w, (0.012, 0.09, 0.36), (x, 0, 0.18), s, bevel=0.002)
    P = ("d8562c", "f2b632", "2aa6a0", "2d62b8", "b43a8e", "6fa04a", "e8dcc0")
    for z in (0.017, 0.105, 0.195, 0.285):
        x = -0.275
        while x < 0.275:
            t, c = q.randrange(3), q.choice(P); d = q.uniform(0.020, 0.034); h = q.uniform(0.038, 0.066)
            if abs(x+d/2) > 0.012:
                if t == 0: box(mat(c, 0.5), (d*0.92, 0.04, h), (x+d/2, -0.012, z+h/2), s, bevel=0.002)
                elif t == 1: cyl(mat(c, 0.35, coat=0.3), d*0.44, h*0.8, (x+d/2, -0.012, z+h*0.4), s, bevel=0.002)
                else: cyl(mat(c, 0.2, coat=0.6), d*0.36, h*0.7, (x+d/2, -0.012, z+h*0.35), s); cyl(mat(c, 0.2, coat=0.6), d*0.14, h*0.35, (x+d/2, -0.012, z+h*0.83), s)
            x += d+0.004
    c = empty(None, (0.02, -0.055, G)); box(mat("c08a52", 0.5, bump=0.3, scale=16), (0.40, 0.10, 0.085), (0, 0, 0.0425), c, bevel=0.004); box(mat("e8e4da", 0.4), (0.415, 0.112, 0.008), (0, 0, 0.089), c, bevel=0.002)
    box(mat("1c1e22", 0.55), (0.25, 0.072, 0.003), (-0.065, 0, 0.0945), c, bevel=0)
    box(mat("3a3f47", 0.4), (0.075, 0.065, 0.030), (0.145, 0, 0.108), c, bevel=0.004); box(mat("3a3f47", 0.4), (0.070, 0.010, 0.050), (0.145, 0.020, 0.147), c, rot=(-0.25, 0, 0), bevel=0.003); box(glow("7fe0c0", 2.2), (0.058, 0.004, 0.038), (0.145, 0.0135, 0.147), c, rot=(-0.25, 0, 0), bevel=0)
    b = empty(c, (-0.095, 0, 0.096), (0, 0, 0.2)); pk = mat("f3cbd3", 0.7)
    box(pk, (0.085, 0.060, 0.004), (0, 0, 0.002), b, bevel=0)
    for sx in (-1, 1): box(pk, (0.003, 0.060, 0.028), (sx*0.0425, 0, 0.015), b, bevel=0)
    for sy in (-1, 1): box(pk, (0.085, 0.003, 0.028), (0, sy*0.030, 0.015), b, bevel=0)
    box(pk, (0.085, 0.060, 0.003), (0, 0.040, 0.052), b, rot=(1.2, 0, 0), bevel=0)
    return [(0.05, 0.08), (-0.12, 0.10), (-0.26, -0.03), (-0.19, -0.19), (0.0, -0.21), (0.19, -0.18)]


def zoo():
    board("b3a184", rough=0.95, bump=0.8, scale=70)
    slab(mat("cdb06a", 0.98, bump=1, scale=60), 0.27, 0.16, 0.012, G+0.004, loc=(0, 0.13)); st = mat("8a8f92", 0.95, bump=0.9, scale=22)
    for x, y, r in ((-0.20, 0.22, 0.075), (-0.12, 0.25, 0.058), (0.21, 0.24, 0.062)): ball(st, r, (x, y, G+r*0.45), None, (1.1, 0.9, 0.95), n=12)
    tube([(0.11, 0.22, G), (0.125, 0.21, G+0.13), (0.10, 0.20, G+0.25)], 0.014, mat("6b4a32", 0.85, bump=0.6), None); tube([(0.12, 0.21, G+0.15), (0.06, 0.20, G+0.19), (0.01, 0.20, G+0.185)], 0.009, mat("6b4a32", 0.85, bump=0.6), None)
    b = mat("3e444c", 0.35, 0.6); zt = G+0.33; X, Y0, Y1 = 0.28, 0.03, 0.30
    for z in (G+0.012, zt):
        for y in (Y0, Y1): cyl(b, 0.006, 2*X, (0, y, z), None, (0, math.pi/2, 0))
        for q in (-1, 1): cyl(b, 0.006, Y1-Y0, (q*X, (Y0+Y1)/2, z), None, STAND)
    for i in range(15):
        x = -X+2*X*i/14
        for y in (Y0, Y1): cyl(b, 0.0034 if 0 < i < 14 else 0.008, zt-G, (x, y, (zt+G)/2), None, n=14)
    for i in range(1, 6):
        for q in (-1, 1): cyl(b, 0.0034, zt-G, (q*X, Y0+(Y1-Y0)*i/6, (zt+G)/2), None, n=14)
    s = empty(None, (0.215, -0.03, G), (0, 0, -0.12)); cyl(mat("6b4a32", 0.8), 0.006, 0.10, (0, 0.004, 0.05), s); box(mat("2f6b4f", 0.6), (0.085, 0.008, 0.055), (0, 0, 0.105), s, bevel=0.003)
    for r, p in ((0.011, (0, 0.100)), (0.0055, (-0.014, 0.113)), (0.0055, (-0.005, 0.119)), (0.0055, (0.006, 0.119)), (0.0055, (0.015, 0.113))): cyl(mat(WHITE, 0.7), r, 0.003, (p[0], -0.005, p[1]), s, STAND)
    leafy(-0.355, 0.12, 0.8); leafy(0.36, 0.13, 0.85)
    return [(-0.03, 0.12), (-0.20, -0.07), (-0.08, -0.12), (0.08, -0.12), (-0.18, -0.20), (0.19, -0.19)]


def car():
    board("4d7a35", rough=0.95, bump=0.9, scale=90)
    slab(mat("4b4f57", 0.9, bump=0.5, scale=150), 0.448, 0.13, 0.008, G+0.001, loc=(0, -0.055))
    for i in range(-3, 4): box(mat("f3f1ea", 0.8), (0.065, 0.008, 0.002), (0.125*i, -0.135, G+0.005), None, bevel=0)
    c = empty(None, (0, -0.03, G+0.012)); r = mat("c8352b", 0.25, coat=0.9); k = mat("1b1d21", 0.7); cr = mat("cfd4d8", 0.18, 1)
    side = [(-0.27, 0.035), (-0.275, 0.085), (-0.255, 0.115), (-0.165, 0.125), (0.105, 0.120), (0.225, 0.105), (0.27, 0.085), (0.275, 0.035)]
    for y in (-0.083, 0.083):
        o = cut(side, y, r, c, th=0.008, bevel=0.004)
    for x0, x1, z in ((-0.265, -0.165, 0.112), (0.115, 0.265, 0.104)): box(r, (x1-x0, 0.17, 0.018), ((x0+x1)/2, 0, z), c, rot=(0, 0.03 if x0 > 0 else -0.05, 0), bevel=0.007)
    for x in (-0.268, 0.268): box(r, (0.018, 0.17, 0.065), (x, 0, 0.068), c, bevel=0.007); box(cr, (0.016, 0.19, 0.016), (x*1.05, 0, 0.040), c, bevel=0.006)
    box(k, (0.52, 0.16, 0.012), (0, 0, 0.032), c, bevel=0)
    box(mat("e7d3ae", 0.7), (0.05, 0.15, 0.10), (-0.155, 0, 0.09), c, bevel=0.014); box(mat("e7d3ae", 0.7), (0.035, 0.15, 0.10), (-0.015, 0, 0.085), c, bevel=0.012)
    f = empty(c, (0.112, 0, 0.115), (0, -0.42, 0)); box(cr, (0.006, 0.165, 0.006), (0, 0, 0.078), f, bevel=0.002); [box(cr, (0.006, 0.006, 0.080), (0, q*0.080, 0.039), f, bevel=0.002) for q in (-1, 1)]
    for x in (-0.175, 0.175):
        for y in (-0.093, 0.093):
            cyl(k, 0.046, 0.030, (x, y, 0.034), c, STAND, n=48, bevel=0.007); cyl(cr, 0.024, 0.033, (x, y, 0.034), c, STAND, n=32, bevel=0.003)
    for y in (-0.062, 0.062): ball(glow("ffeab8", 6), 0.014, (0.276, y, 0.078), c); ball(mat("8c1a1a", 0.3), 0.010, (-0.277, y, 0.080), c)
    box(cr, (0.03, 0.004, 0.006), (0.045, -0.096, 0.098), c, bevel=0.002)
    tree(-0.31, 0.19, 1.2); tree(-0.19, 0.27, 1.0); tree(0.30, 0.20, 1.35); leafy(0.13, 0.27, 1.1); tree(0.02, 0.31, 0.9)
    z = G+0.05
    return [(0.055, -0.065, z), (-0.090, -0.065, z), (-0.085, 0.015, z), (0.055, 0.015, z), (-0.16, -0.24), (0.16, -0.24)]


def classroom():
    board("b98a5a", rough=0.45, bump=0.2, scale=14, coat=0.25)
    e = empty(None, (0, 0.26, G)); box(mat("e3d6b4", 0.85), (0.64, 0.02, 0.36), (0, 0, 0.18), e, bevel=0.003)
    box(mat("a8703c", 0.5), (0.43, 0.014, 0.215), (0, -0.014, 0.225), e, bevel=0.003); box(mat("1f4a3a", 0.85), (0.405, 0.016, 0.19), (0, -0.015, 0.225), e, bevel=0)
    ch = mat("f4f1e6", 0.95)
    def S(cx, *st):
        for p in st: tube([(cx+x*0.05, -0.0245, 0.225+z*0.055) for x, z in p], 0.0028, ch, e, smooth=len(p) > 2)
    S(-0.115, [(0, 1.0), (-0.1, 0.2), (-1.0, -1.0)], [(-0.05, 0.3), (0.35, -0.45), (1.0, -1.0)])
    S(0.0, [(-1, 0.3), (1, 0.3)], [(0, 1.0), (-0.1, 0.1), (-1.0, -1.0)], [(0.0, 0.25), (0.35, -0.45), (1.0, -1.0)])
    S(0.115, [(0, 1.0), (0, -0.8)], [(-0.9, 0.2), (-0.9, -0.8)], [(-0.9, -0.8), (0.9, -0.8)], [(0.9, 0.2), (0.9, -0.8)])
    box(mat("a8703c", 0.5), (0.40, 0.028, 0.008), (0, -0.030, 0.118), e, bevel=0.002)
    d = mat("c98f52", 0.45, bump=0.3, scale=18, coat=0.2)
    box(d, (0.20, 0.085, 0.010), (-0.195, 0.11, G+0.105), None, bevel=0.003); box(d, (0.18, 0.008, 0.08), (-0.195, 0.085, G+0.06), None, bevel=0.002)
    for x in (-0.285, -0.105): box(d, (0.010, 0.075, 0.10), (x, 0.11, G+0.05), None, bevel=0.002)
    ball(mat("2f7fb0", 0.3, coat=0.5), 0.030, (-0.245, 0.11, G+0.152), None); cyl(mat(GOLD, 0.3, 0.8), 0.018, 0.006, (-0.245, 0.11, G+0.113), None); q = random.Random(3)
    for _ in range(9): v = Vector((q.uniform(-1, 1), q.uniform(-1, -0.1), q.uniform(-.8, .8))).normalized()*0.0225; ball(mat("6fa04a", 0.5), 0.0105, (-0.245+v.x, 0.11+v.y, G+0.152+v.z), None, n=12)
    ball(mat("c8352b", 0.3, coat=0.5), 0.012, (-0.145, 0.10, G+0.122), None)
    for x, y in ((-0.20, -0.13), (0.0, -0.17), (0.20, -0.13)):
        box(d, (0.115, 0.062, 0.008), (x, y, G+0.076), None, bevel=0.002)
        for sx in (-1, 1): [cyl(mat("5a6068", 0.4, 0.6), 0.004, 0.074, (x+sx*0.049, y+sy*0.024, G+0.037), None) for sy in (-1, 1)]
        box(mat(q.choice(("d8562c", "2d62b8", "2aa6a0")), 0.7), (0.036, 0.026, 0.005), (x-0.018, y, G+0.082), None, rot=(0, 0, 0.2), bevel=0.001)
    return [(0.05, 0.10), (0.0, -0.255), (-0.19, -0.215), (0.19, -0.215), (0.24, 0.05), (0.14, 0.00)]


def plane():
    board("dfe9f2", rough=0.8)
    cl = mat("f4f8fc", 0.9, sub=0.3); q = random.Random(5)
    for i in range(34):
        a = math.tau*i/34; r = q.uniform(0.045, 0.075); ball(cl, r, (0.40*math.cos(a), 0.34*math.sin(a), G+0.004), None, (1.2, 1, 0.75), n=20)
    e = empty(None, (0, 0.03, G+0.055)); w = mat("f1efe9", 0.4, coat=0.4); fl = mat("5b6f8a", 0.95, bump=0.4, scale=120)
    box(w, (0.62, 0.285, 0.030), (0, 0.0, -0.022), e, bevel=0.014); box(fl, (0.60, 0.26, 0.004), (0, 0, -0.005), e, bevel=0)
    bm = bmesh.new(); K = 24; A = [math.radians(-6+66*i/K) for i in range(K+1)]
    rows = [[bm.verts.new((x, -0.045+0.185*math.cos(a), 0.05+0.30*math.sin(a))) for a in A] for x in (-0.31, 0.31)]
    for i in range(K): bm.faces.new((rows[0][i], rows[0][i+1], rows[1][i+1], rows[1][i]))
    o = fin(bm, w, "hull", e, (0, 0, 0), (0, 0, 0), smooth=True); s = o.modifiers.new("s", "SOLIDIFY"); s.thickness = 0.010; s.offset = 0
    for i in range(5):
        x = -0.245+0.098*i
        cyl(mat("c9cfd6", 0.5), 0.032, 0.010, (x, 0.106, 0.215), e, (math.pi/2+0.38, 0, 0), n=40).scale = (0.85, 1.15, 1); cyl(glow("8fc4ff", 2.2), 0.026, 0.012, (x, 0.103, 0.214), e, (math.pi/2+0.38, 0, 0), n=40).scale = (0.85, 1.15, 1)
    door(0.245, 0.120, 0, 0.075, 0.165, "9aa7b5", e, frame="c9cfd6"); cyl(glow("ff6a4a", 5), 0.006, 0.006, (0.245, 0.108, 0.187), e, STAND)
    se = mat("2d62b8", 0.8, bump=0.3, scale=120)
    for x in (-0.225, -0.10, 0.025):
        for y in (0.055, -0.075):
            box(se, (0.065, 0.075, 0.022), (x, y, 0.040), e, bevel=0.007); box(se, (0.018, 0.075, 0.115), (x-0.034, y, 0.085), e, rot=(0, -0.12, 0), bevel=0.007); box(mat(WHITE, 0.8), (0.010, 0.050, 0.025), (x-0.030, y, 0.135), e, rot=(0, -0.12, 0), bevel=0.003); box(mat("4a5058", 0.5), (0.045, 0.05, 0.030), (x, y, 0.013), e, bevel=0.002)
    z = G+0.055-0.003; S = z+0.053
    return [(0.145, -0.02, z), (0.025, -0.045, S), (-0.10, -0.045, S), (-0.225, -0.045, S), (0.03, 0.085, S), (-0.10, 0.085, S)]


def snowhill():
    board("a9c3dc", rough=0.7, bump=0.3, scale=40)
    sn = mat("c3d6e8", 0.7, bump=0.35, scale=26, sub=0.1)
    bm = bmesh.new(); K, N = 26, 72; H = lambda r: 0.165*(0.5+0.5*math.cos(math.pi*min(1, r)))
    rows = [[bm.verts.new((0.27*(k/K)*math.cos(math.tau*i/N), 0.23*(k/K)*math.sin(math.tau*i/N), H(max(0, (k/K-0.22)/0.78)))) for i in range(N)] for k in range(1, K+1)]
    top = bm.verts.new((0, 0, H(0)))
    for i in range(N):
        bm.faces.new((top, rows[0][i], rows[0][(i+1) % N]))
        for a, b in zip(rows, rows[1:]): bm.faces.new((a[i], b[i], b[(i+1) % N], a[(i+1) % N]))
    fin(bm, sn, "hill", None, (-0.17, 0.14, G-0.003), (0, 0, 0), smooth=True)
    e = empty(None, (0.17, 0.15, G), (0, 0, -0.10)); e.scale = (1.3,)*3; w = mat("a8452f", 0.75, bump=0.3, scale=40)
    box(w, (0.24, 0.15, 0.155), (0, 0, 0.0775), e, bevel=0.003); box(mat("4a3a30", 0.7), (0.27, 0.18, 0.012), (0, 0, 0.161), e, bevel=0.002); box(sn, (0.268, 0.178, 0.022), (0, 0, 0.176), e, bevel=0.010)
    window(0.075, -0.077, 0.080, 0.062, 0.062, e, k=4); window(-0.082, -0.077, 0.080, 0.05, 0.062, e, k=4); door(-0.005, -0.077, 0, 0.056, 0.108, "2f6b4f", e)
    for i in range(12): box(mat("f3f1ea" if i % 2 else "c8352b", 0.7), (0.0195, 0.052, 0.004), (-0.107+0.0195*i, -0.098, 0.135), e, rot=(0.42, 0, 0), bevel=0)
    b, R = (0.150, -0.045), 0.078; ball(mat("f2f7fb", 0.7, bump=0.35, scale=26, sub=0.2), R, (*b, G+R-0.006), None, n=40)
    red, z = mat("d8562c", 0.95, bump=0.8, scale=130), G+2*R-0.022
    h = empty(None, (b[0]+0.022, b[1]-0.030, z), (0.42, 0.30, 0)); ball(red, 0.030, (0, 0, 0.004), h, (1, 1, 0.95)); cyl(mat(WHITE, 0.95, bump=0.8, scale=130), 0.0325, 0.016, (0, 0, 0.002), h, bevel=0.006); ball(mat(WHITE, 0.95, bump=1, scale=130), 0.012, (0, 0, 0.038), h)
    for i in range(7):   # the way it came down
        t = i/6; ball(mat("d3e0ec", 0.7), 0.020+0.010*t, (-0.09+0.17*t, 0.02-0.05*t, G-0.003+0.055*(1-t)**2), None, (1.3, 1, 0.12), n=16)
    tree(-0.36, 0.05, 0.95, True); tree(-0.33, 0.24, 1.1, True); tree(0.37, 0.05, 0.75, True); tree(0.05, 0.33, 1.1, True)
    zt = G+0.160
    return [(-0.12, 0.08, zt), (-0.20, 0.13, zt), (-0.10, 0.17, zt), (0.27, -0.08), (-0.02, -0.18), (-0.18, -0.17)]


def museum():
    board("e6e1d6", rough=0.2, coat=0.6)
    for i in range(-4, 5):
        for j in range(-4, 4):
            if (i+j) % 2 and (i*0.09/0.44)**2+((j+.5)*0.09/0.39)**2 < 0.80: box(mat("3d4450", 0.2, coat=0.6), (0.0895, 0.0895, 0.002), (i*0.09, (j+.5)*0.09, G+0.0005), None, bevel=0)
    e = empty(None, (0, 0.27, G)); box(mat("7b2f3a", 0.9), (0.62, 0.02, 0.36), (0, 0, 0.18), e, bevel=0.003); ma = mat("efeae0", 0.3, coat=0.3)
    for x in (-0.275, 0.275):
        cyl(ma, 0.023, 0.33, (x, -0.035, 0.18), e, r2=0.019); box(ma, (0.062, 0.062, 0.018), (x, -0.035, 0.009), e, bevel=0.003); box(ma, (0.062, 0.062, 0.018), (x, -0.035, 0.351), e, bevel=0.003)
        for i in range(10): a = math.tau*i/10; cyl(ma, 0.004, 0.31, (x+0.0205*math.cos(a), -0.035+0.0205*math.sin(a), 0.18), e, n=8)
    box(mat(GOLD, 0.3, 0.9, bump=0.5, scale=90), (0.165, 0.018, 0.195), (-0.12, -0.016, 0.235), e, bevel=0.007); box(mat("22403a", 0.6), (0.130, 0.020, 0.160), (-0.12, -0.017, 0.235), e, bevel=0)
    pa = lambda p, c, y: cut(p, y, mat(c, 0.7), e, th=0.0008, bevel=0, loc=(-0.12, 0.235))
    ov = lambda cx, cz, rx, rz: [(cx+rx*math.cos(math.tau*i/30), cz+rz*math.sin(math.tau*i/30)) for i in range(30)]
    pa([(-0.055, -0.079), (0.055, -0.079), (0.044, -0.025), (0.018, -0.008), (-0.018, -0.008), (-0.044, -0.025)], "7a1f2c", -0.0285); pa(ov(0, 0.018, 0.022, 0.028), "e6b890", -0.0300)
    pa([(-0.024, 0.037), (-0.028, 0.068), (-0.012, 0.054), (0, 0.072), (0.012, 0.054), (0.028, 0.068), (0.024, 0.037)], GOLD, -0.0312); pa(ov(0, 0.001, 0.015, 0.012), "8c5a34", -0.0312)
    for q in (-1, 1): pa(ov(q*0.008, 0.021, 0.0026, 0.0032), "1a1412", -0.0316)
    g, v = mat(GOLD, 0.25, 0.9), mat("a3202e", 0.85, bump=0.4, scale=120)   # the king's chair, one leg gone
    slab(mat("b9b2a4", 0.4), 0.135, 0.090, 0.016, G+0.008, loc=(0.10, 0.12)); c = empty(None, (0.10, 0.12, G+0.021), (0, 0.23, -0.15)); c.scale = (1.3,)*3
    box(g, (0.095, 0.080, 0.012), (0, 0, 0.060), c, bevel=0.003); box(v, (0.080, 0.068, 0.016), (0, -0.002, 0.070), c, bevel=0.007); box(g, (0.095, 0.012, 0.125), (0, 0.036, 0.128), c, bevel=0.004); box(v, (0.070, 0.014, 0.090), (0, 0.033, 0.125), c, bevel=0.006)
    for sx in (-1, 1): ball(g, 0.010, (sx*0.043, 0.036, 0.198), c); box(g, (0.009, 0.070, 0.008), (sx*0.045, 0, 0.102), c, bevel=0.003); cyl(g, 0.0045, 0.035, (sx*0.045, -0.030, 0.082), c)
    ball(g, 0.013, (0, 0.036, 0.200), c)
    for sx, sy in ((-1, -1), (-1, 1), (1, 1)): cyl(g, 0.0065, 0.056 if sx < 0 else 0.034, (sx*0.040, sy*0.032, 0.028 if sx < 0 else 0.042), c)
    cyl(g, 0.0065, 0.054, (0.19, 0.03, G+0.0075), None, (0, math.pi/2, 0.6)); box(g, (0.02, 0.009, 0.007), (0.15, 0.015, G+0.004), None, (0, 0, 0.9), bevel=0.002)
    P = [(-0.235, 0.09), (-0.125, 0.06), (0.235, 0.0), (0.275, 0.10)]
    for x, y in P: cyl(g, 0.018, 0.006, (x, y, G+0.003), None, bevel=0.002); cyl(g, 0.004, 0.095, (x, y, G+0.05), None); ball(g, 0.008, (x, y, G+0.100), None)
    for (x0, y0), (x1, y1) in ((P[0], P[1]), (P[2], P[3])): tube([(x0, y0, G+0.090), ((2*x0+x1)/3, (2*y0+y1)/3, G+0.052), ((x0+2*x1)/3, (y0+2*y1)/3, G+0.052), (x1, y1, G+0.090)], 0.0055, v, None)
    return [(0.03, -0.03), (-0.22, -0.02), (-0.13, -0.13), (0.17, -0.14), (0.02, -0.20), (0.27, -0.08)]


def woods():
    board("3f5f30", rough=0.98, bump=1, scale=70)
    for x, y, k in ((-0.35, 0.10, 1.5), (-0.26, 0.21, 1.9), (-0.13, 0.29, 1.75), (0.02, 0.33, 2.0), (0.16, 0.28, 1.7), (0.27, 0.20, 2.0), (0.36, 0.08, 1.55), (-0.38, -0.07, 1.0), (0.39, -0.08, 0.95), (-0.03, 0.22, 1.2)): tree(x, y, k)
    b, t = mat("5b3f2a", 0.9, bump=1, scale=50), mat("d8b27a", 0.7, bump=0.2, scale=30); s = (0.0, 0.055)
    cyl(b, 0.078, 0.062, (*s, G+0.031), None, r2=0.064, n=22, bevel=0.003); cyl(t, 0.060, 0.004, (*s, G+0.063), None, n=40)
    for r in (0.018, 0.033, 0.047):
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.0012, location=(*s, G+0.0655)); bpy.context.object.data.materials.append(mat("a07a48", 0.8))
    for a in (0.4, 1.9, 3.3, 4.4, 5.5): tube([(s[0]+0.055*math.cos(a), s[1]+0.055*math.sin(a), G+0.022), (s[0]+0.092*math.cos(a), s[1]+0.092*math.sin(a), G+0.010), (s[0]+0.128*math.cos(a+.15), s[1]+0.128*math.sin(a+.15), G-0.004)], 0.012, b, None)
    for x, y, k in ((0.115, -0.03, 1.0), (0.137, -0.012, 0.7), (-0.225, -0.02, 0.9), (-0.10, -0.29, 0.8)):
        cyl(mat("f3ead8", 0.8), 0.007*k, 0.032*k, (x, y, G+0.016*k), None); ball(mat("c8352b", 0.4, coat=0.4), 0.020*k, (x, y, G+0.031*k), None, (1, 1, 0.62))
        for i in range(5): a = i*1.3; ball(mat(WHITE, 0.7), 0.0032*k, (x+0.012*k*math.cos(a), y+0.012*k*math.sin(a), G+0.0405*k), None, n=10)
    q = random.Random(7); path = mat("8a6c48", 0.98, bump=0.7, scale=90)   # the path goes round the stump and back to it
    for i in range(26): a = math.radians(-215+i*9.8); slab(path, 0.036, 0.028, 0.004, G, n=11, loc=(0.23*math.cos(a), 0.0+0.20*math.sin(a)))
    for _ in range(26): a, r = q.uniform(0, 6.28), q.uniform(0.6, 0.97); x, y = 0.42*r*math.cos(a), 0.37*r*math.sin(a); [tube([(x, y, G), (x+d, y, G+0.024)], 0.0016, mat("6f9a48", 0.9), None, smooth=False) for d in (-0.007, 0, 0.007)]
    return [(0.0, 0.05, G+0.065), (-0.16, -0.05), (-0.09, -0.16), (0.03, -0.19), (0.15, -0.14), (0.22, -0.02)]


def podium():
    """the end of the evening: the best three, then the others on the floor"""
    board("b07f55", rough=0.4, bump=0.2, scale=14, coat=0.3); w = mat("c98f52", 0.5, bump=0.3, scale=16, coat=0.2)
    steps = ((0, 0.04, 0.15), (-0.185, 0.06, 0.10), (0.185, 0.06, 0.06))
    for x, y, h in steps: cyl(w, 0.09, h, (x, y, G+h/2), None, n=80, bevel=0.006)
    q = random.Random(5)
    for _ in range(90):
        a, r = q.uniform(0, math.tau), math.sqrt(q.random())*0.95
        box(mat(q.choice(("2aa6a0", "f2b632", "d8562c", "2d62b8", "b43a8e")), 0.6), (0.016, 0.010, 0.0012), (0.44*r*math.cos(a), 0.39*r*math.sin(a), G+0.001), None, (0, 0, q.uniform(0, 3)), bevel=0)
    return [(x, y, G+h) for x, y, h in steps] + [(-0.27, -0.15), (0.27, -0.15), (0.0, -0.22)]


def bets():
    """two felts on the bare table; the first six spots are on the left one, the next six on the right"""
    out = []
    for x0, c in ((-0.205, "3f8f5a"), (0.205, "a03a34")):
        cyl(mat("2b1a10", 0.5, coat=0.3), 0.168, 0.008, (x0, -0.10, 0.004), None, n=80, bevel=0.002)
        cyl(mat(c, 0.95, bump=0.5, scale=160), 0.160, 0.010, (x0, -0.10, 0.005), None, n=80, bevel=0.002)
        out += [(x0+x, -0.10+y, 0.010) for x, y in ((0, -0.02), (-0.085, 0.045), (0.085, 0.045), (-0.075, -0.085), (0.075, -0.085), (0, 0.095))]
    return out


PLACES = {f.__name__: f for f in (living, street, ice, shore, stage, wedding, garden, finish, shop, zoo, car, classroom, plane, snowhill, museum, woods, podium, bets)}

# what stands nearer than this y is drawn again over the pawns behind it
FRONT = {"ice": -0.05, "shop": 0.02, "zoo": 0.05, "car": -0.10, "stage": -0.03}

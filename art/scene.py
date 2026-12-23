"""Draws one layer of the game's table with Blender: scene.py LAYER OUT SAMPLES SCALE. layers.sh names the layers.

  room.tall|wide.empty|granny|pirate|official|child   the opaque back: wall, table and the judge's shadow
  place.<name>.back|front   a board cut out; front is only what stands before the rescuer's pawn
  pawn.<colour>.any         a pawn with its own soft shadow
"""
import json, math, os, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
# the modelling helpers are khe-sites' film kit, from the checkout beside this repo's main one
main = subprocess.run(["git", "-C", str(HERE), "rev-parse", "--path-format=absolute", "--git-common-dir"], capture_output=True, text=True, check=True).stdout.strip()
sys.path[:0] = [str(HERE), str(Path(main).parent.parent / "khe-sites" / "film")]
import bmesh, bpy
from bpy_extras.object_utils import world_to_camera_view as in_picture
from mathutils import Vector
from kit import ball, box, cut, cycles, empty, fin, lamp, lin, link, mat, sc
import places

LAYER, OUT, SAMPLES, SCALE = sys.argv[sys.argv.index("--") + 1:][:4]
SCALE = float(SCALE); OUT = os.path.abspath(OUT)
kind, name, who = LAYER.split(".")
CUT = kind != "room"
# a phone shows the tall room; the wide one covers everything from a square tablet to a TV. The cut-outs serve all
W, H, CAM = (1536, 768, ((0, -2.2, 0.95), (0, 0, 0.36))) if name == "wide" else (600 if CUT else 390, 844, ((0, -2.55, 1.02), (0, 0, 0.40)))
COL = {"teal": "2aa6a0", "gold": "f2b632", "red": "d8562c", "blue": "2d62b8", "pink": "b43a8e", "white": "ece6d8"}

PROF = [(0.056,0),(0.056,0.014),(0.046,0.024),(0.033,0.060),(0.024,0.105),(0.020,0.128),(0.034,0.136),(0.034,0.143),(0.018,0.150)]
def pawn(c, loc, s=1.0, lean=(0,0,0), par=None):
    p = empty(par, loc, lean); p.scale = (s,)*3
    m = mat(COL[c], 0.36, coat=0.5)
    bm = bmesh.new(); N = 64
    rings = [[bm.verts.new((r*math.cos(2*math.pi*k/N), r*math.sin(2*math.pi*k/N), z)) for k in range(N)] for r, z in PROF]
    for q, w in zip(rings, rings[1:]):
        for k in range(N): bm.faces.new((q[k], q[(k+1)%N], w[(k+1)%N], w[k]))
    fin(bm, m, "pawn", p, (0,0,0), (0,0,0), smooth=True)
    ball(m, 0.041, (0,0,0.184), p, n=48)
    return p

def room(wall="6a45a6", table="5a3823", half=0.95):
    m = mat(wall, 0.95)
    WALL.append(box(m, (max(6, half*2.2), 0.05, 5), (0, 1.02, 1.5), None, bevel=0))
    for s in (-1, 1): WALL.append(box(m, (0.05, 5, 5), (s*half, -1.2, 1.5), None, bevel=0))
    box(mat(table, 0.42, bump=0.4, scale=9, coat=0.3), (half*2, 4, 0.06), (0, -0.9, -0.03), None, bevel=0)

def camera(loc, at, lens=62):
    c = bpy.data.cameras.new("c"); c.lens = lens; c.sensor_fit = "VERTICAL"; c.sensor_height = 36
    o = link(bpy.data.objects.new("c", c)); o.location = loc
    o.rotation_euler = (Vector(at)-Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    sc.camera = o

def ell(cx, cz, rx, rz, a=0, b=360, n=40):
    return [(cx+rx*math.cos(math.radians(a+(b-a)*i/n)), cz+rz*math.sin(math.radians(a+(b-a)*i/n))) for i in range(n+1)]


def smooth_poly(p, it=3):
    for _ in range(it):
        q = []
        for i in range(len(p)):
            (x0, y0), (x1, y1) = p[i], p[(i+1) % len(p)]
            q += [(0.75*x0+0.25*x1, 0.75*y0+0.25*y1), (0.25*x0+0.75*x1, 0.25*y0+0.75*y1)]
        p = q
    return p

def mirror(half): return half + [(-x, z) for x, z in reversed(half)]

WALL = []
def judge(kind, power=30, tint=(1, 0.70, 0.46), k=1.0, top=1.10, ox=0.0, sx=0.0):
    """a paper cut no one sees before a lamp that lights only the wall: its shadow is the judge"""
    y, src = 0.32, Vector((sx, -0.55, 0.42)); f = (0.995-src.y)/(y-src.y)
    m = mat("000000", 1)
    P = lambda x, z: (sx + (x*k+ox-sx)/f, src.z + (top + z*k - src.z)/f)          # wall coordinates, z down from the top of the head
    parts = []
    def c(*polys):
        o = cut([[P(x, z) for x, z in p] for p in polys], y+0.0015*len(parts), m, None, th=0.0004, bevel=0)
        o.visible_camera = False; parts.append(o)
    ring = lambda cx, cz, r, r2=None: ell(cx, cz, r, r2 or r)
    if kind == "granny":
        c(ring(0, 0.0, 0.062, 0.055))
        head = smooth_poly(mirror([(0.05,-0.045),(0.115,-0.085),(0.128,-0.17),(0.118,-0.25),(0.075,-0.31),(0.02,-0.33)]))
        c(head, ring(-0.052,-0.175,0.034), ring(0.052,-0.175,0.034), smooth_poly([(-0.035,-0.252),(0,-0.262),(0.035,-0.252),(0.028,-0.268),(0,-0.28),(-0.028,-0.268)],2))
        for q in (-1, 1): c(ring(q*0.052 + 0.008, -0.182, 0.013))      # she looks down at you over the glasses
        for q in (-1, 1): c(ring(q*0.128, -0.19, 0.022, 0.03))
        c(smooth_poly(mirror([(0.05,-0.29),(0.06,-0.335),(0.17,-0.365),(0.30,-0.42),(0.40,-0.56),(0.45,-0.9),(0.46,-1.6),(0.46,-2.6)]), 3))
        c([(0.262,-0.50),(0.276,-0.50),(0.292,-0.17),(0.278,-0.17)]); c(ring(0.287,-0.12,0.046,0.058)); c(ring(0.272,-0.40,0.036,0.03))
    if kind == "pirate":
        hat = smooth_poly(mirror([(0.05,0.05),(0.12,0.0),(0.225,-0.10),(0.19,-0.125),(0.09,-0.10)]), 2)
        c(hat, ring(0,-0.03,0.026,0.024), ring(0.0,-0.062,0.013,0.010))
        for q in (-1, 1): c(ring(q*0.009,-0.030,0.006))
        c(smooth_poly(mirror([(0.10,-0.085),(0.12,-0.17),(0.12,-0.25),(0.08,-0.31)])), ring(0.048,-0.165,0.026,0.020), smooth_poly([(-0.045,-0.232),(0.05,-0.222),(0.05,-0.236),(0,-0.250),(-0.04,-0.246)],2))
        c(ring(0.040,-0.168,0.011))
        c(smooth_poly([(-0.10,-0.25),(0.10,-0.25),(0.09,-0.36),(0.03,-0.44),(0,-0.47),(-0.03,-0.44),(-0.09,-0.36)],2))
        c(smooth_poly(mirror([(0.05,-0.27),(0.08,-0.34),(0.24,-0.35),(0.34,-0.42),(0.42,-0.58),(0.45,-0.9),(0.46,-1.6),(0.46,-2.6)]), 3))
        c(smooth_poly([(-0.345,-0.52),(-0.315,-0.40),(-0.325,-0.29),(-0.30,-0.215),(-0.25,-0.20),(-0.215,-0.235),(-0.19,-0.262),(-0.205,-0.30),(-0.225,-0.275),(-0.215,-0.33),(-0.235,-0.40),(-0.30,-0.44)],2), ring(-0.252,-0.238,0.0095))
    if kind == "official":
        # bald, a tuft over each ear, glasses with the lids half down, a loose tie, a mug of coffee
        c(smooth_poly(mirror([(0.04,-0.005),(0.095,-0.05),(0.112,-0.14),(0.108,-0.24),(0.085,-0.315),(0.03,-0.345)]), 3), ring(-0.050,-0.170,0.036,0.030), ring(0.050,-0.170,0.036,0.030), smooth_poly([(-0.034,-0.286),(0,-0.268),(0.034,-0.286),(0.030,-0.294),(0,-0.279),(-0.030,-0.294)],2))
        for q in (-1, 1):
            c(smooth_poly([(q*0.092,-0.130),(q*0.092,-0.186),(q*0.008,-0.164),(q*0.010,-0.130)], 1)); c(ring(q*0.050,-0.187,0.010))      # lids and what is left of the eyes
            c(ring(q*0.122,-0.185,0.020,0.030)); c(smooth_poly([(q*0.098,-0.075),(q*0.150,-0.095),(q*0.165,-0.135),(q*0.140,-0.160),(q*0.108,-0.150)], 2))
        c(smooth_poly(mirror([(0.045,-0.31),(0.055,-0.365),(0.15,-0.41),(0.28,-0.47),(0.36,-0.60),(0.40,-0.9),(0.41,-1.6),(0.41,-2.6)]), 3))
        c(smooth_poly([(-0.33,-0.62),(-0.36,-0.50),(-0.345,-0.36),(-0.30,-0.33),(-0.265,-0.37),(-0.27,-0.48),(-0.26,-0.60)], 2))
        c([(-0.355,-0.225),(-0.255,-0.225),(-0.260,-0.345),(-0.350,-0.345)]); c(ring(-0.245,-0.282,0.034,0.038), ring(-0.245,-0.282,0.019,0.023))
        for x in (-0.330, -0.285): c(smooth_poly([(x,-0.205),(x+0.016,-0.170),(x+0.002,-0.135),(x+0.016,-0.095),(x+0.024,-0.095),(x+0.012,-0.135),(x+0.026,-0.170),(x+0.010,-0.205)], 2))
    if kind == "child":
        # six years old: a paper crown, two bunches, a gap where a tooth was, a lollipop
        c([(-0.115,-0.075),(-0.125,0.045),(-0.066,-0.012),(0,0.070),(0.066,-0.012),(0.125,0.045),(0.115,-0.075)])
        c(smooth_poly(mirror([(0.05,-0.045),(0.130,-0.075),(0.158,-0.17),(0.146,-0.265),(0.085,-0.330),(0.02,-0.342)]), 3), ring(-0.058,-0.175,0.036,0.040), ring(0.058,-0.175,0.036,0.040), smooth_poly([(-0.062,-0.252),(0,-0.262),(0.062,-0.252),(0.046,-0.290),(0,-0.305),(-0.046,-0.290)],2))
        for q in (-1, 1):
            c(ring(q*0.058 - 0.010, -0.170, 0.017, 0.020)); c(ring(q*0.205,-0.165,0.052,0.060)); c(smooth_poly([(q*0.19,-0.20),(q*0.245,-0.22),(q*0.255,-0.30),(q*0.215,-0.285)],2)); c(ring(q*0.158,-0.150,0.020))
        c([(0.006,-0.250),(0.028,-0.250),(0.027,-0.274),(0.007,-0.274)])
        c(smooth_poly(mirror([(0.04,-0.32),(0.05,-0.36),(0.13,-0.385),(0.22,-0.44),(0.27,-0.56),(0.31,-0.9),(0.34,-1.6),(0.34,-2.6)]), 3))
        c(smooth_poly([(0.20,-0.56),(0.27,-0.50),(0.315,-0.43),(0.355,-0.43),(0.35,-0.50),(0.29,-0.62)],2)); c([(0.325,-0.50),(0.337,-0.50),(0.345,-0.26),(0.333,-0.26)]); c(ring(0.340,-0.215,0.058))
    l = lamp("POINT", None, src, power*2.1, tint, 0.004)
    rc = bpy.data.collections.new("wall"); bc = bpy.data.collections.new("cut")
    for o in WALL: rc.objects.link(o)
    for o in parts: bc.objects.link(o)
    l.light_linking.receiver_collection = rc; l.light_linking.blocker_collection = bc
    return l

def glowwall(power=2.2, col=(0.72, 0.50, 1), at=(0, 1, 0.62)):
    l = lamp("POINT", None, (at[0], 0.35, 0.62), power*5.5, col, 0.15)
    rc = bpy.data.collections.new("w2"); [rc.objects.link(o) for o in WALL]; l.light_linking.receiver_collection = rc

def offwall(l, spec=1.0):
    l.data.specular_factor = spec; l.visible_glossy = spec > 0.07
    if not WALL: return l
    c = bpy.data.collections.new("no wall")
    for o in WALL: c.objects.link(o)
    l.light_linking.receiver_collection = c
    for x in c.collection_objects: x.light_linking.link_state = "EXCLUDE"
    return l
def fill(k=1.0):
    offwall(lamp("AREA", None, (-0.8, -0.4, 0.95), 7*k, (0.45, 0.6, 1), 0.4, at=(0, 0.1, 0.1)), 0.4)
    offwall(lamp("AREA", None, (0.7, 0.75, 0.9), 8*k, (0.80, 0.6, 1), 0.3, at=(0, 0, 0.15)), 0.05)
def key(k=1.0): offwall(lamp("AREA", None, (0.35, -0.95, 1.25), 24*k, (1, 0.86, 0.68), 0.30, at=(0, 0, 0.1)), 0.2)


room(half=1.75 if name == "wide" else 0.95)
table = sc.collection.objects[-1]
at = places.PLACES[name]() if kind == "place" else [(0, 0)]
if kind == "pawn":
    table.location.z = places.G - 0.03
    pawn(name, (0, 0, places.G), 0.80)
# a place's own lamp lights the place, not the table, where the board's edge would throw a black spot
own = bpy.data.collections.new("not the table"); own.objects.link(table)
for x in own.collection_objects: x.light_linking.link_state = "EXCLUDE"
for o in sc.objects:
    if o.type == "LIGHT": o.light_linking.receiver_collection = own
if kind == "room" and who != "empty": key(1.15); fill(); judge(who, 30, tint=(1, 0.74, 0.44), top=(1.0 if who == "child" else 1.10) - (0.17 if name == "wide" else 0))
elif kind == "room": fill(0.6); key(0.35); glowwall(3.2 if name == "wide" else 2.2)
else: key(); fill(); glowwall(2.2)
if name == "wide" and who == "empty": [glowwall(1.4, at=(x, 1, 0.62)) for x in (-1.1, 1.1)]
if CUT:
    sc.render.film_transparent = True; table.is_shadow_catcher = True
    for o in WALL: o.visible_camera = False; o.is_shadow_catcher = True      # or their own shade on the table is caught as black bars
if who == "front":
    table.visible_camera = False; bpy.context.view_layer.update()
    for o in sc.objects:
        if o.type not in ("MESH", "CURVE"): continue
        v = [o.matrix_world @ Vector(q) for q in o.bound_box]
        o.is_holdout = not (max(q.y for q in v) < places.FRONT[name] and max(q.z for q in v) > places.G + 0.03)
camera(*CAM, 62)
if CUT:
    # where each pawn's foot is, how tall a pawn standing there is, in shares of the picture, and whether it stands before the front
    sc.render.resolution_x, sc.render.resolution_y = W, H; bpy.context.view_layer.update()
    def foot(p):
        a, b = (in_picture(sc, sc.camera, Vector((*p[:2], z))) for z in (p[2], p[2] + 0.18))
        return [round(a.x, 4), round(1 - a.y, 4), round(b.y - a.y, 4), p[1] < places.FRONT.get(name, -9)]
    json.dump([foot((*p, places.G)[:3]) for p in at], open(OUT[:-4] + ".json", "w"))

cycles(int(SAMPLES), int(W*SCALE), int(H*SCALE))
if kind == "pawn":
    sc.render.use_border = True      # the rest of the picture is empty
    sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = 0.40, 0.62, 0.24, 0.42
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = lin("2b1c52"); w.node_tree.nodes["Background"].inputs[1].default_value = 0.35
sc.render.filepath = OUT; bpy.ops.render.render(write_still=True)

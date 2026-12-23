"""The rendered layers as the app's pictures: uv run --with pillow python art/pack.py LAYERS (from the repo's root).
Writes src/assets/table/*.webp and src/table/layers.json, where everything is in shares of the place's picture."""
import glob, json, os, sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

L, OUT = Path(sys.argv[1]), Path("src/assets/table")
OUT.mkdir(parents=True, exist_ok=True); Path("src/table").mkdir(exist_ok=True)
solid = lambda i: i.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
join = lambda a, b: b if a is None else (min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3]))
load = lambda n: Image.open(L / f"{n}.png")
names = lambda k: sorted(p.stem for p in L.glob(f"{k}.*.png"))

def save(im, name, q, w=None):
    if w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(OUT / f"{name}.webp", quality=q, alpha_quality=80, method=6)
    return os.path.getsize(OUT / f"{name}.webp") // 1024

kb = {}
box = None
for n in names("place"): box = join(box, solid(load(n)))
W, H = load(names("place")[0]).size; bw, bh = box[2] - box[0], box[3] - box[1]
foot = json.load(open(L / "pawn.teal.any.json"))[0]
PW, PH = load("pawn.teal.any").size  # drawn larger than the places, since a phone shows one pawn big
fx, fy, fh = foot[0] * PW, foot[1] * PH, foot[2] * PH

def fade(im, mask):
    """the soft shadow ends before the picture does; what is solid, and its smooth edge, stays as it is"""
    a = im.getchannel("A"); keep = a.point(lambda v: 255 if v > 235 else 0).filter(ImageFilter.MaxFilter(5))
    im.putalpha(ImageChops.multiply(a, ImageChops.lighter(mask, keep))); return im

def pawn_of(n):
    m = Image.new("L", (PW, PH)); ImageDraw.Draw(m).ellipse((fx - fh * 0.40, fy - fh * 0.20, fx + fh * 0.46, fy + fh * 0.14), fill=255)
    return fade(load(n), m.filter(ImageFilter.GaussianBlur(fh * 0.05)))

def place_of(n):
    m = Image.new("L", (bw, bh)); e = bw // 40; ImageDraw.Draw(m).rectangle((e, 0, bw - e, bh - e), fill=255)
    return fade(load(n).crop(box), m.filter(ImageFilter.GaussianBlur(e / 2)))

pawn = None
for n in names("pawn"): pawn = join(pawn, solid(pawn_of(n)))
pw, ph = pawn[2] - pawn[0], pawn[3] - pawn[1]

places = {}
for n in names("place"):
    _, name, layer = n.split(".")
    kb[n] = save(place_of(n), name if layer == "back" else f"{name}-front", 76, 860)
    if layer != "back": places[name]["front"] = True; continue
    # left and top of the pawn's foot, and its height, in shares of the place's picture
    spots = [{"x": round((x * W - box[0]) / bw, 4), "y": round((y * H - box[1]) / bh, 4), "h": round(h * H / bh * (ph / fh), 4), "over": f}
             for x, y, h, f in json.load(open(L / f"{n}.json"))]
    places[name] = {"front": False, "spots": spots}
for n in names("pawn"): kb[n] = save(pawn_of(n).crop(pawn), "pawn-" + n.split(".")[1], 84, 420)
for n in names("room"): kb[n] = save(load(n).convert("RGB"), "-".join(n.split(".")[:3]), 78, 780 if ".tall." in n else 1920)
layers = {
    # the place's picture in the room it was drawn for: its box in shares of a 600 x 844 picture
    "place": {"ratio": round(bw / bh, 4), "x": round(box[0] / W, 4), "y": round(box[1] / H, 4), "w": round(bw / W, 4), "h": round(bh / H, 4)},
    # the pawn's picture, and where in it the foot is
    "pawn": {"ratio": round(pw / ph, 4), "x": round((fx - pawn[0]) / pw, 4), "y": round((fy - pawn[1]) / ph, 4)},
    "places": places,
}
json.dump(layers, open("src/table/layers.json", "w"), indent=1)
for n, k in sorted(kb.items(), key=lambda q: -q[1]): print(k, "KB", n)
print("total", sum(kb.values()), "KB")

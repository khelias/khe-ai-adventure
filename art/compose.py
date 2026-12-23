"""Puts the layers together the way the page will: compose.py LAYERS OUT room.tall.official car ice ..., to look at"""
import json, sys
from PIL import Image

L, out, back, *names = sys.argv[1:]
O = lambda n: Image.open(f"{L}/{n}.png").convert("RGBA")
sheet = []
for n in names:
    s = O(back); W, H = s.size; p = O(f"place.{n}.back"); k = H / p.height * (1 if "tall" in back else 1.0)
    fit = lambda i, k=k: i.resize((round(i.width * k), round(i.height * k)))
    x0, y0 = (W - round(p.width * k)) // 2, 0
    s.alpha_composite(fit(p).crop((max(0, -x0), 0, max(0, -x0) + W, H)), (max(0, x0), 0))
    base = json.load(open(f"{L}/pawn.teal.any.json"))[0]
    order = list(zip(("teal", "red", "gold", "pink", "blue", "white"), json.load(open(f"{L}/place.{n}.back.json"))))
    def pawns(front):
        for c, (x, y, h, f) in sorted(order, key=lambda q: q[1][1]):
            if f != front: continue
            a = O(f"pawn.{c}.any")
            z = k * h * p.height / (base[2] * a.height); b = a.getbbox(); full = a.size; a = a.crop(b); i = fit(a, z)
            px = x0 + x * p.width * k - (base[0] * full[0] - b[0]) * z; py = y * p.height * k - (base[1] * full[1] - b[1]) * z
            t = Image.new("RGBA", s.size); t.paste(i, (round(px), round(py))); s.alpha_composite(t)
    pawns(False)
    try: s.alpha_composite(fit(O(f"place.{n}.front")).crop((max(0, -x0), 0, max(0, -x0) + W, H)), (max(0, x0), 0))
    except FileNotFoundError: pass
    pawns(True); sheet.append(s.convert("RGB"))
c = min(len(sheet), 5 if "tall" in back else 3); w, h = sheet[0].size; r = -(-len(sheet) // c)
o = Image.new("RGB", (c * (w + 6) - 6, r * (h + 6) - 6), "white")
for i, s in enumerate(sheet): o.paste(s, (i % c * (w + 6), i // c * (h + 6)))
o.save(out)

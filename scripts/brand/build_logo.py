"""Ugnay logo generator: two hands in the Philippine flag's blue and red form a heart (care) and hold the
flag's golden eight-rayed sun ("ugnay" means connection).

    python scripts/brand/build_logo.py            # writes web/public/brand/*.svg and web/public/favicon.svg
    python scripts/brand/build_logo.py --board    # also writes scripts/brand/variants.html (the concept board)

Needs fontTools, brotli and uharfbuzz (the wordmark is outlined from Fraunces, SIL Open Font Licence, taken
from web/node_modules/@fontsource-variable/fraunces, so run `npm --prefix web install` first).
The React component web/src/components/Brand.tsx draws the same mark inline; keep the two in step.
"""
import math
import sys
from pathlib import Path

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
OUT = ROOT / "web" / "public"
BLUE, RED, GOLD, CREAM, INK = "#1D4E89", "#C8372D", "#F2B33D", "#FBF7F0", "#1F2430"

LEFT = "M50 86 C30 72 11 56 11 36 C11 22 21 13 33 13 C41 13 47 18 50 25"
RIGHT = "M50 86 C70 72 89 56 89 36 C89 22 79 13 67 13 C59 13 53 18 50 25"
HEART = ("M50 86 C30 72 11 56 11 36 C11 22 21 13 33 13 C41 13 47 18 50 25 "
         "C53 18 59 13 67 13 C79 13 89 22 89 36 C89 56 70 72 50 86 Z")


def sun(cx, cy, core, r1, r2, ray_w, color=GOLD, rays=8, rot=0.0, core_color=None):
    """The flag's sun: a disc and eight rays (drawn as tapered rays)."""
    parts = [f'<circle cx="{cx}" cy="{cy}" r="{core}" fill="{core_color or color}"/>']
    for i in range(rays):
        a = math.radians(rot + i * 360 / rays)
        # A tapered ray: a thin kite from r1 to r2.
        w = math.radians(ray_w)
        p1 = (cx + r1 * math.cos(a - w), cy + r1 * math.sin(a - w))
        p2 = (cx + r2 * math.cos(a), cy + r2 * math.sin(a))
        p3 = (cx + r1 * math.cos(a + w), cy + r1 * math.sin(a + w))
        parts.append(f'<path d="M{p1[0]:.2f} {p1[1]:.2f} L{p2[0]:.2f} {p2[1]:.2f} L{p3[0]:.2f} {p3[1]:.2f} Z" '
                     f'fill="{color}" stroke="{color}" stroke-width="2.2" stroke-linejoin="round"/>')
    return "\n".join(parts)


def star(cx, cy, r, color=GOLD):
    pts = []
    for i in range(10):
        rr = r if i % 2 == 0 else r * 0.45
        a = math.radians(-90 + i * 36)
        pts.append(f"{cx + rr * math.cos(a):.2f},{cy + rr * math.sin(a):.2f}")
    return f'<polygon points="{" ".join(pts)}" fill="{color}"/>'


def mark_a(sw=10):
    return f"""
<path d="{LEFT}" fill="none" stroke="{BLUE}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"/>
<path d="{RIGHT}" fill="none" stroke="{RED}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"/>
{sun(50, 50, 8.5, 12, 20, 13)}"""


def mark_b(sw=10):
    """Open at the top: the two halves reach toward each other and the sun rises between them."""
    left = "M50 86 C30 72 11 56 11 36 C11 22 21 13 33 13 C38.5 13 42.5 15.5 45 19"
    right = "M50 86 C70 72 89 56 89 36 C89 22 79 13 67 13 C61.5 13 57.5 15.5 55 19"
    return f"""
<path d="{left}" fill="none" stroke="{BLUE}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"/>
<path d="{right}" fill="none" stroke="{RED}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"/>
{sun(50, 46, 8.5, 12, 21, 13)}"""


def mark_c():
    """Filled heart halves with the sun knocked out in cream and a gold core."""
    return f"""
<defs><clipPath id="cl"><rect x="0" y="0" width="50" height="100"/></clipPath>
<clipPath id="cr"><rect x="50" y="0" width="50" height="100"/></clipPath></defs>
<path d="{HEART}" fill="{BLUE}" clip-path="url(#cl)"/>
<path d="{HEART}" fill="{RED}" clip-path="url(#cr)"/>
{sun(50, 47, 9, 12.5, 22, 13, color=CREAM, core_color=GOLD)}"""


def mark_d(sw=10):
    """Variant A plus the flag's three stars around the heart."""
    return mark_a(sw) + star(14, 88, 5) + star(86, 88, 5) + star(50, 5, 5)


VARIANTS = {
    "A. Heart of two hands, sun inside": mark_a,
    "B. Open heart, rising sun": mark_b,
    "C. Filled heart, sun knocked out": mark_c,
    "D. A with the three stars": mark_d,
}


def svg(body, size=None, bg=None, pad=6, rx=22):
    s = f' width="{size}" height="{size}"' if size else ""
    back = f'<rect x="{-pad}" y="{-pad}" width="{100 + 2 * pad}" height="{100 + 2 * pad}" rx="{rx}" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-pad} {-pad} {100 + 2 * pad} {100 + 2 * pad}"{s}>'
            f"{back}{body}</svg>")


def board():
    cards = []
    for name, fn in VARIANTS.items():
        b = fn()
        cards.append(f"""<div class="card"><div class="big">{svg(b, 180)}</div>
<div class="row">{svg(b, 48)}{svg(b, 32)}{svg(b, 16)}<span class="lock">{svg(b, 40)}<b>Ugnay</b></span></div>
<div class="row dark">{svg(b, 48, bg=CREAM)}{svg(b, 32, bg="#fff")}{svg(b, 16, bg="#fff")}</div>
<p>{name}</p></div>""")
    html = f"""<!doctype html><meta charset="utf-8"><style>
body{{margin:0;padding:24px;background:#ece7df;font-family:Georgia,serif;display:grid;grid-template-columns:repeat(4,300px);gap:16px}}
.card{{background:{CREAM};border-radius:16px;padding:16px}} .big{{display:flex;justify-content:center}}
.row{{display:flex;gap:12px;align-items:center;margin-top:10px}} .dark{{background:{BLUE};padding:8px;border-radius:10px}}
.lock{{display:flex;align-items:center;gap:6px;font-size:26px;color:{INK}}} p{{font-family:sans-serif;font-size:14px}}
</style>{"".join(cards)}"""
    (HERE / "variants.html").write_text(html, encoding="utf-8")


# ----------------------------------------------------------------------------- final mark (B, refined)
# Two hands, in the flag's blue and red, curve up from one point and reach toward each other without
# closing: the open space at the top is where the flag's golden sun rises. Reads first as a heart, then
# as two people holding the sun between them ("ugnay": connection).
SEAM = '<defs><clipPath id="{p}l"><rect x="-20" y="-20" width="70" height="140"/></clipPath>' \
       '<clipPath id="{p}r"><rect x="50" y="-20" width="70" height="140"/></clipPath></defs>'
L_FINAL = "M50 88 C29 73 10 57 10 36 C10 21.5 20.5 12 33 12 C38.5 12 42 14.2 44.2 17.6"
R_FINAL = "M50 88 C71 73 90 57 90 36 C90 21.5 79.5 12 67 12 C61.5 12 58 14.2 55.8 17.6"


def final_body(blue=BLUE, red=RED, gold=GOLD, sw=10.5, prefix="u", sun_kw=None):
    kw = dict(cx=50, cy=47, core=9.2, r1=13, r2=22.5, ray_w=12.5)
    kw.update(sun_kw or {})
    return (SEAM.format(p=prefix)
            + f'<path d="{L_FINAL}" fill="none" stroke="{blue}" stroke-width="{sw}" stroke-linecap="round" clip-path="url(#{prefix}l)"/>'
            + f'<path d="{R_FINAL}" fill="none" stroke="{red}" stroke-width="{sw}" stroke-linecap="round" clip-path="url(#{prefix}r)"/>'
            + sun(kw["cx"], kw["cy"], kw["core"], kw["r1"], kw["r2"], kw["ray_w"], color=gold))


def small_body(prefix="s"):
    """Tuned for 16 to 32 px: thicker hands, a bigger core, shorter and fatter rays."""
    return final_body(sw=13, prefix=prefix, sun_kw=dict(core=11, r1=14.5, r2=22, ray_w=17))


def outline_wordmark(text="Ugnay", size=100, wght=600, opsz=72, soft=50, tracking=-0.01):
    """Outline the wordmark in Fraunces (SIL OFL) so the logo never falls back to another font."""
    import io
    import uharfbuzz as hb
    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.pens.transformPen import TransformPen
    from fontTools.pens.boundsPen import BoundsPen
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont

    src = ROOT / "web" / "node_modules" / "@fontsource-variable" / "fraunces" / "files" / "fraunces-latin-full-normal.woff2"
    font = TTFont(str(src))
    font.flavor = None
    inst = instantiateVariableFont(font, {"wght": wght, "opsz": opsz, "SOFT": soft, "WONK": 0})
    buf = io.BytesIO()
    inst.save(buf)
    data = buf.getvalue()
    hbfont = hb.Font(hb.Face(hb.Blob(data)))
    b = hb.Buffer()
    b.add_str(text)
    b.guess_segment_properties()
    hb.shape(hbfont, b, {"kern": True, "liga": True})
    inst = TTFont(io.BytesIO(data))
    gs = inst.getGlyphSet()
    order = inst.getGlyphOrder()
    upem = inst["head"].unitsPerEm
    s = size / upem
    x = 0.0
    paths, bpen = [], BoundsPen(gs)
    for info, pos in zip(b.glyph_infos, b.glyph_positions):
        name = order[info.codepoint]
        pen = SVGPathPen(gs)
        gs[name].draw(TransformPen(pen, (s, 0, 0, -s, x + pos.x_offset * s, 0)))
        gs[name].draw(TransformPen(bpen, (s, 0, 0, -s, x + pos.x_offset * s, 0)))
        paths.append(pen.getCommands())
        x += pos.x_advance * s + tracking * size
    return " ".join(paths), bpen.bounds, x


def write_final():
    brand = OUT / "brand"
    brand.mkdir(parents=True, exist_ok=True)
    files = {}
    files["ugnay-mark.svg"] = svg(final_body(), pad=4)
    files["ugnay-mark-white.svg"] = svg(final_body(blue="#FFFFFF", red="#FFFFFF", gold=GOLD, prefix="w"), pad=4)
    files["ugnay-mark-mono.svg"] = svg(final_body(blue=INK, red=INK, gold=INK, prefix="m"), pad=4)
    files["ugnay-app-icon.svg"] = svg(small_body("a"), bg=CREAM, pad=14, rx=30)
    files["favicon.svg"] = svg(small_body("f"), pad=3)

    d, (x0, y0, x1, y1), adv = outline_wordmark()
    # Lockup: mark (100 units) + gap + wordmark, baseline aligned near the bottom of the hearts' bowl.
    mark_h, gap = 100, 22
    scale = 0.78  # wordmark cap height relative to the mark
    wx = mark_h + gap
    base = 72
    word = f'<g transform="translate({wx} {base}) scale({scale})"><path d="{d}" fill="{INK}"/></g>'
    width = wx + x1 * scale + 6
    files["ugnay-lockup.svg"] = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 {width + 8:.1f} 108">'
                                 f"{final_body(prefix='k')}{word}</svg>")
    word_w = word.replace(INK, "#FFFFFF")
    files["ugnay-lockup-white.svg"] = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 {width + 8:.1f} 108">'
                                       f"{final_body(blue='#FFFFFF', red='#FFFFFF', prefix='kw')}{word_w}</svg>")
    for name, content in files.items():
        target = OUT / name if name == "favicon.svg" else brand / name
        target.write_text(content, encoding="utf-8", newline="\n")
    return brand


if __name__ == "__main__":
    if "--board" in sys.argv:
        board()
        print("wrote", HERE / "variants.html")
    print("wrote logo files in", write_final())

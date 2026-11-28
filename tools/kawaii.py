#!/usr/bin/env python3
"""Shared kawaii line-art kit for the pets' sprites: drawing helpers, a pose library and the
build step. A species only supplies its head (ears, face) via `Species`; every pose draws
the same body, legs and tail around it.

Conventions: every canvas's bottom edge is the ground; the pet is anchored there, centered.
Units are SVG units; the extension scales them so a `referenceHeight`-tall pose (sit: 140)
gets the configured pixel height.
"""
import math
import pathlib
import re
from dataclasses import dataclass
from typing import Callable

ROOT = pathlib.Path(__file__).resolve().parent.parent
ANIMALS = ROOT / "desktop-pets@ptenchik0/animals"
PREVIEW = ROOT / "preview"
INK = "#111"
W = 3.4          # main line width
FINE = 1.8       # blush, whiskers, toes
TAIL = 13        # tail tube outer width


@dataclass
class Species:
    # head(cx, cy, rx, ry, spread=, r=, mood=, mouth=, look=, droop=, whiskers=, inner_ears=)
    # -> list of SVG elements. Unknown keywords must be accepted (and may be ignored).
    head: Callable


def f(v):
    return f"{v:.1f}"


def P(*pts):
    return " ".join(f"{f(x)} {f(y)}" for x, y in pts)


def svg(w, h, parts):
    body = "\n  ".join(parts)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">\n'
            f'  {body}\n</svg>\n')


def path(d, fill="#fff", width=W):
    return (f'<path d="{d}" fill="{fill}" stroke="{INK}" stroke-width="{width}" '
            f'stroke-linecap="round" stroke-linejoin="round"/>')


def line(d, width=W):
    return path(d, fill="none", width=width)


def ellipse(cx, cy, rx, ry, rot=0):
    t = f' transform="rotate({rot} {f(cx)} {f(cy)})"' if rot else ""
    return (f'<ellipse cx="{f(cx)}" cy="{f(cy)}" rx="{f(rx)}" ry="{f(ry)}" fill="#fff" '
            f'stroke="{INK}" stroke-width="{W}"{t}/>')


def tube(d, width=TAIL):
    """Outlined tube along a path (tails, arms): ink stroke with a white core."""
    return (f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="none" stroke="#fff" stroke-width="{width - 2 * W}" stroke-linecap="round" stroke-linejoin="round"/>')


# --- head -------------------------------------------------------------------------------------

def eye(x, y, r, mood, look=(0, 0)):
    if mood == "sleep":
        return line(f"M {P((x - r, y))} Q {P((x, y + r * 0.9))} {P((x + r, y))}", width=2.8)
    if mood == "happy":
        return line(f"M {P((x - r, y + 2))} Q {P((x, y - r))} {P((x + r, y + 2))}", width=2.8)
    lx, ly = look
    return (f'<circle cx="{f(x + lx)}" cy="{f(y + ly)}" r="{f(r)}" fill="{INK}"/>'
            f'<circle cx="{f(x + lx + r * 0.32)}" cy="{f(y + ly - r * 0.32)}" r="{f(r * 0.36)}" fill="#fff"/>'
            f'<circle cx="{f(x + lx - r * 0.3)}" cy="{f(y + ly + r * 0.38)}" r="{f(r * 0.16)}" fill="#fff"/>')


def face(cx, cy, rx, spread=21, r=9.5, mood="open", mouth="w", look=(0, 0), whiskers=True):
    out = []
    ey = cy
    for ex in (cx - spread, cx + spread):
        out.append(eye(ex, ey, r, mood, look))
        # blush "///"
        for i in range(3):
            x0 = ex - r + i * 4.5
            out.append(line(f"M {P((x0, ey + r + 9))} L {P((x0 + 3.5, ey + r + 3))}", width=FINE))
    my = cy + r + 1
    out.append(path(f"M {P((cx - 3, my))} Q {P((cx, my - 1.5))} {P((cx + 3, my))} Q {P((cx, my + 3))} {P((cx - 3, my))} Z",
                    fill=INK, width=1.6))
    if mouth == "w":
        out.append(line(f"M {P((cx - 7, my + 2))} Q {P((cx - 6, my + 7))} {P((cx - 3, my + 7))} "
                        f"Q {P((cx, my + 7))} {P((cx, my + 2.5))} Q {P((cx, my + 7))} {P((cx + 3, my + 7))} "
                        f"Q {P((cx + 6, my + 7))} {P((cx + 7, my + 2))}", width=2.4))
    elif mouth == "open":
        out.append(path(f"M {P((cx - 6, my + 3))} Q {P((cx, my + 4.5))} {P((cx + 6, my + 3))} "
                        f"Q {P((cx + 5, my + 13))} {P((cx, my + 13))} Q {P((cx - 5, my + 13))} {P((cx - 6, my + 3))} Z",
                        fill=INK, width=2.2))
        out.append(f'<ellipse cx="{f(cx)}" cy="{f(my + 10.5)}" rx="3.2" ry="2.2" fill="#fff"/>')
    elif mouth == "o":
        out.append(ellipse(cx, my + 7, 3.5, 4.5).replace(f'stroke-width="{W}"', 'stroke-width="2.4"')
                   .replace('fill="#fff"', f'fill="{INK}"'))
    if whiskers:
        for side in (-1, 1):
            x0 = cx + side * (rx - 10)
            for k, dy in enumerate((-4, 3, 10)):
                x1 = cx + side * (rx + 12)
                out.append(line(f"M {P((x0, cy + 6 + k * 5))} L {P((x1, cy + 6 + dy + k * 3))}", width=FINE))
    return out


def toes(x, y, n=2, gap=4.5, h=5):
    return [line(f"M {P((x + i * gap, y))} L {P((x + i * gap, y - h))}", width=FINE) for i in range(n)]


def stub_leg(x, top, foot_y, w=15, near=True):
    """Short rounded leg; near legs are open at the top so they melt into the body."""
    l, r = x - w / 2, x + w / 2
    d = (f"M {P((l, top))} L {P((l, foot_y - 5))} Q {P((l, foot_y))} {P((l + 5, foot_y))} "
         f"L {P((r - 5, foot_y))} Q {P((r, foot_y))} {P((r, foot_y - 5))} L {P((r, top))}")
    if not near:
        d += " Z"
    return [path(d), *toes(x - 2.2, foot_y, 2)]


# --- poses --------------------------------------------------------------------------------------

def sit(sp, paw_up=None, sand=(), mood="open", mouth="w", tail=None):
    g = 138
    parts = [tube(tail or f"M 88 {g - 8} C 122 {g - 2}, 128 {g - 40}, 110 {g - 46}")]
    parts.append(path(f"M 36 92 C 22 110, 20 {g - 2}, 40 {g} L 90 {g} C 110 {g - 2}, 108 110, 94 92 Z"))
    # front legs: inner edges, outer edges with toes
    parts.append(line(f"M 57 112 C 56 124, 55 132, 55 {g}"))
    parts.append(line(f"M 73 112 C 74 124, 75 132, 75 {g}"))
    for side, x in (("left", 40), ("right", 90)):
        if paw_up == side:
            continue
        parts.append(line(f"M {x} 116 C {x + (4 if side == 'left' else -4)} 124, {x + (6 if side == 'left' else -6)} 132, "
                          f"{x + (6 if side == 'left' else -6)} {g}"))
    parts += toes(60, g, 3, 4.5) if False else []
    parts += toes(44 if paw_up != "left" else 200, g) + toes(80 if paw_up != "right" else 200, g)
    if paw_up:
        px = 30 if paw_up == "left" else 100
        parts.append(ellipse(px, 104, 10, 8))
        parts += toes(px - 2.2, 99, 2, 4.5, 4)
    parts += [f'<circle cx="{x}" cy="{y}" r="1.8" fill="{INK}"/>' for x, y in sand]
    parts += sp.head(65, 56, 50, 44, mood=mood, mouth=mouth)
    return svg(130, 140, parts)


def walk(sp, k, frames=4):
    g = 118
    phi = 2 * math.pi * k / frames
    sw = lambda ph: (7 * math.cos(ph), max(0.0, -math.sin(ph)) * 6)
    parts = [tube(f"M 32 84 C 10 80, 6 54, 20 46")]
    for x, ph in ((52, phi + math.pi), (96, phi)):           # far legs
        dx, up = sw(ph)
        parts += stub_leg(x + dx, 96, g - up, near=False)
    parts.append(ellipse(72, 88, 46, 24))
    for x, ph in ((44, phi), (104, phi + math.pi)):          # near legs
        dx, up = sw(ph)
        parts += stub_leg(x + dx, 98, g - up)
    bob = 1.5 * math.cos(2 * phi)
    parts += sp.head(122, 50 + bob, 42, 38, spread=16, r=8.5, look=(2, 0))
    return svg(176, 120, parts)


def limb(hip, foot, w_top, w_paw, bend=0.0, near=True, toes_n=2):
    """Tapered leg from a hip inside the body to a rounded paw whose tip touches `foot`.

    Near legs are open at the hip, so their fill covers the body outline and the leg
    grows out of the silhouette. `bend` pushes the middle sideways (knee / elbow).
    """
    hx, hy = hip
    fx, fy = foot
    dx, dy = fx - hx, fy - hy
    ln = math.hypot(dx, dy) or 1
    ux, uy = dx / ln, dy / ln
    nx, ny = -uy, ux
    r = w_paw / 2
    cx, cy = fx - ux * r, fy - uy * r                      # paw circle center
    mx, my = (hx + cx) / 2 + nx * bend, (hy + cy) / 2 + ny * bend
    wm = (w_top + w_paw) / 2 * 0.55
    tl, tr = (hx + nx * w_top / 2, hy + ny * w_top / 2), (hx - nx * w_top / 2, hy - ny * w_top / 2)
    ml, mr = (mx + nx * wm, my + ny * wm), (mx - nx * wm, my - ny * wm)
    bl, br = (cx + nx * r, cy + ny * r), (cx - nx * r, cy - ny * r)
    d = (f"M {P(tl)} Q {P(ml)} {P(bl)} A {f(r)} {f(r)} 0 0 0 {P(br)} Q {P(mr)} {P(tr)}")
    if not near:
        d += " Z"
    out = [path(d)]
    # toe marks at the paw tip, perpendicular to the paw edge
    for k in range(toes_n):
        o = (k - (toes_n - 1) / 2) * 4.2
        sx, sy = fx - ux * 1.5 + nx * o, fy - uy * 1.5 + ny * o
        out.append(line(f"M {P((sx, sy))} L {P((sx - ux * 4.5, sy - uy * 4.5))}", width=FINE))
    return out


RUN_FRAMES = [
    # Gallop, 4 beats. Body: center, rx, ry, tilt (deg, + = nose down). Head center.
    # Legs: (hip, foot, bend); x grows forward.
    dict(name="reach",      # airborne, fully stretched like a leap
         body=((90, 64), 48, 21, -8), head=(150, 44),
         nf=((120, 68), (176, 84), -4), ff=((114, 64), (168, 70), -4),
         nh=((60, 72), (10, 96), 6), fh=((70, 64), (28, 70), 6),
         tail="M 46 58 C 30 52, 22 40, 18 22"),
    dict(name="land",       # front paws touch down under the chest
         body=((92, 68), 46, 22, 6), head=(150, 54),
         nf=((120, 74), (136, 114), -3), ff=((114, 70), (150, 110), -3),
         nh=((60, 72), (22, 90), 5), fh=((66, 68), (30, 80), 5),
         tail="M 48 62 C 30 60, 20 50, 14 36"),
    dict(name="gather",     # back rounds, hind paws come forward under the belly
         body=((92, 70), 40, 25, 0), head=(144, 50),
         nf=((116, 78), (110, 114), 3), ff=((110, 74), (124, 104), 3),
         nh=((70, 80), (86, 114), -6), fh=((76, 76), (98, 110), -6),
         tail="M 54 64 C 36 64, 26 56, 22 42"),
    dict(name="push",       # hind paws push off, front reaches out again
         body=((90, 66), 46, 22, -12), head=(150, 42),
         nf=((120, 68), (162, 96), -5), ff=((114, 64), (158, 82), -5),
         nh=((58, 76), (40, 114), 5), fh=((74, 70), (68, 110), 4),
         tail="M 46 60 C 28 56, 18 42, 16 26"),
]


def run(sp, k):
    fr = RUN_FRAMES[k]
    (bx, by), rx, ry, tilt = fr["body"]
    hx, hy = fr["head"]

    def leg(key, near, front):
        hip, foot, bend = fr[key]
        return limb(hip, foot, 18 if front else 24, 11 if front else 12, bend, near)

    parts = [tube(fr["tail"], 9)]
    parts += leg("fh", False, False) + leg("ff", False, True)
    parts.append(ellipse(bx, by, rx, ry, rot=tilt))
    parts += leg("nh", True, False) + leg("nf", True, True)
    parts.append(f'<g transform="rotate({tilt * 0.6} {hx} {hy})">'
                 + "".join(sp.head(hx, hy, 38, 34, spread=15, r=8, look=(2.5, 0), droop=6)) + "</g>")
    return svg(200, 116, parts)


def bean_paw(tip, toward, r=9.5):
    """Round paw seen from below, with toe beans; `toward` is the direction the toes point."""
    ux, uy = toward
    ln = math.hypot(ux, uy) or 1
    ux, uy = ux / ln, uy / ln
    cx, cy = tip[0] - ux * r, tip[1] - uy * r
    ang = math.degrees(math.atan2(uy, ux)) + 90  # toes "up" in the paw's own frame
    beans = [f'<ellipse cx="0" cy="{f(r * 0.28)}" rx="{f(r * 0.4)}" ry="{f(r * 0.3)}" fill="{INK}"/>']
    for k in (-1, 0, 1):
        beans.append(f'<circle cx="{f(k * r * 0.42)}" cy="{f(-r * 0.32 - (0 if k else r * 0.1))}" '
                     f'r="{f(r * 0.15)}" fill="{INK}"/>')
    return [ellipse(cx, cy, r, r),
            f'<g transform="translate({f(cx)} {f(cy)}) rotate({f(ang)})">' + "".join(beans) + "</g>"]


PLAY_FRAMES = [
    # Rolled onto the back, belly to the viewer, batting at the cursor with alternating paws.
    dict(nf=((100, 74), (112, 24), -4), ff=((86, 76), (84, 44), 4), nh=((132, 78), (150, 34), 6), look=(2, -3)),
    dict(nf=((100, 74), (120, 46), -4), ff=((86, 76), (78, 22), 4), nh=((132, 78), (146, 40), 6), look=(-1, -3)),
]


def play(sp, k):
    fr = PLAY_FRAMES[k]
    parts = [tube("M 140 92 C 168 92, 174 64, 160 46", 9)]
    parts += limb((122, 92), (166, 106), 20, 12, 0, near=False)          # far hind, lying on the ground
    hip, tip, bend = fr["ff"]
    parts += limb(hip, tip, 16, 11, bend, near=False, toes_n=0) + bean_paw(tip, (tip[0] - hip[0], tip[1] - hip[1]))
    parts.append(ellipse(106, 84, 46, 25, rot=-12))
    parts.append(line("M 92 94 Q 108 99 124 90", width=FINE))           # belly fur line
    for key, w_top in (("nh", 22), ("nf", 17)):
        hip, tip, bend = fr[key]
        parts += limb(hip, tip, w_top, 12, bend, toes_n=0) + bean_paw(tip, (tip[0] - hip[0], tip[1] - hip[1]))
    parts.append('<g transform="rotate(-24 40 80)">'
                 + "".join(sp.head(40, 80, 35, 31, spread=14, r=8, look=fr["look"])) + "</g>")
    # shifted right so the tilted head and ear stay inside the canvas
    return svg(192, 112, ['<g transform="translate(12 0)">' + "".join(parts) + "</g>"])


def animation(frame_fn, n, fps, size=(200, 116)):
    """Animated SVG (SMIL) cycling frames bottom-aligned on a ground line, for previewing motion."""
    w, h = size
    dur = n / fps
    groups = []
    for k in range(n):
        t = frame_fn(k)
        fw, fh = map(float, re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', t).groups())
        inner = t.split(">", 1)[1].rsplit("</svg>", 1)[0]
        values = ";".join("1" if i == k else "0" for i in range(n))
        groups.append(f'<g opacity="{1 if k == 0 else 0}"><animate attributeName="opacity" values="{values}" '
                      f'dur="{dur}s" calcMode="discrete" repeatCount="indefinite"/>'
                      f'<svg x="{(w - fw) / 2}" y="{h - fh}" width="{fw}" height="{fh}" viewBox="0 0 {fw} {fh}">{inner}</svg></g>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 {w + 20} {h + 20}" width="{(w + 20) * 3}" height="{(h + 20) * 3}">'
            f'<rect x="-10" y="-10" width="{w + 20}" height="{h + 20}" fill="#e9eef3"/>'
            f'<line x1="-10" y1="{h}" x2="{w + 10}" y2="{h}" stroke="#9aa" stroke-width="1"/>'
            + "".join(groups) + "</svg>")


def loaf(sp):
    g = 96
    parts = [path(f"M 20 {g - 2} C 10 70, 30 50, 66 52 L 96 56 C 120 62, 124 84, 120 {g - 2} "
                  f"C 100 {g}, 40 {g}, 20 {g - 2} Z")]
    parts.append(tube(f"M 26 {g - 6} C 40 {g - 2}, 70 {g - 2}, 90 {g - 6}", 12))
    for x in (104, 124):
        parts.append(ellipse(x, g - 6, 10, 6))
        parts += toes(x - 2.2, g - 1, 2, 4.5, 4)
    parts += sp.head(110, 48, 40, 36, spread=15, r=8, mood="happy", whiskers=True)
    return svg(160, 98, parts)


def sleep(sp, breath=0, pad=10):
    h = 86
    bottom = h - pad
    parts = [ellipse(60, bottom - 28 - breath, 52, 28 + breath)]
    parts.append(tube(f"M 14 {bottom - 14} C 8 {bottom + 2}, 50 {bottom + 4}, 78 {bottom - 6}", 12))
    parts += sp.head(88, bottom - 30, 34, 29, spread=13, r=7, mood="sleep", mouth="w", whiskers=False)
    return svg(134, h, parts)


POUNCE_FRAMES = [
    # Front view, leaping up at the fly and landing paws flat on the screen glass,
    # so the toe beans face the viewer. Hind legs dangle, tail curls.
    dict(name="reach", paws=((20, 22), (132, 22)), r=10, mood="open", mouth="open", look=(0, -3),
         hind=(((64, 112), (56, 138)), ((86, 112), (96, 136))), tail="M 94 118 C 120 124, 136 106, 128 88"),
    dict(name="press", paws=((14, 36), (136, 36)), r=12, mood="happy", mouth="w", look=(0, 0),
         hind=(((64, 112), (60, 138)), ((86, 112), (92, 138))), tail="M 94 118 C 122 120, 136 100, 124 84"),
]


def pounce(sp, k):
    fr = POUNCE_FRAMES[k]
    parts = [tube(fr["tail"], 9)]
    for hip, foot in fr["hind"]:                       # dangling hind legs, soles down
        parts += limb(hip, foot, 20, 13, 0, near=False)
    parts.append(path("M 56 84 C 46 96, 48 118, 62 122 L 90 122 C 104 118, 106 96, 96 84 Z"))
    for (sx, sy), (px, py) in zip(((60, 92), (92, 92)), fr["paws"]):
        parts += limb((sx, sy), (px, py), 18, 13, 0, toes_n=0)
        parts += bean_paw((px, py), (px - sx, py - sy), fr["r"])
    parts += sp.head(76, 52, 40, 36, spread=15, r=8.5, mood=fr["mood"], mouth=fr["mouth"], look=fr["look"])
    return svg(152, 140, parts)


def bed_back():
    return svg(170, 48, [ellipse(85, 29, 80, 18), ellipse(85, 27, 62, 10)])


def bed_front():
    return svg(170, 48, [
        path("M 5 29 A 80 18 0 0 0 165 29 L 147 27 A 62 10 0 0 1 23 27 Z"),
        f'<path d="M 15 34 A 71 12 0 0 0 155 34" fill="none" stroke="{INK}" stroke-width="1.6" '
        f'stroke-dasharray="4 5" stroke-linecap="round"/>'])


def poses(sp):
    """The pose set every animal gets (sprite name -> SVG)."""
    return {
        "sit": sit(sp),
        "sit_happy": sit(sp, mood="happy"),
        **{f"walk{k + 1}": walk(sp, k) for k in range(4)},
        **{f"run{k + 1}": run(sp, k) for k in range(len(RUN_FRAMES))},
        "loaf": loaf(sp),
        "sleep1": sleep(sp, 0),
        "sleep2": sleep(sp, 1.5),
        **{f"play{k + 1}": play(sp, k) for k in range(len(PLAY_FRAMES))},
        **{f"pounce{k + 1}": pounce(sp, k) for k in range(len(POUNCE_FRAMES))},
        "bed_back": bed_back(),
        "bed_front": bed_front(),
    }


def _inner(svg_text):
    w, h = map(float, re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', svg_text).groups())
    return w, h, svg_text.split(">", 1)[1].rsplit("</svg>", 1)[0]


def contact_sheet(sprites, scenes):
    """Grid of every pose plus `scenes` ([label, [layer names bottom to top]]) as one SVG."""
    cells = [(name, [name]) for name in sprites if not name.endswith(("_back", "_front"))]
    cells += scenes
    cols, cw, ch = 5, 190, 190
    rows = (len(cells) + cols - 1) // cols
    items = []
    for i, (label, layers) in enumerate(cells):
        cx = cw / 2 + (i % cols) * cw
        ground = (i // cols) * ch + 160
        for layer in layers:
            w, h, inner = _inner(sprites[layer])
            items.append(f'<svg x="{cx - w / 2}" y="{ground - h}" width="{w}" height="{h}" '
                         f'viewBox="0 0 {w} {h}">{inner}</svg>')
        items.append(f'<text x="{cx}" y="{ground + 20}" text-anchor="middle" font-family="Sans" '
                     f'font-size="13" fill="#445">{label}</text>')
    width, height = cols * cw, rows * ch
    return width, height, (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}">'
                           f'<rect width="{width}" height="{height}" fill="#e9eef3"/>' + "".join(items) + "</svg>")


def render_png(svg_path, png_path, width, height, scale=1.5):
    import gi
    gi.require_version("Rsvg", "2.0")
    from gi.repository import Rsvg
    import cairo
    handle = Rsvg.Handle.new_from_file(str(svg_path))
    surface = cairo.ImageSurface(cairo.FORMAT_ARGB32, int(width * scale), int(height * scale))
    cr = cairo.Context(surface)
    cr.scale(scale, scale)
    viewport = Rsvg.Rectangle()
    viewport.x, viewport.y, viewport.width, viewport.height = 0, 0, width, height
    handle.render_document(cr, viewport)
    surface.write_to_png(str(png_path))


def build(animal_id, sp, sprites, scenes=()):
    """Writes animals/<id>/sprites/*.svg (removing stale ones) and preview/<id>_* files."""
    out = ANIMALS / animal_id / "sprites"
    out.mkdir(parents=True, exist_ok=True)
    for name, text in sprites.items():
        (out / f"{name}.svg").write_text(text)
    # Drop frames from older versions so the folder matches what animal.json can reference.
    for old in out.glob("*.svg"):
        if old.stem not in sprites:
            old.unlink()

    PREVIEW.mkdir(exist_ok=True)
    width, height, sheet = contact_sheet(sprites, [("bed", ["bed_back", "sleep1", "bed_front"]), *scenes])
    sheet_svg = PREVIEW / f"{animal_id}_sheet.svg"
    sheet_svg.write_text(sheet)
    render_png(sheet_svg, PREVIEW / f"{animal_id}_sheet.png", width, height)
    (PREVIEW / f"{animal_id}_run.svg").write_text(animation(lambda k: run(sp, k), len(RUN_FRAMES), 10))
    (PREVIEW / f"{animal_id}_pounce.svg").write_text(
        animation(lambda k: pounce(sp, k), len(POUNCE_FRAMES), 3, (160, 140)))
    (PREVIEW / f"{animal_id}_play.svg").write_text(animation(lambda k: play(sp, k), len(PLAY_FRAMES), 4))
    print(f"{animal_id}: {len(sprites)} sprites -> {out}, previews -> {PREVIEW}/{animal_id}_*")

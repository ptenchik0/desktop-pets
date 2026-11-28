#!/usr/bin/env python3
"""Generate the cat's sprites (kawaii line art): pointy ears, whiskers, a litter box.

    python3 tools/gen_cat.py
"""
import math

from kawaii import INK, P, Species, build, ellipse, face, line, path, poses, sit, svg


def ears(cx, cy, rx, ry, inner=True, droop=0):
    """Two rounded ears sticking out of the head ellipse; drawn before the head."""
    def pt(a, k):
        a = math.radians(a)
        return (cx + rx * k * math.cos(a), cy - ry * k * math.sin(a))

    out = []
    for base1, base2, tip in ((156, 106, 131 + droop), (24, 74, 49 - droop)):
        p1, p2, t = pt(base1, 0.9), pt(base2, 0.95), pt(tip, 1.45)
        # Round the tip: stop short of it on both edges and curve through it.
        a = (t[0] + (p1[0] - t[0]) * 0.14, t[1] + (p1[1] - t[1]) * 0.14)
        b = (t[0] + (p2[0] - t[0]) * 0.14, t[1] + (p2[1] - t[1]) * 0.14)
        out.append(path(f"M {P(p1)} L {P(a)} Q {P(t)} {P(b)} L {P(p2)} Z"))
        if inner:
            c = ((p1[0] + p2[0] + t[0]) / 3, (p1[1] + p2[1] + t[1]) / 3)
            sh = lambda p, k=0.55: (c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k - 3)
            ia, ib, it = sh(p1), sh(p2), sh(t, 0.62)
            out.append(line(f"M {P(ia)} L {P(it)} L {P(ib)}", width=2.6))
    return out


def cat_head(cx, cy, rx=46, ry=41, **kw):
    inner = kw.pop("inner_ears", True)
    droop = kw.pop("droop", 0)
    return [*ears(cx, cy, rx, ry, inner, droop), ellipse(cx, cy, rx, ry), *face(cx, cy + 4, rx, **kw)]


def litter_back():
    sand = [f'<circle cx="{x}" cy="{y}" r="1.2" fill="{INK}"/>'
            for x, y in ((30, 14), (48, 11), (62, 16), (80, 12), (97, 15), (112, 11), (124, 16))]
    return svg(150, 42, [path("M 6 20 L 16 6 L 134 6 L 144 20 Z"), *sand])


def litter_front():
    return svg(150, 42, [path("M 4 20 L 146 20 L 140 39 Q 139 41 137 41 L 13 41 Q 11 41 10 39 Z"),
                         line("M 8 27 L 142 27", width=1.6)])


CAT = Species(head=cat_head)


def main():
    sprites = {
        **poses(CAT),
        "dig1": sit(CAT, paw_up="left", sand=((14, 96), (8, 84), (22, 80))),
        "dig2": sit(CAT, paw_up="right", sand=((116, 96), (122, 84), (108, 80))),
        "litter_back": litter_back(),
        "litter_front": litter_front(),
    }
    build("cat", CAT, sprites, scenes=[("litter", ["litter_back", "dig1", "litter_front"])])


if __name__ == "__main__":
    main()

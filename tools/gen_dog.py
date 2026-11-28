#!/usr/bin/env python3
"""Generate the dog's sprites (kawaii line art): floppy ears, a muzzle with a big nose,
a patch around one eye, and a tail-wagging sit. No litter box; it shares the bed.

    python3 tools/gen_dog.py
"""
from kawaii import FINE, P, Species, build, ellipse, eye, line, path, poses, sit


def floppy_ears(cx, cy, rx, ry, flap=0):
    """Ears hanging down the sides of the head; drawn over it. `flap` swings both back
    (toward -x, behind a pet running to +x), as if blown by the wind."""
    out = []
    for side in (-1, 1):
        x = lambda k: cx + side * k * rx
        top = (x(0.42), cy - ry * 0.9)
        d = (f"M {P(top)} C {P((x(1.02), cy - ry * 1.02))} {P((x(1.24), cy + ry * 0.15))} "
             f"{P((x(1.0), cy + ry * 0.55))} C {P((x(0.82), cy + ry * 0.78))} {P((x(0.64), cy + ry * 0.1))} "
             f"{P((x(0.66), cy - ry * 0.5))} Z")
        out.append(f'<g transform="rotate({flap * 1.5} {top[0]:.1f} {top[1]:.1f})">{path(d)}</g>')
    return out


def dog_head(cx, cy, rx=46, ry=41, spread=21, r=9.5, mood="open", mouth="w", look=(0, 0), droop=0, **_):
    out = [ellipse(cx, cy, rx * 1.04, ry * 0.97)]
    ey = cy + 4
    # patch around the right eye
    px = cx + spread
    out.append(line(f"M {P((px - r * 1.6, ey - r * 0.5))} C {P((px - r * 1.3, ey - r * 2.3))} "
                    f"{P((px + r * 1.9, ey - r * 2.1))} {P((px + r * 1.9, ey - r * 0.2))} "
                    f"C {P((px + r * 2.0, ey + r * 1.5))} {P((px - r * 0.4, ey + r * 1.7))} "
                    f"{P((px - r * 1.3, ey + r * 0.9))} Z", width=2.2))
    for ex in (cx - spread, cx + spread):
        out.append(eye(ex, ey, r, mood, look))
        for i in range(3):
            x0 = ex - r + i * 4.5
            out.append(line(f"M {P((x0, ey + r + 9))} L {P((x0 + 3.5, ey + r + 3))}", width=FINE))
    # muzzle, nose, mouth
    my = ey + r + 7
    out.append(ellipse(cx, my, spread * 0.72, r * 0.95).replace('stroke-width="3.4"', 'stroke-width="2.4"'))
    ny = my - r * 0.55
    out.append(path(f"M {P((cx - 5.5, ny))} Q {P((cx, ny - 2))} {P((cx + 5.5, ny))} "
                    f"Q {P((cx + 5.5, ny + 3.5))} {P((cx, ny + 6))} Q {P((cx - 5.5, ny + 3.5))} {P((cx - 5.5, ny))} Z",
                    fill="#111", width=1.6))
    out.append(f'<ellipse cx="{cx - 1.8:.1f}" cy="{ny + 1.2:.1f}" rx="1.6" ry="1" fill="#fff"/>')
    mt = ny + 6
    if mouth in ("open", "tongue"):
        out.append(path(f"M {P((cx - 4, mt + 3))} L {P((cx - 4, mt + 8))} Q {P((cx, mt + 12))} "
                        f"{P((cx + 4, mt + 8))} L {P((cx + 4, mt + 3))}", width=2))
        out.append(line(f"M {P((cx, mt + 4))} L {P((cx, mt + 7))}", width=1.4))
    out.append(line(f"M {P((cx, mt))} L {P((cx, mt + 2))} M {P((cx - 6, mt + 1))} Q {P((cx - 5, mt + 4.5))} "
                    f"{P((cx - 2.5, mt + 4.5))} Q {P((cx, mt + 4.5))} {P((cx, mt + 2))} "
                    f"Q {P((cx, mt + 4.5))} {P((cx + 2.5, mt + 4.5))} Q {P((cx + 5, mt + 4.5))} {P((cx + 6, mt + 1))}",
                    width=2.2))
    out += floppy_ears(cx, cy, rx, ry, droop)
    return out


DOG = Species(head=dog_head)

WAG_TAILS = (
    "M 88 130 C 116 128, 126 108, 122 92",
    "M 88 130 C 112 136, 124 128, 124 114",
)


def main():
    sprites = {
        **poses(DOG),
        **{f"wag{k + 1}": sit(DOG, mood="happy", mouth="open", tail=t) for k, t in enumerate(WAG_TAILS)},
    }
    build("dog", DOG, sprites)


if __name__ == "__main__":
    main()

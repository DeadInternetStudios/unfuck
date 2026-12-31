"""A raccoon toasts a marshmallow over a burning dumpster. Drawn with Wet Pixels at native size.

Usage, with Wet Pixels on PYTHONPATH (skills/pixel/scripts and its wet_pixels folder):
    python3 -B scripts/art/dumpster.py OUT_DIR
Writes one PNG per frame. scripts/art.mjs turns the frames into the README pictures.
"""
import math
import subprocess
import sys
from pathlib import Path

from PIL import Image

from ink import Ink

W, H = 208, 128
FRAMES = 8
GROUND = 104

NIGHT, NAVY, BLUE, SLATE, SKY = "#050c26", "#0a1438", "#13225a", "#26397f", "#3f5bb4"
VIOLET, PLUM = "#3b2a6b", "#5a3a7e"
EMBER, RED, ORANGE, GOLD, BUTTER, WHITE = "#7a2340", "#d63a3f", "#ff7a3a", "#ffb24d", "#ffe28a", "#fff9e2"
GREEN0, GREEN1, GREEN2, GREEN3 = "#0c2f3c", "#14505a", "#1f7a74", "#4db39a"
FUR0, FUR1, FUR2, FUR3 = "#171a33", "#3a3f63", "#666d94", "#a3a9c9"


def backdrop(p):
    p.rect(NIGHT, 0, 0, W - 1, H - 1)
    for y, c in [(26, "#070f2f"), (48, NAVY), (70, "#0d1a47")]:
        p.rect(c, 0, y, W - 1, GROUND)
    for x, y in [(12, 9), (31, 21), (52, 6), (79, 15), (97, 5), (150, 8), (171, 19), (196, 11), (121, 24), (66, 30), (187, 34)]:
        p.dot(SKY, (x, y))
    p.dot(FUR3, (31, 20), (31, 22), (30, 21), (32, 21), (31, 21))
    # Far towers, a few people still awake.
    for x, top, w in [(0, 52, 20), (18, 38, 15), (36, 60, 18), (150, 46, 18), (166, 32, 14), (182, 54, 26)]:
        p.rect(NAVY, x, top, x + w, GROUND)
        p.rect(BLUE, x, top, x + w, top)
        for wy in range(top + 5, 84, 7):
            for wx in range(x + 3, x + w - 2, 5):
                if (wx * 7 + wy * 13) % 11 == 0:
                    p.rect(GOLD, wx, wy, wx + 1, wy + 1)
                elif (wx * 5 + wy * 3) % 4 == 0:
                    p.rect(BLUE, wx, wy, wx + 1, wy + 1)
    # Brick wall behind the bin.
    p.rect("#0e1a48", 44, 66, 162, GROUND)
    p.rect(SLATE, 42, 64, 164, 65)
    for row, y in enumerate(range(68, GROUND, 5)):
        for x in range(45 + (row % 2) * 5, 160, 10):
            p.rect(BLUE, x, y, x + 7, y + 2)
    # Wet asphalt.
    p.rect("#0a1233", 0, GROUND, W - 1, H - 1)
    p.rect(BLUE, 0, GROUND, W - 1, GROUND)


def warm_wall(p, beat):
    """The fire lights the bricks around it."""
    cx, cy = 100, 74
    for row, y in enumerate(range(68, GROUND, 5)):
        for x in range(45 + (row % 2) * 5, 160, 10):
            d = math.hypot((x + 4 - cx) / 1.35, y - cy) + beat
            c = "#8a3a4c" if d < 25 else PLUM if d < 35 else VIOLET if d < 45 else None
            if c:
                p.rect(c, x, y, x + 7, y + 2)


def lid(p):
    # Thrown open and leaning back, lit from below.
    p.poly(GREEN0, (69, 72), (74, 56), (131, 56), (136, 72))
    p.poly(GREEN1, (72, 71), (76, 58), (129, 58), (133, 71))
    p.poly(EMBER, (76, 72), (82, 62), (123, 62), (129, 72))


def dumpster(p):
    # Body, ribs, wheels. The light comes from the fire inside.
    p.poly(GREEN0, (64, 74), (141, 74), (136, 101), (69, 101))
    p.poly(GREEN1, (66, 76), (139, 76), (134, 99), (71, 99))
    p.poly(GREEN2, (67, 78), (100, 78), (100, 97), (72, 97))
    p.rect(GREEN0, 62, 73, 143, 77)
    p.rect(GREEN2, 62, 73, 143, 75)
    p.rect(GOLD, 64, 73, 141, 73)
    p.rect(ORANGE, 62, 73, 63, 74)
    p.rect(ORANGE, 142, 73, 143, 74)
    for x in (77, 93, 109, 125):
        p.rect(GREEN0, x + 2, 79, x + 2, 98)
        p.rect(GREEN3 if x < 100 else GREEN2, x, 79, x + 1, 98)
    # Side pockets for the truck's forks.
    for x in (60, 140):
        p.rect(GREEN0, x, 81, x + 5, 88)
        p.rect(GREEN2, x + 1, 82, x + 4, 83)
    for x in (74, 128):
        p.oval(NIGHT, x, 99, x + 7, 106)
        p.oval(FUR1, x + 2, 101, x + 5, 104)
    # Stencil on the front: PROD
    p.rect(GREEN1, 85, 81, 120, 95)
    p.rect(GREEN3, 85, 81, 120, 81)
    p.rows(91, 85, "\n".join([
        "wwww..wwww...www..wwww.",
        "ww.ww.ww.ww.ww.ww.ww.ww",
        "ww.ww.ww.ww.ww.ww.ww.ww",
        "wwww..wwww..ww.ww.ww.ww",
        "ww....ww.ww.ww.ww.ww.ww",
        "ww....ww.ww.ww.ww.ww.ww",
        "ww....ww.ww..www..wwww.",
    ]), {"w": WHITE})


def flame(p, t, cx, base, width, height, seed):
    """Tongues of fire, tested pixel by pixel. Each layer is a smaller, hotter copy of the last."""
    phase = 2 * math.pi * t / FRAMES
    lean = 2.4 * math.sin(phase + seed)
    for scale, color in [(1.0, RED), (0.82, ORANGE), (0.6, GOLD), (0.36, BUTTER)]:
        w, top = width * scale, height * scale
        for y in range(int(top) + 1):
            rise = y / max(top, 1)
            sway = lean * rise * rise * 2 + 1.2 * math.sin(rise * 5 + phase + seed) * rise
            for x in range(int(-w) - 6, int(w) + 7):
                u = (x - sway) / w
                if abs(u) >= 1:
                    continue
                tongue = 0.74 + 0.16 * math.sin(6.2 * u + seed + phase) + 0.1 * math.sin(11 * u + seed * 2 - 2 * phase)
                if y <= top * (1 - abs(u) ** 1.6) * tongue:
                    p.dot(color, (cx + x, base - y))


def smoke(p, t):
    for k in range(5):
        age = (k * FRAMES / 5 + t) % FRAMES / FRAMES
        x = 98 + round(9 * math.sin(k * 2.1 + age * 3)) + round(age * 16)
        y = round(34 - age * 32)
        r = 3 + round(age * 5)
        p.oval("#111d49" if age > 0.45 else VIOLET, x - r, y - r // 2, x + r, y + r // 2)


def sparks(p, t):
    for k in range(9):
        age = ((k * 3.7 + t) % FRAMES) / FRAMES
        x = 76 + (k * 29) % 54 + round(5 * math.sin(k + age * 6))
        y = round(52 - age * (30 + k % 4 * 5))
        p.dot(BUTTER if age < 0.4 else ORANGE if age < 0.75 else RED, (x, y))


def raccoon(p, t):
    """Sitting on a crate, entirely at peace."""
    bob = 1 if t in (3, 4, 5) else 0
    # Crate
    p.rect("#3a2440", 24, 91, 50, 105)
    p.rect("#7a4a44", 25, 92, 49, 94)
    p.rect("#7a4a44", 25, 97, 49, 99)
    p.rect("#7a4a44", 25, 102, 49, 104)
    p.rect(GOLD, 49, 92, 49, 94)
    p.rect(ORANGE, 49, 97, 49, 99)
    # Tail, ringed, hanging behind the crate
    for i, (x, y) in enumerate([(23, 84), (19, 87), (16, 91), (15, 95), (16, 99), (19, 102)]):
        p.oval(FUR2 if i % 2 == 0 else FUR0, x - 4, y - 3, x + 3, y + 3)
    # Body and the lit belly
    y = bob
    p.oval(FUR0, 25, 69 + y, 48, 93)
    p.oval(FUR1, 26, 70 + y, 47, 92)
    p.oval(FUR2, 35, 74 + y, 47, 91)
    p.rect("#c98a6a", 46, 77 + y, 46, 86)
    # Leg and foot over the crate's edge
    p.rect(FUR0, 40, 88, 51, 92)
    p.rect(FUR1, 41, 88, 50, 90)
    p.rect(FUR0, 48, 91, 53, 95)
    p.rect(ORANGE, 53, 91, 53, 93)
    # Head
    hx, hy = 27, 48 + y
    p.poly(FUR0, (hx, hy + 6), (hx + 1, hy - 3), (hx + 7, hy + 1))
    p.poly(FUR0, (hx + 15, hy + 1), (hx + 21, hy - 3), (hx + 22, hy + 6))
    p.rect("#c98a8a", hx + 2, hy, hx + 3, hy + 2)
    p.rect("#ffb9a0", hx + 19, hy, hx + 20, hy + 2)
    p.oval(FUR0, hx - 1, hy, hx + 24, hy + 21)
    p.oval(FUR2, hx, hy + 1, hx + 23, hy + 20)
    p.rect(FUR3, hx + 9, hy + 2, hx + 14, hy + 6)
    # Mask, brows and cheeks
    p.poly(FUR0, (hx + 1, hy + 13), (hx + 5, hy + 7), (hx + 11, hy + 10), (hx + 10, hy + 14), (hx + 4, hy + 16))
    p.poly(FUR0, (hx + 13, hy + 10), (hx + 19, hy + 7), (hx + 23, hy + 13), (hx + 20, hy + 16), (hx + 14, hy + 14))
    p.rect(FUR3, hx + 4, hy + 6, hx + 8, hy + 6)
    p.rect(WHITE, hx + 16, hy + 6, hx + 20, hy + 6)
    p.oval(FUR3, hx + 8, hy + 12, hx + 17, hy + 20)
    p.rect(WHITE, hx + 14, hy + 14, hx + 16, hy + 18)
    p.rect(NIGHT, hx + 12, hy + 12, hx + 15, hy + 14)
    p.run(NIGHT, hy + 17, hx + 12, hx + 16)
    p.dot(NIGHT, (hx + 17, hy + 16), (hx + 11, hy + 16))
    # Eyes: half shut, a fire in each
    if t == 6:
        p.run(FUR2, hy + 11, hx + 5, hx + 8)
        p.run(FUR2, hy + 11, hx + 16, hx + 19)
    else:
        for ex in (hx + 5, hx + 16):
            p.rect(WHITE, ex, hy + 11, ex + 3, hy + 12)
            p.rect(NIGHT, ex + 2, hy + 11, ex + 3, hy + 12)
            p.dot(ORANGE, (ex + 3, hy + 11))
    # Warm edge on the side that faces the fire
    p.line(ORANGE, (hx + 24, hy + 8), (hx + 24, hy + 14))
    p.line(GOLD, (hx + 23, hy + 5), (hx + 23, hy + 7))
    # Arm, stick and marshmallow
    p.line("#8a5a44", (50, 80 + y), (76, 61 + y))
    p.line("#c98a5a", (50, 79 + y), (75, 60 + y))
    p.poly(FUR0, (38, 77 + y), (43, 75 + y), (54, 77 + y), (54, 82 + y), (42, 84 + y))
    p.poly(FUR1, (40, 78 + y), (44, 76 + y), (51, 78 + y), (51, 81 + y), (42, 82 + y))
    p.rect(FUR0, 50, 76 + y, 54, 81 + y)
    p.rect(ORANGE, 54, 77 + y, 54, 80 + y)
    p.rect("#b06a48", 74, 55 + y, 82, 62 + y)
    p.rect(WHITE, 74, 54 + y, 81, 61 + y)
    p.rect("#ffd9a8", 79, 55 + y, 81, 61 + y)
    p.rect("#e09a5a", 80, 57 + y, 81, 61 + y)


def reflection(p, t):
    """Broken strips of fire on the wet ground."""
    for y in range(GROUND + 3, H, 2):
        spread = 40 - (y - GROUND)
        for k in range(7):
            x = 66 + (k * 23 + y * 7 + t * (3 if y % 4 else -3)) % 74
            n = 2 + (k * 5 + y) % 7
            if abs(x - 102) < spread:
                p.run([RED, ORANGE, EMBER, EMBER, GOLD][(k + y) % 5], y, x, x + n)
    for y in range(GROUND + 4, H, 3):
        for k in range(5):
            x = (k * 47 + y * 11) % W
            p.run(BLUE if k % 2 else SLATE, y, x, x + 3 + (k + y) % 5)


def frame(t):
    p = Ink(W, H)
    backdrop(p)
    warm_wall(p, [0, 1, 3, 2, 0, 2, 3, 1][t])
    smoke(p, t)
    lid(p)
    flame(p, t + 3, 84, 74, 13, 31, 2.1)
    flame(p, t + 5, 121, 74, 14, 37, 4.0)
    flame(p, t, 103, 74, 24, 60, 0.6)
    flame(p, t + 2, 92, 74, 11, 24, 5.2)
    flame(p, t + 6, 113, 74, 11, 26, 3.3)
    sparks(p, t)
    dumpster(p)
    reflection(p, t)
    raccoon(p, t)
    return p


if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for t in range(FRAMES):
        frame(t).save(str(out / f"frame-{t}.png"))

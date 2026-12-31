"""The alley: a raccoon, a burning dumpster and a meter with its needle in the red.

Drawn with Wet Pixels (https://github.com/DeadInternetStudios/wet-pixels). Its effects make the fire,
the embers and the rain, and its Mirror makes the wet ground. Every object is painted once in flat
colour with a height, then lit by the neon, the fire and the old monitor, so the light really moves.

    PYTHONPATH=WET_PIXELS/skills/pixel/scripts python3 -B scripts/art/scene.py OUT_DIR
"""
import math
import sys
from pathlib import Path
from random import Random

import numpy as np
from PIL import Image, ImageChops, ImageFilter

from climate import Sky
from ink import Ink
from wet_pixels.stillwater import Mirror, Swell
from wet_pixels.vfx import frame as effect

W, H = 420, 196
WALL = 142  # where the back wall meets the ground
FLOOR = 154  # where the props stand
FRAMES = 12
LOOP = 1600  # ms, one turn of the fire
CYAN, PINK, AMBER, FIRE = (70, 225, 255), (255, 62, 134), (255, 178, 64), (255, 128, 44)

GLYPHS = {
    "A": "01110 10001 10001 11111 10001 10001 10001", "B": "11110 10001 10001 11110 10001 10001 11110",
    "C": "01111 10000 10000 10000 10000 10000 01111", "D": "11110 10001 10001 10001 10001 10001 11110",
    "E": "11111 10000 10000 11110 10000 10000 11111", "F": "11111 10000 10000 11110 10000 10000 10000",
    "G": "01111 10000 10000 10011 10001 10001 01111", "H": "10001 10001 10001 11111 10001 10001 10001",
    "I": "111 010 010 010 010 010 111", "K": "10001 10010 10100 11000 10100 10010 10001",
    "L": "10000 10000 10000 10000 10000 10000 11111", "M": "10001 11011 10101 10101 10001 10001 10001",
    "O": "01110 10001 10001 10001 10001 10001 01110", "P": "11110 10001 10001 11110 10000 10000 10000",
    "R": "11110 10001 10001 11110 10100 10010 10001", "T": "11111 00100 00100 00100 00100 00100 00100",
    "U": "10001 10001 10001 10001 10001 10001 01110", "W": "10001 10001 10001 10101 10101 11011 10001",
    "?": "01110 10001 00001 00110 00100 00000 00100", " ": "000 000 000 000 000 000 000",
    ":": "0 0 1 0 1 0 0", "(": "01 10 10 10 10 10 01",
}


def text(p, c, x, y, words, size=1):
    for ch in words:
        rows = GLYPHS[ch].split()
        for j, row in enumerate(rows):
            for i, bit in enumerate(row):
                if bit == "1":
                    p.rect(c, x + i * size, y + j * size, x + i * size + size - 1, y + j * size + size - 1)
        x += (len(rows[0]) + 1) * size
    return x


def rgb(c):
    c = c.lstrip("#")
    return tuple(int(c[i : i + 2], 16) for i in (0, 2, 4))


def tone(c, k):
    return tuple(max(0, min(255, round(v * k))) for v in (rgb(c) if isinstance(c, str) else c))


def hashed(*n):
    v = 1469598103
    for a in n:
        v = ((v ^ (a + 77)) * 16777619) & 0xFFFFFFFF
    return ((v ^ (v >> 13)) & 0xFFFF) / 65535


BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0


class Stage:
    """Flat paint with a surface, waiting for light."""

    def __init__(self, w=W, h=H):
        self.w, self.h = w, h
        self.paint = np.zeros((h, w, 3))
        self.normal = np.zeros((h, w, 3))
        self.normal[..., 2] = 1
        self.glow = np.zeros((h, w, 3))
        self.alpha = np.zeros((h, w), bool)

    def add(self, p, round_=0.0, relief=1.0, outline=None):
        """round_ is how far the shape swells towards the viewer. relief lifts the light paint."""
        im = p.im
        if outline:
            m = im.getchannel("A")
            grown = m.filter(ImageFilter.MaxFilter(3))
            cross = Image.new("L", m.size)
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                cross = ImageChops.lighter(cross, ImageChops.offset(m, dx, dy))
            ring = Image.new("RGBA", im.size)
            ring.paste((*rgb(outline), 255), (0, 0), ImageChops.darker(grown, cross))
            ring.alpha_composite(im)
            im = ring
        a = np.asarray(im).astype(float)
        on = a[..., 3] > 0
        lum = a[..., :3].mean(axis=2) / 255 * relief * on
        z = lum
        if round_:
            m = Image.fromarray((on * 255).astype(np.uint8))
            for r in (round_ * 0.35, round_ * 0.8):
                z = z + np.asarray(m.filter(ImageFilter.GaussianBlur(r))).astype(float) / 255 * round_ * 0.95
        gy, gx = np.gradient(z)
        n = np.dstack([-gx * 1.5, -gy * 1.5, np.ones_like(z)])
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        self.paint[on] = a[on][:, :3] / 255
        self.normal[on] = n[on]
        self.glow[on] = 0
        self.alpha |= on

    def shine(self, p, k=1.0):
        """Paint that is its own light."""
        a = np.asarray(p.im).astype(float)
        on = a[..., 3] > 0
        self.paint[on] = 0
        self.glow[on] = a[on][:, :3] / 255 * k
        self.alpha |= on

    def lit(self, ambient, lights, steps=12):
        ys, xs = np.mgrid[0 : self.h, 0 : self.w]
        total = np.ones((self.h, self.w, 3)) * np.array(ambient)
        dither = np.tile(BAYER, (self.h // 4 + 1, self.w // 4 + 1))[: self.h, : self.w]
        for x, y, z, color, reach, power in lights:
            dx, dy, dz = x - xs, y - ys, float(z)
            d = np.sqrt(dx * dx + dy * dy + dz * dz)
            lam = (self.normal[..., 0] * dx + self.normal[..., 1] * dy + self.normal[..., 2] * dz) / d
            v = np.clip(lam * 1.15 - 0.08, 0, 1) * power / (1 + (d / reach) ** 2.6)
            v = np.floor(v * steps + dither * 0.22 + 0.39) / steps
            total += v[..., None] * np.array(color) / 255
        out = np.zeros((self.h, self.w, 4), np.uint8)
        lit = self.paint * total
        lit = np.where(lit > 0.8, 0.8 + (lit - 0.8) * 0.45, lit)
        out[..., :3] = np.clip((lit + self.glow) * 255, 0, 255)
        out[..., 3] = self.alpha * 255
        return Image.fromarray(out)


def air(im, lights, bands=14):
    """Coloured light hanging in the rain, in flat bands."""
    a = np.asarray(im).astype(float)
    ys, xs = np.mgrid[0 : im.height, 0 : im.width]
    for x, y, rx, ry, color, power in lights:
        q = np.floor(bands / (1 + ((xs - x) / rx) ** 2 + ((ys - y) / ry) ** 2) ** 1.4 + 0.35) / bands
        a[..., :3] += (255 - a[..., :3]) * (np.array(color) / 255) * (power * q)[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


# ------------------------------------------------------------------ the place

def sky():
    p = Ink(W, H)
    keys = [(0, "080a26"), (22, "0d1036"), (44, "171547"), (62, "291b58"), (78, "432464"), (92, "64306a"), (104, "8a3f6c")]
    for (y, c), (y1, c1) in zip(keys, keys[1:] + [(WALL, "8a3f6c")]):
        for v in range(y, y1):
            t = (v - y) / (y1 - y)
            for x in range(W):
                p.dot("#" + (c1 if t > 0.5 + (BAYER[v % 4, x % 4] - 0.5) * 0.5 else c), (x, v))
    rng = Random(5)
    for _ in range(46):
        x, y = rng.randrange(228, W), rng.randrange(0, 62)
        p.dot(rng.choice(["#4f5fb0", "#7f8fe0", "#39458c"]), (x, y))
    for layer, (base, tint, lit) in enumerate([(60, "#3d2a70", "#8f5a92"), (74, "#241b54", "#ffb765"), (90, "#120f36", "#ffd58a")]):
        x = 226
        while x < W:
            w = rng.randrange(12, 26)
            top = base - rng.randrange(0, 30 - layer * 5)
            p.rect(tint, x, top, x + w, WALL)
            if rng.random() < 0.5:
                p.rect(tint, x + 3, top - 4, x + w - 5, top)
                p.line(tint, (x + w // 2, top - 12), (x + w // 2, top))
            for wy in range(top + 4, 118, 5):
                for wx in range(x + 2, x + w - 2, 4):
                    if rng.random() < (0.2, 0.26, 0.2)[layer]:
                        p.rect(lit if rng.random() < 0.72 else "#58c8e8", wx, wy, wx + 1, wy + (1 if layer else 0))
            x += w + rng.randrange(0, 4)
    return p


def bricks(x0, y0, x1, y1, base, seed):
    p = Ink(W, H)
    p.rect(tone(base, 0.5), x0, y0, x1, y1)
    for row, y in enumerate(range(y0, y1 + 1, 6)):
        for x in range(x0 - (row % 2) * 6, x1 + 1, 12):
            k = 0.8 + 0.34 * hashed(seed, row, x)
            a, b = max(x0, x), min(x1, x + 10)
            if b < a:
                continue
            c = tone(base, k)
            p.rect(c, a, y, b, min(y1, y + 4))
            p.run(tone(base, k * 1.22), y, a, b)
            p.run(tone(base, k * 0.76), min(y1, y + 4), a, b)
            if hashed(seed, x, row, 3) > 0.82 and b >= a + 3 and y + 1 <= y1:
                p.rect(tone(base, 0.62), a + 3, y + 1, min(b, a + 6), min(y1, y + 2))
    return p


def building(s):
    s.add(bricks(0, 0, 226, WALL, "#6d5f9e", 1), relief=2.2)
    p = Ink(W, H)
    # A stone corner, a pipe and cables, so the wall ends somewhere real.
    for i, y in enumerate(range(0, WALL, 12)):
        p.rect("#8a80b8", 218 + (i % 2) * 3, y, 229, y + 10)
        p.rect("#a79ed2", 218 + (i % 2) * 3, y, 229, y + 1)
        p.rect("#5b5287", 218 + (i % 2) * 3, y + 10, 229, y + 11)
    p.rect("#4e4a72", 0, WALL - 9, 229, WALL)
    p.rect("#777099", 0, WALL - 9, 229, WALL - 8)
    s.add(p, relief=2.4)
    p = Ink(W, H)
    p.rect("#5a6a86", 8, 0, 13, WALL)
    p.rect("#8fa3bf", 9, 0, 10, WALL)
    for y in (18, 62, 108):
        p.rect("#7a88a6", 6, y, 15, y + 3)
    s.add(p, 3)
    # The low wall behind the dumpster, with a stone cap.
    s.add(bricks(230, 88, W - 1, WALL, "#7a4f78", 9), relief=2.2)
    p = Ink(W, H)
    p.rect("#8b7399", 230, 84, W - 1, 89)
    p.rect("#b39bbd", 230, 84, W - 1, 85)
    for x in range(246, W, 24):
        p.rect("#594664", x, 84, x, 89)
    s.add(p, relief=2.4)
    # Fly posters nobody read.
    p = Ink(W, H)
    p.poly("#d9cbb0", (388, 96), (411, 95), (412, 124), (389, 125))
    p.rect("#b0443c", 391, 99, 409, 108)
    text(p, "#fff3d8", 394, 100, "LG")
    text(p, "#2b2036", 394, 112, "TM")
    p.poly("#8f8470", (405, 124), (412, 118), (412, 124))
    s.add(p, relief=1.5)


NEON = {
    "U": [[(0, 0), (0, 25), (2, 30), (7, 33), (15, 33), (20, 30), (22, 25), (22, 0)]],
    "N": [[(0, 33), (0, 0), (22, 33), (22, 0)]],
    "F": [[(21, 0), (0, 0), (0, 33)], [(0, 16), (17, 16)]],
    "C": [[(22, 6), (18, 1), (13, 0), (8, 0), (3, 2), (0, 8), (0, 25), (3, 31), (8, 33), (13, 33), (18, 32), (22, 27)]],
    "K": [[(0, 0), (0, 33)], [(21, 0), (0, 19)], [(7, 13), (22, 33)]],
}


def sign(s, un, fuck):
    """un and fuck are how bright each half is."""
    back = Ink(W, H)
    back.rect("#2a2546", 24, 14, 210, 58)
    back.rect("#4c4575", 24, 14, 210, 14)
    back.rect("#17142c", 24, 58, 210, 59)
    for x in (27, 207):
        for y in (17, 55):
            back.dot("#8a84b0", (x, y))
    s.add(back, 2)
    x = 31
    for i, ch in enumerate("UNFUCK"):
        color, on = (CYAN, un) if i < 2 else (PINK, fuck)
        for width, paint, bright in ((5, tone(color, 0.24), 1), (3, tone(color, 0.35 + 0.65 * on), 1), (1, tuple(round(c + (255 - c) * 0.82 * on) for c in tone(color, 0.45 + 0.55 * on)), 1)):
            p = Ink(W, H)
            for stroke in NEON[ch]:
                pts = [(x + a, 20 + b) for a, b in stroke]
                p.line(paint, *pts, width=width)
                for a, b in pts:
                    r = width // 2
                    p.rect(paint, a - r + (1 if width > 3 else 0), b - r + (1 if width > 3 else 0), a + r - (1 if width > 3 else 0), b + r - (1 if width > 3 else 0))
            s.shine(p, bright)
        x += 33 if i == 1 else 29


def meter(s, swing):
    p = Ink(W, H)
    p.rect("#37405e", 24, 68, 210, 120)
    p.rect("#6b7899", 24, 68, 210, 69)
    p.rect("#6b7899", 24, 68, 25, 120)
    p.rect("#1c2138", 24, 119, 210, 121)
    s.add(p, 2)
    p = Ink(W, H)
    p.rect("#0b0d1c", 28, 72, 206, 116)
    s.shine(p)
    off = Ink(W, H)
    for y in range(74, 116, 2):
        for x in range(30, 206, 2):
            off.dot("#171a30", (x, y))
    s.shine(off)
    p = Ink(W, H)
    text(p, "#ffb347", 33, 77, "HOW FUCKED", 2)
    text(p, "#ffb347", 33, 97, "AM I?", 2)
    s.shine(p)
    # The dial.
    cx, cy, r = 179, 110, 24
    p = Ink(W, H)
    zones = ["#2fd08a", "#9bdc4a", "#ffd23f", "#ff8a2b", "#ff3b3b", "#ff1f5a"]
    for y in range(cy - r, cy + 1):
        for x in range(cx - r, cx + r + 1):
            d = math.hypot(x - cx, y - cy)
            if r - 6.5 <= d <= r + 0.4:
                t = 1 - math.atan2(cy - y, x - cx) / math.pi
                k = min(5, int(t * 6))
                if abs(t * 6 - round(t * 6)) * d * math.pi / 6 > 0.55 or t < 0.03 or t > 0.97:
                    p.dot(zones[k] if d < r - 1 else tone(zones[k], 0.62), (x, y))
    s.shine(p)
    a = math.pi * (1 - swing)
    p = Ink(W, H)
    tip = (cx + math.cos(a) * (r - 3), cy - math.sin(a) * (r - 3))
    p.line("#fff6dc", (cx, cy), tip, width=2)
    p.oval("#fff6dc", cx - 3, cy - 3, cx + 3, cy + 3)
    p.oval("#ff3b3b", cx - 1, cy - 1, cx + 1, cy + 1)
    s.shine(p)


def cables(p):
    for x0, y0, x1, y1, sag in [(229, 10, W, 26, 16), (229, 16, W, 12, 24), (229, 40, 330, 0, 10)]:
        pts = []
        for i in range(25):
            t = i / 24
            pts.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + sag * 4 * t * (1 - t)))
        p.line("#070720", *pts)


# ------------------------------------------------------------------ the props

def dumpster(s):
    far = Ink(W, H)  # the lid, thrown back
    far.poly("#2b6a60", (276, 98), (281, 76), (372, 76), (378, 98))
    for x in (296, 319, 342):
        far.line("#3f8f7e", (x, 77), (x - 2 if x < 325 else x + 2, 97), width=2)
    far.rect("#4fa890", 281, 75, 372, 76)
    s.add(far, 2, 1.6, "#0a0f24")
    inside = Ink(W, H)
    inside.poly("#3a1c26", (272, 107), (279, 97), (374, 97), (382, 107))
    s.add(inside)
    junk = Ink(W, H)  # what is burning
    junk.poly("#c9b48c", (286, 107), (283, 95), (296, 92), (300, 107))
    junk.poly("#e8dfd0", (345, 107), (350, 91), (363, 95), (360, 107))
    junk.rect("#9aa3b8", 347, 97, 357, 98)
    junk.rect("#9aa3b8", 347, 100, 356, 101)
    junk.poly("#7a5a48", (306, 107), (311, 98), (333, 99), (337, 107))
    s.add(junk, 2, 1.2, "#241018")


def dumpster_front(s, rust=True):
    p = Ink(W, H)
    p.poly("#3f9a84", (271, 108), (383, 108), (376, 150), (278, 150))
    s.add(p, 5, 1.2, "#071420")
    p = Ink(W, H)
    for x in (281, 367):
        p.poly("#58b79d", (x, 114), (x + 5, 114), (x + 5 + (2 if x < 300 else -2), 148), (x + (2 if x < 300 else -2), 148))
    p.rect("#58b79d", 280, 142, 374, 145)
    s.add(p, 2.5, 1.5)
    p = Ink(W, H)
    p.rect("#2f7f6e", 290, 114, 364, 139)
    s.add(p, 1.2, 2)
    p = Ink(W, H)  # rust and dents
    if not rust:
        p.oval("#ff9ec4", 353, 118, 358, 123)  # somebody put a flower on it
        p.dot("#fff2a8", (355, 120), (356, 121))
        p.line("#7be08e", (356, 124), (355, 133))
    for x, y, n in [(292, 138, 7), (353, 138, 9), (300, 139, 4), (373, 122, 3), (283, 130, 3), (346, 139, 4)] if rust else []:
        p.rect("#a4552f", x, y, x + n, y + 1)
        p.rect("#7d3b28", x + 1, y + 2, x + n - 2, y + 2)
    p.line("#246a5c", (296, 118), (301, 122), (299, 126))
    s.add(p, relief=1)
    p = Ink(W, H)
    text(p, "#fff2d0", 304, 119, "PROD", 2)
    for x, y in [(306, 124), (321, 129), (333, 120), (345, 131), (318, 121)]:  # worn stencil
        p.dot("#2f7f6e", (x, y), (x + 1, y))
    s.add(p, relief=0.3)
    p = Ink(W, H)
    p.rect("#6cc9ad", 268, 105, 386, 110)
    s.add(p, 2.5, 1, "#071420")
    p = Ink(W, H)
    for x in (264, 383):
        p.rect("#3f9a84", x, 117, x + 8, 125)
        p.rect("#0c1c26", x + 2, 119, x + 6, 123)
    s.add(p, 2, 1, "#071420")
    p = Ink(W, H)
    for x in (283, 361):
        p.oval("#3a3d58", x, 146, x + 11, 157)
        p.oval("#9aa0bd", x + 4, 150, x + 7, 153)
    s.add(p, 3, 1, "#060914")


def bags(s):
    for cx, cy, r, c in [(402, 141, 15, "#474a72"), (388, 148, 11, "#3a3c63"), (411, 150, 12, "#42456b")]:
        p = Ink(W, H)
        p.oval(c, cx - r, cy - r * 0.85, cx + r, cy + r * 0.8)
        p.poly(c, (cx - 3, cy - r * 0.8), (cx - 5, cy - r - 4), (cx, cy - r - 1), (cx + 5, cy - r - 5), (cx + 3, cy - r * 0.8))
        s.add(p, r * 0.75, 1, "#080a1c")
        p = Ink(W, H)
        for k in range(4):
            a = -2.5 + k * 0.62
            p.line(tone(c, 1.55), (cx + math.cos(a) * r * 0.35, cy - r * 0.45 + k), (cx + math.cos(a) * r * 0.75, cy + math.sin(a) * r * 0.45 + 2))
        s.add(p, relief=2)


def monitor(s, t):
    """It still believes it is running."""
    p = Ink(W, H)
    p.poly("#b9ab98", (105, 138), (140, 136), (144, 141), (144, 160), (108, 165), (105, 160))
    p.poly("#8f8273", (140, 136), (146, 141), (146, 157), (142, 161))
    s.add(p, 3, 1, "#0b0a1a")
    p = Ink(W, H)
    p.poly("#07202b", (109, 142), (137, 140), (137, 157), (109, 160))
    s.add(p)
    p = Ink(W, H)
    p.poly("#0e6f86", (110, 143), (136, 141), (136, 156), (110, 159))
    for y in range(144, 158, 2):
        p.run("#118aa3", y, 110, 136)
    if t % 6 != 5:
        p.rect("#e8ffff", 116, 145, 118, 148)
        p.rect("#e8ffff", 127, 144, 129, 147)
        p.rect("#e8ffff", 119, 151, 127, 152)
        p.rect("#e8ffff", 117, 153, 119, 154)
        p.rect("#e8ffff", 127, 153, 129, 154)
    s.shine(p)


FUR, FUR_LIGHT, FUR_DARK, CREAM, MASK = "#8d90b4", "#b4b6d2", "#646893", "#f3e8dc", "#26243f"
HOOD, HOOD_LIGHT, HOOD_DARK = "#7d5fd6", "#9a80ea", "#5a40a8"


def crate(s):
    p = Ink(W, H)
    p.rect("#8d5f45", 214, 131, 256, 157)
    s.add(p, 1, 1, "#0b0a1a")
    for y in (131, 140, 149):
        p = Ink(W, H)
        p.rect("#b98258", 214, y, 256, y + 7)
        p.run("#96643f", y + 3, 219, 236)
        p.run("#96643f", y + 5, 238, 252)
        s.add(p, 1.6, 2)
    p = Ink(W, H)
    for x in (214, 252):
        p.rect("#a06f49", x, 131, x + 4, 157)
        for y in (134, 143, 152):
            p.dot("#e6d2b0", (x + 2, y))
    s.add(p, 1.4, 2)


def tail(s, t):
    wag = [0, 0, 1, 1, 2, 2, 2, 1, 1, 0, 0, 0][t]
    pts = [(216, 128), (210, 131), (204, 135), (198, 140), (193 - wag, 145), (187 - wag, 149), (180 - wag, 150 - wag)]
    for i, (x, y) in enumerate(pts):
        r = [5, 6, 7, 8, 8, 7, 5][i]
        p = Ink(W, H)
        p.oval(MASK if i % 2 else FUR_LIGHT, x - r, y - r, x + r, y + r)
        s.add(p, 4, 1)


def raccoon(s, t):
    b = [0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0][t]  # breathing
    blink = t == 8
    # Far leg, body in a hoodie, near leg.
    p = Ink(W, H)
    p.poly(tone(FUR_DARK, 0.8), (244, 122), (264, 124), (266, 141), (257, 141), (253, 132), (242, 131))
    p.oval(MASK, 256, 137, 272, 145)
    s.add(p, 4, 1, "#0b0a1a")
    p = Ink(W, H)
    p.poly(HOOD, (226, 104 + b), (234, 99 + b), (246, 99 + b), (254, 106 + b), (257, 118), (255, 131), (221, 131), (219, 119))
    s.add(p, 9, 1, "#0b0a1a")
    p = Ink(W, H)
    p.rect(HOOD_DARK, 221, 128, 255, 131)
    for x in range(222, 256, 3):
        p.dot(HOOD_LIGHT, (x, 129))
    p.poly(HOOD_DARK, (241, 119), (254, 118), (254, 127), (238, 127))
    p.line(HOOD_LIGHT, (241, 119), (253, 118))
    s.add(p, 1, 1.5)
    p = Ink(W, H)
    p.poly(FUR, (232, 122), (246, 119), (261, 124), (262, 134), (261, 146), (252, 146), (251, 135), (234, 132))
    s.add(p, 6, 1, "#0b0a1a")
    p = Ink(W, H)
    p.oval(MASK, 250, 142, 268, 151)
    p.rect("#4a4668", 262, 145, 266, 146)
    s.add(p, 4, 1, "#0b0a1a")
    # The hood, bunched behind the neck.
    p = Ink(W, H)
    p.oval(HOOD_DARK, 219, 93 + b, 247, 109 + b)
    s.add(p, 5, 1, "#0b0a1a")
    p = Ink(W, H)
    p.oval(HOOD_LIGHT, 222, 95 + b, 250, 108 + b)
    s.add(p, 4, 1)
    head(s, b, blink)
    # The stick, the marshmallow and the arm that holds them.
    p = Ink(W, H)
    p.line("#c08a5a", (262, 112 + b), (287, 88 + b), width=2)
    s.add(p, 1, 1, "#0b0a1a")
    p = Ink(W, H)
    p.poly("#fff4e4", (283, 84 + b), (290, 78 + b), (297, 85 + b), (290, 92 + b))
    p.poly("#e2a468", (293, 81 + b), (297, 85 + b), (290, 92 + b), (289, 88 + b))
    p.dot("#8a5230", (294, 86 + b), (292, 88 + b), (295, 84 + b))
    s.add(p, 3, 1, "#0b0a1a")
    p = Ink(W, H)
    p.poly(HOOD, (233, 107 + b), (241, 104 + b), (249, 109 + b), (260, 108 + b), (262, 116 + b), (247, 120 + b), (236, 117 + b))
    s.add(p, 5, 1, "#1b1236")
    p = Ink(W, H)
    p.rect(HOOD_DARK, 257, 108 + b, 260, 116 + b)
    s.add(p, 2, 1)
    p = Ink(W, H)
    p.oval(MASK, 259, 107 + b, 269, 116 + b)
    p.dot("#5b5680", (266, 109 + b), (267, 111 + b), (266, 113 + b))
    s.add(p, 3, 1, "#0b0a1a")


def head(s, b, blink):
    ox, oy = 219, 66 + b
    q = lambda *pts: [(ox + x, oy + y) for x, y in pts]
    ears = Ink(W, H)
    ears.poly(FUR_DARK, *q((3, 14), (1, 3), (4, 0), (8, 1), (15, 8)))
    ears.poly(FUR_DARK, *q((26, 7), (32, 0), (36, 0), (38, 4), (36, 14)))
    s.add(ears, 3, 1, "#0b0a1a")
    p = Ink(W, H)
    p.poly("#e7a3a6", *q((5, 11), (4, 4), (6, 3), (11, 8)))
    p.poly("#e7a3a6", *q((30, 8), (34, 3), (35, 5), (34, 11)))
    s.add(p)
    skull = Ink(W, H)
    skull.oval(FUR, ox, oy + 5, ox + 39, oy + 34)
    skull.poly(FUR, *q((1, 20), (-4, 26), (1, 26), (-2, 32), (5, 30), (6, 35), (12, 32)))
    skull.poly(FUR, *q((37, 20), (42, 26), (38, 27), (39, 32), (33, 31)))
    s.add(skull, 11, 1, "#0b0a1a")
    p = Ink(W, H)  # crown, brows and cheeks in cream, the mask in the dark
    p.poly(FUR_LIGHT, *q((14, 6), (28, 6), (25, 14), (20, 14)))
    p.poly(CREAM, *q((3, 16), (9, 11), (16, 12), (19, 17), (18, 20), (9, 17), (2, 22)))
    p.poly(CREAM, *q((25, 17), (28, 13), (34, 12), (39, 17), (39, 21), (33, 18), (26, 20)))
    p.poly(CREAM, *q((3, 27), (11, 29), (17, 33), (9, 34), (4, 31)))
    p.poly(MASK, *q((1, 23), (8, 17), (17, 18), (20, 22), (18, 27), (10, 29), (3, 28)))
    p.poly(MASK, *q((25, 21), (29, 17), (36, 17), (40, 22), (38, 27), (32, 28), (26, 26)))
    p.poly(MASK, *q((20, 8), (23, 8), (24, 21), (20, 21)))
    s.add(p, 1, 0.8)
    p = Ink(W, H)  # muzzle
    p.oval(CREAM, ox + 12, oy + 23, ox + 33, oy + 37)
    s.add(p, 6, 1)
    p = Ink(W, H)
    p.poly("#0f0c1e", *q((20, 23), (22, 22), (27, 22), (29, 23), (28, 25), (25, 28), (24, 28), (21, 25)))
    s.shine(p)
    p = Ink(W, H)
    p.run("#ffb98a", oy + 23, ox + 25, ox + 27)
    p.dot("#6b6390", *q((22, 23), (23, 23)))
    p.line("#2a1a33", *q((25, 28), (25, 30)))
    p.line("#2a1a33", *q((16, 29), (18, 32), (22, 32), (25, 30), (28, 32), (31, 31), (33, 28)))
    s.shine(p)
    eyes = Ink(W, H)
    for x in (10, 31):
        if blink:
            eyes.line("#8d86b8", *q((x - 1, 23), (x + 4, 23)))
        else:
            eyes.rect("#fff6dc", ox + x, oy + 21, ox + x + 4, oy + 25)
            eyes.dot(MASK, *q((x, 21), (x, 25), (x + 4, 25)))
            eyes.rect("#1a1022", ox + x + 2, oy + 21, ox + x + 4, oy + 24)
            eyes.dot("#ffb03a", *q((x + 4, 23), (x + 3, 24)))
            eyes.dot("#ffffff", *q((x + 3, 22)))
            eyes.run("#0d0b1a", oy + 20, ox + x - 1, ox + x + 5)
            eyes.run("#5b5680", oy + 21, ox + x, ox + x + 4)
    s.shine(eyes)


# ------------------------------------------------------------------ the picture

def ground(t, back, props, lights):
    """Wet asphalt: grit, then the street upside down in it."""
    s = Stage()
    p = Ink(W, H)
    rng = Random(3)
    p.rect("#3c3a5e", 0, WALL, W, H)
    for _ in range(900):
        x, y = rng.randrange(W), rng.randrange(WALL, H)
        p.run(rng.choice(["#4a4870", "#312f50", "#57547e"]), y, x, x + rng.randrange(1, 5))
    p.rect("#615c86", 0, WALL, W, WALL + 3)
    p.rect("#2a2846", 0, WALL + 4, W, WALL + 4)
    s.add(p, relief=0.8)
    s.normal[..., 1] -= 0.9
    s.normal /= np.linalg.norm(s.normal, axis=2, keepdims=True)
    im = s.lit((0.17, 0.18, 0.34), lights)
    turn = t / FRAMES
    water = Mirror((Swell(0.012, 0.16, 1, 2.6, 1.2), Swell(-0.03, 0.27, 1, 1.7, 0.9, 0.3), Swell(0.09, 0.05, -1, 0.8, 0.5)), reach=9)
    ys, xs = np.mgrid[0:H, 0:W]
    # Puddles hold a clear picture, rough ground breaks it into streaks.
    pud = np.sin(xs * 0.031 + 1.3) + np.sin(ys * 0.21 + xs * 0.017) * 0.8 + np.sin(xs * 0.083 - ys * 0.11) * 0.5
    grain = np.array([[hashed(x // 3, y) for x in range(W)] for y in range(H)]) if not hasattr(ground, "grain") else ground.grain
    ground.grain = grain
    keep = np.where(pud > 0.0, 0.95, np.where(grain > 0.4, 0.72, 0.3))
    for cel, edge, squash in ((back, WALL + 5, 0.4), (props, FLOOR + 1, 0.46)):
        m = np.asarray(water.reflect(cel, edge, turn, stretch=squash)).astype(float)
        a = np.asarray(im).astype(float)
        depth = np.clip(1 - (ys - edge) / 120, 0.35, 1)
        k = (m[..., 3] / 255 * keep * depth)[..., None]
        a[..., :3] = a[..., :3] * (1 - k * 0.8) + m[..., :3] * np.array([0.98, 0.9, 1.06]) * k
        im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    return im


def embers(t, im):
    p = Ink(W, H)
    for k in range(26):
        age = (hashed(k, 1) + t / FRAMES) % 1
        x = 286 + hashed(k, 2) * 80 + math.sin(k + age * 7) * 5 + age * 22 * (hashed(k, 3) - 0.3)
        y = 84 - age * (40 + 60 * hashed(k, 4))
        if 238 < x < W and y > 0:
            c = "#fff0b0" if age < 0.3 else "#ffa63d" if age < 0.65 else "#d1422f"
            p.dot(c, (x, y))
            if k % 4 == 0 and age < 0.6:
                p.dot(c, (x + 1, y), (x, y + 1))
    im.alpha_composite(p.im)


# The UN half has a loose wire. Now and then the sign tells the truth.
LOOSE = {5: 0.1, 7: 0.05, 8: 0.05, 9: 0.05}


def burn(t):
    ms = t * LOOP // FRAMES
    out = Image.new("RGBA", (W, H))
    for x, y, k, seed, shift_ms in [(294, 106, 1.25, 4, 500), (358, 106, 1.35, 8, 900), (326, 107, 2.3, 2, 0)]:
        out.alpha_composite(effect({"kind": "fire", "at": [x, y], "scale": k, "seed": seed, "wind": 0.1, "intensity": 1.0}, (ms + shift_ms) % LOOP, size=(W, H)))
    return out


def picture(t, un=1):
    heat = [1, 1.12, 0.94, 1.06, 0.9, 1.1, 1, 0.92, 1.08, 0.96, 1.12, 0.94][t]
    lights = [
        (326, 78, 34, FIRE, 92, 2.5 * heat),
        (62, 38, 26, CYAN, 46, 1.5 * un),
        (150, 38, 26, PINK, 62, 1.5),
        (108, 96, 24, AMBER, 34, 0.75),
        (124, 150, 14, (90, 225, 255), 26, 1.2),
        (262, 84, 30, (255, 214, 184), 22, 0.85),
    ]
    ambient = (0.24, 0.25, 0.46)
    back = Stage()
    building(back)
    sign(back, un, 1)
    meter(back, [0.93, 0.95, 0.92, 0.96, 0.94, 0.97, 0.93, 0.95, 0.96, 0.92, 0.94, 0.96][t])
    behind = sky().im
    wires = Ink(W, H)
    cables(wires)
    behind.alpha_composite(wires.im)
    behind.alpha_composite(back.lit(ambient, lights))
    props = Stage()
    dumpster(props)
    cel = props.lit(ambient, lights)
    cel.alpha_composite(burn(t))
    near = Stage()
    dumpster_front(near)
    bags(near)
    monitor(near, t)
    tail(near, t)
    crate(near)
    raccoon(near, t)
    cel.alpha_composite(near.lit(ambient, lights))
    glow = [(62, 37, 34, 22, CYAN, 0.3 * un), (148, 37, 60, 22, PINK, 0.3), (326, 84, 58, 40, FIRE, 0.2 * heat), (110, 95, 60, 20, AMBER, 0.08), (124, 151, 18, 12, (60, 210, 255), 0.24)]
    im = ground(t, behind, cel, lights)
    top = behind.crop((0, 0, W, WALL))
    im.paste(top, (0, 0))
    im.alpha_composite(cel)
    im = air(im, glow)
    rain = Ink(W, H)
    dry = Image.new("L", (W, H))
    dry.paste(255, (216, 64, 266, 108))
    Sky(23, "rain", 1).fall(rain, ["#4a5da8", "#6d86d0", "#9fb8f0"], t / FRAMES, seed=11, amount=0.0016, shelter=dry)
    im.alpha_composite(rain.im)
    embers(t, im)
    return im


def lid_shut(s, ajar=0):
    p = Ink(W, H)
    p.poly("#4fae95", (269, 106 - ajar), (280, 92 - ajar * 2), (374, 92 - ajar * 2), (385, 106 - ajar))
    s.add(p, 2.5, 1, "#071420")
    p = Ink(W, H)
    for x in (303, 327, 351):
        p.line("#79d3b8", (x, 95 - ajar * 2), (x + (x - 327) * 0.08, 104 - ajar), width=2)
    p.rect("#2f7f6e", 319, 102 - ajar, 335, 104 - ajar)
    s.add(p, 1, 1.4)


def litter(s, n):
    """What did not fit."""
    p = Ink(W, H)
    things = [
        ("#e8dfd0", [(262, 152), (270, 149), (274, 154), (266, 157)]), ("#c9b48c", [(379, 156), (392, 153), (395, 159), (382, 161)]),
        ("#e8dfd0", [(300, 158), (309, 156), (312, 160), (303, 162)]), ("#d8604e", [(340, 158), (347, 157), (348, 162), (341, 162)]),
        ("#c9b48c", [(250, 158), (259, 156), (261, 161), (252, 162)]),
    ]
    for c, pts in things[:n]:
        p.poly(c, *pts)
    s.add(p, 2, 1, "#0b0a1a")


def pile(s):
    p = Ink(W, H)
    p.poly("#e8dfd0", (283, 107), (279, 90), (293, 86), (299, 107))
    p.poly("#c9b48c", (298, 107), (300, 82), (318, 84), (320, 107))
    p.poly("#9fb0d8", (321, 107), (326, 88), (341, 91), (338, 107))
    p.poly("#e8dfd0", (341, 107), (349, 84), (362, 89), (356, 107))
    p.poly("#d8604e", (357, 107), (362, 93), (373, 96), (371, 107))
    s.add(p, 2.5, 1, "#0b0a1a")
    p = Ink(W, H)
    for x, y in [(284, 92), (304, 87), (328, 93), (350, 90)]:
        for k in range(3):
            p.run("#8a82a0", y + k * 3, x + k, x + 7 + k)
    s.add(p)


def bin_picture(n, t=2):
    """One dumpster for each verdict, from spotless to gone."""
    power = [0, 0, 0.9, 1.7, 2.6, 0.5][n]
    violet = (188, 92, 255)
    lights = [(230, 40, 60, (150, 176, 255), 150, 1.25 if n < 2 else 0.7), (326, 82, 34, FIRE, 86, power)]
    if n == 0:
        lights.append((330, 70, 70, (255, 226, 190), 90, 0.9))
    if n == 5:
        lights.append((326, 74, 30, violet, 84, 2.7))
    ambient = (0.26, 0.28, 0.5)
    back = Stage()
    building(back)
    behind = sky().im
    behind.alpha_composite(back.lit(ambient, lights))
    far, near = Stage(), Stage()
    fx, over = Image.new("RGBA", (W, H)), Image.new("RGBA", (W, H))
    put = lambda im, kind, at, scale, ms, seed=2, **more: im.alpha_composite(effect({"kind": kind, "at": at, "scale": scale, "seed": seed, **more}, ms, size=(W, H)))
    if n >= 2:
        dumpster(far)
    if n in (2, 3):
        pile(far)
    if n == 2:
        put(fx, "fire", [352, 92], 0.62, 700, wind=0.1)
    if n == 3:
        put(fx, "fire", [306, 104], 1.0, 300, 4, wind=0.1)
        put(fx, "fire", [345, 104], 1.45, 900, wind=0.1)
    if n == 4:
        put(fx, "fire", [292, 106], 1.3, 500, 4, wind=0.1)
        put(fx, "fire", [360, 106], 1.4, 900, 8, wind=0.1)
        put(fx, "fire", [326, 107], 2.1, 200, wind=0.1)
    if n == 5:
        put(fx, "fire", [288, 107], 0.9, 500, 4, wind=0.4)
        put(fx, "fire", [364, 107], 0.9, 900, 8, wind=-0.4)
        put(over, "black-hole", [326, 112], 1.15, 1300)
    dumpster_front(near, rust=n > 0)
    if n < 2:
        lid_shut(near, ajar=n * 2)
    if n == 1:
        p = Ink(W, H)
        p.poly("#e8dfd0", (344, 106), (347, 98), (357, 100), (356, 107))
        near.add(p, 1, 1, "#0b0a1a")
    if n >= 2:
        bags(near)
    litter(near, [0, 1, 3, 4, 5, 5][n])
    cel = far.lit(ambient, lights)
    cel.alpha_composite(fx)
    cel.alpha_composite(near.lit(ambient, lights))
    im = ground(t, behind, cel, lights)
    im.paste(behind.crop((0, 0, W, WALL)), (0, 0))
    im.alpha_composite(cel)
    if n >= 2:
        im = air(im, [(326, 84, 50, 36, violet if n == 5 else FIRE, 0.05 * power + (0.3 if n == 5 else 0))])
    if n >= 3:
        embers(t, im)
    im.alpha_composite(over)
    if n == 0:
        for x, y, r in [(279, 88, 3), (381, 99, 2), (369, 83, 2), (276, 128, 2)]:
            p = Ink(W, H)
            p.line("#ffffff", (x - r, y), (x + r, y))
            p.line("#ffffff", (x, y - r), (x, y + r))
            im.alpha_composite(p.im)
    return im.crop((247, 46, 407, 166))


def phone(im):
    """The sign on top, the fire below, for a narrow screen."""
    out = Image.new("RGBA", (200, 262), (8, 8, 22, 255))
    out.paste(im.crop((17, 6, 217, 124)), (0, 0))
    out.paste(im.crop((205, 40, 405, 183)), (0, 119))
    return out


def pack(name, frames, loose, out, colors=150):
    """One still, then only the pixels that differ in each frame."""
    every = frames + list(loose.values())
    w, h = frames[0].size
    strip = Image.new("RGB", (w, h * len(every)))
    for i, im in enumerate(every):
        strip.paste(im.convert("RGB"), (0, h * i))
    # Choose the palette with the bright, saturated paint counted many times, or the wall takes every slot.
    a = np.asarray(strip)[: h * 3].reshape(-1, 3)
    vivid = a[(a.max(axis=1).astype(int) - a.min(axis=1) > 105) & (a.max(axis=1) > 120)]
    vote = np.concatenate([a, np.repeat(vivid, max(1, len(a) // max(1, len(vivid))), axis=0)])
    vote = vote[: len(vote) // w * w].reshape(-1, w, 3)
    key = Image.fromarray(vote).quantize(colors, Image.Quantize.MEDIANCUT, kmeans=2)
    strip = strip.quantize(palette=key, dither=Image.Dither.NONE).convert("RGB")
    flat = [np.asarray(strip.crop((0, h * i, w, h * (i + 1)))) for i in range(len(every))]
    def save(a, same_as, file):
        rgba = np.dstack([a, np.full(a.shape[:2], 255, np.uint8)])
        if same_as is not None:
            rgba[(a == same_as).all(axis=2)] = 0
        Image.fromarray(rgba).save(out / file, lossless=True, quality=100, method=6, exact=False)
    save(flat[0], None, f"{name}-still.webp")
    for i in range(len(frames)):
        save(flat[i], flat[0], f"{name}-{i:02d}.webp")
    for a, t in zip(flat[len(frames) :], loose):
        save(a, flat[t], f"{name}-loose-{t:02d}.webp")


if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    what = sys.argv[2] if len(sys.argv) > 2 else "all"
    if what in ("all", "bins"):
        for n in range(6):
            bin_picture(n).convert("RGB").quantize(72, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(out / f"bin-{n}.png", optimize=True)
            with Image.open(out / f"bin-{n}.png") as im:
                im.resize((im.width * 3, im.height * 3), Image.Resampling.NEAREST).save(out / f"level-{n}.png", optimize=True)
    if what in ("all", "alley"):
        frames = [picture(t) for t in range(FRAMES)]
        loose = {t: picture(t, un) for t, un in LOOSE.items()}
        card = Image.new("RGB", (1280, 640), (11, 13, 28))
        card.paste(frames[0].convert("RGB").resize((W * 3, H * 3), Image.Resampling.NEAREST), (10, 26))
        card.save(out / "social.png", optimize=True)
        pack("lg", frames, loose, out)
        pack("sm", [phone(f) for f in frames], {t: phone(f) for t, f in loose.items()}, out)

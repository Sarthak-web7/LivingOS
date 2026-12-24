# The three rooms behind the fights, painted from code: layers of silhouettes that fade into coloured light,
# with a lit edge on whatever faces it. All original, so they ship under the project's licence.
#
#   python scripts/boss-art/rooms.py [moss|ember|theatre]     needs numpy, scipy and Pillow
#
# Writes public/boss/<room>.webp, 1920 x 1080. The floor is at FLOOR of H in src/boss/game.js; the arena
# darkens the picture and fades its edges itself (arena.js paintRoom), so these are painted a little bright.
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates, shift

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', '..', 'public', 'boss'))
W, H = 1920, 1080
FLOOR = round(392 / 450 * H)
SS = 2  # shapes are drawn this much larger, then brought down, for smooth edges
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)


def rgb(hexa):
    return np.array([int(hexa[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def noise(rng, cell, octaves=4):
    """Soft clouds, 0 to 1."""
    out, amp, total = np.zeros((H, W), np.float32), 1.0, 0.0
    for o in range(octaves):
        c = max(cell / 2 ** o, 2)
        grid = rng.random((int(H / c) + 3, int(W / c) + 3)).astype(np.float32)
        out += amp * map_coordinates(grid, [YY / c, XX / c], order=1)
        total += amp
        amp *= 0.5
    return out / total


def line(rng, n, cell, octaves=4):
    """A wandering line of n points, -1 to 1."""
    out, amp, total = np.zeros(n), 1.0, 0.0
    for o in range(octaves):
        c = max(cell / 2 ** o, 1.5)
        pts = rng.random(int(n / c) + 3) * 2 - 1
        out += amp * np.interp(np.arange(n) / c, np.arange(len(pts)), pts)
        total += amp
        amp *= 0.5
    return out / total


class Shapes:
    """A layer's silhouette: draw on it in picture coordinates, then take its mask."""

    def __init__(self):
        self.im = Image.new('L', (W * SS, H * SS), 0)
        self.d = ImageDraw.Draw(self.im)

    def poly(self, pts, v=255):
        self.d.polygon([(float(x) * SS, float(y) * SS) for x, y in pts], fill=v)

    def oval(self, cx, cy, rx, ry, v=255):
        self.d.ellipse([(cx - rx) * SS, (cy - ry) * SS, (cx + rx) * SS, (cy + ry) * SS], fill=v)

    def box(self, x0, y0, x1, y1, v=255):
        self.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], v)

    def stroke(self, pts, w0, w1=None):
        """A line that goes from w0 thick to w1."""
        w1 = w0 if w1 is None else w1
        for i, (x, y) in enumerate(pts):
            r = (w0 + (w1 - w0) * i / max(len(pts) - 1, 1)) / 2
            self.oval(x, y, r, r)
            if i:
                self.d.line([(float(a) * SS, float(b) * SS) for a, b in (pts[i - 1], (x, y))], fill=255, width=max(1, round(2 * r * SS)))

    def ring(self, cx, cy, r, w):
        a = np.linspace(0, np.pi * 2, 120)
        self.stroke([(cx + np.cos(t) * r, cy + np.sin(t) * r) for t in a], w)

    def mask(self):
        return np.asarray(self.im.resize((W, H), Image.LANCZOS), np.float32) / 255


class Room:
    def __init__(self, seed, top, low):
        self.rng = np.random.default_rng(seed)
        t = (YY / H)[..., None]
        self.px = rgb(top) * (1 - t) + rgb(low) * t

    def glow(self, x, y, rx, ry, colour, power, curve=1.6):
        d = np.sqrt(((XX - x) / rx) ** 2 + ((YY - y) / ry) ** 2)
        self.px += (np.clip(1 - d, 0, 1) ** curve)[..., None] * rgb(colour) * power

    def mist(self, colour, power, cell=420, at=None, tall=260):
        m = noise(self.rng, cell) ** 2 * power
        if at is not None:
            m *= np.exp(-((YY - at) / tall) ** 2)
        m = np.clip(m, 0, 1)[..., None]
        self.px = self.px * (1 - m) + rgb(colour) * m

    def shaft(self, x0, x1, slant, wide, colour, power):
        s = Shapes()
        s.poly([(x0, -20), (x1, -20), (x1 + slant + wide, H), (x0 + slant - wide, H)])
        m = gaussian_filter(s.mask(), 26) * np.clip(1.05 - YY / H, 0, 1) * (0.55 + 0.45 * noise(self.rng, 240, 2))
        self.px += m[..., None] * rgb(colour) * power

    def layer(self, shapes, dark, lit, blur=0.0, rim=0.0, sun=(0, -1), haze=None, grain=0.3, rim_w=5):
        """Lays a silhouette on: `dark`, lit along the edges that face `sun`, sinking into `haze` low down."""
        m = shapes.mask()
        if blur:
            m = gaussian_filter(m, blur)
        body = np.broadcast_to(rgb(dark), (H, W, 3)) * (1 - grain + 2 * grain * noise(self.rng, 60, 5))[..., None]
        if rim:
            sx, sy = sun
            for width, share in ((rim_w, 1.0), (rim_w * 5, 0.45)):
                away = gaussian_filter(shift(m, (-sy * width, -sx * width), order=1, mode='nearest'), 0.8 + width * 0.35)
                edge = np.clip(m - away, 0, 1) * (0.35 + 1.1 * noise(self.rng, 34, 3) ** 1.5)
                body = body + edge[..., None] * rgb(lit) * rim * share
        if haze:
            colour, start, power = haze
            f = (np.clip((YY - start) / (H - start), 0, 1) ** 1.2 * power)[..., None]
            body = body * (1 - f) + rgb(colour) * f
        self.px = self.px * (1 - m[..., None]) + body * m[..., None]

    def sparks(self, n, colour, size=(0.8, 2.6), power=1.0, box=(0, 0, W, FLOOR)):
        s, r = Shapes(), self.rng
        for _ in range(n):
            q = r.uniform(*size)
            s.oval(r.uniform(box[0], box[2]), r.uniform(box[1], box[3]), q, q, int(r.uniform(90, 255)))
        m = s.mask()
        self.px += (m + gaussian_filter(m, 7) * 3)[..., None] * rgb(colour) * power

    def save(self, name):
        d = np.sqrt(((XX - W / 2) / (W * 0.62)) ** 2 + ((YY - H * 0.52) / (H * 0.7)) ** 2)
        px = self.px * np.clip(1.12 - 0.62 * d ** 2.4, 0.12, 1)[..., None]
        px = 1 - np.exp(-px * 1.5)  # bright light rolls off instead of clipping
        px += (self.rng.random((H, W, 1)) - 0.5) * 0.012  # keeps the dark gradients from banding
        path = os.path.join(OUT, f'{name}.webp')
        Image.fromarray((np.clip(px, 0, 1) * 255).astype(np.uint8)).save(path, quality=84, method=6)
        print(f'{name}: {os.path.getsize(path) // 1024} KB')


# ---------- Shapes the rooms share ----------
def ground(s, rng, y, rough, cell=160):
    s.poly([*zip(range(0, W + 1, 4), y + line(rng, W // 4 + 1, cell / 4) * rough), (W, H), (0, H)])


def ceiling(s, rng, y, rough, spikes=0, cell=260, reach=(60, 220), wide=(14, 46)):
    xs = np.arange(0, W + 1, 4)
    ys = y + line(rng, len(xs), cell / 4) * rough
    for _ in range(spikes):
        c, w, h = rng.uniform(0, W), rng.uniform(*wide), rng.uniform(*reach)
        ys = np.maximum(ys, ys + h * np.clip(1 - np.abs(xs - c) / w, 0, 1) ** 1.7)
    s.poly([*zip(xs, ys), (W, -5), (0, -5)])


def side(s, rng, x, rough, left=True, cell=220):
    ys = np.arange(0, H + 1, 4)
    xs = x + line(rng, len(ys), cell / 4, 5) * rough
    s.poly([*zip(xs, ys), *(((-5, H), (-5, 0)) if left else ((W + 5, H), (W + 5, 0)))])


def vine(s, rng, x, y, length, w=5):
    n = max(int(length / 7), 4)
    xs = x + line(rng, n, 26, 2) * 26 * np.linspace(0.2, 1, n)
    pts = [(xs[i], y + i * 7) for i in range(n)]
    s.stroke(pts, w, w * 0.4)
    for i in range(1, n):  # leaves, now on one side and now on the other, hanging
        if rng.random() < 0.3:
            continue
        (px, py), sgn = pts[i], rng.choice([-1, 1])
        k, a = rng.uniform(9, 24) * (1 - 0.55 * i / n), rng.uniform(0.35, 1.15)
        dx, dy = sgn * np.cos(a), np.sin(a)
        s.poly([(px, py), (px + dx * k * 0.5 - dy * k * 0.26, py + dy * k * 0.5 + dx * k * 0.26),
                (px + dx * k, py + dy * k), (px + dx * k * 0.5 + dy * k * 0.26, py + dy * k * 0.5 - dx * k * 0.26)])


def fern(s, rng, x, y, size, fronds=9):
    for a in np.linspace(-1.25, 1.25, fronds):
        a += rng.uniform(-0.1, 0.1)
        long = size * rng.uniform(0.75, 1.1)
        pts = []
        for t in np.linspace(0, 1, 16):
            bend = a + np.sign(a) * t ** 2 * 0.95
            pts.append((x + np.sin(bend) * long * t, y - np.cos(bend) * long * t))
        s.stroke(pts, 4, 1)
        for i in range(2, 15):
            (px, py), (qx, qy) = pts[i], pts[i + 1]
            dx, dy = qx - px, qy - py
            d = np.hypot(dx, dy) or 1
            k = size * 0.17 * (1 - i / 16)
            for sgn in (-1, 1):
                nx, ny = -dy / d * sgn, dx / d * sgn
                s.poly([(px, py), (px + nx * k + dx * 1.1, py + ny * k + dy * 1.1), (qx, qy)])


def chain(s, x, y0, y1, r=9):
    y, flat = y0, False
    while y < y1:
        if flat:
            s.box(x - 2.2, y - r, x + 2.2, y + r)
        else:
            s.oval(x, y, r * 0.72, r)
            s.oval(x, y, r * 0.34, r * 0.6, 0)
        y += r * 1.45
        flat = not flat


def arch(s, cx, base, half, spring, v):
    """A round-topped opening: `half` wide each side, straight up to `spring`."""
    s.box(cx - half, spring, cx + half, base, v)
    s.oval(cx, spring, half, half, v)


# ---------- Ram: a sunken grove, daylight through the roof ----------
def moss():
    room = Room(11, '#0c2a1a', '#12381d')
    rng = room.rng
    room.glow(1010, 250, 900, 720, '#8fe07a', 0.95)
    room.glow(1010, 60, 420, 420, '#eaffb8', 0.8)
    room.mist('#2b7a48', 0.7)

    far = Shapes()  # tree trunks grown into the rock
    for x in (250, 470, 640, 815, 1190, 1360, 1530, 1720):
        w = rng.uniform(26, 62)
        lean = line(rng, 30, 9, 2) * 34
        far.stroke([(x + lean[i], FLOOR + 40 - i * 36) for i in range(30)], w, w * 0.72)
        for _ in range(3):
            i, d = int(rng.uniform(12, 24)), rng.choice([-1, 1])
            far.stroke([(x + lean[i] + d * t * 130, FLOOR + 40 - i * 36 - t ** 1.6 * 150) for t in np.linspace(0, 1, 12)], w * 0.42, 4)
    ground(far, rng, FLOOR - 60, 46)
    room.layer(far, '#1c5632', '#9cf08a', blur=6, rim=0.35, haze=('#4fa860', 420, 0.75))
    room.mist('#5fc06a', 0.5, at=FLOOR - 160)

    mid = Shapes()  # a ring of standing stones, two of them fallen in
    for x, w, h, tilt in ((500, 74, 330, -14), (690, 62, 250, 8), (1240, 66, 280, -6), (1425, 84, 380, 18)):
        edge = lambda n: line(rng, n, 5, 3) * 7
        left, right = edge(14), edge(14)
        up = np.linspace(0, 1, 14)
        mid.poly([*((x - w + left[i] + tilt * u * 2 + 12 * u, FLOOR + 20 - h * u) for i, u in enumerate(up)),
                  *((x + w + right[i] + tilt * u * 2 - 14 * u, FLOOR + 20 - (h - 26) * u) for i, u in reversed(list(enumerate(up))))])
    mid.poly([(415, 640), (430, 598), (760, 676), (770, 716), (750, 730)])
    ground(mid, rng, FLOOR - 14, 26)
    for x in (330, 585, 830, 1090, 1330, 1590):
        fern(mid, rng, x, FLOOR + 4, rng.uniform(70, 120))
    room.layer(mid, '#0f3a22', '#c5ff8e', blur=1.6, rim=0.95, haze=('#2f8045', 640, 0.5))
    for x0, x1, slant, power in ((800, 890, -330, 0.34), (985, 1110, -60, 0.42), (1190, 1235, 190, 0.26)):
        room.shaft(x0, x1, slant, 60, '#d9ffa0', power)

    near = Shapes()
    ceiling(near, rng, 96, 74, spikes=16, reach=(40, 150))
    side(near, rng, 170, 95)
    side(near, rng, W - 180, 95, left=False)
    for x in (240, 330, 395, 560, 742, 1300, 1455, 1560, 1640, 1700):
        vine(near, rng, x, 60, rng.uniform(170, 430))
    room.layer(near, '#07180f', '#8fe86a', rim=0.8, sun=(0.25, 0.7))
    floor = Shapes()
    ground(floor, rng, FLOOR + 4, 9)
    for x in rng.uniform(0, W, 170):  # grass
        k = rng.uniform(8, 30)
        floor.poly([(x - 3, FLOOR + 12), (x + rng.uniform(-9, 9), FLOOR + 4 - k), (x + 3, FLOOR + 12)])
    room.layer(floor, '#0a2114', '#b4f57c', rim=0.9, sun=(0, -1), rim_w=4)
    front = Shapes()
    for x, k in ((60, 250), (205, 170), (1745, 190), (1885, 270)):
        fern(front, rng, x, H - 10, k, 11)
    room.layer(front, '#030b07', '#4f9a4a', blur=3, rim=0.25)
    room.sparks(90, '#dcff9a', power=0.7)
    room.save('moss')


# ---------- Stag: a foundry with the fires still in ----------
def ember():
    room = Room(23, '#160d18', '#5a2110')
    rng = room.rng
    room.glow(960, FLOOR - 40, 1150, 520, '#ff7a22', 1.05)
    room.glow(960, FLOOR - 110, 420, 330, '#ffd27a', 0.9)
    room.mist('#7a3015', 0.6)

    far = Shapes()  # the far wall, its arches open on the fire
    far.box(0, 0, W, FLOOR)
    for cx in range(-60, W + 200, 255):
        arch(far, cx + 87, FLOOR, 88, 545, 0)
        far.oval(cx + 87, 330, 34, 34, 0)
    for y in (430, 262):
        far.box(0, y, W, y + 14)
    room.layer(far, '#3a1812', '#ff9c4a', blur=5, rim=0.6, sun=(0, 1), haze=('#ff7c2a', 260, 0.42))
    room.mist('#ff8a3a', 0.45, at=FLOOR - 120, tall=200)

    mid = Shapes()  # the great wheel, the crucibles and what holds them up
    cx, cy, r = 1330, 400, 236
    mid.ring(cx, cy, r, 34)
    mid.ring(cx, cy, 62, 26)
    for a in np.linspace(0, np.pi * 2, 9)[:-1]:
        mid.stroke([(cx + np.cos(a) * 60, cy + np.sin(a) * 60), (cx + np.cos(a) * r, cy + np.sin(a) * r)], 17)
    for a in np.linspace(0, np.pi * 2, 29)[:-1]:
        c, n = np.array([np.cos(a), np.sin(a)]), np.array([-np.sin(a), np.cos(a)])
        o = np.array([cx, cy])
        mid.poly([o + c * (r + 8) - n * 17, o + c * (r + 44) - n * 10, o + c * (r + 44) + n * 10, o + c * (r + 8) + n * 17])
    mid.poly([(1255, FLOOR), (1306, 420), (1354, 420), (1405, FLOOR)])
    for x, y, k in ((430, 520, 1.0), (715, 390, 0.72)):
        for dx in (-62, 62):
            chain(mid, x + dx * k, -10, y - 34 * k, 10 * k)
        mid.box(x - 92 * k, y - 38 * k, x + 92 * k, y - 16 * k)
        mid.poly([(x - 80 * k, y - 20 * k), (x + 80 * k, y - 20 * k), (x + 56 * k, y + 96 * k), (x + 26 * k, y + 122 * k), (x - 26 * k, y + 122 * k), (x - 56 * k, y + 96 * k)])
    for x in (150, 960, 1745):
        mid.box(x - 34, 0, x + 34, FLOOR)
        mid.box(x - 52, FLOOR - 70, x + 52, FLOOR)
        mid.poly([(x - 34, 210), (x - 120, 96), (x + 120, 96), (x + 34, 210)])
    mid.box(0, 76, W, 116)
    room.layer(mid, '#1c0d10', '#ffb25c', blur=1.4, rim=1.0, sun=(0, 1), haze=('#a33d12', 560, 0.5))
    for x, y, k in ((430, 520, 1.0), (715, 390, 0.72)):  # the metal in them
        room.glow(x, y - 40 * k, 150 * k, 62 * k, '#ffc15a', 1.0, 1.2)
    room.shaft(560, 660, 330, 50, '#ff9a4a', 0.16)
    room.shaft(1080, 1130, -240, 40, '#ff9a4a', 0.14)

    near = Shapes()
    ceiling(near, rng, 34, 26, cell=420)
    side(near, rng, 92, 26, cell=520)
    side(near, rng, W - 92, 26, left=False, cell=520)
    for x, y in ((258, 420), (560, 250), (1090, 330), (1600, 470), (1668, 260)):
        chain(near, x, -10, y, 15)
    for x, y in ((258, 440), (1600, 490)):  # hooks
        near.stroke([(x + np.sin(t) * 26, y + 24 - np.cos(t) * 26) for t in np.linspace(0, 4.2, 26)], 11, 4)
    room.layer(near, '#0a0608', '#ff8f3c', rim=0.55, sun=(0, 1))
    floor = Shapes()
    ground(floor, rng, FLOOR + 3, 3, cell=300)
    room.layer(floor, '#170a0a', '#ffb25c', rim=1.0, sun=(0, -1), rim_w=4)
    cracks = Shapes()  # the fire under the flags
    for x in range(-40, W, 150):
        x += rng.uniform(-30, 30)
        cracks.stroke([(x + (x - 960) * 0.28 * t + rng.uniform(-5, 5), FLOOR + 10 + t * 130) for t in np.linspace(0, 1, 9)], 2, 5)
    c = cracks.mask()
    room.px += (c * 0.7 + gaussian_filter(c, 10) * 1.5)[..., None] * rgb('#ff6a1c')
    room.sparks(150, '#ffb35c', power=0.95, box=(0, 180, W, FLOOR))
    room.save('ember')


# ---------- Twinhorn: an empty playhouse, the moon where the back wall was ----------
def theatre():
    room = Room(37, '#0c1a20', '#16323a')
    rng = room.rng
    room.glow(960, 400, 980, 660, '#6fb9b4', 0.8)
    room.mist('#28545a', 0.7)
    reach = np.hypot(XX - 960, YY - 372)
    moon = np.clip((206 - reach) / 2.5, 0, 1)[..., None]
    seas = np.clip((noise(rng, 150, 5) - 0.46) * 5, 0, 1)
    face = (0.78 - 0.26 * seas) * (1 - 0.42 * np.clip(np.hypot(XX - 900, YY - 312) / 300, 0, 1) ** 1.6)  # lit from the upper left
    room.px = room.px * (1 - moon) + rgb('#cfe6da') * face[..., None] * moon
    room.glow(960, 372, 520, 520, '#bfe8dc', 0.3, 2.2)
    room.mist('#3f7a7c', 0.95, cell=340, at=500, tall=120)

    lamps = []
    far = Shapes()  # three tiers of boxes, curving round to the broken wall
    for tier, (y, tall) in enumerate(((250, 118), (420, 132), (604, 150))):
        for sgn in (-1, 1):
            gap = 300 - tier * 14
            at = lambda q: (960 + sgn * (gap + q * (980 - gap)), y - q ** 1.7 * 64)
            qs = np.linspace(0, 1, 40)
            top = [at(q) for q in qs]
            far.poly([*top, *((x, yy + tall) for x, yy in reversed(top))])
            for q in np.linspace(0.1, 0.94, 6):
                x, yy = at(q)
                arch(far, x, yy + tall - 30, 32 + q * 13, yy + 62 + q * 4, 0)
                lamps.append((x, yy + tall - 48, 5 + q * 3))
            far.stroke([(x, yy + tall - 24) for x, yy in top], 9)
    ground(far, rng, FLOOR - 150, 8, cell=500)
    room.layer(far, '#1a3b42', '#bfeee0', blur=3, rim=0.5, sun=(0, -0.4), haze=('#3f7c80', 420, 0.5))
    for x, y, k in lamps:
        room.glow(x, y, k * 9, k * 9, '#ffcf8a', 0.42, 2)
        room.glow(x, y, k * 1.3, k * 1.7, '#fff0c8', 1.1, 0.8)
    room.mist('#6fb0ae', 0.4, at=FLOOR - 130, tall=150)

    mid = Shapes()  # rows of seats, then the steps up to the stage
    for row in range(3):
        y = FLOOR - 118 + row * 40
        for x in np.arange(-20 + row * 23, W + 40, 62 + row * 5):
            k = 22 + row * 3
            if rng.random() < 0.9:
                arch(mid, x, y + 60, k, y - k * 0.2 + rng.uniform(-3, 3), 255)
        mid.box(0, y + 18, W, y + 90)
    room.layer(mid, '#0e2329', '#a8dcd2', blur=1.5, rim=0.8, haze=('#23525a', 780, 0.35))
    for x0, x1, slant, power in ((870, 1050, 0, 0.2), (700, 760, -260, 0.13), (1160, 1220, 260, 0.13)):
        room.shaft(x0, x1, slant, 90, '#cfeee4', power)

    near = Shapes()  # torn curtains, tied back, and the ropes above
    for sgn in (-1, 1):
        for fold in range(7):
            x0 = 960 + sgn * (960 - fold * 62)
            top = 960 + sgn * (930 - fold * 92)
            end = H - fold * 46 - rng.uniform(0, 60)
            pts = [(top + (x0 - top) * min(t * 1.5, 1) ** 0.7 + sgn * np.sin(t * 5 + fold) * 9, t * end) for t in np.linspace(0, 1, 40)]
            near.stroke(pts, 104, 46)
            for _ in range(4):  # tatters
                q = rng.uniform(-24, 24)
                x, y = pts[-1]
                near.poly([(x + q - 9, y - 12), (x + q + 9, y - 12), (x + q + rng.uniform(-6, 6), y + rng.uniform(30, 90))])
    xs = np.linspace(0, W, 90)
    for k in range(5):  # the pelmet, in swags
        a, b = k * W / 5, (k + 1) * W / 5
        q = xs[(xs >= a) & (xs <= b)]
        q = np.concatenate([[a], q, [b]])
        near.poly([*((x, 72 + 74 * np.sin((x - a) / (b - a) * np.pi)) for x in q), (b, -5), (a, -5)])
        near.stroke([(b, 60), (b, 150)], 12, 5)
        near.oval(b, 158, 11, 17)
    room.layer(near, '#0a1216', '#7fbdb6', rim=0.55, sun=(0, 0.8), grain=0.4)
    folds = Shapes()  # the light along each fold
    for sgn in (-1, 1):
        for fold in range(6):
            x0, top = 960 + sgn * (930 - fold * 62), 960 + sgn * (884 - fold * 92)
            folds.stroke([(top + (x0 - top) * min(t * 1.5, 1) ** 0.7 + sgn * np.sin(t * 5 + fold) * 9, 110 + t * (H - 230 - fold * 50)) for t in np.linspace(0, 1, 40)], 5, 2)
    room.px += gaussian_filter(folds.mask(), 4)[..., None] * rgb('#5f9c98') * 0.5
    stage = Shapes()
    stage.box(0, FLOOR + 2, W, H)
    room.layer(stage, '#101c20', '#c9efe4', rim=0.9, sun=(0, -1), rim_w=4)
    boards = Shapes()
    for x in range(-900, W + 900, 118):
        boards.stroke([(960 + (x - 960) * 0.8, FLOOR + 6), (960 + (x - 960) * 1.12, H)], 1.6, 3)
    room.px *= (1 - 0.55 * boards.mask())[..., None]
    room.sparks(80, '#d8f2ea', power=0.55)
    room.save('theatre')


ROOMS = dict(moss=moss, ember=ember, theatre=theatre)

if __name__ == '__main__':
    for name in sys.argv[1:] or ROOMS:
        ROOMS[name]()

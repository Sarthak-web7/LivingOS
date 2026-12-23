# LivingOS's own fighters: the duelist you play, and Ram, Stag and Twinhorn. Models, skeletons and
# every clip, rendered to PNG frames. Run by build.py; needs Blender 4.2 or newer.
#   blender -b --factory-startup --python fighters.py -- <fighter> <out folder> [--test clip:t,clip:t] [--part i/n]
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from mathutils import Matrix, Vector as V  # noqa: E402
from rig import Fighter, ball, band, glow, grow, horn, join, loft, mesh, sample, studio, toon  # noqa: E402

BASE = dict(x=0, z=60, lean=0, twist=0, head=0, turn=0, gx=20, gy=-14, gz=70, wa=80, wy=0, hand_n=None, hand_f=None,
            elbow_n=-120, elbow_f=-120, foot_n=(12, 0, 0), foot_f=(-10, 0, 0), cape=10, cape_wave=1.0, tab=4, tab_wave=1.0, phase=0, lift=0)


def cone_ring(name, count, r, y, z, length, droop, mat, base=4.0, a0=0, a1=360):
    """Tufts of fur (or spikes) round a collar."""
    out = []
    for i in range(count):
        a = math.radians(a0 + (a1 - a0) * i / count)
        c, s = math.cos(a), math.sin(a)
        l = length * (1 + 0.22 * math.sin(i * 2.7))
        out.append(horn(f'{name}{i}', [(c * r * 0.7, s * y * 0.7, z), (c * (r + l * 0.45), s * (y + l * 0.45), z - droop * 0.3), (c * (r + l * 0.8), s * (y + l * 0.8), z - droop)], base, 0.2, mat, n=8, steps=3, power=1.1))
    return join(name, out)


def limb(f, mats, thigh, shin, upper, fore, fist, foot):
    """Tapered limbs both sides. Each is (radius at the top, radius at the bottom)."""
    s = f.s
    for side in 'nf':
        body, plate, boot = mats
        f.add('thigh_' + side, loft('thigh' + side, [(-3, thigh[0] * .7, thigh[0] * .7), (3, *[thigh[0]] * 2), (s['thigh'] * .6, *[(thigh[0] + thigh[1]) / 2] * 2), (s['thigh'] + 2, *[thigh[1]] * 2)], body, n=14))
        f.add('shin_' + side, loft('shin' + side, [(-3, shin[0] * .6, shin[0] * .6), (2, *[shin[0]] * 2), (s['shin'] * .35, shin[0] * 1.05, shin[0]), (s['shin'], *[shin[1]] * 2)], plate, n=14))
        f.add('upper_' + side, loft('upper' + side, [(-3, upper[0] * .7, upper[0] * .7), (2, *[upper[0]] * 2), (s['upper'] + 2, *[upper[1]] * 2)], body, n=14))
        f.add('fore_' + side, loft('fore' + side, [(-3, fore[0] * .6, fore[0] * .6), (2, *[fore[0]] * 2), (s['fore'] * .75, *[fore[1]] * 2), (s['fore'], fore[1] * 1.15, fore[1] * 1.15)], plate, n=14))
        f.add('hand_' + side, ball('hand' + side, fist, body, squash=(1.05, .9, 1.1), n=12))
        a = s['ankle']
        f.add('foot_' + side, loft('foot' + side, [(-foot * .45, a * .4, a * .55, -a * .5), (-foot * .1, a * .62, a * .8, -a * .35), (foot * .5, a * .42, a * .75, -a * .55), (foot, .6, a * .2, -a * .85)], boot, axis='x', n=12))


# ---------- The duelist: you ----------
def duelist():
    f = Fighter(dict(torso=12, neck=1.5, shoulder=4.2, drop=2, upper=7.5, fore=7.5, hip=2.6, thigh=6.5, shin=6.5, ankle=2.4, grip_n=0, grip_f=-3), yaw=-34)
    coat = toon('coat', '#22304A', '#3F5A86', '#5E7FB4', rim='#A9C6F2')
    hood = toon('hood', '#8D97A8', '#D5DCE6', '#F6F8FB')
    dark = toon('dark', '#0C0E14', '#191D28', '#2A3040')
    steel = toon('steel', '#75808F', '#C9D2DC', '#FFFFFF')
    sash = toon('sash', '#B0752A', '#E9A94A', '#FFD58A')
    lamp = glow('lamp', '#FFC766')
    limb(f, (dark, dark, dark), (2.2, 1.5), (1.6, 1.1), (1.7, 1.4), (1.6, 1.4), 1.8, 4.6)
    f.add('torso', loft('coat', [(-7.5, 8.2, 7.6), (-3, 6.6, 6.2), (3, 5.2, 4.8), (9, 4.8, 5.2), (12.5, 3, 3.2)], coat, n=20, line=.7))
    f.add('torso', loft('belt', [(0.6, 6.1, 5.7), (2.4, 5.7, 5.3)], sash, n=20, line=.5))
    # A pointed hood with a lamp-lit slot for a face; its tip flops back.
    shell = loft('hood', [(-1.5, 5.2, 5.4, .3), (2, 8.2, 8.0, .5), (6.5, 9.2, 8.8, .3), (11, 8.0, 7.6, -.6), (14.5, 5.2, 5.0, -2.4), (17, 2.8, 2.8, -5)], hood, n=24, line=.8)
    tip = horn('tip', [(-3.5, 0, 14.8), (-7.5, 0, 17.6), (-12.5, 0, 17.4), (-16, 0, 14.4)], 3.6, .4, hood, line=.8)
    f.add('head', join('hood', [shell, tip]))
    f.add('head', loft('face', [(.4, 3.4, 4.4, 4.6), (2.4, 5.4, 6.6, 4.2), (5.6, 6.2, 7.4, 3.9), (8.8, 5.4, 6.6, 3.8), (10.6, 3, 4, 4)], dark, n=20, line=0))
    f.add('head', band('slot', 4.5, 6.9, 6.6, 7.8, -58, 40, lamp, cx=3.9))
    blade = loft('blade', [(1.5, 1.2, .5), (3, 1.3, .55), (21, .95, .45), (27, .1, .1)], steel, n=8, line=.6)
    guard = horn('guard', [(-3.2, 0, 2.4), (0, 0, .9), (3.2, 0, 2.4)], .8, .5, sash, line=.5)
    grip = loft('grip', [(-4.5, .7, .7), (1.2, .7, .7)], dark, n=8, line=.5)
    f.add('weapon', join('sword', [blade, guard, grip]))
    f.cloth('scarf', sash, 'torso', (-2.5, 0, 12.5), 29, 2.8, 4.4, folds=1, teeth=3, tooth=.12, cols=13, rows=14, line=.6, amp=.8)
    base = {**BASE, 'z': 16, 'gx': 9, 'gy': -6, 'gz': 15, 'wa': -24, 'hand_f': (4, 15, 6), 'foot_n': (3, 0, 0), 'foot_f': (-3, 0, 0), 'cape': 46, 'lean': 6}
    arm = {'elbow_n': -130}
    run = []
    for i in range(9):
        a = i / 8 * 2 * math.pi
        fx = lambda q: (9 * math.cos(q), max(0, 5 * -math.sin(q)), -30 * max(0, -math.sin(q)))
        run.append((i / 8, dict(z=15.4 + .9 * math.cos(2 * a), lean=20, head=8, foot_n=fx(a), foot_f=fx(a + math.pi), gx=-4 - 3 * math.cos(a), gz=14, wa=196, hand_f=(8 + 5 * math.cos(a), 17, 5), cape=82, cape_wave=1.5), 'lin'))
    clips = {
        'idle': dict(n=6, loop=True, keys=[(0, {}), (.5, dict(z=15.2, gz=14.2, head=3)), (1, {})]),
        'run': dict(n=8, loop=True, keys=run),
        'rise': dict(n=2, keys=[(0, dict(z=17, lean=10, foot_n=(5, 3, -20), foot_f=(-5, -1, -50), gx=6, gz=12, wa=-60, cape=18)), (1, dict(z=17, lean=6, foot_n=(4, 5, -20), foot_f=(-3, 2, -50), gx=7, gz=13, wa=-50, cape=28))]),
        'fall': dict(n=2, loop=True, keys=[(0, dict(z=17, lean=-2, head=8, foot_n=(5, 2, 10), foot_f=(-4, 4, -30), gx=9, gz=22, wa=30, hand_f=(-6, 26, 7), cape=130, cape_wave=2)), (.5, dict(z=17, lean=-2, head=8, foot_n=(5, 1, 10), foot_f=(-4, 3, -30), gx=9, gz=23, wa=34, hand_f=(-6, 27, 7), cape=138, cape_wave=2)), (1, dict(z=17, lean=-2, head=8, foot_n=(5, 2, 10), foot_f=(-4, 4, -30), gx=9, gz=22, wa=30, hand_f=(-6, 26, 7), cape=130, cape_wave=2))]),
        'land': dict(n=2, keys=[(0, dict(z=10, lean=30, head=14, foot_n=(6, 0, 0), foot_f=(-6, 0, 0), gz=10, wa=-10, cape=70)), (1, dict(z=14, lean=14, cape=50))]),
        'dash': dict(n=2, loop=True, keys=[(0, dict(z=12, lean=56, head=30, foot_n=(-6, 3, -50), foot_f=(-12, 5, -60), gx=-6, gz=13, wa=186, hand_f=(-4, 14, 6), cape=94, cape_wave=1.4)), (.5, dict(z=12, lean=58, head=30, foot_n=(-7, 4, -50), foot_f=(-12, 4, -60), gx=-6, gz=13, wa=184, hand_f=(-4, 14, 6), cape=88, cape_wave=1.4)), (1, dict(z=12, lean=56, head=30, foot_n=(-6, 3, -50), foot_f=(-12, 5, -60), gx=-6, gz=13, wa=186, hand_f=(-4, 14, 6), cape=94, cape_wave=1.4))]),
        'slash': dict(n=5, keys=[(0, dict(lean=4, twist=-24, gx=-2, gz=26, wa=120, foot_n=(6, 0, 0), foot_f=(-6, 0, -10), cape=60, **arm)), (.35, dict(lean=20, twist=20, gx=13, gz=18, wa=-10, foot_n=(9, 0, 0), foot_f=(-7, 0, -20), cape=74), 'out'), (.6, dict(lean=22, twist=26, gx=11, gz=11, wa=-46, foot_n=(9, 0, 0), foot_f=(-7, 0, -20), cape=70)), (1, dict(lean=12, gx=9, gz=13, wa=-34, foot_n=(5, 0, 0), foot_f=(-4, 0, 0), cape=52))]),
        'slashUp': dict(n=5, keys=[(0, dict(lean=16, gx=10, gz=10, wa=-30, cape=50)), (.35, dict(lean=-8, head=-18, gx=7, gz=31, wa=74, cape=30), 'out'), (.6, dict(lean=-10, head=-18, gx=0, gz=32, wa=118, cape=26)), (1, dict(lean=0, gx=7, gz=20, wa=60, cape=40))]),
        'slashDown': dict(n=5, keys=[(0, dict(z=18, lean=24, gx=10, gz=22, wa=30, foot_n=(2, 6, -30), foot_f=(-5, 7, -50), cape=120)), (.35, dict(z=18, lean=40, head=36, gx=5, gz=9, wa=-86, foot_n=(1, 9, -40), foot_f=(-7, 9, -60), cape=150), 'out'), (.6, dict(z=18, lean=40, head=36, gx=1, gz=8, wa=-116, foot_n=(1, 9, -40), foot_f=(-7, 9, -60), cape=150)), (1, dict(z=17, lean=16, gx=7, gz=14, wa=-60, foot_n=(3, 4, -20), foot_f=(-4, 5, -40), cape=126))]),
        'hurt': dict(n=1, keys=[(0, dict(z=16, lean=-26, head=-22, foot_n=(7, 3, 20), foot_f=(1, 1, 10), gx=12, gz=24, wa=50, hand_f=(10, 22, 7), cape=-30))]),
        'die': dict(n=5, keys=[(0, dict(z=15, lean=-20, head=-20, gx=12, gz=22, wa=40, hand_f=(9, 21, 7), cape=-20)), (.4, dict(z=9, lean=10, head=20, foot_n=(5, 0, 0), foot_f=(-7, 0, -40), gx=12, gz=9, wa=-20, hand_f=(6, 8, 6), cape=20)), (1, dict(z=6, lean=52, head=66, foot_n=(5, 0, 0), foot_f=(-9, 0, -60), gx=17, gz=3, wa=-4, hand_f=(12, 2, 6), cape=60))]),
    }
    return f, base, clips, dict(scale=5, width=110, height=84, ground=16, bust=(30, 24))


# ---------- Ram: squat, heavy, head first ----------
def ram():
    f = Fighter(dict(torso=40, neck=2, neck_x=15, shoulder=29, drop=9, upper=24, fore=24, hip=13, thigh=19, shin=19, ankle=8), yaw=-34, big=1.45)
    iron = toon('iron', '#33291F', '#7A5C3A', '#B08B57', rim='#D9E58A')
    dark = toon('hide', '#15120F', '#2B241E', '#453A30')
    fur = toon('fur', '#4B3D31', '#8E7A62', '#C2AF92')
    bone = toon('bone', '#8B7B5C', '#DCCDA6', '#FBF4DC')
    cloth = toon('ramcloth', '#1C3130', '#32524E', '#4C746D')
    eye = glow('ramglow', '#FFB347')
    limb(f, (dark, iron, iron), (10, 8), (9.5, 8), (9, 8), (11, 13), 13.5, 17)
    f.add('torso', loft('belly', [(-14, 20, 20), (-6, 29, 28, 2), (8, 33, 32, 3), (22, 30, 32, 1), (34, 21, 25), (42, 10, 13)], iron, n=30, p=2.2, line=1.8))
    # Two straps and a round buckle, the only ornament.
    f.add('torso', loft('strap', [(-1, 32.6, 31.6, 2.6), (5, 34, 33, 3)], dark, n=30, p=2.2, line=.8))
    f.add('torso', ball('buckle', 7, bone, at=(34, 0, 2), squash=(.45, 1, 1)))
    f.add('torso', cone_ring('mane', 18, 17, 21, 36, 17, 13, fur, base=8))
    helm = loft('helm', [(-9, 9, 10, 4), (-3, 14, 14, 3), (7, 16.5, 16, 1), (17, 15, 15, -1), (24, 9, 10, -2), (27, 2, 3, -2)], bone, n=26, line=1.6)
    muzzle = loft('muzzle', [(-15, 4.5, 5.5, 18), (-10, 7.5, 8, 17), (-1, 9, 9, 12), (8, 7, 8.5, 8), (13, 3, 6, 6)], bone, n=20, line=1.4)
    f.add('head', join('helm', [helm, muzzle]))
    for sgn in (-1, 1):
        # Sockets under a heavy brow, with an ember in each.
        f.add('head', ball(f'socket{sgn}', 5.6, dark, at=(14.2, sgn * 8.6, 6.4), squash=(.75, .75, .72), line=0))
        f.add('head', ball(f'ember{sgn}', 2.6, eye, at=(17.6, sgn * 9.6, 6), squash=(.6, .9, .9), line=0))
        pts = []
        for i in range(12):
            t = i / 11
            a = math.radians(115 + 445 * t)
            r = 15.5 * (1 - t) ** .75 + 3.5
            pts.append((-8 + r * math.cos(a), sgn * (13 + 13 * t), 7 + r * math.sin(a)))
        f.add('head', horn(f'curl{sgn}', pts, 7.2, 1.2, bone, ridges=.13, every=2, line=1.7, steps=6, power=.7))
    for side in 'nf':
        f.add('upper_' + side, ball('pad' + side, 15, iron, at=(0, 0, 1), squash=(1, .95, .85), line=1.6))
    f.cloth('rag', cloth, 'pelvis', (22, 0, -4), 25, 11, 13, folds=2, teeth=3, tooth=.3, cols=19, rows=8, line=1.2, amp=1.2, key='tab')
    base = {**BASE, 'z': 40, 'lean': 16, 'head': 6, 'hand_n': (24, 30, 40), 'hand_f': (18, 32, 38), 'elbow_n': -165, 'elbow_f': -165, 'foot_n': (13, 0, 0), 'foot_f': (-13, 0, 0)}
    walk, charge = [], []
    for i in range(9):
        a = i / 8 * 2 * math.pi
        st = lambda q, r, h: (r * math.cos(q), max(0, h * -math.sin(q)), -14 * max(0, -math.sin(q)))
        walk.append((i / 8, dict(z=39 + 2 * math.cos(2 * a), twist=7 * math.cos(a), foot_n=st(a, 15, 9), foot_f=st(a + math.pi, 15, 9), hand_n=(20 - 9 * math.cos(a), 31, 40), hand_f=(18 + 9 * math.cos(a), 32, 38)), 'lin'))
        charge.append((i / 8, dict(z=33.5 + 2 * math.cos(2 * a), lean=66, head=74, twist=6 * math.cos(a), foot_n=st(a, 24, 11), foot_f=st(a + math.pi, 24, 11), hand_n=(6 - 14 * math.cos(a), 17, 42), hand_f=(6 + 14 * math.cos(a), 18, 40), tab=70, tab_wave=2), 'lin'))
    wind = dict(z=31, x=-10, lean=40, head=44, foot_n=(14, 0, 0), foot_f=(-26, 0, -18), hand_n=(26, 12, 38), hand_f=(20, 12, 36))
    crouch = dict(z=29, lean=32, head=8, foot_n=(16, 0, 0), foot_f=(-16, 0, 0), hand_n=(-20, 22, 44), hand_f=(-22, 24, 42), elbow_n=150, elbow_f=150)
    fists = dict(z=30, lean=44, head=20, foot_n=(14, 0, 0), foot_f=(-20, 0, -10), hand_n=(44, 11, 22), hand_f=(42, 11, 20))
    clips = {
        'idle': dict(n=8, loop=True, keys=[(0, {}), (.5, dict(z=37.5, lean=19, head=9, hand_n=(25, 27, 41), hand_f=(19, 29, 39))), (1, {})]),
        'walk': dict(n=8, loop=True, keys=walk),
        'tell_lunge': dict(n=7, keys=[(0, {}), (.45, wind), (.6, {**wind, 'foot_f': (-12, 9, -20)}), (.75, {**wind, 'foot_f': (-28, 0, -20)}), (1, {**wind, 'x': -15, 'z': 30, 'lean': 42})]),
        'act_lunge': dict(n=8, loop=True, keys=charge),
        'recover_lunge': dict(n=5, keys=[(0, dict(z=34, lean=34, head=40, foot_n=(20, 0, 10), foot_f=(-10, 0, 0), hand_n=(20, 40, 42), hand_f=(16, 42, 40))), (.4, dict(z=34, lean=-2, head=-12, hand_n=(10, 26, 44), hand_f=(4, 28, 42))), (1, dict(z=36, lean=22, head=18))]),
        'tell_slam': dict(n=6, keys=[(0, {}), (.6, crouch, 'out'), (1, {**crouch, 'z': 27, 'lean': 36})]),
        'act_slam': dict(n=6, keys=[(0, dict(z=42, lean=8, head=-14, foot_n=(8, -4, -50), foot_f=(-10, -8, -60), hand_n=(18, 92, 34), hand_f=(14, 94, 32), elbow_n=0, elbow_f=0, tab=-10)), (.5, dict(z=42, lean=-10, head=2, foot_n=(16, 18, -10), foot_f=(-6, 14, -40), hand_n=(2, 112, 26), hand_f=(-2, 113, 24), elbow_n=20, elbow_f=20)), (1, dict(z=40, lean=26, head=24, foot_n=(20, 8, 10), foot_f=(-8, 12, -30), hand_n=(30, 92, 22), hand_f=(28, 93, 20), elbow_n=20, elbow_f=20, tab=80), 'in')]),
        'recover_slam': dict(n=5, keys=[(0, {**fists, 'z': 28, 'lean': 50}), (.5, fists), (1, dict(z=34, lean=26, head=12, hand_n=(28, 20, 38), hand_f=(24, 22, 36)))]),
        'die': dict(n=7, keys=[(0, dict(lean=-8, head=-20, hand_n=(8, 34, 46), hand_f=(2, 36, 44))), (.35, dict(z=26, lean=20, head=10, foot_n=(16, 0, 0), foot_f=(-22, 0, -50), hand_n=(26, 16, 40), hand_f=(20, 18, 38)), 'in'), (1, dict(z=24, lean=54, head=76, foot_n=(20, 0, 0), foot_f=(-28, 0, -60), hand_n=(40, 9, 40), hand_f=(34, 9, 38)))]),
    }
    return f, base, clips, dict(scale=2.4, width=370, height=290, ground=20, bust=(122, 130))


def branch(name, sgn, mat, k=1.0, line=1.1):
    """One antler: a main beam and four tines."""
    beam = [(0, sgn * 5, 13), (-7, sgn * 15, 24), (-11, sgn * 24, 40), (-4, sgn * 27, 57), (6, sgn * 24, 69)]
    parts = [horn(name, beam, 3.4 * k, .5, mat, line=line)]
    for i, (a, b, c) in enumerate([((-5, 12, 21), (6, 18, 26), (15, 19, 35)), ((-10, 21, 33), (3, 27, 40), (12, 28, 50)), ((-10, 25, 45), (-20, 31, 54), (-22, 32, 65)), ((-5, 27, 55), (-12, 29, 65), (-11, 28, 76))]):
        parts.append(horn(f'{name}t{i}', [(p[0], sgn * p[1], p[2]) for p in (a, b, c)], 2.3 * k, .3, mat, line=line, steps=5))
    return join(name, parts)


# ---------- Stag: tall, thin, a long lance ----------
def stag():
    f = Fighter(dict(torso=36, neck=9, neck_x=2, shoulder=11, drop=4, upper=25, fore=25, hip=6, thigh=36, shin=37, ankle=6, grip_n=8, grip_f=-16), yaw=-32)
    plate = toon('frost', '#3B4C5C', '#8FA8B8', '#D3E2EA', rim='#FFC58A')
    dark = toon('pitch', '#0D1118', '#1D2633', '#33425A')
    cloth = toon('pine', '#0F2A2C', '#1F4C4C', '#357270', rim='#E8A268')
    horny = toon('antler', '#7E6A4E', '#D3BE96', '#F8ECCF')
    steel = toon('lancesteel', '#5F6F7D', '#C4D3DC', '#FFFFFF')
    eye = glow('stagglow', '#8CF3FF')
    limb(f, (dark, plate, plate), (5.6, 3.6), (4.6, 2.6), (3.6, 3), (3.8, 3.4), 4.6, 13)
    f.add('torso', loft('cuirass', [(-6, 9, 9), (4, 7.5, 7.5), (16, 11, 11, 1.5), (27, 11.5, 13, 1), (35, 6, 8), (40, 4, 4.4)], plate, n=24, line=1.3))
    f.add('torso', loft('collar', [(27, 14, 16.5), (33, 11, 12.5), (39, 6.5, 7)], cloth, n=24, line=1.2))
    f.add('torso', loft('neck', [(34, 4, 4), (50, 3.6, 3.6, 2)], dark, n=12))
    # A narrow closed helm with a long downward muzzle.
    helm = loft('sthelm', [(-4, 6, 6, 2), (2, 8.4, 8, 1.5), (9, 8.8, 8.2, 0), (15, 6.6, 6.4, -1.4), (18.5, 2, 2.4, -2)], plate, n=22, line=1.2)
    snout = horn('snout', [(3, 0, 7), (11, 0, 3.4), (18.5, 0, -5), (21, 0, -11)], 6.8, 2.2, plate, line=1.2, power=1)
    f.add('head', join('sthelm', [helm, snout]))
    for sgn in (-1, 1):
        f.add('head', horn(f'slit{sgn}', [(6.6, sgn * 7.6, 9.4), (10, sgn * 7.2, 7.4), (13.4, sgn * 5.4, 4.2)], 1.7, .7, eye, line=0, steps=4))
        f.add('head', horn(f'ear{sgn}', [(-3, sgn * 7, 11), (-9, sgn * 13, 12), (-15, sgn * 16, 9)], 3, .4, plate, line=1))
        f.add('head', branch(f'antler{sgn}', sgn, horny))
    for side in 'nf':
        f.add('upper_' + side, loft('stpad' + side, [(-6, 4, 4), (-3, 7, 7), (5, 7.6, 7.4), (10, 5.6, 5.6)], plate, n=16))
    shaft = loft('shaft', [(-62, 1.7, 1.7), (56, 1.7, 1.7)], dark, n=10)
    head = loft('point', [(54, 2.4, 2.2), (60, 7.4, 1.6), (70, 5.4, 1.5), (104, .2, .2)], steel, n=8, line=1.1)
    barb = horn('barb', [(0, 0, 57), (9, 0, 55), (13, 0, 47)], 2.4, .3, steel)
    barb2 = horn('barb2', [(0, 0, 57), (-9, 0, 55), (-13, 0, 47)], 2.4, .3, steel)
    f.add('weapon', join('lance', [shaft, head, barb, barb2]))
    f.cloth('stcape', cloth, 'torso', (-7, 0, 34), 88, 10, 19, folds=2, teeth=4, tooth=.3, line=1.2, amp=3)
    f.cloth('sttab', cloth, 'pelvis', (8, 0, 2), 44, 6, 9, folds=1, teeth=2, tooth=.32, cols=15, rows=9, line=1.1, amp=1, key='tab')
    grow([o for o, joint in f.parts if joint == 'head'], 1.14)
    base = {**BASE, 'z': 74, 'lean': 4, 'head': 4, 'gx': 25, 'gy': -13, 'gz': 82, 'wa': 74, 'hand_f': (4, 72, 16), 'elbow_n': -140, 'elbow_f': -150, 'foot_n': (13, 0, 0), 'foot_f': (-12, 0, 0), 'cape': 12}
    walk = []
    for i in range(9):
        a = i / 8 * 2 * math.pi
        st = lambda q: (22 * math.cos(q), max(0, 10 * -math.sin(q)), -26 * max(0, -math.sin(q)))
        walk.append((i / 8, dict(z=72.5 + 1.6 * math.cos(2 * a), twist=5 * math.cos(a), foot_n=st(a), foot_f=st(a + math.pi), gz=81 + 1.5 * math.cos(2 * a), hand_f=(4 + 8 * math.cos(a), 72, 16), cape=20), 'lin'))
    two = {'hand_f': None}
    couch = dict(x=-14, z=52, lean=22, head=2, gx=-6, gz=54, wa=0, foot_n=(22, 0, 0), foot_f=(-36, 0, -16), cape=24, **two)
    thrust = dict(x=8, z=46, lean=50, head=26, gx=22, gz=47, wa=-2, foot_n=(40, 0, 0), foot_f=(-40, 0, -40), cape=74, cape_wave=2, tab=50, **two)
    high = dict(z=70, lean=-10, head=-6, gx=8, gz=112, wa=150, foot_n=(16, 0, 0), foot_f=(-18, 0, 0), cape=2, **two)
    stab = dict(z=44, lean=30, head=24, gx=32, gz=62, wa=-84, foot_n=(20, 0, 0), foot_f=(-26, 0, -30), cape=26, **two)
    clips = {
        'idle': dict(n=8, loop=True, keys=[(0, {}), (.5, dict(z=72.4, lean=6, head=6, gz=80.4, hand_f=(5, 70, 16))), (1, {})]),
        'walk': dict(n=8, loop=True, keys=walk),
        'tell_lunge': dict(n=6, keys=[(0, {}), (.6, couch, 'out'), (1, {**couch, 'x': -19, 'gx': -12, 'z': 50})]),
        'act_lunge': dict(n=4, loop=True, keys=[(0, thrust), (.5, {**thrust, 'cape': 82, 'z': 47}), (1, thrust)]),
        'recover_lunge': dict(n=5, keys=[(0, {**thrust, 'cape': 30}), (.45, dict(z=54, lean=36, head=34, gx=24, gz=52, wa=-14, foot_n=(26, 0, 0), foot_f=(-26, 0, -20), cape=6, **two)), (1, dict(z=62, lean=22, head=20, gx=24, gz=66, wa=30, cape=12, **two))]),
        'tell_slam': dict(n=6, keys=[(0, {}), (.65, dict(z=36, lean=40, head=10, gx=2, gz=40, wa=172, foot_n=(20, 0, 0), foot_f=(-22, 0, -20), cape=30, **two), 'out'), (1, dict(z=33, lean=44, head=12, gx=0, gz=37, wa=176, foot_n=(20, 0, 0), foot_f=(-22, 0, -20), cape=34, **two))]),
        'act_slam': dict(n=6, keys=[(0, dict(z=74, lean=10, head=-16, gx=10, gz=98, wa=64, foot_n=(6, -4, -60), foot_f=(-12, -4, -70), cape=0, **two)), (.45, dict(z=74, lean=-14, head=12, gx=12, gz=124, wa=-150, foot_n=(20, 34, -20), foot_f=(-10, 22, -60), cape=60, **two)), (1, dict(z=72, lean=24, head=36, gx=26, gz=92, wa=-82, foot_n=(20, 26, -20), foot_f=(-16, 34, -60), cape=130, cape_wave=2, tab=90, **two), 'in')]),
        'recover_slam': dict(n=5, keys=[(0, {**stab, 'z': 36, 'lean': 44}), (.5, stab), (1, dict(z=62, lean=18, head=14, gx=27, gz=74, wa=-88, cape=14, **two))]),
        'tell_volley': dict(n=6, keys=[(0, {}), (.6, high, 'out'), (1, {**high, 'lean': -15, 'wa': 162})]),
        'recover_volley': dict(n=5, keys=[(0, dict(z=66, lean=24, head=10, twist=16, gx=26, gz=94, wa=30, foot_n=(26, 0, 0), foot_f=(-24, 0, -20), cape=44, **two)), (.35, dict(z=62, lean=32, head=16, twist=22, gx=26, gz=70, wa=-26, foot_n=(28, 0, 0), foot_f=(-24, 0, -20), cape=36, **two), 'out'), (1, dict(z=70, lean=10, gx=25, gz=76, wa=30, cape=14, **two))]),
        'tell_pillars': dict(n=6, keys=[(0, {}), (.4, dict(z=72, lean=-6, head=-10, gx=20, gz=122, wa=-88, cape=0, **two), 'out'), (.7, dict(z=52, lean=24, head=18, gx=30, gz=80, wa=-86, foot_n=(20, 0, 0), foot_f=(-24, 0, -20), cape=50, **two), 'in'), (1, {**stab, 'z': 42})]),
        'recover_pillars': dict(n=4, keys=[(0, stab), (1, dict(z=66, lean=12, head=10, gx=27, gz=78, wa=-60, cape=12, **two))]),
        'roar': dict(n=7, keys=[(0, dict(z=60, lean=34, head=40, cape=16)), (.3, dict(z=70, lean=-20, head=-34, gx=30, gz=78, wa=58, hand_f=(-20, 84, 34), foot_n=(20, 0, 0), foot_f=(-20, 0, 0), cape=50, cape_wave=2.4), 'out'), (.75, dict(z=69, lean=-22, head=-38, gx=31, gz=77, wa=55, hand_f=(-22, 86, 34), foot_n=(20, 0, 0), foot_f=(-20, 0, 0), cape=60, cape_wave=2.4)), (1, {})]),
        'die': dict(n=7, keys=[(0, dict(lean=-12, head=-24, gx=27, gz=84, wa=60)), (.4, dict(z=42, lean=16, head=20, gx=30, gz=72, wa=84, foot_n=(20, 0, 0), foot_f=(-30, 0, -60), hand_f=(10, 40, 14)), 'in'), (1, dict(z=30, lean=50, head=74, gx=34, gz=50, wa=88, foot_n=(26, 0, 0), foot_f=(-38, 0, -70), hand_f=(26, 12, 14), cape=14))]),
    }
    return f, base, clips, dict(scale=2.4, width=400, height=270, ground=20, bust=(136, 108))


# ---------- Twinhorn: four horns and a greatsword ----------
def twinhorn():
    f = Fighter(dict(torso=42, neck=4, neck_x=5, shoulder=20, drop=6, upper=26, fore=25, hip=9, thigh=30, shin=30, ankle=7, grip_n=6, grip_f=-9), yaw=-32)
    plate = toon('night', '#262C3B', '#56617A', '#93A2BE', rim='#BFE9E2')
    dark = toon('soot', '#090B10', '#171B25', '#2A3142')
    bone = toon('twinbone', '#7C6442', '#D9BD84', '#FFF0C8')
    char = toon('char', '#1C1613', '#4A382B', '#7C6048')
    cloth = toon('amber', '#5A2F10', '#A5651F', '#DB9A3C')
    steel = toon('greatsteel', '#4E5A6B', '#A9B7C6', '#F3F8FC')
    eye = glow('twinglow', '#FFD76B')
    limb(f, (dark, plate, plate), (8, 5.6), (7.4, 4.8), (6.4, 5.4), (7, 6), 7, 16)
    f.add('torso', loft('twcuirass', [(-8, 14, 13), (3, 12.5, 12), (16, 18, 17, 2), (30, 20, 21, 1.5), (39, 12, 15), (44, 7, 8)], plate, n=28, p=2.3, line=1.6))
    f.add('pelvis', loft('fauld', [(-17, 19, 18.5), (-8, 17, 16.5), (4, 13, 12.5)], plate, n=26, p=2.3, line=1.5))
    f.add('torso', loft('gorget', [(36, 13, 14), (42, 10, 10.5, 1), (47, 8, 8.4, 3)], dark, n=22, line=1.2))
    helm = loft('twhelm', [(-6, 8, 8, 3), (0, 12, 11.4, 2), (9, 13.4, 12.4, .6), (18, 11.4, 11, -1), (24, 6, 6.6, -2), (27, 1, 1.4, -2)], plate, n=26, p=2.2, line=1.5)
    keel = mesh('keel', [V((15, 0, 14)), V((21, 0, 2)), V((13, 0, -8)), V((10, -7.5, 11)), V((10, 7.5, 11)), V((9, -7, -5)), V((9, 7, -5))], [(0, 1, 3), (1, 2, 5, 3), (0, 4, 1), (1, 4, 6, 2), (0, 3, 4), (3, 5, 6, 4), (2, 6, 5)], plate, 1.4)
    f.add('head', join('twhelm', [helm, keel]))
    for sgn in (-1, 1):
        f.add('head', horn(f'gaze{sgn}', [(17.2, sgn * 2.8, 7.2), (13.8, sgn * 8.4, 9.4), (9, sgn * 11.4, 12.6)], 1.7, .5, eye, line=0, steps=4))
        # The first pair sweeps up and in like a crescent; the second, charred, hooks forward from the jaw.
        f.add('head', horn(f'crown{sgn}', [(-1, sgn * 9, 17), (-9, sgn * 21, 25), (-16, sgn * 27, 41), (-10, sgn * 24, 58), (4, sgn * 15, 70)], 6.2, .5, bone, ridges=.07, every=3, line=1.5))
        f.add('head', horn(f'jaw{sgn}', [(1, sgn * 10, 5), (-1, sgn * 20, 0), (9, sgn * 26, -8), (23, sgn * 24, -8), (31, sgn * 19, 2)], 5, .4, char, line=1.4))
    for side, sgn in (('n', -1), ('f', 1)):
        pad = loft('twpad' + side, [(-10, 5, 5), (-7, 11, 11), (2, 13.4, 13), (10, 11.4, 11.4), (13, 9, 9)], plate, n=20, line=1.5)
        f.add('upper_' + side, pad)
    blade = mesh('gblade', [V((x, y, z)) for z, w, t in ((8, 5, 1.8), (16, 9, 2), (24, 7.4, 1.9), (92, 6.6, 1.6), (104, 8.6, 1.5), (126, .2, .2)) for x, y in ((w, 0), (0, t), (-w, 0), (0, -t))],
                 [(k * 4 + i, k * 4 + (i + 1) % 4, k * 4 + 4 + (i + 1) % 4, k * 4 + 4 + i) for k in range(5) for i in range(4)] + [(3, 2, 1, 0), (20, 21, 22, 23)], steel, 1.4)
    for p in blade.data.polygons:
        p.use_smooth = False
    guard = horn('gguard', [(-17, 0, 17), (-13, 0, 8), (0, 0, 5), (13, 0, 8), (17, 0, 17)], 2.6, 2.2, bone, line=1.2)
    hilt = loft('ghilt', [(-22, 2, 2), (7, 2, 2)], dark, n=10)
    pommel = ball('gpommel', 4, bone, at=(0, 0, -24))
    f.add('weapon', join('greatsword', [blade, guard, hilt, pommel]))
    f.cloth('twcape', cloth, 'torso', (-11, 0, 38), 96, 17, 27, folds=3, teeth=6, tooth=.24, line=1.4, amp=3.4)
    f.cloth('twtab', cloth, 'pelvis', (17, 0, -2), 42, 8, 10, folds=1, teeth=3, tooth=.26, cols=17, rows=9, line=1.2, amp=1.2, key='tab')
    grow([o for o, joint in f.parts if joint == 'head'], 1.14)
    base = {**BASE, 'z': 60, 'lean': 10, 'head': 6, 'gx': 27, 'gy': -20, 'gz': 74, 'wa': 128, 'hand_f': (12, 58, 26), 'elbow_n': -130, 'elbow_f': -150, 'foot_n': (17, 0, 0), 'foot_f': (-15, 0, 0), 'cape': 12}
    walk = []
    for i in range(9):
        a = i / 8 * 2 * math.pi
        st = lambda q: (21 * math.cos(q), max(0, 9 * -math.sin(q)), -22 * max(0, -math.sin(q)))
        walk.append((i / 8, dict(z=58.6 + 1.8 * math.cos(2 * a), twist=6 * math.cos(a), foot_n=st(a), foot_f=st(a + math.pi), gz=73 + 1.8 * math.cos(2 * a), hand_f=(12 + 10 * math.cos(a), 58, 26), cape=20), 'lin'))
    two = {'hand_f': None, 'gy': -10}
    draw = dict(x=-12, z=46, lean=20, head=4, twist=-18, gx=-10, gz=52, wa=2, foot_n=(24, 0, 0), foot_f=(-32, 0, -14), cape=22, **two)
    drive = dict(x=6, z=41, lean=48, head=26, twist=10, gx=14, gz=45, wa=-3, foot_n=(38, 0, 0), foot_f=(-38, 0, -38), cape=74, cape_wave=2, tab=50, **two)
    back = dict(z=42, lean=20, head=6, twist=-34, gx=-8, gz=40, wa=-10, wy=-172, foot_n=(24, 0, 0), foot_f=(-26, 0, 0), cape=18, **two)
    plant = dict(z=36, lean=32, head=30, gx=36, gz=94, wa=-88, foot_n=(22, 0, 0), foot_f=(-26, 0, -34), cape=22, **two)
    call = dict(z=60, lean=-8, head=-26, gx=34, gz=100, wa=-86, gy=-20, hand_f=(6, 152, 14), elbow_f=170, foot_n=(20, 0, 0), foot_f=(-18, 0, 0), cape=16, cape_wave=2)
    clips = {
        'idle': dict(n=8, loop=True, keys=[(0, {}), (.5, dict(z=58, lean=13, head=9, gz=71.5, hand_f=(13, 56, 26))), (1, {})]),
        'walk': dict(n=8, loop=True, keys=walk),
        'tell_lunge': dict(n=6, keys=[(0, {**draw, 'x': -2, 'z': 56, 'gx': 14, 'gz': 66, 'wa': 60}), (.55, draw, 'out'), (1, {**draw, 'x': -17, 'gx': -16, 'z': 44})]),
        'act_lunge': dict(n=4, loop=True, keys=[(0, drive), (.5, {**drive, 'cape': 82, 'z': 42}), (1, drive)]),
        'recover_lunge': dict(n=5, keys=[(0, {**drive, 'cape': 30}), (.45, dict(z=46, lean=34, head=34, gx=24, gz=46, wa=-20, foot_n=(24, 0, 0), foot_f=(-24, 0, -16), cape=6, **two)), (1, dict(z=53, lean=22, head=18, gx=24, gz=60, wa=40, cape=12, **two))]),
        'tell_slam': dict(n=6, keys=[(0, {}), (.65, dict(z=30, lean=36, head=6, gx=-6, gz=62, wa=160, foot_n=(20, 0, 0), foot_f=(-22, 0, -16), cape=26, **two), 'out'), (1, dict(z=27, lean=40, head=6, gx=-9, gz=58, wa=166, foot_n=(20, 0, 0), foot_f=(-22, 0, -16), cape=30, **two))]),
        'act_slam': dict(n=6, keys=[(0, dict(z=62, lean=6, head=-14, gx=4, gz=104, wa=140, foot_n=(8, -4, -56), foot_f=(-12, -5, -66), cape=0, **two)), (.5, dict(z=62, lean=-16, head=10, gx=2, gz=122, wa=126, foot_n=(20, 26, -20), foot_f=(-8, 16, -56), cape=60, **two)), (1, dict(z=60, lean=30, head=34, gx=36, gz=86, wa=-34, foot_n=(22, 16, -10), foot_f=(-14, 22, -50), cape=128, cape_wave=2, tab=90, **two), 'in')]),
        'recover_slam': dict(n=5, keys=[(0, dict(z=30, lean=50, head=36, gx=36, gz=30, wa=-12, foot_n=(24, 0, 0), foot_f=(-28, 0, -36), cape=40, **two)), (.5, dict(z=33, lean=44, head=32, gx=35, gz=31, wa=-12, foot_n=(24, 0, 0), foot_f=(-28, 0, -36), cape=18, **two)), (1, dict(z=50, lean=24, head=16, gx=26, gz=56, wa=30, cape=12, **two))]),
        'tell_volley': dict(n=6, keys=[(0, {}), (.6, dict(z=58, lean=-10, head=-20, hand_f=(-14, 136, 22), elbow_f=170, gx=20, gz=58, wa=-160, cape=6), 'out'), (1, dict(z=57, lean=-14, head=-22, hand_f=(-18, 138, 22), elbow_f=170, gx=18, gz=57, wa=-164, cape=4))]),
        'recover_volley': dict(n=5, keys=[(0, dict(z=54, lean=26, head=10, twist=22, hand_f=(50, 100, 14), elbow_f=-60, gx=2, gz=60, wa=-168, foot_n=(24, 0, 0), foot_f=(-22, 0, -14), cape=44)), (.4, dict(z=52, lean=30, head=14, twist=26, hand_f=(50, 74, 14), elbow_f=-60, gx=2, gz=58, wa=-170, foot_n=(24, 0, 0), foot_f=(-22, 0, -14), cape=34), 'out'), (1, dict(z=57, lean=14, gx=24, gz=70, wa=140))]),
        'tell_sweep': dict(n=6, keys=[(0, {**back, 'z': 56, 'gx': 12, 'gz': 60, 'wa': 60, 'wy': -120}), (.6, back, 'out'), (1, {**back, 'twist': -42, 'gx': -13, 'z': 40})]),
        'act_sweep': dict(n=4, keys=[(0, {**back, 'wy': -130, 'cape': 40}), (1, dict(z=38, lean=34, head=22, twist=34, gx=26, gz=34, wa=-9, wy=-6, foot_n=(28, 0, 0), foot_f=(-30, 0, -24), cape=64, cape_wave=2, **two), 'lin')]),
        'recover_sweep': dict(n=5, keys=[(0, dict(z=38, lean=34, head=22, twist=40, gx=22, gz=34, wa=-9, wy=14, foot_n=(28, 0, 0), foot_f=(-30, 0, -24), cape=40, **two)), (.45, dict(z=42, lean=32, head=28, twist=26, gx=24, gz=38, wa=-14, wy=8, foot_n=(26, 0, 0), foot_f=(-26, 0, -14), cape=10, **two)), (1, dict(z=53, lean=20, head=14, gx=25, gz=60, wa=40, cape=12, **two))]),
        'tell_pillars': dict(n=6, keys=[(0, {}), (.4, dict(z=60, lean=-8, head=-12, gx=24, gz=136, wa=-88, cape=0, **two), 'out'), (.7, dict(z=42, lean=26, head=22, gx=34, gz=104, wa=-88, foot_n=(20, 0, 0), foot_f=(-22, 0, -20), cape=50, **two), 'in'), (1, {**plant, 'z': 34})]),
        'recover_pillars': dict(n=4, keys=[(0, plant), (1, dict(z=54, lean=14, head=10, gx=28, gz=92, wa=-60, cape=12, **two))]),
        'tell_rain': dict(n=6, keys=[(0, {}), (.55, call, 'out'), (1, {**call, 'lean': -12, 'head': -32})]),
        'recover_rain': dict(n=4, keys=[(0, {**call, 'hand_f': (34, 88, 22), 'elbow_f': -100, 'lean': 14, 'head': 8}), (1, dict(gx=28, gz=92, wa=-70))]),
        'roar': dict(n=7, keys=[(0, dict(z=48, lean=36, head=42, cape=16)), (.3, dict(z=56, lean=-20, head=-36, gx=24, gz=66, wa=-28, hand_f=(-24, 76, 46), foot_n=(24, 0, 0), foot_f=(-22, 0, 0), cape=52, cape_wave=2.4), 'out'), (.75, dict(z=55, lean=-22, head=-40, gx=25, gz=65, wa=-26, hand_f=(-26, 78, 46), foot_n=(24, 0, 0), foot_f=(-22, 0, 0), cape=62, cape_wave=2.4)), (1, {})]),
        'die': dict(n=8, keys=[(0, dict(lean=-14, head=-26, gx=30, gz=84, wa=60)), (.4, dict(z=32, lean=14, head=16, gx=36, gz=98, wa=-88, foot_n=(22, 0, 0), foot_f=(-28, 0, -56), hand_f=None, gy=-10), 'in'), (1, dict(z=24, lean=46, head=72, gx=38, gz=94, wa=-86, foot_n=(26, 0, 0), foot_f=(-36, 0, -66), hand_f=None, gy=-10, cape=14))]),
    }
    return f, base, clips, dict(scale=2.4, width=420, height=290, ground=20, bust=(126, 108))


FIGHTERS = dict(duelist=duelist, ram=ram, stag=stag, twinhorn=twinhorn)


def main():
    args = sys.argv[sys.argv.index('--') + 1:]
    who, out = args[:2]
    opt = dict(zip(args[2::2], args[3::2]))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    f, base, clips, view = FIGHTERS[who]()
    test = opt.get('--test')
    cam = studio(view['scale'], view['width'], view['height'], view['ground'], 8 if test else 16)
    os.makedirs(out, exist_ok=True)
    scene = bpy.context.scene

    def shoot(name, pose):
        f.pose(pose)
        scene.render.filepath = os.path.join(out, name + '.png')
        bpy.ops.render.render(write_still=True)

    if test:
        for i, spec in enumerate(test.split(',')):
            clip, t = spec.split(':')
            shoot(f'{i:02d}', {**sample(base, clips[clip]['keys'], float(t)), 'phase': float(t) * 6.28})
        return

    jobs = []
    for name, c in clips.items():
        n = c['n']
        for i in range(n):
            t = i / n if c.get('loop') else i / max(1, n - 1)
            # Loops ripple the cloth once round, so the last frame meets the first.
            jobs.append((f'{name}-{i:02d}', {**sample(base, c['keys'], t), 'phase': 2 * math.pi * (i / n if c.get('loop') else t * .8)}))
    part, of = (int(x) for x in opt.get('--part', '0/1').split('/'))
    for name, pose in jobs[part::of]:
        shoot(name, pose)
    if part == 0:
        json.dump(dict(view=view, clips={k: dict(n=c['n'], loop=bool(c.get('loop'))) for k, c in clips.items()}), open(os.path.join(out, 'clips.json'), 'w'))
        # The bust for the draw: head and shoulders, idle, straight on to the camera's side.
        at, size = view['bust']
        scene.render.resolution_x = scene.render.resolution_y = 320
        cam.data.ortho_scale = size * 1.25
        cam.location.z = at
        cam.location.x = 8 if who != 'duelist' else 0
        shoot('bust', base)


main()

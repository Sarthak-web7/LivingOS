# The fighters' shared kit: toon materials with an ink outline, lofted armour, horns, cloth, and a
# skeleton posed from a few numbers (two-bone IK for arms and legs). Used by fighters.py inside Blender.
#
# Units are the game's: 1 unit = 1 world pixel. X is forward (the fighter faces right), Z is up and
# the camera looks along +Y, so "near" limbs sit at negative Y.
import math
import bpy
from mathutils import Matrix, Vector

V = Vector
rad = math.radians
INK = 1.25  # the outline's weight against each part's own
PEN = 1.0  # set by pen(): thins the lines of a fighter drawn larger, so all share one ink weight
FWD = V((1, 0, 0))


def hexrgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1,)


def pen(k):
    global PEN
    PEN = k


# ---------- Materials ----------
def ink():
    m = bpy.data.materials.get('ink')
    if m:
        return m
    m = bpy.data.materials.new('ink')
    m.use_nodes = True
    n = m.node_tree.nodes
    n.clear()
    e = n.new('ShaderNodeEmission')
    e.inputs[0].default_value = hexrgb('#07080C')
    out = n.new('ShaderNodeOutputMaterial')
    m.node_tree.links.new(e.outputs[0], out.inputs[0])
    m.use_backface_culling = True
    m.use_backface_culling_shadow = True
    return m


def toon(name, shade, base, light, rim=None, rim_at=0.72, grain=0.16):
    """Three flat bands of colour with a grainy edge, plus an optional rim light."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()
    diff = n.new('ShaderNodeBsdfDiffuse')
    diff.inputs[0].default_value = (1, 1, 1, 1)
    rgb = n.new('ShaderNodeShaderToRGB')
    l.new(diff.outputs[0], rgb.inputs[0])
    coord = n.new('ShaderNodeTexCoord')
    noise = n.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 0.16
    noise.inputs['Detail'].default_value = 5
    l.new(coord.outputs['Object'], noise.inputs['Vector'])
    k = n.new('ShaderNodeMath')
    k.operation = 'MULTIPLY_ADD'
    k.inputs[1].default_value = grain * 2
    k.inputs[2].default_value = -grain
    l.new(noise.outputs[0], k.inputs[0])
    add = n.new('ShaderNodeMath')
    add.operation = 'ADD'
    l.new(rgb.outputs[0], add.inputs[0])
    l.new(k.outputs[0], add.inputs[1])
    ramp = n.new('ShaderNodeValToRGB')
    r = ramp.color_ramp
    r.elements[0].position, r.elements[0].color = 0.20, hexrgb(shade)
    r.elements[1].position, r.elements[1].color = 0.27, hexrgb(base)
    a = r.elements.new(0.66)
    a.color = hexrgb(base)
    b = r.elements.new(0.74)
    b.color = hexrgb(light)
    l.new(add.outputs[0], ramp.inputs[0])
    colour = ramp.outputs[0]
    if rim:
        lw = n.new('ShaderNodeLayerWeight')
        lw.inputs[0].default_value = 0.5
        geo = n.new('ShaderNodeNewGeometry')
        dot = n.new('ShaderNodeVectorMath')
        dot.operation = 'DOT_PRODUCT'
        dot.inputs[1].default_value = V((-0.55, 0.2, 0.8)).normalized()
        l.new(geo.outputs['Normal'], dot.inputs[0])
        mul = n.new('ShaderNodeMath')
        mul.operation = 'MULTIPLY'
        l.new(lw.outputs['Facing'], mul.inputs[0])
        l.new(dot.outputs['Value'], mul.inputs[1])
        step = n.new('ShaderNodeMath')
        step.operation = 'GREATER_THAN'
        step.inputs[1].default_value = rim_at * 0.6
        l.new(mul.outputs[0], step.inputs[0])
        mix = n.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        l.new(step.outputs[0], mix.inputs[0])
        l.new(colour, mix.inputs[6])
        mix.inputs[7].default_value = hexrgb(rim)
        colour = mix.outputs[2]
    e = n.new('ShaderNodeEmission')
    l.new(colour, e.inputs[0])
    out = n.new('ShaderNodeOutputMaterial')
    l.new(e.outputs[0], out.inputs[0])
    return m


def glow(name, colour):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    n.clear()
    e = n.new('ShaderNodeEmission')
    e.inputs[0].default_value = hexrgb(colour)
    out = n.new('ShaderNodeOutputMaterial')
    m.node_tree.links.new(e.outputs[0], out.inputs[0])
    return m


# ---------- Shapes ----------
def mesh(name, verts, faces, mat, line=1.1):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    me.validate()
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if line:
        me.materials.append(ink())
        s = o.modifiers.new('ink', 'SOLIDIFY')
        s.thickness = line * INK * PEN
        s.offset = 1
        s.use_flip_normals = True
        s.material_offset = 1
        s.use_rim = False
    return o


def ring(rx, ry, n, p=2.0, a0=0.0, a1=360.0):
    out = []
    full = abs(a1 - a0) >= 360
    for i in range(n):
        a = rad(a0 + (a1 - a0) * i / (n if full else n - 1))
        c, s = math.cos(a), math.sin(a)
        q = (abs(c) ** p + abs(s) ** p) ** (-1 / p)
        out.append((rx * c * q, ry * s * q))
    return out


def smooth_rings(rings, steps=4):
    """Rounds the profile between the rings given, so silhouettes curve instead of stepping."""
    rows = [tuple(map(float, (list(r) + [0, 0])[:5])) for r in rings]
    if len(rows) < 3:
        return rows
    ext = [rows[0]] + rows + [rows[-1]]
    out = []
    for i in range(1, len(ext) - 2):
        a, b, c, d = ext[i - 1:i + 3]
        for k in range(steps):
            t = k / steps
            row = [0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3) for p, q, r, s in zip(a, b, c, d)]
            row[1], row[2] = max(row[1], 0.05), max(row[2], 0.05)
            out.append(tuple(row))
    return out + [rows[-1]]


def loft(name, rings, mat, n=22, p=2.0, axis='z', line=1.1, soft=True):
    """Skins a stack of rings (at, rx, ry, cx, cy). axis 'x' lays the stack along X (for feet)."""
    verts, faces = [], []
    n = int(n * 1.4)
    rings = smooth_rings(rings) if soft else rings
    for r in rings:
        at, rx, ry = r[:3]
        cx, cy = (list(r[3:]) + [0, 0])[:2]
        for x, y in ring(max(rx, 0.05), max(ry, 0.05), n, p):
            verts.append(V((x + cx, y + cy, at)) if axis == 'z' else V((at, y + cy, x + cx)))
    for k in range(len(rings) - 1):
        for i in range(n):
            j = (i + 1) % n
            faces.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    faces.append(tuple(range(n - 1, -1, -1)))
    faces.append(tuple(range((len(rings) - 1) * n, len(rings) * n)))
    return mesh(name, verts, faces, mat, line)


def ball(name, r, mat, at=(0, 0, 0), squash=(1, 1, 1), line=1.1, n=16):
    rows = [(-math.cos(math.pi * k / 10)) for k in range(11)]
    rings = [(z * r * squash[2] + at[2], math.sqrt(max(0, 1 - z * z)) * r * squash[0], math.sqrt(max(0, 1 - z * z)) * r * squash[1], at[0], at[1]) for z in rows]
    return loft(name, rings, mat, n=n, line=line)


def band(name, z0, z1, rx, ry, a0, a1, mat, cx=0.0, n=14, line=0):
    """A strip wrapped round the front of a helm: a visor's glow, a belt plate."""
    verts = [V((x + cx, y, z)) for z in (z0, z1) for x, y in ring(rx, ry, n, 2.4, a0, a1)]
    faces = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
    return mesh(name, verts, faces, mat, line)


def spline(pts, steps=7):
    pts = [V(p) for p in pts]
    pts = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]
    out = []
    for i in range(1, len(pts) - 2):
        a, b, c, d = pts[i - 1:i + 3]
        for s in range(steps):
            t = s / steps
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(pts[-2])
    return out


def horn(name, pts, r0, r1, mat, ridges=0.0, every=2, line=1.1, n=12, steps=7, power=0.8):
    """A tapered tube along a curve; ridges > 0 rings it like a ram's horn."""
    path = spline(pts, steps)
    verts, faces = [], []
    side = V((0, 1, 0))
    for i, q in enumerate(path):
        t = i / (len(path) - 1)
        d = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        u = side - d * side.dot(d)
        u = u.normalized() if u.length > 1e-3 else V((1, 0, 0))
        w = d.cross(u)
        side = u
        r = r1 + (r0 - r1) * (1 - t) ** power
        if ridges and i % every == 0:
            r *= 1 + ridges
        for k in range(n):
            a = 2 * math.pi * k / n
            verts.append(q + (u * math.cos(a) + w * math.sin(a)) * r)
    for i in range(len(path) - 1):
        for k in range(n):
            j = (k + 1) % n
            faces.append((i * n + k, i * n + j, (i + 1) * n + j, (i + 1) * n + k))
    faces.append(tuple(range(n)))
    faces.append(tuple(range((len(path) - 1) * n, len(path) * n)))
    return mesh(name, verts, faces, mat, line)


def grow(objs, k):
    """Scales parts about their joint."""
    for o in objs:
        o.data.transform(Matrix.Scale(k, 4))


def join(name, objs):
    """One object from several, so a pose moves them together."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    objs[0].name = name
    return objs[0]


# ---------- Skeleton ----------
def frame(head, z, x_hint):
    """A joint's matrix: at `head`, local Z along `z`, local X as near `x_hint` as it can be."""
    z = z.normalized()
    x = x_hint - z * x_hint.dot(z)
    if x.length < 1e-4:
        x = V((0, 0, 1)) - z * z.z
    x.normalize()
    y = z.cross(x)
    m = Matrix((x, y, z)).transposed().to_4x4()
    m.translation = head
    return m


def reach(a, target, l1, l2, pole):
    """Two-bone IK: the middle joint and the end, bending toward `pole`. Never stretches."""
    d = target - a
    dist = min(max(d.length, abs(l1 - l2) + 0.5), l1 + l2 - 0.05)
    d = d.normalized() if d.length > 1e-4 else V((0, 0, -1))
    end = a + d * dist
    k = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
    h = math.sqrt(max(0, l1 * l1 - k * k))
    p = pole - d * pole.dot(d)
    p = p.normalized() if p.length > 1e-4 else V((1, 0, 0))
    return a + d * k + p * h, end


def side(angle):
    """A direction in the side plane: 0 is forward, 90 is up."""
    return V((math.cos(rad(angle)), 0, math.sin(rad(angle))))


class Cloth:
    """A cape, tabard or scarf: strips hanging from a line on the body, rebuilt for every pose."""

    def __init__(self, name, mat, joint, top, length, w0, w1, folds=3, teeth=5, tooth=0.14, rows=12, cols=25, line=1.0, amp=3.0, key='cape'):
        self.__dict__.update(locals())
        verts = [V((0, u / (cols - 1), -v)) for v in range(rows) for u in range(cols)]
        faces = [(v * cols + u, v * cols + u + 1, (v + 1) * cols + u + 1, (v + 1) * cols + u) for v in range(rows - 1) for u in range(cols - 1)]
        self.obj = mesh(name, verts, faces, mat, line)

    def pose(self, joints, p, floor=1.0):
        m = joints[self.joint]
        top = m @ V(self.top)
        hang, wave, phase = p[self.key], p.get(self.key + '_wave', 1.0), p['phase']
        verts = self.obj.data.vertices
        for c in range(self.cols):
            u = c / (self.cols - 1) * 2 - 1
            tooth = abs(((c / (self.cols - 1) * self.teeth) % 1) - 0.5) * 2
            length = self.length * (1 - self.tooth * tooth - 0.05 * math.sin(c * 2.1))
            x, z = top.x - 2.2 * (1 - u * u), top.z
            for r in range(self.rows):
                v = r / (self.rows - 1)
                if r:
                    # It leaves the shoulders steeply and settles to the pose's angle, with a ripple running down.
                    a = rad(hang * min(1, 0.35 + v) + 9 * wave * v * math.sin(phase - v * 4.2 + u * 0.8))
                    x -= math.sin(a) * length / (self.rows - 1)
                    z -= math.cos(a) * length / (self.rows - 1)
                fold = self.amp * v * math.sin(u * math.pi * self.folds + phase * 0.5)
                low = max(z, floor)
                spill = (low - z) * 0.5  # what would sink into the floor spreads over it instead
                verts[r * self.cols + c].co = V((x + fold - spill, top.y + u * (self.w0 + (self.w1 - self.w0) * v), low))
        self.obj.data.update()


class Fighter:
    """size: bone lengths; big: scales the whole fighter. Parts hang off named joints; pose() places them all."""

    def __init__(self, size, yaw=-30, big=1.0):
        self.s = size
        self.root = Matrix.Scale(big, 4) @ Matrix.Rotation(rad(yaw), 4, 'Z')
        pen(big ** -0.8)
        self.parts = []
        self.cloths = []

    def add(self, joint, *objs):
        for o in objs:
            self.parts.append((o, joint))
        return objs[0]

    def cloth(self, *a, **k):
        self.cloths.append(Cloth(*a, **k))

    def joints(self, p):
        s = self.s
        j = {}
        hip = V((p['x'], 0, p['z']))
        spine = side(90 - p['lean'])
        ahead = side(-p['lean'])
        j['pelvis'] = frame(hip, side(90 - p['lean'] * 0.4), FWD)
        chest = hip + spine * s['torso']
        twist = Matrix.Rotation(rad(p['twist']), 4, 'Z')
        j['torso'] = frame(hip, spine, ahead) @ twist
        neck = chest + spine * s['neck'] + ahead * s.get('neck_x', 0)
        j['head'] = frame(neck, side(90 - p['head']), side(-p['head'])) @ Matrix.Rotation(rad(p['turn']), 4, 'Z')

        # The weapon leads: hands follow it.
        wa, wy = rad(p['wa']), rad(p['wy'])
        axis = V((math.cos(wa) * math.cos(wy), -math.cos(wa) * math.sin(wy), math.sin(wa)))
        edge = V((-math.sin(wa) * math.cos(wy), math.sin(wa) * math.sin(wy), math.cos(wa)))
        grip = V((p['gx'], p['gy'], p['gz']))
        j['weapon'] = frame(grip, axis, edge)

        for name, sign in (('n', -1), ('f', 1)):
            sh = j['torso'] @ V((0, sign * s['shoulder'], s['torso'] - s.get('drop', 6)))
            hand = p['hand_' + name]
            if hand is None:
                target = grip + axis * s.get('grip_' + name, 0)
            else:
                target = V((hand[0], sign * (hand[2] if len(hand) > 2 else s['shoulder'] + 4), hand[1]))
            bend = side(p['elbow_' + name]) + V((0, sign * 0.55, 0))
            el, wr = reach(sh, target, s['upper'], s['fore'], bend)
            j['upper_' + name] = frame(sh, el - sh, FWD)
            j['fore_' + name] = frame(el, wr - el, FWD)
            hold = axis if hand is None else (wr - el)
            j['hand_' + name] = frame(wr, hold, edge if hand is None else FWD)

            hp = j['pelvis'] @ V((0, sign * s['hip'], -2))
            fx, fz, fa = p['foot_' + name]
            ankle = V((fx, sign * (s['hip'] + 2), fz + s['ankle']))
            kn, an = reach(hp, ankle, s['thigh'], s['shin'], side(12) + V((0, sign * 0.25, 0)))
            j['thigh_' + name] = frame(hp, kn - hp, FWD)
            j['shin_' + name] = frame(kn, an - kn, FWD)
            j['foot_' + name] = frame(an, side(90 + fa), side(fa))
        return j

    def pose(self, p):
        lift = Matrix.Translation((0, 0, p.get('lift', 0)))
        j = self.joints(p)
        for o, name in self.parts:
            o.matrix_world = self.root @ lift @ j[name]
        for c in self.cloths:
            c.pose(j, p)
            c.obj.matrix_world = self.root @ lift


# ---------- Clips ----------
def mix(a, b, t):
    if a is None or b is None:
        return a if t < 0.5 else b
    if isinstance(a, (tuple, list)):
        return tuple(mix(x, y, t) for x, y in zip(a, b))
    return a + (b - a) * t


def sample(base, keys, t):
    """The pose at t (0 to 1) of keyframes [(time, changes, ease)], each a change on the base pose."""
    full = [(k[0], {**base, **k[1]}, k[2] if len(k) > 2 else 'io') for k in keys]
    if t <= full[0][0]:
        return full[0][1]
    for (t0, a, _), (t1, b, ease) in zip(full, full[1:]):
        if t <= t1:
            k = (t - t0) / (t1 - t0)
            k = {'io': k * k * (3 - 2 * k), 'in': k * k, 'out': 1 - (1 - k) ** 2, 'lin': k}[ease]
            return {n: mix(a[n], b[n], k) for n in a}
    return full[-1][1]


# ---------- Rendering ----------
def studio(scale, width, height, ground, samples=12):
    """A flat side-on camera: `scale` pixels a unit, the fighter's feet at (width / 2, ground)."""
    sc = bpy.context.scene
    ids = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
    sc.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in ids else 'BLENDER_EEVEE_NEXT'
    sc.eevee.taa_render_samples = samples
    sc.render.film_transparent = True
    sc.render.resolution_x, sc.render.resolution_y = int(width * scale), int(height * scale)
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.compression = 15
    sc.view_settings.view_transform = 'Standard'
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(width, height)
    cam.data.clip_end = 3000
    cam.location = (0, -1000, height / 2 - ground)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    sc.camera = cam
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.12
    sun = bpy.data.objects.new('key', bpy.data.lights.new('key', 'SUN'))
    sun.data.energy = 3.0
    sun.data.angle = 0.02
    sun.rotation_euler = V((0.55, 0.75, -0.9)).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(sun)
    return cam

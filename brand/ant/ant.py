"""Turns the free CC0 ant (mujtaba-io, OpenGameArt) into the Ant Scribble cartoon and renders its animations.

blender -b ant.blend -P ant.py -- <clip> <who> <output folder> [size] [only this frame]

Every frame is saved three times: flat colors, light and normals. pencil.py draws the strokes from those.
"""
import math
import os
import sys

import bpy
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:]
CLIP, WHO, OUT = argv[0], argv[1], argv[2]
SIZE = int(argv[3]) if len(argv) > 3 else 512
ONLY = int(argv[4]) if len(argv) > 4 else None
os.makedirs(OUT, exist_ok=True)

scene = bpy.context.scene
ant, rig = bpy.data.objects['Ant'], bpy.data.objects['Armature']
for extra in [o for o in bpy.data.objects if o.type in ('CAMERA', 'LIGHT')]:
    bpy.data.objects.remove(extra)

# ---------- the cartoon: thick legs, round belly, no jaws ----------
groups = {g.index: g.name for g in ant.vertex_groups}
HEAD, NECK, BODY, BELLY = 'Bone.031', 'Bone.001', 'Bone', 'Bone.002'
ANTENNA = [['Bone.032', 'Bone.034', 'Bone.036'], ['Bone.033', 'Bone.035', 'Bone.037']]
LEGS = {  # left then right, from front to back
    'front': [[f'Bone.{n:03}' for n in range(7, 11)], [f'Bone.{n:03}' for n in range(19, 23)]],
    'middle': [[f'Bone.{n:03}' for n in range(11, 15)], [f'Bone.{n:03}' for n in range(27, 31)]],
    'back': [[f'Bone.{n:03}' for n in range(15, 19)], [f'Bone.{n:03}' for n in range(23, 27)]],
}
LIMBS = {b for pair in LEGS.values() for chain in pair for b in chain}
FEELERS = {b for chain in ANTENNA for b in chain}
JAWS = {'Bone.003', 'Bone.004', 'Bone.005', 'Bone.006'}
mesh = ant.data
neck = Vector((0, 0.17, 0.18))
normals = [v.normal.copy() for v in mesh.vertices]
original = [v.co.copy() for v in mesh.vertices]
for v, normal in zip(mesh.vertices, normals):
    weights = sorted(((g.weight, groups[g.group]) for g in v.groups), reverse=True)
    name = weights[0][1] if weights else BODY
    if name in LIMBS:
        v.co += normal * 0.021
    elif name in FEELERS:
        v.co += normal * 0.011
    elif name in JAWS:
        v.co = v.co.lerp(neck + Vector((0, 0.06, -0.01)), 0.75)
    elif name == BELLY:
        center = Vector((0, -0.34, 0.05))
        v.co = center + Vector(((v.co - center).x * 1.34, (v.co - center).y * 1.16, (v.co - center).z * 1.34))
smooth = ant.modifiers.new('smooth', 'SUBSURF')
smooth.levels = smooth.render_levels = 2
for face in mesh.polygons:
    face.use_smooth = True

# ---------- flat colors, one per material ----------
INK, WHITE, BLACK = (0.17, 0.17, 0.20), (1, 1, 1), (0.05, 0.05, 0.07)
YELLOW, PINK, BLUE, WOOD, RED = (1, 0.76, 0.03), (1, 0.55, 0.62), (0.16, 0.36, 0.86), (0.96, 0.82, 0.6), (0.9, 0.24, 0.2)
materials = {}


def paint(color):
    if color not in materials:
        m = bpy.data.materials.new(str(color))
        m.use_nodes = True
        m['flat'] = color
        materials[color] = m
    return materials[color]


def dress(obj, color):
    obj.data.materials.clear()
    obj.data.materials.append(paint(color))
    if hasattr(obj.data, 'polygons'):
        for f in obj.data.polygons:
            f.use_smooth = True
    return obj


dress(ant, INK)


def ball(radius, color, at, stretch=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=radius)
    o = bpy.context.object
    o.scale = stretch
    bpy.ops.object.transform_apply(scale=True)
    o['at'] = at
    return dress(o, color)


def stick(points, radius, color):
    curve = bpy.data.curves.new('stick', 'CURVE')
    curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.use_fill_caps = '3D', radius, 5, True
    line = curve.splines.new('NURBS')
    line.points.add(len(points) - 1)
    line.order_u, line.use_endpoint_u = 3, True
    for p, xyz in zip(line.points, points):
        p.co = (*xyz, 1)
    o = bpy.data.objects.new('stick', curve)
    scene.collection.objects.link(o)
    return dress(o, color)


def cone(r1, r2, depth, color, z, sides=6):
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=r1, radius2=r2, depth=depth, location=(0, 0, z))
    bpy.ops.object.transform_apply(location=True)
    o = dress(bpy.context.object, color)
    for f in o.data.polygons:
        f.use_smooth = False
    return o


def make_pencil(length=0.54):
    parts = [
        cone(0.0, 0.012, 0.03, BLACK, 0.015), cone(0.012, 0.04, 0.07, WOOD, 0.065),
        cone(0.04, 0.04, length - 0.16, YELLOW, 0.1 + (length - 0.16) / 2),
        cone(0.042, 0.042, 0.03, (0.7, 0.72, 0.76), length - 0.045, 20), cone(0.04, 0.036, 0.06, PINK, length, 20),
    ]
    return parts


# The face lives in head space: x to the side, y to the front, z up. The unit is the radius of the head.
HEAD_SCALE = 0.6
skull = ball(0.178, INK, (0, -0.01, 0.028), (1.04, 0.9, 0.97))
jowl = ball(0.128, INK, (0, 0.03, -0.062), (1.12, 0.92, 0.78))
face = {
    'eyes': [ball(0.082, WHITE, (s * 0.078, 0.112, 0.055), (0.95, 0.62, 1.16)) for s in (-1, 1)],
    'pupils': [ball(0.041, BLACK, (s * 0.066, 0.152, 0.05), (0.92, 0.4, 1.12)) for s in (-1, 1)],
    'shine': [ball(0.0145, WHITE, (s * 0.066 + 0.013, 0.168, 0.071), (1, 0.4, 1)) for s in (-1, 1)],
}
lids = [ball(0.09, INK, (s * 0.078, 0.116, 0.055), (0.95, 0.66, 1.16)) for s in (-1, 1)]

props = {}
if WHO == 'teacher':
    props['glasses'] = True
if WHO == 'engineer':
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=0.135)
    cap = bpy.context.object
    for v in cap.data.vertices:
        v.co.z = max(v.co.z, 0) * 0.85
    brim = ball(0.17, YELLOW, (0, 0, 0), (1, 1.12, 0.08))
    ridge = stick([(0, -0.12, 0.03), (0, -0.06, 0.12), (0, 0.06, 0.12), (0, 0.13, 0.03)], 0.014, YELLOW)
    props['hat'] = [dress(cap, YELLOW), brim, ridge]
if WHO == 'literary':
    beret = ball(0.145, PINK, (0, 0, 0), (1.05, 1, 0.36))
    tip = stick([(0, 0, 0.04), (0.01, 0, 0.085)], 0.009, PINK)
    props['hat'] = [beret, tip]
if WHO == 'organizer':
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=0.128)
    cap = bpy.context.object
    for v in cap.data.vertices:
        v.co.z = max(v.co.z, 0) * 0.82
    visor = ball(0.1, BLUE, (0, 0.13, 0.008), (1.05, 1.1, 0.09))
    props['hat'] = [dress(cap, BLUE), visor]
pencil = make_pencil() if WHO != 'organizer' else []
glasses = []
if props.get('glasses'):
    for s in (-1, 1):
        ring = [(s * 0.084 + 0.09 * math.cos(a), 0.168 - 0.02 * abs(math.cos(a)), 0.055 + 0.104 * math.sin(a)) for a in [i * math.tau / 16 for i in range(17)]]
        glasses.append(stick(ring, 0.0085, BLUE))

# ---------- posing by directions ----------
if rig.animation_data:
    rig.animation_data_clear()
pose = rig.pose.bones
REST = {b.name: b.bone.matrix_local.copy() for b in pose}
LENGTH = {b.name: b.bone.length for b in pose}


def reset():
    for b in pose:
        b.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()


def aim(name, start, direction, scale=1.0, roll=None):
    """Put a bone at `start`, pointing along `direction` (armature space). Returns where it ends."""
    d = Vector(direction).normalized()
    rest = REST[name].to_3x3()
    turn = rest.col[1].normalized().rotation_difference(d).to_matrix()
    matrix = (turn @ rest).to_4x4()
    if roll:
        matrix = Matrix.Rotation(roll, 4, d) @ matrix
    matrix = Matrix.Translation(Vector(start)) @ matrix @ Matrix.Scale(scale, 4)
    pose[name].matrix = matrix
    bpy.context.view_layer.update()
    return Vector(start) + d * LENGTH[name] * scale


def chain(names, start, directions, scale=1.0):
    p = Vector(start)
    for name, d in zip(names, directions):
        p = aim(name, p, d, scale)
    return p


def lerp(a, b, t):
    return a + (b - a) * t


def ease(t):
    return t * t * (3 - 2 * t)


def ring(t, turns=1, phase=0.0):
    return math.sin(math.tau * (t * turns + phase))


# Everything upright is described here; each clip only changes a few of these numbers.
def standing(t):
    p = dict(
        bob=0.012 * ring(t, 2), lean=0.0, turn=0.0, head_tilt=0.05 * ring(t, 1), head_nod=0.0, head_turn=0.0,
        look=(0.0, 0.0), blink=0.0, squash=1.0, smile=1.0, brow=0.0,
        right=[(0.75, 0.25, -0.55), (0.35, 0.65, 0.65), (0.05, 0.35, 0.9)],
        left=[(-0.75, 0.2, -0.65), (-0.25, 0.35, -0.8), (0.35, 0.5, -0.5)],
        mid=0.0, feel=0.10 * ring(t, 2, 0.1), pencil=0.0, step=0.0, hop=0.0,
    )
    if 0.42 < t < 0.5:
        p['blink'] = math.sin((t - 0.42) / 0.08 * math.pi)
    return p


def clip_idle(t):
    return standing(t)


def clip_wave(t):
    p = standing(t)
    w = ring(t, 3)
    p.update(left=[(-0.85, 0.15, 0.25), (-0.45 + 0.25 * w, 0.2, 0.9), (-0.2 + 0.5 * w, 0.15, 0.9)], head_tilt=-0.13 + 0.05 * w, smile=1.3)
    return p


def clip_think(t):
    p = standing(t)
    s = ring(t, 1)
    p.update(
        left=[(-0.6, 0.35, -0.6), (0.2, 0.75, 0.55), (0.55, 0.1, 0.65)], head_tilt=0.2 + 0.04 * s, head_nod=-0.12,
        look=(0.55 * ring(t, 1, 0.05), 0.75), smile=0.25, brow=0.5, feel=0.22 * ring(t, 4), pencil=0.12 * ring(t, 4),
    )
    return p


def clip_cheer(t):
    p = standing(t)
    h = abs(ring(t, 1))
    p.update(
        hop=0.13 * h, squash=1 + 0.10 * (h - 0.4), smile=1.7, head_nod=-0.12,
        right=[(0.7, 0.1, 0.55), (0.4, 0.1, 0.9), (0.15, 0.1, 1)], left=[(-0.7, 0.1, 0.55), (-0.4, 0.1, 0.9), (-0.15, 0.1, 1)],
        feel=0.3 * ring(t, 2), blink=0.0, mid=0.5 * h,
    )
    return p


def clip_write(t):
    p = standing(t)
    a, b = ring(t, 2), ring(t, 4, 0.2)
    p.update(
        right=[(0.55, 0.6, -0.5), (0.05 + 0.10 * a, 0.85, -0.25 + 0.08 * b), (-0.15 + 0.12 * a, 0.7, -0.45)],
        head_nod=0.24, head_tilt=0.10 + 0.04 * a, look=(0.45 + 0.2 * a, -0.75), smile=0.7, pencil=-0.75 + 0.12 * a, lean=0.10,
    )
    return p


def clip_oops(t):
    p = standing(t)
    p.update(
        head_tilt=-0.2, head_nod=0.12, look=(0.0, -0.25), smile=-0.5, brow=1.0, feel=-0.4 + 0.05 * ring(t, 1),
        right=[(0.8, 0.25, -0.35), (0.65, 0.35, 0.35), (0.85, 0.15, 0.1)], left=[(-0.8, 0.25, -0.35), (-0.65, 0.35, 0.35), (-0.85, 0.15, 0.1)],
        bob=0.006 * ring(t, 1),
    )
    return p


def clip_walk(t):
    p = standing(t)
    s = ring(t, 1)
    p.update(
        turn=1.0, step=t, bob=0.02 * ring(t, 2, 0.1), lean=0.12, head_tilt=0.0, feel=0.2 * ring(t, 2),
        right=[(0.55, 0.45 * s, -0.8), (0.2, 0.35 + 0.5 * s, -0.6), (0.0, 0.7, -0.2)],
        left=[(-0.55, -0.45 * s, -0.8), (-0.2, 0.35 - 0.5 * s, -0.6), (0.0, 0.7, -0.2)],
    )
    return p


def clip_carry(t):
    p = clip_walk(t)
    up = [(0.8, -0.1, 0.5), (0.35, -0.15, 1), (-0.1, -0.1, 1)]
    p.update(right=up, left=[(-x, y, z) for x, y, z in up], lean=0.0, head_nod=-0.05, pencil=9.0)
    return p


def clip_portrait(t):
    p = standing(t)
    p.update(head_tilt=0.09, smile=1.5, look=(0.0, 0.1), feel=0.0, bob=0.0, bite=True, right=[(0.75, 0.2, -0.65), (0.25, 0.35, -0.8), (-0.35, 0.5, -0.5)])
    return p


def clip_look(t):
    # not a movie: 5 x 3 poses, one for each place the cursor can be
    n = round(t * 15)
    x, y = (n % 5 - 2) / 2, 1 - n // 5
    p = standing(0)
    p.update(look=(-x * 0.9, y * 0.8), head_turn=x * 0.30, head_nod=-y * 0.16, bob=0.0, feel=0.1 * x)
    return p


CLIPS = {'look': (clip_look, 15), 'portrait': (clip_portrait, 1), 'idle': (clip_idle, 36), 'wave': (clip_wave, 30), 'think': (clip_think, 36), 'cheer': (clip_cheer, 20),
         'write': (clip_write, 24), 'oops': (clip_oops, 30), 'walk': (clip_walk, 16), 'carry': (clip_carry, 16)}

mouth = {'curve': None}
brows = []


def put(obj, matrix):
    obj.matrix_world = matrix


def apply(p):
    global brows
    reset()
    lift = p['bob'] + p['hop']
    hips = Vector((0, 0.0, 0.31 + lift))
    spine = Vector((0, 0.10 + p['lean'], 1)).normalized()
    size = 1.0
    chest = aim(BODY, hips, spine, size)
    aim(BELLY, hips + Vector((0, 0.01, 0.01)), (0, -0.86, -0.42 + 0.06 * math.sin(p['bob'] * 90)), 1.0 * p['squash'])
    # head: always faces the front; the neck only carries it
    base = chest + spine * 0.02
    aim(NECK, chest - spine * 0.02, spine, 1.0)
    face_turn = Matrix.Rotation(p['head_turn'], 4, 'Z') @ Matrix.Rotation(p['head_tilt'], 4, 'Y') @ Matrix.Rotation(-p['head_nod'], 4, 'X')
    front = face_turn @ Vector((0, 1, 0))
    up = face_turn @ Vector((0, 0, 1))
    center = base + Vector((0, 0.0, 0.0)) + up * 0.15
    aim(HEAD, center - front * 0.10, front, HEAD_SCALE)
    world = Matrix.Translation(center) @ face_turn
    for part in (skull, jowl):
        put(part, world @ Matrix.Translation(part['at']))
    for i, pair in enumerate(ANTENNA):
        s = 1 if i == 0 else -1
        root = world @ Vector((s * 0.06, 0.0, 0.175))
        wag = p['feel'] * (1 if i == 0 else -0.8)
        dirs = [Vector((s * 0.22, 0.05, 1)), Vector((s * 0.42 + wag, 0.2, 0.85)), Vector((s * 0.8 + wag * 1.6, 0.45, 0.25))]
        q = root
        for name, d in zip(pair, dirs):
            q = aim(name, q, (face_turn @ d), 1.05)
    # arms
    shoulders = hips.lerp(chest, 0.72)
    hands = []
    for s, key, names in ((1, 'right', LEGS['front'][1]), (-1, 'left', LEGS['front'][0])):
        start = shoulders + Vector((s * 0.045, 0.03, 0))
        d = p[key]
        end = chain(names[:3], start, d, 0.74)
        aim(names[3], end, d[2], 0.45)
        hands.append(end)
    # second pair of arms, resting on the belly
    for s, names in ((1, LEGS['middle'][1]), (-1, LEGS['middle'][0])):
        start = hips.lerp(chest, 0.35) + Vector((s * 0.04, 0.02, 0))
        m = p['mid']
        chain(names, start, [(s * 0.8, 0.25, -0.35 + m), (s * 0.15, 0.6, -0.55 + m), (-s * 0.5, 0.55, -0.1 + m), (-s * 0.6, 0.4, 0.1)], 0.58)
    # legs
    for s, names in ((1, LEGS['back'][1]), (-1, LEGS['back'][0])):
        start = hips + Vector((s * 0.045, 0.0, 0))
        if p['step']:
            c = math.tau * (p['step'] + (0.5 if s < 0 else 0))
            swing, knee = 0.62 * math.sin(c), max(0.0, math.cos(c)) * 0.75
            chain(names, start, [(s * 0.2, swing + 0.2, -0.9), (s * 0.05, swing - 0.35 - knee, -0.9 + knee * 0.4), (0, swing - 0.2 - knee, -1 + knee * 0.5), (0, 1, -0.12)], 0.62)
        else:
            bend = 1 - min(p['hop'] * 4, 1) * 0.8
            chain(names, start, [(s * 0.55, 0.28 * bend, -0.72), (s * 0.12, -0.24 * bend, -0.95), (0, -0.05, -1), (s * 0.45, 0.9, -0.1)], 0.62)
    # face
    lx, ly = p['look']
    for i, s in enumerate((-1, 1)):
        put(face['eyes'][i], world @ Matrix.Translation(face['eyes'][i]['at']))
        x, y, z = face['pupils'][i]['at']
        put(face['pupils'][i], world @ Matrix.Translation((x + lx * 0.026, y - abs(lx) * 0.006 - abs(ly) * 0.008, z + ly * 0.036)))
        x, y, z = face['shine'][i]['at']
        put(face['shine'][i], world @ Matrix.Translation((x + lx * 0.026, y - abs(lx) * 0.006 - abs(ly) * 0.012, z + ly * 0.036)))
        # eyelid: slides down from above the eye
        x, y, z = lids[i]['at']
        closed = p['blink']
        put(lids[i], world @ Matrix.Translation((x, y - 0.03 + 0.045 * closed, z + 0.075 * (1 - closed))) @ Matrix.Scale(0.6 + 0.42 * closed, 4))
        lids[i].hide_render = closed < 0.05
    for old in brows + ([mouth['curve']] if mouth['curve'] else []):
        bpy.data.objects.remove(old)
    k = p['smile']
    width = 0.052 + 0.012 * max(k, 0)
    pts = [(x * width, 0.150 - 0.022 * abs(x) ** 2, -0.082 - 0.030 * k * (1 - x * x) + 0.012 * k) for x in (-1, -0.6, -0.2, 0.2, 0.6, 1)]
    mouth['curve'] = stick(pts, 0.0095, WHITE)
    put(mouth['curve'], world)
    brows = []
    if p['brow']:
        for s in (-1, 1):
            tilt = 0.03 * p['brow']
            b = stick([(s * 0.03, 0.142, 0.175 + tilt), (s * 0.075, 0.135, 0.19 + tilt * 0.3), (s * 0.125, 0.105, 0.172 - tilt)], 0.010, INK)
            put(b, world)
            brows.append(b)
    for g in glasses:
        put(g, world)
    for h in props.get('hat', []):
        offset = Matrix.Translation(h.get('at', (0, 0, 0)))
        seat = Matrix.Translation((0, -0.02, 0.105)) if WHO != 'literary' else Matrix.Translation((0.03, -0.02, 0.175)) @ Matrix.Rotation(0.22, 4, 'Y')
        put(h, world @ seat @ offset @ Matrix.Scale(1.36, 4))
    for part in pencil:
        part.hide_render = p['pencil'] > 8
        if p.get('bite'):
            put(part, world @ Matrix.Translation((-0.285, 0.172, -0.118)) @ Matrix.Rotation(math.pi / 2 - 0.07, 4, 'Y') @ Matrix.Scale(1.06, 4))
            continue
        grip = hands[0]
        put(part, Matrix.Translation(grip) @ Matrix.Rotation(0.42, 4, 'Y') @ Matrix.Rotation(-0.25 - (p['pencil'] if p['pencil'] < 8 else 0), 4, 'X') @ Matrix.Translation((0, 0.012, -0.20 if p['pencil'] > -0.4 else -0.09)))
    rig.rotation_euler = (0, 0, 0)
    return p


# ---------- camera, light and the three renders ----------
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 1
scene.render.film_transparent = True
scene.render.resolution_x = scene.render.resolution_y = SIZE
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Raw'
world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
background = world.node_tree.nodes['Background']
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
sun.data.angle = 0.02
scene.collection.objects.link(sun)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
scene.collection.objects.link(cam)
scene.camera = cam
cam.data.type = 'PERSP'
cam.data.lens = 70


def nodes(material, mode):
    tree = material.node_tree
    tree.nodes.clear()
    out = tree.nodes.new('ShaderNodeOutputMaterial')
    if mode == 'light':
        shader = tree.nodes.new('ShaderNodeBsdfDiffuse')
        shader.inputs[0].default_value = (1, 1, 1, 1)
    else:
        shader = tree.nodes.new('ShaderNodeEmission')
        if mode == 'flat':
            shader.inputs[0].default_value = (*material['flat'], 1)
        else:
            geometry = tree.nodes.new('ShaderNodeNewGeometry')
            turn = tree.nodes.new('ShaderNodeVectorTransform')
            turn.vector_type, turn.convert_from, turn.convert_to = 'NORMAL', 'WORLD', 'CAMERA'
            half = tree.nodes.new('ShaderNodeVectorMath')
            half.operation = 'MULTIPLY_ADD'
            half.inputs[1].default_value = (0.5, 0.5, 0.5)
            half.inputs[2].default_value = (0.5, 0.5, 0.5)
            tree.links.new(geometry.outputs['Normal'], turn.inputs[0])
            tree.links.new(turn.outputs[0], half.inputs[0])
            tree.links.new(half.outputs[0], shader.inputs[0])
    tree.links.new(shader.outputs[0], out.inputs[0])


def shoot(turn):
    target = Vector((0, 0.03, 0.60))
    angle = {0.0: 0.42, 1.0: 1.35}[turn]
    if CLIP == 'portrait':
        target, angle = Vector((0.0, 0.05, 0.90)), 0.16
        eye = target + Vector((math.sin(angle) * 1.6, math.cos(angle) * 1.6, 0.02))
    else:
        eye = target + Vector((math.sin(angle) * 3.65, math.cos(angle) * 3.65, 0.42))
    cam.location = eye
    cam.rotation_euler = (target - eye).to_track_quat('-Z', 'Y').to_euler()
    sun.rotation_euler = (Vector((0.35, -0.55, -0.9)) if turn == 0 else Vector((-0.35, -0.75, -0.9))).to_track_quat('-Z', 'Y').to_euler()


if CLIP == 'march':
    for o in [skull, jowl, *lids, *glasses, *pencil, *props.get('hat', []), *(x for g in face.values() for x in g)] if props.get('hat') is None or WHO == 'mascot' else []:
        o.hide_render = True
    walk = bpy.data.actions['walk']
    for curve in [c for c in walk.fcurves if c.data_path.endswith('scale')]:
        walk.fcurves.remove(curve)
    rig.animation_data_create().action = walk
    if walk.slots:
        rig.animation_data.action_slot = walk.slots[0]
    # from above the ant as it came is better: the thick cartoon legs melt into the belly
    for v, co, normal in zip(mesh.vertices, original, normals):
        v.co = co + normal * 0.004
    CLIPS['march'] = (None, 9)
action, frames = CLIPS[CLIP]
for i in range(frames):
    if ONLY is not None and i != ONLY:
        continue
    if CLIP == 'march':
        scene.frame_set(1 + i)
        pose[HEAD].scale = (1.35, 1.25, 1.3)
        target = Vector((0, 0.0, 0.1))
        cam.data.type, cam.data.ortho_scale = 'ORTHO', 1.25
        cam.location, cam.rotation_euler = target + Vector((0, 0, 4)), (0, 0, 0)
        sun.rotation_euler = Vector((0.4, -0.3, -0.9)).to_track_quat('-Z', 'Y').to_euler()
    else:
        p = apply(action(i / frames))
        shoot(p['turn'])
    for mode, samples in (('flat', 8), ('light', 10), ('normal', 4)):
        for m in materials.values():
            nodes(m, mode)
        sun.data.energy = 2.6 if mode == 'light' else 0
        background.inputs[1].default_value = 0.35 if mode == 'light' else 0
        background.inputs[0].default_value = (1, 1, 1, 1)
        scene.cycles.samples = samples
        scene.render.filepath = os.path.join(OUT, f'{i:03}-{mode}.png')
        bpy.ops.render.render(write_still=True)
print('DONE', CLIP, WHO, frames)

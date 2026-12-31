"""Bakes walking, standing and talking loops for the visitors outside, from the same from Microsoft Rocketbox avatars (MIT) as skinned meshes plus short
skeletal pose loops, so thousands can be instanced and animated on the graphics card."""
import bpy, glob, json, math
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image

R = '/home/claude/assets-src/crowd/Assets'
OUT = '/home/claude/stadix/public/crowd'
AVATARS = [f'Adults/{s}_Adult_{n}' for s, n in (
    ('Female', '01'), ('Male', '02'), ('Female', '03'), ('Male', '04'), ('Female', '05'), ('Male', '05'),
    ('Female', '07'), ('Male', '07'), ('Female', '09'), ('Male', '09'), ('Female', '11'), ('Male', '11'),
    ('Female', '13'), ('Male', '14'), ('Female', '15'), ('Male', '16'), ('Female', '16'), ('Male', '18'),
    ('Female', '17'), ('Male', '20'))] + [f'Children/{n}' for n in (
    'Female_Child_01', 'Male_Child_01', 'Female_Child_02', 'Male_Child_02')]
FRAMES = 24
NEAR_TRIS, MID_TRIS = 5200, 1100
ANIM = R + '/Animations/all_animations_max_motextr_static/%s.max.fbx'
BONES = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [
    f'{s} {b}' for s in 'LR' for b in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot')]
suffix = lambda name: name.split(' ', 1)[1] if ' ' in name else name
LOWER = ('Pelvis', 'Thigh', 'Calf', 'Foot', 'Toe')
FACE = ('Eye', 'Mouth', 'Lip', 'Jaw', 'Cheek', 'Nose', 'Tongue')

def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def sample(name, step, pick):
    """World rotations of the source skeleton over one stretch of a motion clip."""
    fresh()
    bpy.ops.import_scene.fbx(filepath=ANIM % name)
    src = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    f0, f1 = (int(v) for v in src.animation_data.action.frame_range)
    W = src.matrix_world
    frames = []
    for f in range(f0, f1 + 1):
        bpy.context.scene.frame_set(f)
        rots = {suffix(b.name): (W @ b.matrix).to_quaternion() for b in src.pose.bones if ' ' in b.name}
        hands = [(W @ src.pose.bones['Bip01 %s Hand' % s].matrix).translation.copy() for s in 'LR']
        frames.append((rots, (W @ src.pose.bones['Bip01 Pelvis'].matrix).translation.z, hands))
    rest = (W @ src.data.bones['Bip01 Pelvis'].matrix_local).translation.z
    span = step * FRAMES
    if pick == 'busy':
        def score(i):
            part = frames[i:i + span]
            move = sum((a[2][0] - b[2][0]).length + (a[2][1] - b[2][1]).length for a, b in zip(part, part[1:]))
            return move + 1.5 * sum(x[2][0].z + x[2][1].z for x in part) / len(part)
        start = max(range(0, max(1, len(frames) - span), 5), key=score)
    else:
        start = min(20, max(0, len(frames) - span))
    last = len(frames) - 1
    return [(frames[min(last, start + k * step)][0], frames[min(last, start + k * step)][1] / rest) for k in range(FRAMES)]

def load(avatar, name):
    fresh()
    bpy.ops.import_scene.fbx(filepath=f'{R}/Avatars/{avatar}/Export/{name}.fbx')
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    mesh = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
    arm.animation_data_clear()
    if mesh.data.shape_keys:
        mesh.shape_key_clear()
    return arm, mesh


ANIM = R + '/Animations/walk/%s.max.fbx'

def rotations(name):
    """World rotations and pelvis height for every frame of a clip."""
    fresh()
    bpy.ops.import_scene.fbx(filepath=ANIM % name)
    src = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    fps = bpy.context.scene.render.fps
    f0, f1 = (int(v) for v in src.animation_data.action.frame_range)
    W = src.matrix_world
    rest = (W @ src.data.bones['Bip01 Pelvis'].matrix_local).translation.z
    frames = []
    for f in range(f0, f1 + 1):
        bpy.context.scene.frame_set(f)
        rots = {suffix(b.name): (W @ b.matrix).to_quaternion() for b in src.pose.bones if ' ' in b.name}
        frames.append((rots, (W @ src.pose.bones['Bip01 Pelvis'].matrix).translation.z / rest))
    return frames, fps

def cycle(name):
    """These walk clips are exactly one stride: the last frame repeats the first."""
    frames, fps = rotations(name)
    period = len(frames) - 1
    return [frames[round(k * period / FRAMES) % period] for k in range(FRAMES)], period / fps

def stretch(name, step):
    frames, fps = rotations(name)
    start = min(10, max(0, len(frames) - step * FRAMES))
    return [frames[min(len(frames) - 1, start + k * step)] for k in range(FRAMES)]

SOURCES = {}
for g in 'mf':
    walk, seconds = cycle(g + '_walk_neutral_01')
    SOURCES[g] = ([walk, stretch(g + '_idle_look_around_01', 6), stretch(g + '_gestic_talk_neutral_01', 4)], seconds)

meta = {'frames': FRAMES, 'clips': ['walk', 'idle', 'talk'], 'bones': len(BONES), 'people': []}
out = bytearray()
for number, avatar in enumerate(AVATARS):
    name = avatar.split('/')[1]
    arm, mesh = load(avatar, name)
    clips, seconds = SOURCES['f' if 'Female' in name else 'm']
    W = arm.matrix_world.copy()
    C = Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))) @ W
    Ci = C.inverted()
    Wq, Winv = W.to_quaternion(), W.inverted()
    bones = sorted(arm.data.bones, key=lambda b: len(b.parent_recursive))
    by_key = {suffix(b.name): b for b in arm.data.bones}
    rest_pelvis = (W @ by_key['Pelvis'].matrix_local).translation
    matrices = np.zeros((len(clips) * FRAMES, len(BONES), 12), np.float16)
    for c, clip in enumerate(clips):
        for f in range(FRAMES):
            rots, lift = clip[f]
            pose = {}
            for b in bones:
                key = suffix(b.name)
                parent = b.parent
                base = pose[parent.name] @ parent.matrix_local.inverted() @ b.matrix_local if parent else b.matrix_local.copy()
                want = base.to_quaternion()
                if key in rots and not any(k in key for k in FACE):
                    want = Wq.inverted() @ rots[key]
                q = base.to_quaternion().inverted() @ want
                loc = Vector((0, 0, 0))
                if key == 'Pelvis':
                    spot = Vector((0, 0, rest_pelvis.z * min(1.04, max(0.92, lift))))
                    loc = base.inverted() @ (Winv @ spot)
                pose[b.name] = base @ Matrix.Translation(loc) @ q.to_matrix().to_4x4()
            for j, key in enumerate(BONES):
                b = by_key[key]
                m = C @ pose[b.name] @ b.matrix_local.inverted() @ Ci
                matrices[c * FRAMES + f, j] = [m[r][k] for r in range(3) for k in range(4)]
    meta['people'].append({'anim': len(out), 'stride': round(seconds, 3)})
    out.extend(matrices.tobytes())
    print(number, name, flush=True)

open(f'{OUT}/walk.bin', 'wb').write(bytes(out))
json.dump(meta, open(f'{OUT}/walk.json', 'w'), separators=(',', ':'))
print('bytes', len(out))

"""Bakes spectators from Microsoft Rocketbox avatars (MIT) as skinned meshes plus short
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

sit = sample('m_sit_chair_idle_neutral_01', 5, 'calm')
sit2 = sample('m_sit_chair_idle_relaxed_01', 6, 'calm')
look = sample('m_sit_chair_idle_look_around', 6, 'busy')
talk = sample('m_gestic_talk_relaxed_01', 4, 'busy')
chat = sample('m_gestic_talk_excited_01', 3, 'busy')
clap = sample('m_claphands_01', 2, 'busy')
wave = sample('m_wave_01', 3, 'busy')
cheer = sample('m_cheer_01', 3, 'busy')

# name, legs from, upper body from, seated, arms
CLIPS = [('sit', sit, sit2, True, None), ('look', sit, look, True, None), ('sitclap', sit, clap, True, None),
         ('talk', sit, talk, True, None), ('clap', None, clap, False, None), ('wave', None, wave, False, None),
         ('cheer', None, cheer, False, None), ('pump', None, chat, False, 'pump'),
         ('scarf', None, sit, False, 'scarf'), ('chat', None, chat, False, None)]

manifest = {'frames': FRAMES, 'clips': [c[0] for c in CLIPS], 'bones': len(BONES), 'people': []}
blob = bytearray()

def put(array):
    while len(blob) % 4:
        blob.append(0)
    at = len(blob)
    blob.extend(array.tobytes())
    return at

def load(avatar, name):
    fresh()
    bpy.ops.import_scene.fbx(filepath=f'{R}/Avatars/{avatar}/Export/{name}.fbx')
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    mesh = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.vertices))
    arm.animation_data_clear()
    if mesh.data.shape_keys:
        mesh.shape_key_clear()
    return arm, mesh

for number, avatar in enumerate(AVATARS):
    name = avatar.split('/')[1]
    sheet = Image.new('RGBA', (1280, 512), (0, 0, 0, 0))
    for part, x, w in (('body', 0, 512), ('head', 512, 512), ('opacity', 1024, 256)):
        files = glob.glob(f'{R}/Avatars/{avatar}/Textures/*_{part}_color.tga')
        if files:
            image = Image.open(files[0]).convert('RGBA').resize((w, 512), Image.LANCZOS)
            sheet.paste(image, (x, 0))
    sheet.save(f'{OUT}/t{number}.webp', quality=84, method=4)
    person = {'name': name, 'child': 'Child' in name, 'female': 'Female' in name, 'lods': []}

    for tris in (NEAR_TRIS, MID_TRIS):
        arm, mesh = load(avatar, name)
        bpy.context.view_layer.objects.active = mesh
        mesh.data.calc_loop_triangles()
        mod = mesh.modifiers.new('d', 'DECIMATE')
        mod.ratio = min(1.0, tris / len(mesh.data.loop_triangles))
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_move_to_index(modifier='d', index=0)
        bpy.ops.object.modifier_apply(modifier='d')
        me = mesh.data
        me.calc_loop_triangles()

        W = arm.matrix_world.copy()
        C = Matrix(((-1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))) @ W  # stadium space
        Ci = C.inverted()
        into = C @ W.inverted() @ mesh.matrix_world
        turn = into.to_3x3().inverted().transposed()

        # Every vertex group is folded into the nearest bone that is kept.
        def keeper(bone):
            while bone:
                key = suffix(bone.name)
                if key in BONES:
                    return BONES.index(key)
                bone = bone.parent
            return 0
        lookup = [keeper(arm.data.bones.get(g.name)) for g in mesh.vertex_groups]
        joints = np.zeros((len(me.vertices), 4), np.uint8)
        weights = np.zeros((len(me.vertices), 4), np.int16)
        shirt = np.zeros(len(me.vertices))
        torso = {BONES.index(b) for b in ('Spine', 'Spine1', 'Spine2', 'L Clavicle', 'R Clavicle', 'L UpperArm', 'R UpperArm')}
        for v in me.vertices:
            total = {}
            for g in v.groups:
                total[lookup[g.group]] = total.get(lookup[g.group], 0) + g.weight
            top = sorted(total.items(), key=lambda kv: -kv[1])[:4] or [(0, 1)]
            s = sum(w for _, w in top) or 1
            for k, (j, w) in enumerate(top):
                joints[v.index, k] = j
                weights[v.index, k] = round(w / s * 255)
            weights[v.index, 0] += 255 - int(weights[v.index].sum())
            shirt[v.index] = sum(w for j, w in top if j in torso) / s

        parts = [m.name.split('_')[-1] for m in me.materials]
        uvs = me.uv_layers.active.data
        corner = me.corner_normals
        keys, source, uv, cloth, normals, index = {}, [], [], [], [], []
        for t in me.loop_triangles:
            col = {'body': 0, 'head': 1}.get(parts[t.material_index], 2)
            x0, width = (0, 512), 0
            x0, width = ((0, 512), (512, 512), (1024, 256))[col]
            for li in t.loops:
                vi = me.loops[li].vertex_index
                u, v = uvs[li].uv
                if not 0 <= u <= 1: u %= 1.0
                if not 0 <= v <= 1: v %= 1.0
                key = (vi, col, round(u, 4), round(v, 4))
                if key not in keys:
                    keys[key] = len(source)
                    source.append(vi)
                    uv.append(((x0 + 1 + u * (width - 2)) / 1280, 0.002 + (1 - v) * 0.996))
                    cloth.append(int(round(shirt[vi] * 255)) if col == 0 else 0)
                    n = (turn @ Vector(corner[li].vector)).normalized()
                    normals.append((round(n.x * 127), round(n.y * 127), round(n.z * 127), 0))
                index.append(keys[key])
        position = np.array([into @ me.vertices[i].co for i in source], np.float32)
        source = np.array(source)
        lod = {
            'vertices': len(source), 'indexCount': len(index),
            'position': put(position), 'normal': put(np.array(normals, np.int8)), 'uv': put(np.array(uv, np.float32)),
            'cloth': put(np.array(cloth, np.uint8)), 'joints': put(joints[source]), 'weights': put(weights[source].astype(np.uint8)),
            'index': put(np.array(index, np.uint16)),
        }
        person['lods'].append(lod)
        if tris != NEAR_TRIS:
            print(number, name, [l['indexCount'] // 3 for l in person['lods']], flush=True)
            continue

        # ---- the skeletal loops, shared by both levels of detail ----
        Wq = W.to_quaternion()
        Winv = W.inverted()
        for pb in arm.pose.bones:
            pb.rotation_mode = 'QUATERNION'
        bones = sorted(arm.data.bones, key=lambda b: len(b.parent_recursive))
        kids = {suffix(b.name): b for b in arm.data.bones}
        by_key = {suffix(b.name): b for b in arm.data.bones}
        rest_pelvis = (W @ by_key['Pelvis'].matrix_local).translation
        matrices = np.zeros((len(CLIPS) * FRAMES, len(BONES), 12), np.float16)
        for c, (clip, legs, upper, seated, arms) in enumerate(CLIPS):
            for f in range(FRAMES):
                rots = dict(upper[f][0])
                lift = upper[f][1]
                if legs is not None:
                    for key, q in legs[f][0].items():
                        if any(k in key for k in LOWER):
                            rots[key] = q
                elif arms == 'scarf':
                    rots, lift = dict(wave[0][0]), wave[0][1]
                sway = math.sin(f / FRAMES * math.tau)
                aim = {}
                if arms == 'pump':
                    beat = math.sin(f / (FRAMES - 1) * math.tau * 2)
                    for side, s in (('L', 1), ('R', -1)):
                        aim[side + ' UpperArm'] = (Vector((0.75 * s, -0.25, 0.55 + 0.3 * beat)), side + ' Forearm')
                        aim[side + ' Forearm'] = (Vector((0.15 * s, -0.2 - 0.15 * (1 - beat), 1.0)), side + ' Hand')
                elif arms == 'scarf':
                    for side, s in (('L', 1), ('R', -1)):
                        aim[side + ' UpperArm'] = (Vector((0.5 * s + 0.12 * sway, -0.2, 0.85)), side + ' Forearm')
                        aim[side + ' Forearm'] = (Vector((0.02 * s + 0.12 * sway, -0.18, 1.0)), side + ' Hand')
                pose = {}
                for b in bones:
                    key = suffix(b.name)
                    parent = b.parent
                    base = pose[parent.name] @ parent.matrix_local.inverted() @ b.matrix_local if parent else b.matrix_local.copy()
                    want = base.to_quaternion()
                    if key in aim:
                        target, child = aim[key]
                        offset = b.matrix_local.inverted() @ kids[child].head_local
                        now = (base @ offset - base.translation).normalized()
                        want = now.rotation_difference((Wq.inverted() @ target).normalized()) @ want
                    elif key in rots and not any(k in key for k in FACE):
                        want = Wq.inverted() @ rots[key]
                    q = base.to_quaternion().inverted() @ want
                    loc = Vector((0, 0, 0))
                    if key == 'Pelvis':
                        adult = rest_pelvis.z > 0.83
                        spot = Vector((0, 0.03, 0.6 if adult else 0.58)) if seated else Vector((0, -0.27, rest_pelvis.z * min(1.0, max(0.9, lift))))
                        loc = base.inverted() @ (Winv @ spot)
                    pose[b.name] = base @ Matrix.Translation(loc) @ q.to_matrix().to_4x4()
                for j, key in enumerate(BONES):
                    b = by_key[key]
                    m = C @ pose[b.name] @ b.matrix_local.inverted() @ Ci
                    matrices[c * FRAMES + f, j] = [m[r][k] for r in range(3) for k in range(4)]
                if clip == 'scarf' and f == 0:
                    pts = [C @ pose[by_key[s + ' Hand'].name].translation for s in 'LR']
                    person['hands'] = [[round(v, 3) for v in p] for p in pts]
        person['anim'] = put(matrices)
    manifest['people'].append(person)

open(f'{OUT}/people.bin', 'wb').write(bytes(blob))
json.dump(manifest, open(f'{OUT}/people.json', 'w'), separators=(',', ':'))
print('bytes', len(blob))

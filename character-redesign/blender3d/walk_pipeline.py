"""Bukti mekanik jalur 3D: figur balok pengganti + armature + jalan prosedural kontralateral
-> render siklus jalan tampak sisi kanan (E) dengan Workbench (ringan, tanpa GPU).
Meniru kaidah gait Navagraha: ayunan kontralateral, bob 2 ketukan, kontak-passing jelas."""
import bpy, math, os
from mathutils import Vector

OUT = os.path.expanduser('~/workspace/game-mmorpg-turnbase/character-redesign/blender3d/test-walk')
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ---------- armature ----------
arm_data = bpy.data.armatures.new('Rig')
arm = bpy.data.objects.new('Rig', arm_data)
bpy.context.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
eb = arm_data.edit_bones
def bone(name, head, tail, parent=None):
    b = eb.new(name); b.head = head; b.tail = tail
    if parent: b.parent = eb[parent]
    return b
bone('hips', (0, 0, 0.98), (0, 0, 1.10))
bone('spine', (0, 0, 1.10), (0, 0, 1.30), 'hips')
bone('chest', (0, 0, 1.30), (0, 0, 1.50), 'spine')
bone('neck', (0, 0, 1.50), (0, 0, 1.58), 'chest')
bone('head', (0, 0, 1.58), (0, 0, 1.84), 'neck')
for s, sy in (('L', 1), ('R', -1)):
    bone(f'upperarm.{s}', (0, sy * 0.24, 1.50), (0, sy * 0.26, 1.22), 'chest')
    bone(f'forearm.{s}', (0, sy * 0.26, 1.22), (0, sy * 0.26, 0.97), f'upperarm.{s}')
    bone(f'hand.{s}', (0, sy * 0.26, 0.97), (0, sy * 0.26, 0.86), f'forearm.{s}')
    bone(f'thigh.{s}', (0, sy * 0.11, 0.98), (0, sy * 0.11, 0.54), 'hips')
    bone(f'shin.{s}', (0, sy * 0.11, 0.54), (0, sy * 0.11, 0.12), f'thigh.{s}')
    bone(f'foot.{s}', (0, sy * 0.11, 0.12), (0.15, sy * 0.11, 0.05), f'shin.{s}')
bpy.ops.object.mode_set(mode='OBJECT')

# ---------- figur balok per segmen (grup verteks = nama tulang, bobot penuh) ----------
MAT = {}
def mat(name, rgb):
    m = bpy.data.materials.new(name); m.diffuse_color = (*rgb, 1.0); MAT[name] = m; return m
SKIN = mat('skin', (0.85, 0.62, 0.45)); HAIR = mat('hair', (0.05, 0.05, 0.07))
VEST = mat('vest', (0.13, 0.12, 0.14)); CREAM = mat('cream', (0.88, 0.83, 0.72))
DARKLEG = mat('darkleg', (0.42, 0.38, 0.33)); SILVER = mat('silver', (0.75, 0.78, 0.82))
SCARF = mat('scarf', (0.62, 0.10, 0.10)); WRAP = mat('wrap', (0.40, 0.30, 0.20))

parts = []  # (tulang, pusat, ukuran, material)
parts.append(('head', (0, 0, 1.71), (0.16, 0.15, 0.26), HAIR))
parts.append(('neck', (0, 0, 1.54), (0.09, 0.09, 0.08), SKIN))
parts.append(('chest', (0, 0, 1.40), (0.24, 0.40, 0.22), VEST))
parts.append(('spine', (0, 0, 1.19), (0.22, 0.36, 0.18), VEST))
parts.append(('hips', (0, 0, 1.03), (0.22, 0.34, 0.14), DARKLEG))
parts.append(('chest', (0, 0, 1.52), (0.10, 0.46, 0.07), SCARF))  # lilitan syal
for s, sy in (('L', 1), ('R', -1)):
    arm_mat = CREAM
    parts.append((f'upperarm.{s}', (0, sy * 0.25, 1.36), (0.11, 0.11, 0.28), arm_mat))
    parts.append((f'forearm.{s}', (0, sy * 0.26, 1.095), (0.10, 0.10, 0.25), SILVER if s == 'R' else CREAM))
    parts.append((f'hand.{s}', (0, sy * 0.26, 0.915), (0.08, 0.08, 0.11), SKIN))
    leg_mat = DARKLEG if s == 'L' else CREAM   # kaki jauh (L) digelapkan — konvensi sheet 2D
    parts.append((f'thigh.{s}', (0, sy * 0.11, 0.76), (0.17, 0.19, 0.44), leg_mat))
    parts.append((f'shin.{s}', (0, sy * 0.11, 0.33), (0.12, 0.13, 0.42), WRAP))
    parts.append((f'foot.{s}', (0.045, sy * 0.11, 0.075), (0.24, 0.11, 0.07), WRAP))

objs = []
for bname, center, size, material in parts:
    bpy.ops.mesh.primitive_cube_add(location=center)
    o = bpy.context.object
    o.dimensions = size
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(material)
    vg = o.vertex_groups.new(name=bname)
    vg.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
    objs.append(o)
bpy.ops.object.select_all(action='DESELECT')
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.join()
hero = bpy.context.object; hero.name = 'HeroStandIn'
mod = hero.modifiers.new('Armature', 'ARMATURE'); mod.object = arm

# ---------- animasi jalan prosedural ----------
# Karakter menghadap +X (sisi lebar badan di X, bahu membentang di Y).
# Tulang tungkai/lengan menunjuk -Z; ayunan langkah = rotasi lokal Z (sumbu lateral dunia Y).
CYCLE = 24
scene.frame_start = 0; scene.frame_end = CYCLE - 1
D = math.radians
for b in arm.pose.bones:
    b.rotation_mode = 'XYZ'
for f in range(CYCLE):
    scene.frame_set(f)
    ph = 2 * math.pi * f / CYCLE
    pb = arm.pose.bones
    # pinggul: bob 2 ketukan
    pb['hips'].location = (0, 0, -0.028 * (0.5 - 0.5 * math.cos(2 * ph)) - 0.01)
    for s, off in (('L', 0.0), ('R', math.pi)):
        th = math.sin(ph + off)
        pb[f'thigh.{s}'].rotation_euler = (0, 0, D(36) * th)
        # lutut: menekuk terutama saat kaki mengayun maju (fase lewat)
        knee = max(0.0, -math.sin(ph + off - 0.9)) * 52 + max(0.0, math.sin(ph + off)) * 6
        pb[f'shin.{s}'].rotation_euler = (0, 0, D(knee))
        # lengan berlawanan dengan kaki sisi yang sama (kontralateral)
        pb[f'upperarm.{s}'].rotation_euler = (0, 0, -D(27) * th)
        pb[f'forearm.{s}'].rotation_euler = (0, 0, -D(12 + 8 * math.sin(ph + off)))
    for b in pb:
        b.keyframe_insert('rotation_euler', frame=f)
    pb['hips'].keyframe_insert('location', frame=f)

# ---------- kamera ortografik sisi KANAN karakter: posisi -Y, menghadap +Y, layar-kanan = +X ----------
cam_data = bpy.data.cameras.new('Cam'); cam_data.type = 'ORTHO'; cam_data.ortho_scale = 2.1
cam = bpy.data.objects.new('Cam', cam_data)
cam.location = (0, -4.2, 1.05); cam.rotation_euler = (D(90), 0, 0)
bpy.context.collection.objects.link(cam); scene.camera = cam
sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
sun.rotation_euler = (D(50), 0, D(30)); bpy.context.collection.objects.link(sun)

scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.render.film_transparent = True
scene.render.resolution_x = 420; scene.render.resolution_y = 570
scene.render.filepath = os.path.join(OUT, 'f_')
for f in range(CYCLE):
    scene.frame_set(f)
    scene.render.filepath = os.path.join(OUT, f'f_{f:02d}.png')
    bpy.ops.render.render(write_still=True)
print('RENDER SELESAI', CYCLE, 'frame ->', OUT)

"""Rig hero-h25.glb: armature proporsional + bobot otomatis + jalan prosedural kontralateral.
Karakter menghadap -Y; kiri karakter = +X. Simpan .blend, render 1 frame uji (frame 6 = kontak)."""
import bpy, math, os, sys

BASE = os.path.expanduser('~/workspace/game-mmorpg-turnbase/character-redesign/blender3d')
OUT = os.path.join(BASE, 'hero-walk')
os.makedirs(OUT, exist_ok=True)
TEST_ONLY = '--test' in sys.argv

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(BASE, 'hero-h25.glb'))
mesh = next(o for o in bpy.context.scene.objects if o.type == 'MESH')

# ---------- armature sesuai proporsi model (tinggi 1.0, kaki z=0) ----------
arm_data = bpy.data.armatures.new('HeroRig')
arm = bpy.data.objects.new('HeroRig', arm_data)
bpy.context.collection.objects.link(arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.mode_set(mode='EDIT')
eb = arm_data.edit_bones
def bone(name, head, tail, parent=None):
    b = eb.new(name); b.head = head; b.tail = tail
    if parent: b.parent = eb[parent]
    return b
bone('hips', (0, 0, 0.53), (0, 0, 0.60))
bone('spine', (0, 0, 0.60), (0, 0, 0.70), 'hips')
bone('chest', (0, 0, 0.70), (0, 0, 0.81), 'spine')
bone('neck', (0, 0, 0.81), (0, 0, 0.86), 'chest')
bone('head', (0, 0, 0.86), (0, 0, 1.03), 'neck')
for s, sx in (('L', 1), ('R', -1)):  # L = +X (kiri karakter), R = -X
    bone(f'upperarm.{s}', (sx * 0.115, 0, 0.795), (sx * 0.135, 0, 0.625), 'chest')
    bone(f'forearm.{s}', (sx * 0.135, 0, 0.625), (sx * 0.14, 0, 0.475), f'upperarm.{s}')
    bone(f'hand.{s}', (sx * 0.14, 0, 0.475), (sx * 0.14, 0, 0.40), f'forearm.{s}')
    bone(f'thigh.{s}', (sx * 0.055, 0, 0.53), (sx * 0.06, 0, 0.275), 'hips')
    bone(f'shin.{s}', (sx * 0.06, 0, 0.275), (sx * 0.06, 0, 0.065), f'thigh.{s}')
    bone(f'foot.{s}', (sx * 0.06, 0, 0.065), (sx * 0.06, -0.09, 0.03), f'shin.{s}')
bpy.ops.object.mode_set(mode='OBJECT')

# ---------- parent bobot otomatis ----------
bpy.ops.object.select_all(action='DESELECT')
mesh.select_set(True); arm.select_set(True)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
print('VGROUPS', {g.name: 0 for g in mesh.vertex_groups} and len(mesh.vertex_groups))

# ---------- animasi jalan (sama seperti bukti mekanik: ayunan lokal Z, kontralateral) ----------
CYCLE = 24
scene = bpy.context.scene
scene.frame_start = 0; scene.frame_end = CYCLE - 1
D = math.radians
for b in arm.pose.bones:
    b.rotation_mode = 'XYZ'
for f in range(CYCLE):
    scene.frame_set(f)
    ph = 2 * math.pi * f / CYCLE
    pb = arm.pose.bones
    pb['hips'].location = (0, 0, -0.016 * (0.5 - 0.5 * math.cos(2 * ph)) - 0.005)
    for s, off in (('L', 0.0), ('R', math.pi)):
        th = math.sin(ph + off)
        # karakter menghadap -Y: ayunan langkah = rotasi lokal X; maju (ke -Y) = sudut negatif
        pb[f'thigh.{s}'].rotation_euler = (D(-34) * th, 0, 0)
        knee = max(0.0, -math.sin(ph + off - 0.9)) * 50 + max(0.0, math.sin(ph + off)) * 6
        pb[f'shin.{s}'].rotation_euler = (D(knee), 0, 0)
        pb[f'upperarm.{s}'].rotation_euler = (D(25) * th, 0, 0)
        pb[f'forearm.{s}'].rotation_euler = (D(11 + 7 * math.sin(ph + off)), 0, 0)
    for b in pb:
        b.keyframe_insert('rotation_euler', frame=f)
    pb['hips'].keyframe_insert('location', frame=f)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BASE, 'hero-rigged.blend'))

# ---------- kamera sisi KANAN karakter (-X), layar-kanan = arah hadap (-Y) ----------
cam_data = bpy.data.cameras.new('Cam'); cam_data.type = 'ORTHO'; cam_data.ortho_scale = 1.18
cam = bpy.data.objects.new('Cam', cam_data)
cam.location = (-2.2, 0, 0.52); cam.rotation_euler = (D(90), 0, D(-90))
bpy.context.collection.objects.link(cam); scene.camera = cam
sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
sun.rotation_euler = (D(50), 0, D(30)); bpy.context.collection.objects.link(sun)
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'TEXTURE'
scene.render.film_transparent = True
scene.render.resolution_x = 420; scene.render.resolution_y = 570

if TEST_ONLY:
    scene.frame_set(6)
    scene.render.filepath = os.path.join(OUT, 'test-f06.png')
    bpy.ops.render.render(write_still=True)
    print('TEST RENDER SELESAI')
else:
    for f in range(CYCLE):
        scene.frame_set(f)
        scene.render.filepath = os.path.join(OUT, f'f_{f:02d}.png')
        bpy.ops.render.render(write_still=True)
    print('RENDER SIKLUS SELESAI')

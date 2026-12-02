"""Render frame kunci (0,6,12,18) siklus jalan hero dari arah kamera yang diminta.
Pemakaian: blender --background --python render_dir.py -- <nama> <cam_x> <cam_y> <rot_z_deg>
Karakter menghadap -Y: S/front = kamera di -Y; E = -X; N/back = +Y; W = +X."""
import bpy, math, os, sys

BASE = os.path.expanduser('~/workspace/game-mmorpg-turnbase/character-redesign/blender3d')
argv = sys.argv[sys.argv.index('--') + 1:]
name, cx, cy, rz = argv[0], float(argv[1]), float(argv[2]), float(argv[3])
FRAMES = [int(x) for x in argv[4].split(',')] if len(argv) > 4 else [0, 6, 12, 18]
OUT = os.path.join(BASE, 'hero-walk', f'dir-{name}')
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.path.join(BASE, 'hero-rigged.blend'))
scene = bpy.context.scene
D = math.radians
for nm in ('Cam', 'Sun'):
    o = bpy.context.scene.objects.get(nm)
    if o: bpy.data.objects.remove(o, do_unlink=True)
cam_data = bpy.data.cameras.new('Cam'); cam_data.type = 'ORTHO'; cam_data.ortho_scale = 1.18
cam = bpy.data.objects.new('Cam', cam_data)
cam.location = (cx, cy, 0.52); cam.rotation_euler = (D(90), 0, D(rz))
bpy.context.collection.objects.link(cam); scene.camera = cam
sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
sun.rotation_euler = (D(50), 0, D(30)); bpy.context.collection.objects.link(sun)
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'TEXTURE'
scene.render.film_transparent = True
scene.render.resolution_x = 420; scene.render.resolution_y = 570
for f in FRAMES:
    scene.frame_set(f)
    scene.render.filepath = os.path.join(OUT, f'f_{f:02d}.png')
    bpy.ops.render.render(write_still=True)
print('RENDER ARAH SELESAI', name)

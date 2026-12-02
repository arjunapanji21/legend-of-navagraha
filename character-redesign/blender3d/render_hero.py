"""Render siklus jalan hero dari hero-rigged.blend (kamera sisi kanan karakter)."""
import bpy, math, os, sys

BASE = os.path.expanduser('~/workspace/game-mmorpg-turnbase/character-redesign/blender3d')
OUT = os.path.join(BASE, 'hero-walk')
os.makedirs(OUT, exist_ok=True)
TEST = '--test' in sys.argv
bpy.ops.wm.open_mainfile(filepath=os.path.join(BASE, 'hero-rigged.blend'))
scene = bpy.context.scene
D = math.radians

for name in ('Cam', 'Sun'):
    o = bpy.context.scene.objects.get(name)
    if o: bpy.data.objects.remove(o, do_unlink=True)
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

if TEST:
    scene.frame_set(6)
    scene.render.filepath = os.path.join(OUT, 'test-f06-weighted.png')
    bpy.ops.render.render(write_still=True)
    print('RENDER UJI SELESAI')
else:
    for f in range(24):
        scene.frame_set(f)
        scene.render.filepath = os.path.join(OUT, f'f_{f:02d}.png')
        bpy.ops.render.render(write_still=True)
    print('RENDER SIKLUS SELESAI')

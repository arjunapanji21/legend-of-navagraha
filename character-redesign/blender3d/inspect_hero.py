"""Inspeksi hero-h25.glb: struktur objek, dimensi, dan render 4 arah (Workbench tekstur)."""
import bpy, math, os
from mathutils import Vector

BASE = os.path.expanduser('~/workspace/game-mmorpg-turnbase/character-redesign/blender3d')
OUT = os.path.join(BASE, 'inspect')
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(BASE, 'hero-h25.glb'))

for o in bpy.context.scene.objects:
    info = f"OBJ {o.type} {o.name!r}"
    if o.type == 'MESH':
        info += f" verts={len(o.data.vertices)} polys={len(o.data.polygons)} mats={[m.name if m else None for m in o.data.materials]} vgroups={len(o.vertex_groups)}"
    if o.type == 'ARMATURE':
        info += f" bones={[b.name for b in o.data.bones]}"
    print(info)
    print('  loc', tuple(round(v, 3) for v in o.location), 'scale', tuple(round(v, 3) for v in o.scale), 'dims', tuple(round(v, 3) for v in o.dimensions))

# gabungan bbox dunia dari semua mesh
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
mins = Vector((1e9,) * 3); maxs = Vector((-1e9,) * 3)
for o in meshes:
    for c in o.bound_box:
        w = o.matrix_world @ Vector(c)
        mins = Vector(map(min, mins, w)); maxs = Vector(map(max, maxs, w))
print('BBOX min', tuple(round(v, 3) for v in mins), 'max', tuple(round(v, 3) for v in maxs), 'size', tuple(round(v, 3) for v in (maxs - mins)))
center = (mins + maxs) / 2; height = maxs.z - mins.z

scene = bpy.context.scene
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'TEXTURE'
scene.render.resolution_x = 360; scene.render.resolution_y = 480
cam_data = bpy.data.cameras.new('Cam'); cam_data.type = 'ORTHO'
cam = bpy.data.objects.new('Cam', cam_data)
bpy.context.collection.objects.link(cam); scene.camera = cam
sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
bpy.context.collection.objects.link(sun)
D = math.radians
views = {  # nama: (posisi relatif thd center, rotasi euler)
    'hadap-Yneg': ((0, -1, 0.1), (D(90), 0, 0)),
    'hadap-Ypos': ((0, 1, 0.1), (D(90), 0, D(180))),
    'hadap-Xpos': ((1, 0, 0.1), (D(90), 0, D(90))),
    'hadap-Xneg': ((-1, 0, 0.1), (D(90), 0, D(-90))),
}
cam_data.ortho_scale = height * 1.15
for name, (dirv, rot) in views.items():
    cam.location = center + Vector(dirv) * height * 2.2 + Vector((0, 0, height * 0.05))
    cam.rotation_euler = rot
    scene.render.filepath = os.path.join(OUT, f'{name}.png')
    bpy.ops.render.render(write_still=True)
print('INSPEKSI SELESAI')

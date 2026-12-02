"""Diagnostik: sebaran bobot per grup + sudut pose thigh di frame 6."""
import bpy, os
from mathutils import Vector

BASE = os.path.expanduser('~/workspace/game-mmorpg-turnbase/character-redesign/blender3d')
bpy.ops.wm.open_mainfile(filepath=os.path.join(BASE, 'hero-rigged.blend'))
mesh = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
print('MODIFIERS', [(m.type, getattr(m, 'object', None) and m.object.name) for m in mesh.modifiers])
counts = {g.name: 0 for g in mesh.vertex_groups}
strong = {g.name: 0 for g in mesh.vertex_groups}
for v in mesh.data.vertices:
    for g in v.groups:
        name = mesh.vertex_groups[g.group].name
        counts[name] += 1
        if g.weight > 0.3: strong[name] += 1
for n in sorted(counts):
    print(f'VG {n}: verts={counts[n]} strong={strong[n]}')
for f in (0, 6):
    bpy.context.scene.frame_set(f)
    bpy.context.view_layer.update()
    pb = arm.pose.bones['thigh.R']
    print(f'frame {f} thigh.R rot_euler', tuple(round(v, 3) for v in pb.rotation_euler), 'matrix rot angle dari basis:', round(pb.matrix.to_quaternion().angle, 3) if f else '-')
    # posisi dunia lutut (tail thigh.R) & mata kaki
    print('   knee world', tuple(round(v, 3) for v in (arm.matrix_world @ pb.tail)), 'head', tuple(round(v, 3) for v in (arm.matrix_world @ pb.head)))

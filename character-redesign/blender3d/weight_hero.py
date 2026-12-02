"""Bobot jarak-segmen untuk hero: w = 1/(d^2+eps) ke 3 tulang terdekat + penghalusan tetangga.
Menimpa grup verteks hasil auto-weight yang kosong, lalu render frame uji 6."""
import bpy, os, sys
import numpy as np

BASE = os.path.expanduser('~/workspace/game-mmorpg-turnbase/character-redesign/blender3d')
OUT = os.path.join(BASE, 'hero-walk')
bpy.ops.wm.open_mainfile(filepath=os.path.join(BASE, 'hero-rigged.blend'))
mesh = next(o for o in bpy.context.scene.objects if o.type == 'MESH')
arm = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')

bones = list(arm.data.bones)
B = len(bones)
V = np.empty(len(mesh.data.vertices) * 3, dtype=np.float64)
mesh.data.vertices.foreach_get('co', V)
V = V.reshape(-1, 3)
N = len(V)
print('verts', N, 'bones', B)

# jarak titik-segmen untuk setiap tulang
segs = []
for b in bones:
    segs.append((np.array(b.head_local), np.array(b.tail_local)))
D2 = np.empty((N, B), dtype=np.float32)
for j, (a, b) in enumerate(segs):
    ab = b - a
    t = np.clip(((V - a) @ ab) / max(float(ab @ ab), 1e-9), 0.0, 1.0)
    p = a + t[:, None] * ab
    d = V - p
    D2[:, j] = np.einsum('ij,ij->i', d, d)
W = 1.0 / (D2 + 0.0004)  # eps ~ (0.02)^2
# gerbang anatomis: wilayah tubuh membatasi tulang yang boleh mengikat
names = [b.name for b in bones]
def bidx(pred): return [j for j, n in enumerate(names) if pred(n)]
LEG = bidx(lambda n: n == 'hips' or n.startswith(('thigh', 'shin', 'foot')))
TORSO = bidx(lambda n: n in ('hips', 'spine', 'chest', 'neck', 'head') or n.startswith(('upperarm', 'forearm', 'hand')))
LEG_L = bidx(lambda n: n.endswith('.L') and n.startswith(('thigh', 'shin', 'foot')))
LEG_R = bidx(lambda n: n.endswith('.R') and n.startswith(('thigh', 'shin', 'foot')))
ARM_L = bidx(lambda n: n.endswith('.L') and n.startswith(('upperarm', 'forearm', 'hand')))
ARM_R = bidx(lambda n: n.endswith('.R') and n.startswith(('upperarm', 'forearm', 'hand')))
allow = np.zeros((N, B), dtype=bool)
z = V[:, 2]; x = V[:, 0]
allow[np.ix_(np.where(z < 0.58)[0], LEG)] = True
allow[np.ix_(np.where(z >= 0.58)[0], TORSO)] = True
allow[np.ix_(np.where(z >= 0.50)[0], TORSO)] = True  # pita tumpang tindih pinggang
# gerbang sisi: x jelas positif -> bukan tulang sisi R, dan sebaliknya
allow[np.ix_(np.where(x > 0.015)[0], LEG_R)] = False
allow[np.ix_(np.where(x < -0.015)[0], LEG_L)] = False
allow[np.ix_(np.where(x > 0.02)[0], ARM_R)] = False
allow[np.ix_(np.where(x < -0.02)[0], ARM_L)] = False
print('allow per-vertex (min/median):', int(allow.sum(1).min()), int(np.median(allow.sum(1))))
W = np.where(allow, W, 0.0)
# batasi ke 3 tulang terdekat per verteks
idx = np.argpartition(W, -3, axis=1)[:, -3:]
mask = np.zeros_like(W, dtype=bool)
np.put_along_axis(mask, idx, True, axis=1)
W = np.where(mask & allow, W, 0.0)
W /= np.maximum(W.sum(axis=1, keepdims=True), 1e-9)
W = W ** 1.5  # pertajam: deformasi lebih kaku, kain tidak mudah sobek
W /= W.sum(axis=1, keepdims=True)
# perbaikan kain: zona selangkangan mengikuti panggul (tidak tertarik dua kaki);
# zona sepatu (z<0.12) hanya kaki+betis sisi terdekat — cegah sirip antar sepatu
hips_j = names.index('hips')
inseam = (z > 0.30) & (z < 0.56) & (np.abs(x) < 0.055)
W[inseam] = 0.0; W[inseam, hips_j] = 1.0
footzone = z < 0.12
for vi in np.where(footzone)[0]:
    side = 'L' if x[vi] >= 0 else 'R'
    keep = [names.index(f'foot.{side}'), names.index(f'shin.{side}')]
    row = np.zeros(B); row[keep] = W[vi, keep]
    if row.sum() < 1e-6: row[names.index(f'foot.{side}')] = 1.0
    W[vi] = row / row.sum()

# penghalusan: 2 iterasi rata-rata tetangga (dari poligon)
edges = set()
for p in mesh.data.polygons:
    vs = p.vertices
    for i in range(len(vs)):
        a_, b_ = vs[i], vs[(i + 1) % len(vs)]
        if a_ != b_: edges.add((a_, b_) if a_ < b_ else (b_, a_))
E = np.array(sorted(edges), dtype=np.int64)
print('edges', len(E))
for _ in range(1):
    S = np.zeros_like(W)
    np.add.at(S, E[:, 0], W[E[:, 1]])
    np.add.at(S, E[:, 1], W[E[:, 0]])
    deg = np.zeros(N, dtype=np.float32)
    np.add.at(deg, E[:, 0], 1); np.add.at(deg, E[:, 1], 1)
    avg = S / np.maximum(deg, 1)[:, None]
    W = 0.65 * W + 0.35 * avg
    W = np.where(allow, W, 0.0)
    W /= np.maximum(W.sum(axis=1, keepdims=True), 1e-9)

# tulis ke grup verteks
for g in list(mesh.vertex_groups):
    mesh.vertex_groups.remove(g)
groups = [mesh.vertex_groups.new(name=b.name) for b in bones]
top = np.argsort(-W, axis=1)[:, :3]
for vi in range(N):
    for k in range(3):
        j = int(top[vi, k]); w = float(W[vi, j])
        if w > 0.02:
            groups[j].add([vi], w, 'REPLACE')
print('bobot tertulis')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BASE, 'hero-rigged.blend'))

scene = bpy.context.scene
scene.frame_set(6)
scene.render.filepath = os.path.join(OUT, 'test-f06-weighted.png')
bpy.ops.render.render(write_still=True)
print('RENDER UJI SELESAI')

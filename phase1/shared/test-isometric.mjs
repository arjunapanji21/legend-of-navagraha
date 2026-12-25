// Uji unit matematika isometric (shared/isometric.js).
// Jalankan: node phase1/shared/test-isometric.mjs
import { createRequire } from 'module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const I = require('./isometric.js');
const C = require('./collision.js');
const M = require('./movement.js');
const here = dirname(fileURLToPath(import.meta.url));
const load = (name) => C.parseMap(
  JSON.parse(readFileSync(join(here, '..', 'client', 'maps', name + '.json'), 'utf8')), name);

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra); }
}
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

// 1. Konstanta kontrak terkunci
check('TILE_W=128 TILE_H=64', I.TILE_W === 128 && I.TILE_H === 64);

// 2. gridToScreen: sx=(gx-gy)*64, sy=(gx+gy)*32
{
  const s = I.gridToScreen(18, 20); // spawn town
  check('gridToScreen(18,20)=(-128,1216)', s.x === -128 && s.y === 1216, JSON.stringify(s));
  const o = I.gridToScreen(0, 0);
  check('gridToScreen(0,0)=(0,0)', o.x === 0 && o.y === 0);
  const e = I.gridToScreen(1, 0), s2 = I.gridToScreen(0, 1);
  check('sumbu gx ke kanan-bawah (64,32)', e.x === 64 && e.y === 32);
  check('sumbu gy ke kiri-bawah (-64,32)', s2.x === -64 && s2.y === 32);
  const obj = I.gridToScreen({ x: 18, y: 20 });
  check('gridToScreen terima {x,y}', obj.x === -128 && obj.y === 1216);
}

// 3. screenToGrid invers eksak + roundtrip
{
  const g = I.screenToGrid(-128, 1216);
  check('screenToGrid(-128,1216)=(18,20)', near(g.x, 18) && near(g.y, 20), JSON.stringify(g));
  for (const [gx, gy] of [[0, 0], [3, 20], [32, 18], [20.5, 17.5], [35.75, 0.25], [7.3, 29.9]]) {
    const s = I.gridToScreen(gx, gy);
    const back = I.screenToGrid(s.x, s.y);
    check(`roundtrip (${gx},${gy})`, near(back.x, gx) && near(back.y, gy), JSON.stringify(back));
  }
}

// 4. screenVecToGridVec: kecepatan layar dipertahankan persis
{
  // Gerak layar murni ke timur 128px = gx+1, gy-1 (diagonal grid).
  const v = I.screenVecToGridVec(128, 0);
  check('vektor layar E 128px -> grid (1,-1)', near(v.x, 1) && near(v.y, -1), JSON.stringify(v));
  // Gerak layar murni ke selatan 64px = gx+1, gy+1.
  const w = I.screenVecToGridVec(0, 64);
  check('vektor layar S 64px -> grid (1,1)', near(w.x, 1) && near(w.y, 1), JSON.stringify(w));
  // Untuk semua arah layar, perpindahan layar hasil = vektor asal.
  for (const [sx, sy] of [[190, 0], [0, 190], [134.35, 134.35], [-95, 164.5], [285, -285]]) {
    const gv = I.screenVecToGridVec(sx, sy);
    const back = I.gridToScreen(gv.x, gv.y);
    check(`vektor (${sx},${sy}) roundtrip layar`, near(back.x, sx, 1e-6) && near(back.y, sy, 1e-6),
      JSON.stringify(back));
  }
}

// 5. dirFromScreenVector: sheet 8D 0:S 1:SE 2:E 3:NE 4:N 5:NW 6:W 7:SW
{
  const cases = [[0, 1, 0], [1, 1, 1], [1, 0, 2], [1, -1, 3],
                 [0, -1, 4], [-1, -1, 5], [-1, 0, 6], [-1, 1, 7]];
  for (const [dx, dy, want] of cases) {
    check(`dirFromScreenVector(${dx},${dy})=${want}`, I.dirFromScreenVector(dx, dy) === want);
  }
  check('vektor nol -> fallback', I.dirFromScreenVector(0, 0, 5) === 5);
  check('vektor nol tanpa fallback -> 0', I.dirFromScreenVector(0, 0) === 0);
  check('fallback tidak sah -> 0', I.dirFromScreenVector(0, 0, 99) === 0);
  // Konsisten dengan movement.dirFromVector (intent layar yang sama).
  check('konsisten movement.dirFromVector',
    cases.every(([dx, dy]) => I.dirFromScreenVector(dx, dy) === M.dirFromVector(dx, dy)));
}

// 6. depthOf = gx+gy (Y-sort: belakang < depan)
check('depthOf(18,17)=35', I.depthOf(18, 17) === 35);
check('depth belakang < depth depan', I.depthOf(17, 17) < I.depthOf(18, 17) &&
  I.depthOf(18, 17) < I.depthOf(18, 18));

// 7. diamondContains: footprint rect sumbu-grid (diamond di layar)
{
  check('pusat di dalam', I.diamondContains(18, 17, 1.1, 1.1, 18, 17));
  check('tepi inklusif', I.diamondContains(18, 17, 1.1, 1.1, 19.1, 17));
  check('di luar sumbu gx', !I.diamondContains(18, 17, 1.1, 1.1, 19.11, 17));
  check('di luar sumbu gy', !I.diamondContains(18, 17, 1.1, 1.1, 18, 15.89));
  check('sudut footprint di dalam (rect grid)', I.diamondContains(18, 17, 1.1, 1.1, 19.1, 18.1));
  check('radius memperluas', I.diamondContains(18, 17, 1.1, 1.1, 19.3, 17, 0.2) &&
    !I.diamondContains(18, 17, 1.1, 1.1, 19.31, 17, 0.2));
}

// 8. isBlockedGrid pada map asli + sintetik
{
  const town = load('town');
  check('spawn town bebas', !I.isBlockedGrid(town, 18, 20));
  check('tengah fountain terhalang', I.isBlockedGrid(town, 18, 17));
  check('tepi map terhalang', I.isBlockedGrid(town, 0.1, 18) && I.isBlockedGrid(town, 35.9, 18));
  check('tanpa map tidak terhalang', !I.isBlockedGrid(null, 0, 0));
  check('NaN terhalang', I.isBlockedGrid(town, NaN, 18));
  const synth = { width: 10, height: 10, blocked: [{ gx: 5, gy: 5, footA: 1, footB: 0.5 }] };
  check('sintetik: dalam footprint+radius', I.isBlockedGrid(synth, 6.2, 5));
  check('sintetik: luar footprint+radius', !I.isBlockedGrid(synth, 6.21, 5));
  check('sintetik: radius 0 eksplisit', !I.isBlockedGrid(synth, 6.1, 5, 0));
}

// 9. stepGrid: kecepatan layar, sliding, anti-tunneling, clamp bounds
{
  const town = load('town');
  // Jalan layar ke timur 0.1 dtk dari spawn: perpindahan layar = 19px.
  const p = I.stepGrid(town, { x: 18, y: 20 }, 1, 0, M.WALK_SPEED, 0.1);
  const s0 = I.gridToScreen(18, 20), s1 = I.gridToScreen(p.x, p.y);
  check('stepGrid timur: layar +19px, y layar tetap',
    near(s1.x - s0.x, 19, 1e-6) && near(s1.y - s0.y, 0, 1e-6), JSON.stringify(p));
  // Diagonal layar sama cepatnya dengan kardinal (di layar).
  const d = I.stepGrid(town, { x: 18, y: 20 }, Math.SQRT1_2, Math.SQRT1_2, M.WALK_SPEED, 0.1);
  const sd = I.gridToScreen(d.x, d.y);
  check('stepGrid diagonal layar = 19px', near(Math.hypot(sd.x - s0.x, sd.y - s0.y), 19, 1e-6));
  // dt raksasa dibatasi 0.1 dtk.
  const q = I.stepGrid(town, { x: 18, y: 20 }, 1, 0, M.RUN_SPEED, 10);
  const sq = I.gridToScreen(q.x, q.y);
  check('stepGrid dt raksasa dibatasi 28.5px layar',
    near(Math.hypot(sq.x - s0.x, sq.y - s0.y), M.RUN_SPEED * 0.1, 1e-6), JSON.stringify(q));
  // Tanpa map: gerak bebas tanpa clamp.
  const free = I.stepGrid(null, { x: 0, y: 0 }, 1, 0, 128, 0.1);
  check('stepGrid tanpa map', near(free.x, 0.1) && near(free.y, -0.1), JSON.stringify(free));
}
{
  // Sliding + anti-tunneling sintetik: dinding tipis horizontal
  // (pusat 8,8 footA=3 footB=0.05). Lari layar ke selatan = grid (+,+):
  // sumbu gy tertahan dinding, sumbu gx tetap meluncur ke timur, dan
  // substep mencegah menembus dinding setipis 0.1 grid.
  const synth = { width: 16, height: 16, blocked: [{ gx: 8, gy: 8, footA: 3, footB: 0.05 }] };
  let p = { x: 5, y: 5 };
  for (let i = 0; i < 20; i++) p = I.stepGrid(synth, p, 0, 1, M.RUN_SPEED, 0.05);
  check('sliding: gy tertahan dinding tipis, gx meluncur, tidak menembus',
    p.y < 7.75 && p.y > 7.5 && p.x > 9 && !I.isBlockedGrid(synth, p.x, p.y),
    JSON.stringify(p));
  const town = load('town');
  // Anti-tunneling: lari layar ke timur menabrak tepi timur map, berhenti
  // di dalam bounds dan tidak pernah masuk collision.
  let r = { x: 30, y: 18 };
  for (let i = 0; i < 80; i++) r = I.stepGrid(town, r, 1, 0, M.RUN_SPEED, 0.05);
  check('lari timur berhenti di dalam bounds town',
    r.x <= 36 - I.EDGE_MARGIN && r.y >= I.EDGE_MARGIN && !I.isBlockedGrid(town, r.x, r.y),
    JSON.stringify(r));
  // Clamp sudut: dari dekat sudut barat-laut lari layar ke barat.
  let c = { x: 1, y: 1 };
  for (let i = 0; i < 40; i++) c = I.stepGrid(town, c, -1, 0, M.RUN_SPEED, 0.05);
  check('clamp sudut tidak keluar map',
    c.x >= I.EDGE_MARGIN && c.y <= 36 - I.EDGE_MARGIN, JSON.stringify(c));
}

// 10. Occlusion hysteresis: buka >=0.4, tutup <0.25, tengah pertahankan
check('occlusion buka di 0.4', I.nextOcclusionState(false, 0.4) === true);
check('occlusion buka di atas 0.4', I.nextOcclusionState(false, 0.9) === true);
check('occlusion tetap tertutup di 0.39', I.nextOcclusionState(false, 0.39) === false);
check('occlusion tetap terbuka di 0.25', I.nextOcclusionState(true, 0.25) === true);
check('occlusion tetap terbuka di 0.3 (histeresis)', I.nextOcclusionState(true, 0.3) === true);
check('occlusion tutup di bawah 0.25', I.nextOcclusionState(true, 0.24) === false);
check('occlusion tutup di 0', I.nextOcclusionState(true, 0) === false);
check('occlusion rasio tidak sah pertahankan state',
  I.nextOcclusionState(true, NaN) === true && I.nextOcclusionState(false, undefined) === false);

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);

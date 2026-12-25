// Uji unit logika gerak murni Tier 1. Jalankan: node phase1/shared/test-movement.mjs
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const M = require('./movement.js');
const I = require('./isometric.js');

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra); }
}
const near = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

// 1. Pemetaan arah untuk 8 arah sheet 4x2: 0:S 1:SE 2:E 3:NE 4:N 5:NW 6:W 7:SW
const cases = [[0,1,0],[1,1,1],[1,0,2],[1,-1,3],[0,-1,4],[-1,-1,5],[-1,0,6],[-1,1,7]];
for (const [dx, dy, want] of cases) {
  check(`dirFromVector(${dx},${dy})=${want} ${M.DIR_NAMES[want]}`, M.dirFromVector(dx, dy) === want);
  const v = M.DIR_VECTORS[want];
  check(`DIR_VECTORS[${want}] satuan`, near(Math.hypot(v.x, v.y), 1, 1e-9));
}
check('dirFromVector(0,0,fallback=3)=3', M.dirFromVector(0, 0, 3) === 3);
check('dirFromVector(0,0) default 0', M.dirFromVector(0, 0) === 0);

// 2. Diagonal tidak lebih cepat dari kardinal — diukur di LAYAR (posisi
// grid, kecepatan px layar): perpindahan layar keduanya 19px.
{
  const start = { x: 18, y: 20 }; // spawn town (grid)
  const card = M.stepPosition(start, M.sanitizeIntent({ seq: 1, dx: 1, dy: 0, anim: 'walk' }), 1, M.BOUNDS.town);
  const diag = M.stepPosition(start, M.sanitizeIntent({ seq: 1, dx: 1, dy: 1, anim: 'walk' }), 1, M.BOUNDS.town);
  const s0 = I.gridToScreen(start.x, start.y);
  const dist = (p) => { const s = I.gridToScreen(p.x, p.y); return Math.hypot(s.x - s0.x, s.y - s0.y); };
  // dt dibatasi 0.1 dtk per langkah; bandingkan jarak layar keduanya
  check('diagonal == kardinal di layar (walk)', near(dist(card), dist(diag), 1e-9),
    `${dist(card)} vs ${dist(diag)}`);
  check('walk 0.1dtk = 19px layar', near(dist(card), M.WALK_SPEED * 0.1, 1e-9));
  check('gerak layar timur = grid (+,-)', card.x > start.x && card.y < start.y, JSON.stringify(card));
  check('gerak layar tenggara = grid (+,+) kecil', diag.x > start.x && diag.y > start.y, JSON.stringify(diag));
}

// 3. Batas kecepatan / anti-teleport: intent posisi absolut diabaikan
{
  const intent = M.sanitizeIntent({ seq: 5, x: 30, y: 5, map: 'field' }, 0);
  check('move {x,y,map} jadi idle, bukan teleport', intent.anim === 'idle' && intent.dx === 0 && intent.dy === 0);
  const huge = M.sanitizeIntent({ seq: 6, dx: 999, dy: 999, anim: 'run' });
  check('dx/dy raksasa dinormalisasi <=1', Math.hypot(huge.dx, huge.dy) <= 1 + 1e-9);
  const p = M.stepPosition({ x: 18, y: 20 }, huge, 10, M.BOUNDS.town); // dt raksasa
  const s0 = I.gridToScreen(18, 20), s1 = I.gridToScreen(p.x, p.y);
  check('dt raksasa dibatasi 0.1dtk run (px layar)',
    Math.hypot(s1.x - s0.x, s1.y - s0.y) <= M.RUN_SPEED * 0.1 + 1e-9, JSON.stringify(p));
}

// 4. Bounds clamp (grid: town 36x36, field 40x40)
{
  check('BOUNDS town 36x36 field 40x40 grid',
    M.BOUNDS.town.w === 36 && M.BOUNDS.town.h === 36 &&
    M.BOUNDS.field.w === 40 && M.BOUNDS.field.h === 40);
  const p = M.stepPosition({ x: 35.9, y: 0.1 }, M.sanitizeIntent({ dx: 1, dy: -1, anim: 'run' }), 0.1, M.BOUNDS.town);
  check('clamp dalam bounds town', p.x <= 36 && p.y >= 0, JSON.stringify(p));
  const q = M.stepPosition({ x: 0, y: 0 }, M.sanitizeIntent({ dx: -1, dy: 0, anim: 'walk' }), 0.1, M.BOUNDS.field);
  check('clamp tepi barat field (gx=0)', q.x === 0 && q.y > 0, JSON.stringify(q));
}

// 5. Intent dari dir+anim, idle mempertahankan arah hadap
{
  const i = M.sanitizeIntent({ seq: 2, dir: 3, anim: 'run' });
  check('dir 3 run -> vektor NE', i.dir === 3 && i.anim === 'run' && i.dx > 0 && i.dy < 0);
  const idle = M.sanitizeIntent({ seq: 3, dx: 0, dy: 0 }, 6);
  check('idle mempertahankan dir 6', idle.anim === 'idle' && idle.dir === 6);
  check('seq negatif -> 0', M.sanitizeIntent({ seq: -9, dx: 1, dy: 0 }).seq === 0);
  check('seq pecahan dibulatkan ke bawah', M.sanitizeIntent({ seq: 7.9, dx: 1, dy: 0 }).seq === 7);
}

// 6. Sanitasi penampilan: nilai sah dipertahankan, tidak sah -> default aman
{
  const ok = M.sanitizeAppearance({ gender: 'female', outfit: 'mannequin', hairStyle: 2, hairColor: 5, skinTone: 3, graha: 8 });
  check('penampilan sah dipertahankan', ok.gender === 'female' && ok.outfit === 'mannequin' &&
    ok.hairStyle === 2 && ok.hairColor === 5 && ok.skinTone === 3 && ok.graha === 8, JSON.stringify(ok));
  const bad = M.sanitizeAppearance({ gender: 'x', outfit: 'y', hairStyle: 99, hairColor: 6, skinTone: -1, graha: 9 });
  check('penampilan tidak sah -> default', bad.gender === 'male' && bad.outfit === 'armor' &&
    bad.hairStyle === 0 && bad.hairColor === 0 && bad.skinTone === 0 && bad.graha === 0, JSON.stringify(bad));
  check('graha nama "Ketu" -> 8', M.sanitizeAppearance({ graha: 'Ketu' }).graha === 8);
  check('graha nama asing -> 0', M.sanitizeAppearance({ graha: 'Pluto' }).graha === 0);
  check('appearance bersarang dibaca', M.sanitizeAppearance({ appearance: { gender: 'female', hairColor: 4 } }).hairColor === 4);
  check('null -> default penuh', JSON.stringify(M.sanitizeAppearance(null)) === JSON.stringify(M.DEFAULT_APPEARANCE));
}

// 7. Spawn server per map (grid)
check('spawn town (18,20)', M.spawnForMap('town').x === 18 && M.spawnForMap('town').y === 20);
check('spawn field via portal (3,20)', M.spawnForMap('field', true).x === 3 && M.spawnForMap('field', true).y === 20);
check('spawn town via portal (32,18)', M.spawnForMap('town', true).x === 32 && M.spawnForMap('town', true).y === 18);

// 8. Room per map: 1 map open world = 1 room bernama sama dengan map-nya
check('MAPS = town+field', JSON.stringify(M.MAPS) === JSON.stringify(['town', 'field']));
check('roomNameForMap town', M.roomNameForMap('town') === 'town');
check('roomNameForMap field', M.roomNameForMap('field') === 'field');
check('roomNameForMap asing -> null', M.roomNameForMap('dungeon-rahasia') === null && M.roomNameForMap('world') === null);
check('isValidMap', M.isValidMap('town') && !M.isValidMap('world') && !M.isValidMap(null));
check("entry 'portal' dipertahankan", M.sanitizeEntry({ entry: 'portal' }) === 'portal');
check('viaPortal true -> portal', M.sanitizeEntry({ viaPortal: true }) === 'portal');
check('entry asing -> spawn', M.sanitizeEntry({ entry: 'teleport' }) === 'spawn' && M.sanitizeEntry(null) === 'spawn');
check('spawn town awal', M.spawnForEntry('town', 'spawn').x === 18 && M.spawnForEntry('town', 'spawn').y === 20);
check('spawn town via portal', M.spawnForEntry('town', 'portal').x === 32 && M.spawnForEntry('town', 'portal').y === 18);
check('spawn field via portal', M.spawnForEntry('field', 'portal').x === 3 && M.spawnForEntry('field', 'portal').y === 20);
check('arah tiba field via portal = E(2)', M.arrivalDir('field', 'portal') === 2);
check('arah tiba town via portal = W(6)', M.arrivalDir('town', 'portal') === 6);
check('arah spawn awal = S(0)', M.arrivalDir('town', 'spawn') === 0);

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);

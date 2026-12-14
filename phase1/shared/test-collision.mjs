// Uji unit map Tiled + collision + Y-sorting.
// Jalankan: node phase1/shared/test-collision.mjs
import { createRequire } from 'module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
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

const town = load('town');
const field = load('field');

// 1. Validitas map Tiled: dimensi, tile 32, layer, objek dalam batas
check('town 64x36 tile = 2048x1152', town.width === 64 && town.height === 36 &&
  town.pixelW === 2048 && town.pixelH === 1152 && town.tileW === 32);
check('field 60x40 tile = 1920x1280', field.width === 60 && field.height === 40 &&
  field.pixelW === 1920 && field.pixelH === 1280 && field.tileW === 32);
check('ukuran Tiled == BOUNDS movement', town.pixelW === M.BOUNDS.town.w &&
  field.pixelH === M.BOUNDS.field.h);
for (const [map, label] of [[town, 'town'], [field, 'field']]) {
  check(label + ' ground data penuh', map.groundData.length === map.width * map.height);
  check(label + ' gid ground 1..16', map.groundData.every((g) => g >= 1 && g <= 16));
  check(label + ' ada props+blocked+portal+spawn',
    map.props.length > 0 && map.blockedRects.length > 0 &&
    map.portals.length === 1 && map.spawns.length >= 1);
  const all = [...map.props, ...map.blockedRects, ...map.portals, ...map.encounters];
  check(label + ' semua objek dalam batas map', all.every((o) =>
    o.x >= 0 && o.y >= 0 && o.x + o.w <= map.pixelW && o.y + o.h <= map.pixelH));
}
check('town tanpa encounter, field 5 zona 9 monster',
  town.encounters.length === 0 && field.encounters.length === 5 &&
  field.encounters.reduce((a, z) => a + z.count, 0) === 9);
check('field tepat 1 elite', field.encounters.filter((z) => z.elite).length === 1 &&
  field.encounters.find((z) => z.elite).count === 1);
check('portal town->field, field->town',
  town.portals[0].to === 'field' && field.portals[0].to === 'town');
check('kind prop town lengkap', ['house', 'stall', 'fountain', 'tree', 'pillar', 'crate', 'sign']
  .every((k) => town.props.some((o) => o.kind === k)));

// 2. Spawn + tiba portal tidak terhalang, dan sama dengan SPAWNS server
for (const [map, label] of [[town, 'town'], [field, 'field']]) {
  for (const s of map.spawns) {
    check(label + ' spawn ' + s.entry + ' (' + s.x + ',' + s.y + ') tidak terhalang',
      !C.isBlocked(map, s.x, s.y));
  }
}
check('spawn town di map == SPAWNS.town',
  town.spawns.some((s) => s.entry === 'spawn' && s.x === M.SPAWNS.town.x && s.y === M.SPAWNS.town.y));
check('tiba portal town di map == SPAWNS.townPortal',
  town.spawns.some((s) => s.entry === 'portal' && s.x === M.SPAWNS.townPortal.x && s.y === M.SPAWNS.townPortal.y));
check('tiba portal field di map == SPAWNS.field',
  field.spawns.some((s) => s.entry === 'portal' && s.x === M.SPAWNS.field.x && s.y === M.SPAWNS.field.y));

// 3. Collision titik: rumah/air/kolam terhalang, plaza/rumput/jalan bebas
check('tengah rumah town terhalang', C.isBlocked(town, 256, 304));
check('tengah air mancur terhalang', C.isBlocked(town, 1024, 528));
check('plaza selatan air mancur bebas', !C.isBlocked(town, 1024, 714));
check('jalan gerbang timur bebas', !C.isBlocked(town, 1900, 576));
check('kolam field terhalang', C.isBlocked(field, 1440, 880));
check('hutan utara field terhalang', C.isBlocked(field, 960, 80));
check('jalan field bebas', !C.isBlocked(field, 960, 560));
check('rumput encounter bebas (tengah zona goblin)', !C.isBlocked(field, 416, 352));
check('tepi map terhalang footprint', C.isBlocked(town, 5, 576) && C.isBlocked(field, 1915, 640));

// 4. Gerak menabrak: berhenti di depan penghalang, tidak menembus
{
  // Dari spawn town jalan ke utara menuju air mancur (footprint y496..560).
  let p = { x: 1024, y: 714 };
  for (let i = 0; i < 40; i++) p = C.stepWithCollision(town, p, 0, -1, M.WALK_SPEED, 0.05);
  check('jalan utara berhenti di selatan air mancur', p.y > 560 && p.y < 580 && p.x === 1024,
    JSON.stringify(p));
  check('posisi akhir tidak di dalam collision', !C.isBlocked(town, p.x, p.y));
}
{
  // Lari ke timur di field menuju kolam dari jalan batu selatan? Dari barat
  // kolam (x1280) lari timur: berhenti sebelum x1280.
  let p = { x: 1100, y: 880 };
  for (let i = 0; i < 40; i++) p = C.stepWithCollision(field, p, 1, 0, M.RUN_SPEED, 0.05);
  check('lari timur berhenti di barat kolam', p.x < 1280 && p.x > 1240 && p.y === 880,
    JSON.stringify(p));
}

// 5. Sliding diagonal: menabrak dinding = meluncur, bukan menempel
{
  // Diagonal NE ke air mancur dari barat-daya: X harus tetap maju saat Y tertahan.
  let p = { x: 880, y: 620 };
  const v = M.DIR_VECTORS[3]; // NE
  for (let i = 0; i < 30; i++) p = C.stepWithCollision(town, p, v.x, v.y, M.WALK_SPEED, 0.05);
  check('diagonal NE meluncur (x maju jauh, y tertahan di selatan air mancur)',
    p.x > 1000 && p.y > 560, JSON.stringify(p));
  check('hasil sliding tidak di dalam collision', !C.isBlocked(town, p.x, p.y));
}

// 6. Anti-tunneling: lari 285px/dtk tick 20Hz tidak menembus pagar tipis 32px
{
  let p = { x: 1900, y: 400 }; // timur town, lari timur ke batas 2016..2048
  for (let i = 0; i < 40; i++) p = C.stepWithCollision(town, p, 1, 0, M.RUN_SPEED, 0.05);
  check('lari tidak menembus batas timur', p.x < 2016 && p.x > 1980, JSON.stringify(p));
  // dt raksasa dibatasi 0.1 dtk seperti movement.
  const q = C.stepWithCollision(town, { x: 1024, y: 714 }, 1, 0, M.RUN_SPEED, 10);
  check('dt raksasa dibatasi (<=28.5px)', q.x - 1024 <= M.RUN_SPEED * 0.1 + 1e-9, JSON.stringify(q));
}

// 7. Y-sorting: depth = base Y; di belakang prop < prop < di depan prop
{
  const fountain = town.props.find((o) => o.kind === 'fountain');
  check('baseY air mancur = y+height footprint', fountain.baseY === fountain.y + fountain.h);
  check('depth Y-sort = baseY', C.ySortDepth(fountain.baseY) === fountain.baseY);
  check('pemain di belakang air mancur depth lebih kecil',
    C.ySortDepth(fountain.baseY - 40) < C.ySortDepth(fountain.baseY));
  check('pemain di depan air mancur depth lebih besar',
    C.ySortDepth(fountain.baseY + 40) > C.ySortDepth(fountain.baseY));
  check('ground di bawah bayangan di bawah objek Y-sort',
    C.GROUND_DEPTH < C.SHADOW_DEPTH && C.SHADOW_DEPTH < 0);
}

// 8. Parse menolak map rusak dengan pesan jelas
for (const [label, bad] of [
  ['tanpa layer ground', { orientation: 'orthogonal', width: 2, height: 2, tilewidth: 32, tileheight: 32, layers: [] }],
  ['orientasi salah', { orientation: 'isometric', width: 2, height: 2, tilewidth: 32, tileheight: 32, layers: [] }],
]) {
  let threw = false;
  try { C.parseMap(bad, 'rusak'); } catch (e) { threw = true; }
  check('parseMap menolak ' + label, threw);
}

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);

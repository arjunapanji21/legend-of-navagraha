// Uji unit map isometric + collision + depth Y-sort.
// Jalankan: node phase1/shared/test-collision.mjs
import { createRequire } from 'module';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(import.meta.url);
const C = require('./collision.js');
const M = require('./movement.js');
const EV = require('./events.js');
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

// 1. Validitas map isometric: dimensi grid, tile 128x64, objek dalam batas
check('town 36x36 grid tile 128x64', town.width === 36 && town.height === 36 &&
  town.tileW === 128 && town.tileH === 64 && town.orientation === 'isometric');
check('field 40x40 grid tile 128x64', field.width === 40 && field.height === 40 &&
  field.tileW === 128 && field.tileH === 64);
check('ukuran grid == BOUNDS movement', town.width === M.BOUNDS.town.w &&
  town.height === M.BOUNDS.town.h && field.width === M.BOUNDS.field.w &&
  field.height === M.BOUNDS.field.h);
for (const [map, label] of [[town, 'town'], [field, 'field']]) {
  check(label + ' ground data penuh', map.groundData.length === map.width * map.height);
  check(label + ' ground kind id 1..6', map.groundData.every((g) => g >= 1 && g <= 6));
  check(label + ' ada props+blocked+portal+spawn',
    map.props.length > 0 && map.blocked.length > 0 &&
    map.portals.length === 1 && map.spawns.length >= 1);
  check(label + ' footprint prop/blocked dalam batas map',
    [...map.props, ...map.blocked].every((o) =>
      o.gx - o.footA >= 0 && o.gy - o.footB >= 0 &&
      o.gx + o.footA <= map.width && o.gy + o.footB <= map.height));
  check(label + ' rect portal/encounter dalam batas map',
    [...map.portals, ...map.encounters].every((o) =>
      o.gx >= 0 && o.gy >= 0 && o.gx + o.w <= map.width && o.gy + o.h <= map.height));
  check(label + ' semua prop kind dikenal + depth=gx+gy',
    map.props.every((o) => C.PROP_KINDS.includes(o.kind) && o.depth === o.gx + o.gy));
}
check('town tanpa encounter, field 5 zona 9 monster',
  town.encounters.length === 0 && field.encounters.length === 5 &&
  field.encounters.reduce((a, z) => a + z.count, 0) === 9);
check('field tepat 1 elite', field.encounters.filter((z) => z.elite).length === 1 &&
  field.encounters.find((z) => z.elite).count === 1);
check('encounter kind goblin/orc/elite',
  field.encounters.every((z) => ['goblin', 'orc', 'elite'].includes(z.kind)));
check('portal town->field rect grid terkunci',
  town.portals[0].to === 'field' && town.portals[0].gx === 33 && town.portals[0].gy === 16 &&
  town.portals[0].w === 2.5 && town.portals[0].h === 4);
check('portal field->town rect grid terkunci',
  field.portals[0].to === 'town' && field.portals[0].gx === 0.5 && field.portals[0].gy === 18 &&
  field.portals[0].w === 2.5 && field.portals[0].h === 4);
check('kind prop town lengkap', C.PROP_KINDS
  .every((k) => town.props.some((o) => o.kind === k)),
  C.PROP_KINDS.filter((k) => !town.props.some((o) => o.kind === k)).join(','));
check('ground town ada plaza/path/water/sand/dirt/grass',
  [1, 2, 3, 4, 5, 6].every((g) => town.groundData.includes(g)));
check('ground field ada path/water/sand/dirt/grass',
  [1, 3, 4, 5, 6].every((g) => field.groundData.includes(g)));

// 2. Spawn + NPC tidak terhalang, spawn sama dengan SPAWNS server
for (const [map, label] of [[town, 'town'], [field, 'field']]) {
  for (const s of map.spawns) {
    check(label + ' spawn ' + s.entry + ' (' + s.gx + ',' + s.gy + ') tidak terhalang',
      !C.isBlocked(map, s.gx, s.gy));
  }
}
check('spawn town di map == SPAWNS.town (18,20)',
  town.spawns.some((s) => s.entry === 'spawn' && s.gx === M.SPAWNS.town.x && s.gy === M.SPAWNS.town.y));
check('tiba portal town di map == SPAWNS.townPortal (32,18)',
  town.spawns.some((s) => s.entry === 'portal' && s.gx === M.SPAWNS.townPortal.x && s.gy === M.SPAWNS.townPortal.y));
check('tiba portal field di map == SPAWNS.field (3,20)',
  field.spawns.some((s) => s.entry === 'portal' && s.gx === M.SPAWNS.field.x && s.gy === M.SPAWNS.field.y));
for (const npc of EV.NPCS) {
  check('NPC ' + npc.id + ' (' + npc.x + ',' + npc.y + ') tidak tertutup prop',
    !C.isBlocked(town, npc.x, npc.y));
}
// Garis lurus spawn->portal dan spawn->NPC bebas (koridor layout).
function lineFree(map, x0, y0, x1, y1) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.05));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (C.isBlocked(map, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
  }
  return true;
}
check('garis spawn town -> portal bebas', lineFree(town, 18, 20, 34.25, 18));
check('garis spawn town -> Surya bebas', lineFree(town, 18, 20, 20.5, 17.5));
check('garis spawn town -> Pedagang bebas', lineFree(town, 18, 20, 14, 21));
check('garis spawn field -> timur bebas', lineFree(field, 3, 20, 24, 20));

// 3. Collision titik grid: rumah/fountain/kolam terhalang, plaza/jalan bebas
check('tengah rumah town terhalang', C.isBlocked(town, 8, 12));
check('tengah fountain terhalang', C.isBlocked(town, 18, 17));
check('tengah altar terhalang', C.isBlocked(town, 18, 11.5));
check('kolam town terhalang (water blocked)', C.isBlocked(town, 7, 6.5));
check('plaza spawn bebas', !C.isBlocked(town, 18, 20));
check('jalan portal timur bebas', !C.isBlocked(town, 28, 18.5));
check('kolam field terhalang', C.isBlocked(field, 31.5, 30));
check('sungai field terhalang', C.isBlocked(field, 34, 6));
check('jalan field bebas', !C.isBlocked(field, 15, 20.5));
check('rumput encounter bebas (tengah zona goblin)', !C.isBlocked(field, 9.5, 13));
check('tepi map terhalang', C.isBlocked(town, 0.1, 18) && C.isBlocked(field, 39.9, 20));

// 4. Gerak menabrak: berhenti di depan penghalang, tidak menembus.
// Intent layar selatan = grid (+,+); dari (15,14) menuju fountain (18,17)
// footprint+radius gx/gy 16.7..19.3 / 15.7..18.3.
{
  let p = { x: 15, y: 14 };
  for (let i = 0; i < 16; i++) p = C.stepWithCollision(town, p, 0, 1, M.WALK_SPEED, 0.05);
  check('jalan selatan layar tertahan fountain, meluncur di sisinya',
    p.y < 15.7 + 0.01 && p.x > 17 && p.x < 19.3 && !C.isBlocked(town, p.x, p.y), JSON.stringify(p));
}
{
  // Lari layar timur di field dari jalan menuju kolam tenggara tidak
  // relevan; uji anti-tunneling dinding air: dari barat kolam (26,30)
  // lari layar tenggara (grid +x dominan) berhenti di barat air gx<28.
  let p = { x: 25, y: 28 };
  const v = M.DIR_VECTORS[1]; // SE layar
  for (let i = 0; i < 60; i++) p = C.stepWithCollision(field, p, v.x, v.y, M.RUN_SPEED, 0.05);
  check('lari tenggara tidak menembus kolam field',
    !C.isBlocked(field, p.x, p.y) && !(p.x > 27.8 && p.y > 26.8 && p.y < 33.2),
    JSON.stringify(p));
}

// 5. Anti-tunneling + clamp: lari ke tepi map berhenti di dalam bounds
{
  let p = { x: 30, y: 18 };
  for (let i = 0; i < 80; i++) p = C.stepWithCollision(town, p, 1, 0, M.RUN_SPEED, 0.05);
  check('lari timur tidak keluar bounds town',
    p.x <= 36 - 0.25 && p.y >= 0.25 && !C.isBlocked(town, p.x, p.y), JSON.stringify(p));
  const q = C.stepWithCollision(town, { x: 18, y: 20 }, 1, 0, M.RUN_SPEED, 10);
  check('dt raksasa dibatasi (grid delta kecil)', Math.abs(q.x - 18) < 0.5, JSON.stringify(q));
}

// 6. portalAt grid
check('portalAt di dalam rect town', (C.portalAt(town, 34, 18) || {}).to === 'field');
check('portalAt di luar rect town = null', C.portalAt(town, 32, 18) === null);
check('portalAt di dalam rect field', (C.portalAt(field, 1.5, 20) || {}).to === 'town');
check('portalAt tanpa map = null', C.portalAt(null, 1, 1) === null);

// 7. Depth Y-sort isometric: depth = gx+gy
{
  const fountain = town.props.find((o) => o.kind === 'fountain');
  check('depth fountain = gx+gy = 35', fountain.depth === 35 && C.depthOf(18, 17) === 35);
  check('pemain di belakang fountain depth lebih kecil', C.depthOf(17, 16) < fountain.depth);
  check('pemain di depan fountain depth lebih besar', C.depthOf(19, 18) > fountain.depth);
  check('ground di bawah bayangan di bawah objek Y-sort',
    C.GROUND_DEPTH < C.SHADOW_DEPTH && C.SHADOW_DEPTH < 0);
}

// 8. Parse menolak map rusak dengan pesan jelas
const mini = (over) => ({
  name: 'mini', orientation: 'isometric', width: 2, height: 2,
  tilewidth: 128, tileheight: 64,
  layers: [
    { name: 'ground', type: 'tilelayer', data: [1, 1, 1, 1] },
    { name: 'objects', type: 'objectgroup', objects: [] },
  ],
  ...over,
});
for (const [label, bad] of [
  ['tanpa layer ground', mini({ layers: [] })],
  ['orientasi orthogonal', mini({ orientation: 'orthogonal' })],
  ['tile bukan 128x64', mini({ tilewidth: 32, tileheight: 32 })],
  ['ground kind di luar 1..6', mini({
    layers: [
      { name: 'ground', type: 'tilelayer', data: [1, 1, 1, 9] },
      { name: 'objects', type: 'objectgroup', objects: [] },
    ],
  })],
  ['prop kind tidak dikenal', mini({
    layers: [
      { name: 'ground', type: 'tilelayer', data: [1, 1, 1, 1] },
      { name: 'objects', type: 'objectgroup', objects: [
        { id: 1, name: 'x', type: 'prop', x: 1, y: 1, width: 1, height: 1,
          properties: { kind: 'kastil' } },
      ] },
    ],
  })],
]) {
  let threw = false;
  try { C.parseMap(bad, 'rusak'); } catch (e) { threw = true; }
  check('parseMap menolak ' + label, threw);
}
// Properti format array Tiled tetap dibaca; footA/footB default width/2.
{
  const m = C.parseMap(mini({
    layers: [
      { name: 'ground', type: 'tilelayer', data: [1, 2, 3, 4] },
      { name: 'objects', type: 'objectgroup', objects: [
        { id: 1, name: 'tree-1', type: 'prop', x: 1, y: 1, width: 0.9, height: 0.9,
          properties: [{ name: 'kind', value: 'tree' }] },
        { id: 2, name: 'water', type: 'blocked', x: 0, y: 0, width: 1, height: 2,
          properties: { kind: 'water' } },
      ] },
    ],
  }), 'mini');
  check('properti array Tiled dibaca, foot default width/2',
    m.props[0].kind === 'tree' && m.props[0].footA === 0.45 && m.props[0].depth === 2);
  check('blocked sudut-min -> pusat+foot', m.blocked.some((b) =>
    b.kind === 'water' && b.gx === 0.5 && b.gy === 1 && b.footA === 0.5 && b.footB === 1));
  check('prop collide masuk blocked', m.blocked.some((b) => b.kind === 'tree'));
}

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);

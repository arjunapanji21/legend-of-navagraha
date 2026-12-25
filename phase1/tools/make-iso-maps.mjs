// Generator map isometric Legend of Navagraha — deterministik, tanpa acak.
// Menulis phase1/client/maps/town.json (36x36) dan field.json (40x40)
// dalam format kontrak terkunci (lihat shared/collision.js):
//   {name, orientation:'isometric', width, height, tilewidth:128,
//    tileheight:64, layers:[ground tilelayer kindId 1..6,
//    objects objectgroup]} — semua koordinat objek satuan GRID;
//   prop x,y = pusat footprint, blocked/portal/encounter x,y = sudut min.
// Jalankan: node phase1/tools/make-iso-maps.mjs
// Generator memvalidasi hasil sendiri (parseMap + spawn/NPC tidak
// terhalang + garis lurus spawn->portal dan spawn->NPC bebas) dan gagal
// dengan exit != 0 bila layout melanggar, jadi map rusak tidak tertulis
// diam-diam. Layout (keputusan):
//   TOWN: plaza batu 10x10 di tengah (gx/gy 13..23), fountain di (18,17),
//     spawn (18,20) selatan fountain, Surya (20.5,17.5) timur fountain,
//     Pedagang (14,21) depan stall barat (12.5,19.5), altar Graha di
//     utara plaza (18,11.5) diapit banner+pillar, jalan path ke portal
//     timur (rect gx33 gy16 2.5x4) diapit pillar/banner gerbang, jalan
//     barat ke stall, jalan selatan, kolam rect barat-laut (air+sand rim,
//     blocked), 4 rumah, stall kedua timur plaza, lamp plaza+jalan,
//     pohon di tepi, fence/crate/sign/rock sebagai aksen. Koridor garis
//     lurus spawn->portal dan spawn->kedua NPC sengaja dikosongkan.
//   FIELD: portal barat (rect gx0.5 gy18 2.5x4, keluar di (3,20) diapit
//     pillar/banner), jalan path ke timur lalu bercabang utara (elite)
//     dan selatan (orc camp), kolam tenggara + sungai timur-laut (air
//     blocked, sand rim), 5 zona encounter goblin/orc/elite (9 monster,
//     1 elite), altar reruntuhan di zona elite, pohon/batu tersebar,
//     camp orc dengan crate+fence. Koridor spawn->timur dikosongkan.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const C = require('../shared/collision.js');
const M = require('../shared/movement.js');
const EV = require('../shared/events.js');
const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'client', 'maps');

const G = { grass: 1, plaza: 2, path: 3, water: 4, sand: 5, dirt: 6 };

function makeBuilder(name, width, height) {
  const ground = new Array(width * height).fill(G.grass);
  const objects = [];
  let nextId = 1;
  const counters = {};
  const idx = (i, j) => j * width + i;
  // Cat tile rect [i0,i1) x [j0,j1) dengan kind id.
  function paint(kind, i0, j0, i1, j1) {
    for (let j = Math.max(0, j0); j < Math.min(height, j1); j++) {
      for (let i = Math.max(0, i0); i < Math.min(width, i1); i++) ground[idx(i, j)] = kind;
    }
  }
  // Kolam/sungai rect: sand rim 1 tile, water di dalam, blocked = water.
  function pond(i0, j0, i1, j1) {
    paint(G.sand, i0 - 1, j0 - 1, i1 + 1, j1 + 1);
    paint(G.water, i0, j0, i1, j1);
    objects.push({
      id: nextId++, name: 'water', type: 'blocked',
      x: i0, y: j0, width: i1 - i0, height: j1 - j0,
      properties: { kind: 'water' },
    });
  }
  function prop(kind, gx, gy, footA, footB, extra = {}) {
    counters[kind] = (counters[kind] || 0) + 1;
    objects.push({
      id: nextId++, name: kind + '-' + counters[kind], type: 'prop',
      x: gx, y: gy, width: footA * 2, height: footB * 2,
      properties: { kind, footA, footB, ...extra },
    });
  }
  function portal(gx, gy, w, h, to) {
    objects.push({
      id: nextId++, name: 'portal-' + to, type: 'portal',
      x: gx, y: gy, width: w, height: h, properties: { to },
    });
  }
  function spawn(gx, gy, entry) {
    objects.push({
      id: nextId++, name: 'spawn-' + entry, type: 'spawn',
      x: gx, y: gy, width: 0, height: 0, properties: { entry },
    });
  }
  function encounter(kind, gx, gy, w, h, count, elite = false) {
    objects.push({
      id: nextId++, name: 'encounter-' + kind, type: 'encounter',
      x: gx, y: gy, width: w, height: h,
      properties: { kind, count, elite },
    });
  }
  function build() {
    return {
      name, orientation: 'isometric', width, height,
      tilewidth: 128, tileheight: 64,
      layers: [
        { name: 'ground', type: 'tilelayer', data: ground },
        { name: 'objects', type: 'objectgroup', objects },
      ],
    };
  }
  return { paint, pond, prop, portal, spawn, encounter, build };
}

// ---------------------------------------------------------------- TOWN 36
function buildTown() {
  const b = makeBuilder('town', 36, 36);
  // Tanah: dirt di bawah rumah/altar/kebun dulu, lalu plaza + jalan,
  // terakhir kolam (sand+water menimpa apa pun di areanya).
  b.paint(G.dirt, 5, 9, 11, 15);    // rumah barat-laut
  b.paint(G.dirt, 24, 7, 31, 13);   // rumah timur-laut
  b.paint(G.dirt, 25, 23, 32, 30);  // rumah tenggara
  b.paint(G.dirt, 6, 24, 12, 30);   // rumah barat-daya
  b.paint(G.dirt, 15, 9, 21, 13);   // halaman altar
  b.paint(G.dirt, 4, 29, 12, 34);   // kebun barat-daya
  b.paint(G.dirt, 24, 29, 32, 34);  // kebun tenggara
  b.paint(G.plaza, 13, 13, 23, 23); // plaza batu tengah 10x10
  b.paint(G.path, 23, 17, 36, 20);  // jalan timur ke portal
  b.paint(G.path, 5, 19, 13, 21);   // jalan barat ke stall
  b.paint(G.path, 17, 23, 19, 34);  // jalan selatan
  b.paint(G.path, 17, 12, 19, 13);  // sambungan plaza -> altar
  b.pond(5, 5, 9, 8);               // kolam barat-laut (water 4x3)

  // Pusat plaza + altar.
  b.prop('fountain', 18, 17, 1.1, 1.1);
  b.prop('altar', 18, 11.5, 1.6, 1.0);
  b.prop('banner', 15.8, 11.5, 0.3, 0.3);
  b.prop('banner', 20.2, 11.5, 0.3, 0.3);
  b.prop('pillar', 16.2, 10, 0.35, 0.35);
  b.prop('pillar', 19.8, 10, 0.35, 0.35);
  // Rumah + stall.
  b.prop('house', 8, 12, 2.2, 1.8);
  b.prop('house', 27.5, 10, 2.2, 1.8);
  b.prop('house', 28.5, 26.5, 2.4, 2.0);
  b.prop('house', 9, 27, 2.2, 1.8);
  b.prop('stall', 12.5, 19.5, 1.2, 0.8); // lapak Pedagang (14,21)
  b.prop('stall', 23, 21.5, 1.2, 0.8);
  // Lamp plaza + jalan timur (di luar koridor spawn->portal).
  for (const [x, y] of [[14.5, 14.5], [21.5, 14.5], [14.5, 22.5], [21.5, 22.5],
                        [24, 16.5], [30, 20.5]]) b.prop('lamp', x, y, 0.25, 0.25);
  // Gerbang portal timur.
  b.prop('pillar', 32.5, 15.8, 0.35, 0.35);
  b.prop('pillar', 32.5, 20.2, 0.35, 0.35);
  b.prop('banner', 32, 15.5, 0.3, 0.3);
  b.prop('banner', 32, 21, 0.3, 0.3);
  // Pohon tepi + aksen.
  for (const [x, y] of [[4, 14], [6, 22], [11, 8], [24, 7], [31, 8],
                        [5, 31], [14, 30], [24, 31], [32, 29], [33, 12],
                        [12, 33], [33, 24]]) b.prop('tree', x, y, 0.45, 0.45);
  b.prop('fence', 15, 25, 1.0, 0.25);
  b.prop('fence', 21, 25, 1.0, 0.25);
  b.prop('fence', 6, 17.5, 1.0, 0.25);
  b.prop('crate', 13.8, 18.2, 0.35, 0.35);
  b.prop('crate', 22, 23, 0.35, 0.35);
  b.prop('crate', 25.5, 24, 0.35, 0.35);
  b.prop('sign', 25, 20.8, 0.3, 0.3);
  b.prop('sign', 19.5, 21.8, 0.3, 0.3);
  b.prop('rock', 10.5, 9.5, 0.5, 0.5);
  b.prop('rock', 30, 14, 0.5, 0.5);
  b.prop('rock', 12, 32, 0.5, 0.5);

  b.portal(33, 16, 2.5, 4, 'field');
  b.spawn(M.SPAWNS.town.x, M.SPAWNS.town.y, 'spawn');
  b.spawn(M.SPAWNS.townPortal.x, M.SPAWNS.townPortal.y, 'portal');
  return b.build();
}

// --------------------------------------------------------------- FIELD 40
function buildField() {
  const b = makeBuilder('field', 40, 40);
  b.paint(G.dirt, 7, 28, 15, 36);   // camp orc selatan
  b.paint(G.dirt, 26, 10, 35, 18);  // tanah elite timur-laut
  b.paint(G.path, 0, 19, 25, 22);   // jalan utama barat -> timur
  b.paint(G.path, 23, 6, 25, 19);   // cabang utara ke elite
  b.paint(G.path, 13, 22, 15, 33);  // cabang selatan ke camp orc
  b.pond(28, 27, 35, 33);           // kolam tenggara (water 7x6)
  b.pond(30, 4, 38, 8);             // sungai timur-laut (water 8x4)

  // Gerbang portal barat (keluar di (3,20), koridor ke timur kosong).
  b.prop('pillar', 3.8, 17.5, 0.35, 0.35);
  b.prop('pillar', 3.8, 22.5, 0.35, 0.35);
  b.prop('banner', 4.5, 17.2, 0.3, 0.3);
  b.prop('banner', 4.5, 22.8, 0.3, 0.3);
  b.prop('sign', 5, 18.2, 0.3, 0.3);
  b.prop('lamp', 10, 18.3, 0.25, 0.25);
  b.prop('lamp', 18, 21.8, 0.25, 0.25);
  // Altar reruntuhan zona elite + camp orc.
  b.prop('altar', 31, 13, 1.2, 0.8);
  b.prop('pillar', 28.5, 11, 0.35, 0.35);
  b.prop('pillar', 33.5, 15, 0.35, 0.35);
  b.prop('crate', 10, 30.5, 0.35, 0.35);
  b.prop('crate', 11, 31.5, 0.35, 0.35);
  b.prop('fence', 8, 27.5, 1.0, 0.25);
  b.prop('fence', 13, 34.5, 1.0, 0.25);
  // Pohon + batu tersebar (di luar koridor jalan utama gy~20).
  for (const [x, y] of [[5, 6], [10, 5], [15, 8], [22, 5], [12, 16],
                        [6, 24], [16, 33], [24, 34], [35, 22], [37, 14],
                        [4, 34], [36, 36], [20, 14], [26, 24]]) {
    b.prop('tree', x, y, 0.45, 0.45);
  }
  b.prop('rock', 15, 22.3, 0.5, 0.5);
  b.prop('rock', 24, 12, 0.5, 0.5);
  b.prop('rock', 33, 24.5, 0.5, 0.5);
  b.prop('rock', 7, 15, 0.5, 0.5);

  b.encounter('goblin', 6, 10, 7, 6, 3);
  b.encounter('goblin', 18, 26, 6, 5, 2);
  b.encounter('goblin', 30, 18, 6, 5, 1);
  b.encounter('orc', 8, 29, 7, 6, 2);
  b.encounter('elite', 27, 11, 8, 7, 1, true);

  b.portal(0.5, 18, 2.5, 4, 'town');
  b.spawn(M.SPAWNS.field.x, M.SPAWNS.field.y, 'portal');
  return b.build();
}

// ------------------------------------------------------------- validasi
function lineFree(map, x0, y0, x1, y1) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.05));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (C.isBlocked(map, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
  }
  return true;
}

function validate(json, name) {
  const map = C.parseMap(json, name);
  const errors = [];
  if (map.width !== M.BOUNDS[name].w || map.height !== M.BOUNDS[name].h) {
    errors.push(name + ': ukuran != BOUNDS movement');
  }
  for (const s of map.spawns) {
    if (C.isBlocked(map, s.gx, s.gy)) errors.push(name + ': spawn ' + s.entry + ' terhalang');
  }
  if (map.portals.length !== 1) errors.push(name + ': portal harus tepat 1');
  const p = map.portals[0];
  const spawn0 = map.spawns.find((s) => s.entry === 'spawn') || map.spawns[0];
  if (!lineFree(map, spawn0.gx, spawn0.gy, p.gx + p.w / 2, p.gy + p.h / 2)) {
    errors.push(name + ': garis spawn->portal terhalang');
  }
  for (const npc of EV.npcsForMap(name)) {
    if (C.isBlocked(map, npc.x, npc.y)) errors.push(name + ': NPC ' + npc.id + ' terhalang');
    if (!lineFree(map, spawn0.gx, spawn0.gy, npc.x, npc.y)) {
      errors.push(name + ': garis spawn->NPC ' + npc.id + ' terhalang');
    }
  }
  for (const prop of map.props) {
    if (prop.gx - prop.footA < 0 || prop.gy - prop.footB < 0 ||
        prop.gx + prop.footA > map.width || prop.gy + prop.footB > map.height) {
      errors.push(name + ': prop ' + prop.name + ' keluar batas');
    }
  }
  return errors;
}

const maps = { town: buildTown(), field: buildField() };
const errors = [...validate(maps.town, 'town'), ...validate(maps.field, 'field')];
if (errors.length) {
  console.error('make-iso-maps: layout tidak sah:\n- ' + errors.join('\n- '));
  process.exit(1);
}
for (const [name, json] of Object.entries(maps)) {
  const file = join(outDir, name + '.json');
  writeFileSync(file, JSON.stringify(json, null, 1) + '\n');
  const map = C.parseMap(json, name);
  console.log(file + ': ' + map.width + 'x' + map.height +
    ', props=' + map.props.length + ', blocked=' + map.blocked.length +
    ', portals=' + map.portals.length + ', spawns=' + map.spawns.length +
    ', encounters=' + map.encounters.length);
}

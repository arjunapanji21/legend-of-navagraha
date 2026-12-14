// Buat ulang phase1/client/maps/town.json + field.json (format Tiled JSON).
// Jalankan: node phase1/tools/make-maps.mjs
// Map hasil skrip ini adalah SUMBER KEBENARAN yang juga bisa dibuka/diedit
// langsung di editor Tiled — sesudah diedit manual di Tiled, jangan jalankan
// skrip ini lagi kecuali memang ingin mengembalikan layout awal ini.
//
// Konvensi (lihat juga phase1/shared/collision.js):
//   tile 32x32 orthogonal; town 64x36 tile (2048x1152), field 60x40 (1920x1280)
//   layer "ground"  = tile visual (gid tileset.png 1..16), bukan collision
//   layer "objects" = prop/blocked (collision, rect footprint di tanah,
//                     y+height = base Y untuk Y-sorting), portal, spawn,
//                     encounter. Spawn & titik tiba portal TIDAK terhalang.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const T = 32;
let nextId = 1;
const props = (obj) => Object.entries(obj).map(([name, value]) => ({
  name, type: typeof value === 'boolean' ? 'bool' : typeof value === 'number' ? 'int' : 'string', value,
}));
const rect = (type, name, x, y, w, h, p = {}) => ({
  id: nextId++, name, type, x, y, width: w, height: h, rotation: 0, visible: true,
  properties: props(p),
});
const point = (type, name, x, y, p = {}) => rect(type, name, x, y, 0, 0, p);
const prop = (kind, name, x, y, w, h, displayHeight, extra = {}) =>
  rect('prop', name, x, y, w, h, { kind, displayHeight, collide: true, ...extra });
const tree = (cx, baseY, flip = false) =>
  prop('tree', 'pohon', cx - 24, baseY - 32, 48, 32, 190, flip ? { flip: true } : {});

function ground(w, h, paint) {
  const data = new Array(w * h).fill(1);
  const set = (x, y, gid) => { if (x >= 0 && y >= 0 && x < w && y < h) data[y * w + x] = gid; };
  const fill = (x, y, fw, fh, gid) => {
    for (let j = y; j < y + fh; j++) for (let i = x; i < x + fw; i++) {
      set(i, j, typeof gid === 'function' ? gid(i, j) : gid);
    }
  };
  // Rumput dasar dengan variasi deterministik.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = (x * 7 + y * 13) % 23;
    if (n === 0) set(x, y, 13); else if (n % 5 === 0) set(x, y, 2);
  }
  paint(set, fill);
  return data;
}

function tiledMap(name, label, w, h, data, objects) {
  return {
    compressionlevel: -1, infinite: false, orientation: 'orthogonal',
    renderorder: 'right-down', tiledversion: '1.10.2', version: '1.10',
    type: 'map', name, width: w, height: h, tilewidth: T, tileheight: T,
    nextlayerid: 3, nextobjectid: nextId,
    properties: props({ label }),
    tilesets: [{
      columns: 8, firstgid: 1, image: 'tileset.png', imageheight: 64, imagewidth: 256,
      margin: 0, name: 'tileset', spacing: 0, tilecount: 16, tileheight: T, tilewidth: T,
    }],
    layers: [
      { id: 1, name: 'ground', type: 'tilelayer', width: w, height: h, x: 0, y: 0, opacity: 1, visible: true, data },
      { id: 2, name: 'objects', type: 'objectgroup', draworder: 'topdown', opacity: 1, visible: true, objects },
    ],
  };
}

// ---------------- Town: Kota Awal 64x36 ----------------
nextId = 1;
const townGround = ground(64, 36, (set, fill) => {
  fill(0, 16, 64, 4, 5);            // jalan tanah barat-timur ke gerbang
  fill(30, 0, 4, 36, 5);            // jalan tanah utara-selatan
  fill(20, 9, 24, 18, (x, y) => ((x + y) % 2 ? 3 : 4)); // plaza batu tengah
  fill(28, 14, 8, 5, 6);            // pasir di sekitar air mancur
  fill(0, 0, 64, 1, 16); fill(0, 35, 64, 1, 16);       // pagar tanaman tepi
  fill(0, 0, 1, 36, 16);
  fill(63, 0, 1, 16, 16); fill(63, 20, 1, 16, 16);     // celah gerbang timur y16..19
});
const townObjects = [
  rect('blocked', 'batas-utara', 0, 0, 2048, 32, { kind: 'border' }),
  rect('blocked', 'batas-selatan', 0, 1120, 2048, 32, { kind: 'border' }),
  rect('blocked', 'batas-barat', 0, 0, 32, 1152, { kind: 'border' }),
  rect('blocked', 'batas-timur-atas', 2016, 0, 32, 512, { kind: 'border' }),
  rect('blocked', 'batas-timur-bawah', 2016, 640, 32, 512, { kind: 'border' }),
  prop('house', 'rumah-barat-laut', 128, 256, 256, 96, 260),
  prop('house', 'rumah-timur-laut', 1664, 256, 256, 96, 235, { flip: true }),
  prop('house', 'rumah-barat-daya', 128, 864, 256, 96, 260, { flip: true }),
  prop('house', 'rumah-timur-daya', 1664, 864, 256, 96, 235),
  prop('stall', 'lapak-barat', 416, 480, 192, 64, 180),
  prop('stall', 'lapak-timur', 1440, 480, 192, 64, 180, { flip: true }),
  prop('fountain', 'air-mancur', 928, 496, 192, 64, 170),
  prop('crate', 'peti-barat', 640, 576, 96, 48, 80),
  prop('crate', 'peti-timur', 1312, 576, 96, 48, 80, { flip: true }),
  prop('sign', 'papan-penunjuk', 1248, 736, 32, 32, 90),
  prop('pillar', 'pilar-gerbang-utara', 1888, 416, 64, 64, 175),
  prop('pillar', 'pilar-gerbang-selatan', 1888, 672, 64, 64, 175),
  tree(120, 192), tree(1432, 160, true), tree(120, 736, true),
  tree(760, 1056), tree(1944, 1056, true),
  rect('portal', 'gerbang-timur', 1952, 512, 96, 128, { to: 'field' }),
  point('spawn', 'spawn-awal', 1024, 714, { entry: 'spawn' }),
  point('spawn', 'tiba-portal', 1833, 576, { entry: 'portal' }),
];
const town = tiledMap('town', 'Kota Awal', 64, 36, townGround, townObjects);

// ---------------- Field: Padang Rumput 60x40 ----------------
nextId = 1;
const fieldGround = ground(60, 40, (set, fill) => {
  fill(0, 0, 60, 5, (x, y) => ((x * 3 + y) % 4 === 0 ? 2 : 16)); // hutan utara
  fill(0, 15, 60, 4, 5);            // jalan tanah barat-timur dari portal
  fill(28, 15, 4, 21, 14);          // jalan batu ke selatan
  fill(39, 23, 12, 9, 6);           // pasir tepi kolam
  fill(40, 24, 10, 7, (x, y) => ((x + y) % 2 ? 7 : 8)); // kolam
  fill(6, 7, 14, 8, 2); fill(26, 7, 12, 7, 2); fill(40, 7, 14, 7, 2); // petak rumput encounter
  fill(8, 22, 14, 10, 2); fill(26, 26, 10, 8, 2);
  fill(0, 39, 60, 1, 16); fill(59, 0, 1, 40, 16);      // tepi selatan/timur
  fill(0, 0, 1, 14, 16); fill(0, 20, 1, 20, 16);       // celah portal barat y14..19
});
const fieldObjects = [
  rect('blocked', 'hutan-utara', 0, 0, 1920, 160, { kind: 'forest' }),
  rect('blocked', 'batas-selatan', 0, 1248, 1920, 32, { kind: 'border' }),
  rect('blocked', 'batas-timur', 1888, 0, 32, 1280, { kind: 'border' }),
  rect('blocked', 'batas-barat-atas', 0, 0, 32, 448, { kind: 'border' }),
  rect('blocked', 'batas-barat-bawah', 0, 640, 32, 640, { kind: 'border' }),
  rect('blocked', 'kolam', 1280, 768, 320, 224, { kind: 'water' }),
  prop('rock', 'batu-besar-barat', 512, 1088, 128, 64, 90),
  prop('rock', 'batu-tengah', 864, 960, 96, 48, 70),
  prop('rock', 'batu-timur', 1664, 960, 128, 64, 90, { flip: true }),
  prop('fence', 'pagar-selatan-barat', 128, 1184, 384, 32, 56),
  prop('fence', 'pagar-selatan-timur', 1408, 1184, 384, 32, 56),
  tree(160, 480), tree(320, 512, true), tree(576, 448), tree(864, 432, true),
  tree(1120, 416), tree(1376, 448, true), tree(1600, 432), tree(1808, 416, true),
  tree(192, 1120, true), tree(544, 1216), tree(928, 1184, true),
  tree(1216, 1216), tree(1520, 1152, true), tree(1808, 1184),
  tree(1840, 896), tree(80, 1024, true),
  rect('encounter', 'zona-goblin', 192, 224, 448, 256, { kind: 'goblin', count: 3 }),
  rect('encounter', 'zona-orc', 832, 224, 384, 224, { kind: 'orc', count: 2 }),
  rect('encounter', 'zona-skeleton', 1280, 224, 448, 224, { kind: 'skeleton', count: 2 }),
  rect('encounter', 'zona-wolf', 256, 704, 448, 320, { kind: 'wolf', count: 1 }),
  rect('encounter', 'zona-elite', 832, 832, 320, 256, { kind: 'elite', count: 1, elite: true }),
  rect('portal', 'gerbang-barat', 0, 448, 64, 192, { to: 'town' }),
  point('spawn', 'tiba-portal', 86, 531, { entry: 'portal' }),
];
const field = tiledMap('field', 'Padang Rumput', 60, 40, fieldGround, fieldObjects);

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'client', 'maps');
mkdirSync(dir, { recursive: true });
for (const [file, map] of [['town.json', town], ['field.json', field]]) {
  writeFileSync(join(dir, file), JSON.stringify(map, null, 1) + '\n');
  console.log(file, map.width + 'x' + map.height, 'tile,', map.layers[1].objects.length, 'objek');
}

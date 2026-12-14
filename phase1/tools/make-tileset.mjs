// Buat ulang phase1/client/maps/tileset.png — placeholder pixel tiles.
// Hanya Node built-ins (zlib). Jalankan: node phase1/tools/make-tileset.mjs
// Tile 32x32, 8 kolom x 2 baris = 256x64, gid Tiled 1..16:
//   1 grass        2 grass-dark   3 plaza        4 plaza-dark
//   5 dirt-road    6 sand         7 water        8 water-deep
//   9 wood         10 roof        11 wall        12 stone
//   13 grass-flower 14 stone-path 15 bridge      16 hedge/forest
// Palet mengikuti arah art pixel: outline burgundy-brown hangat, armor
// silver-blue + trim emas hero. Ini PLACEHOLDER yang mudah diganti tile
// final — bukan aset final. Piksel crisp, pola deterministik (hash).
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const TILE = 32, COLS = 8, ROWS = 2;
const W = TILE * COLS, H = TILE * ROWS;
const px = new Uint8Array(W * H * 4);

const C = {
  outline: [0x4a, 0x2c, 0x2a], gold: [0xd9, 0xa4, 0x41], cream: [0xf2, 0xe3, 0xc6],
  silver: [0x8f, 0xb4, 0xd6], steel: [0x5b, 0x7f, 0xa6],
};
function hash(x, y, s) {
  let h = (x * 374761393 + y * 668265263 + s * 974634211) >>> 0;
  h = (h ^ (h >> 13)) >>> 0; h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
function set(tx, ty, x, y, rgb) {
  const i = ((ty * TILE + y) * W + tx * TILE + x) * 4;
  px[i] = rgb[0]; px[i + 1] = rgb[1]; px[i + 2] = rgb[2]; px[i + 3] = 255;
}
const shade = (rgb, f) => rgb.map((v) => Math.max(0, Math.min(255, Math.round(v * f))));

// Setiap tile: fungsi (x,y,noise) -> warna. Tepi tile diberi garis outline
// tipis di sisi bawah/kanan agar grid terbaca sebagai pixel art, bukan blur.
const TILES = [
  (x, y, n) => shade([0x6f, 0xa8, 0x4e], 0.92 + n * 0.16),                    // 1 grass
  (x, y, n) => shade([0x4e, 0x7d, 0x3a], 0.9 + n * 0.18),                     // 2 grass-dark
  (x, y, n) => (x % 16 === 0 || y % 16 === 0) ? C.outline
    : shade([0xc9, 0xb8, 0x9a], 0.94 + n * 0.1),                              // 3 plaza
  (x, y, n) => (x % 16 === 0 || y % 16 === 0) ? C.outline
    : shade([0xa8, 0x94, 0x74], 0.94 + n * 0.1),                              // 4 plaza-dark
  (x, y, n) => shade([0xb0, 0x86, 0x56], 0.9 + n * 0.18),                     // 5 dirt-road
  (x, y, n) => shade([0xe3, 0xcf, 0x9e], 0.95 + n * 0.09),                    // 6 sand
  (x, y, n) => ((x + y * 2) % 13 === 0) ? C.silver
    : shade([0x3e, 0x7c, 0xb8], 0.92 + n * 0.14),                             // 7 water
  (x, y, n) => ((x * 2 + y) % 17 === 0) ? C.steel
    : shade([0x2c, 0x5a, 0x8c], 0.92 + n * 0.14),                             // 8 water-deep
  (x, y, n) => (y % 8 === 0) ? C.outline : shade([0x8a, 0x62, 0x3c], 0.92 + n * 0.14), // 9 wood
  (x, y, n) => (y % 8 === 7) ? C.outline : shade([0x8e, 0x3b, 0x34], 0.9 + n * 0.16),  // 10 roof burgundy
  (x, y, n) => shade(C.cream, 0.94 + n * 0.08),                               // 11 wall
  (x, y, n) => ((x + 8) % 16 === 0 || y % 16 === 0) ? C.outline
    : shade([0x93, 0xa3, 0xb4], 0.92 + n * 0.12),                             // 12 stone silver-blue
  (x, y, n) => (n > 0.965) ? C.gold : (n > 0.945 ? [0xe8, 0x8f, 0xb0]
    : shade([0x6f, 0xa8, 0x4e], 0.92 + n * 0.16)),                            // 13 grass-flower
  (x, y, n) => (Math.hypot(x - 16, y - 16) > 13) ? shade([0x6f, 0xa8, 0x4e], 0.95)
    : shade([0xb8, 0xa8, 0x8c], 0.92 + n * 0.12),                             // 14 stone-path
  (x, y, n) => (x % 8 === 0) ? C.outline : shade([0x9c, 0x72, 0x44], 0.92 + n * 0.14), // 15 bridge
  (x, y, n) => shade([0x35, 0x5c, 0x2e], 0.82 + n * 0.3),                     // 16 hedge/forest
];

for (let t = 0; t < TILES.length; t++) {
  const tx = t % COLS, ty = Math.floor(t / COLS);
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    set(tx, ty, x, y, TILES[t](x, y, hash(x, y, t + 1)));
  }
}

// --- PNG encoder minimum (RGBA, filter 0) ---
const CRC_TABLE = (() => {
  const tab = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tab[n] = c;
  }
  return tab;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const raw = Buffer.alloc(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0;
  Buffer.from(px.buffer, y * W * 4, W * 4).copy(raw, y * (1 + W * 4) + 1);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
]);

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'client', 'maps', 'tileset.png');
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, png);
console.log('tileset.png ditulis:', out, png.length, 'byte,', W + 'x' + H + ', 16 tile 32px');

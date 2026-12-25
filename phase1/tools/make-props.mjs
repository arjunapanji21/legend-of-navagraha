// Buat phase1/client/maps/props/<kind>.png — sprite props dunia pixel art prosedural.
// Hanya Node built-ins. Jalankan: node phase1/tools/make-props.mjs
//
// Kind = nilai properti "kind" objek Tiled (house, stall, fountain, tree,
// pillar, crate, sign, fence, rock). Client memuat file ini sebagai tekstur
// 'prop-<kind>'; bila gagal dimuat, client kembali ke placeholder Graphics.
// Ukuran seni = setengah ukuran tampil (1 piksel seni = 2 px dunia, sama
// dengan tileset). Pangkal visual = baris paling bawah PNG (origin 0.5, 1).
// Gaya: 45° top-down 3/4, outline burgundy-brown, shading 3 tingkat, cahaya
// kiri-atas (ART-STYLE-PIXEL.md). Ini pengganti placeholder yang layak tampil,
// BUKAN pengganti karya seniman pixel art.
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Canvas, hex, mix, shade, hash, bayer, OUTLINE } from './pixel-lib.mjs';

const R = (a, b, c) => [hex(a), hex(b), hex(c)];
const WOOD = R(0x5a3a24, 0x80553a, 0xa87a50);
const WOOD_DK = hex(0x4a2e1e);
const PLASTER = R(0xc9b48a, 0xe4d3ad, 0xf4e8cc);
const ROOF = R(0x6e2a26, 0x96392f, 0xbf5a40);
const STONE = R(0x6e6658, 0x948a76, 0xb9ae96);
const GOLD = R(0x8a6420, 0xc99a3a, 0xe8c86a);
const LEAF = R(0x2f5e2c, 0x4a8236, 0x79ad4a);
const LEAF_DEEP = hex(0x1d3a20);
const GLASS = R(0x24364a, 0x3c5a74, 0x8fb8cc);
const RED = R(0x7a2a26, 0xb03a2e, 0xd8604a);
const CREAM = R(0xc9b48a, 0xeadcb6, 0xfff3d6);
const WATER = R(0x2d6690, 0x3a7fa8, 0x7cc0d8);
const FOAM = hex(0xd6eef0);
const IRON = R(0x3c3a40, 0x5a5860, 0x8a8890);

// Tingkat terang bola (cahaya kiri-atas) -> 0..1.
const sphereV = (nx, ny) => 0.56 - 0.42 * (nx * 0.6 + ny * 0.8) - 0.18 * (nx * nx + ny * ny);
const pick3 = (r, v, x, y, d = 0.1) => {
  const t = v + (bayer(x, y) - 0.5) * d * 2;
  return t < 0.36 ? r[0] : t < 0.68 ? r[1] : r[2];
};
// Geser gambar ke bawah sampai baris isi terbawah = baris terakhir kanvas.
function alignBottom(c) {
  let bottom = -1;
  for (let y = c.h - 1; y >= 0 && bottom < 0; y--) for (let x = 0; x < c.w; x++) if (c.alpha(x, y)) { bottom = y; break; }
  const dy = c.h - 1 - bottom;
  if (dy <= 0) return c;
  const out = new Canvas(c.w, c.h); out.blit(c, 0, dy); return out;
}

// ---------------- Rumah (144x130 -> tampil 288x260) ----------------
function house() {
  const c = new Canvas(144, 130);
  // Cerobong batu (di belakang atap).
  c.rect(102, 2, 12, 20, (x, y) => (y % 4 === 3 ? STONE[0] : x < 105 ? STONE[2] : x > 111 ? STONE[0] : STONE[1]));
  c.rect(100, 0, 16, 3, STONE[2]);
  // Atap: trapesium lereng depan, sirap bertingkat dengan sambungan selang-seling.
  const top = 10, eave = 62, xl = (y) => 18 - (y - top) * 14 / (eave - top), xr = (y) => 126 + (y - top) * 14 / (eave - top);
  c.poly([[18, top], [126, top], [140, eave], [4, eave]], (x, y) => {
    const ly = (y - top) % 6, row = Math.floor((y - top) / 6), off = (row % 2) * 5;
    const u = (x - xl(y)) / (xr(y) - xl(y));
    if (ly === 5 || (x + off) % 10 === 0) return ROOF[0];
    let col = ly === 0 ? ROOF[2] : ly === 4 ? shade(ROOF[1], 0.85) : ROOF[1];
    if (u < 0.07) col = ly === 5 ? ROOF[1] : ROOF[2];      // tepi kiri kena cahaya
    else if (u > 0.93) col = ROOF[0];                       // tepi kanan teduh
    if (hash(x, y, 3) > 0.97) col = shade(col, 0.88);
    return col;
  });
  c.rect(16, 7, 112, 4, (x, y) => (y === 7 ? ROOF[2] : y === 10 ? hex(0x4e1c1a) : ROOF[1])); // bubungan
  for (let x = 20; x < 126; x += 8) c.set(x, 8, ROOF[0]);
  c.rect(6, 62, 132, 3, (x, y) => (y === 62 ? WOOD[1] : WOOD_DK));                       // lis atap
  // Dinding plester + bayangan atap di bagian atas.
  c.rect(12, 65, 121, 46, (x, y) => (y < 70 ? PLASTER[0] : (hash(x, y, 5) > 0.96 ? PLASTER[0] : x < 30 ? PLASTER[2] : PLASTER[1])));
  for (const px of [12, 56, 85, 129]) c.rect(px, 65, 4, 46, (x) => (x === px ? WOOD[2] : x === px + 3 ? WOOD[0] : WOOD[1])); // tiang kayu
  c.rect(12, 93, 121, 3, (x, y) => (y === 93 ? WOOD[2] : WOOD[0]));                     // balok tengah
  // Fondasi batu.
  c.rect(10, 108, 125, 14, (x, y) => {
    const row = Math.floor((y - 108) / 5), ly = (y - 108) % 5, off = (row % 2) * 5;
    if (ly === 4 || (x + off) % 11 === 0) return STONE[0];
    return ly === 0 ? STONE[2] : (hash(Math.floor((x + off) / 11), row, 7) > 0.5 ? STONE[1] : shade(STONE[1], 0.93));
  });
  // Jendela + kotak bunga.
  for (const wx of [26, 99]) {
    c.rect(wx - 2, 70, 23, 19, WOOD_DK);
    c.rect(wx, 72, 19, 15, (x, y) => ((x - wx) + (y - 72) < 6 && (x - wx) + (y - 72) > 2 ? GLASS[2] : (y - 72) < 4 ? GLASS[0] : GLASS[1]));
    c.rect(wx + 9, 72, 1, 15, WOOD[1]); c.rect(wx, 79, 19, 1, WOOD[1]);
    c.rect(wx + 12, 81, 3, 3, hex(0xf0b850));                                            // cahaya lilin hangat
    c.rect(wx - 2, 89, 23, 4, (x, y) => (y === 89 ? WOOD[2] : WOOD[0]));
    for (let k = 0; k < 7; k++) {
      const fx = wx - 1 + k * 3, colr = [RED[2], hex(0xf0c64a), hex(0xe58aa8)][k % 3];
      c.set(fx, 87, LEAF[1]); c.set(fx + 1, 88, LEAF[0]); c.set(fx, 86, colr); c.set(fx + 1, 87, LEAF[2]);
    }
  }
  // Pintu melengkung dengan papan vertikal.
  c.ellipse(72, 86, 11, 6, WOOD_DK);
  c.rect(61, 86, 23, 36, WOOD_DK);
  c.ellipse(72, 87, 9, 5, (x) => ((x - 63) % 5 === 0 ? WOOD[0] : x < 68 ? WOOD[2] : WOOD[1]));
  c.rect(63, 87, 19, 34, (x) => ((x - 63) % 5 === 0 ? WOOD[0] : x < 68 ? WOOD[2] : WOOD[1]));
  c.rect(63, 98, 19, 2, WOOD[0]);
  c.rect(78, 104, 2, 2, GOLD[2]); c.set(79, 105, GOLD[0]);
  c.rect(57, 121, 31, 4, (x, y) => (y === 121 ? STONE[2] : STONE[1]));                 // anak tangga
  // Papan nama toko (ikon cangkir) menggantung di atas pintu.
  c.rect(64, 70, 16, 1, IRON[1]); c.set(66, 71, IRON[1]); c.set(77, 71, IRON[1]);
  c.rect(63, 72, 18, 11, WOOD_DK); c.rect(64, 73, 16, 9, CREAM[1]); c.rect(64, 73, 16, 1, CREAM[2]);
  c.rect(69, 75, 5, 5, WOOD[0]); c.rect(74, 76, 2, 2, WOOD[0]); c.rect(70, 76, 3, 1, CREAM[2]);
  // Tong di samping rumah.
  barrel(c, 120, 106, 9, 16);
  return alignBottom(c.outline(OUTLINE));
}

function barrel(c, x0, y0, w, h) {
  c.rect(x0, y0, w, h, (x, y) => {
    const u = (x - x0) / (w - 1);
    if ((y - y0) === Math.floor(h * 0.25) || (y - y0) === Math.floor(h * 0.72)) return u < 0.3 ? IRON[2] : IRON[1];
    if ((x - x0) % 3 === 2) return WOOD[0];
    return u < 0.3 ? WOOD[2] : u > 0.75 ? WOOD[0] : WOOD[1];
  });
  c.ellipse(x0 + w / 2, y0, w / 2, 2.5, (x, y) => (y < y0 ? WOOD[2] : WOOD[1]));
  c.ellipse(x0 + w / 2, y0, w / 2 - 2, 1.4, WOOD_DK);
}

// ---------------- Pohon (75x95 -> tampil 150x190) ----------------
function tree() {
  const c = new Canvas(75, 95);
  // Batang + akar melebar.
  c.poly([[32, 62], [43, 62], [44, 86], [50, 92], [25, 92], [31, 86]], (x, y) => {
    const u = (x - 30) / 16;
    if (hash(x, Math.floor(y / 3), 9) > 0.86) return WOOD_DK;
    return u < 0.3 ? WOOD[2] : u > 0.7 ? WOOD[0] : WOOD[1];
  });
  const blobs = [[37, 30, 22], [19, 44, 15], [56, 44, 15], [29, 56, 14], [47, 57, 13], [37, 15, 13], [23, 23, 12], [52, 25, 12]];
  blobs.forEach(([bx, by, r], i) => {
    c.ellipse(bx, by, r, r * 0.92, (x, y, nx, ny) => {
      const d = Math.hypot(nx, ny);
      if (d > 0.86 && nx + ny > 0.4) return LEAF_DEEP;             // rim gelap kanan-bawah pemisah rumpun
      const global = (y - 10) / 60 * 0.22;                           // kanopi bawah lebih teduh
      const v = sphereV(nx, ny) - global + (hash(x, y, 20 + i) - 0.5) * 0.22;
      return v < 0.22 ? LEAF_DEEP : pick3(LEAF, v, x, y);
    });
  });
  // Gugus daun kecil terang di permukaan atas.
  for (let k = 0; k < 40; k++) {
    const x = 14 + Math.floor(hash(k, 1, 33) * 46), y = 6 + Math.floor(hash(k, 2, 33) * 48);
    if (c.get(x, y) && c.get(x, y)[0] === LEAF[1][0] && c.get(x, y)[1] === LEAF[1][1]) { c.set(x, y, LEAF[2]); c.set(x + 1, y + 1, LEAF[0]); }
  }
  return alignBottom(c.outline(OUTLINE));
}

// ---------------- Lapak pasar (108x90 -> tampil 216x180) ----------------
function stall() {
  const c = new Canvas(108, 90);
  c.rect(11, 22, 3, 62, WOOD[0]); c.rect(94, 22, 3, 62, WOOD[0]);                        // tiang belakang
  c.rect(12, 40, 84, 16, (x, y) => (y % 5 === 0 ? WOOD_DK : WOOD[0]));                   // dinding belakang teduh
  // Kanopi bergaris miring (atas belakang -> depan bawah), tepi depan berlekuk.
  c.poly([[8, 12], [100, 12], [106, 38], [2, 38]], (x, y) => {
    const t = (y - 12) / 26, xl = 8 - 6 * t, xr = 100 + 6 * t, u = (x - xl) / (xr - xl);
    const stripe = Math.floor(u * 8) % 2;
    const rr = stripe ? CREAM : RED;
    return t < 0.2 ? rr[0] : u < 0.06 ? rr[2] : rr[1];
  });
  for (let s = 0; s < 8; s++) {
    const cx = 2 + 104 * (s + 0.5) / 8, rr = s % 2 ? CREAM : RED;
    c.ellipse(cx, 38, 6.5, 4, (x, y) => (y > 39 ? rr[0] : rr[1]));
  }
  // Meja: permukaan atas (terlihat dari atas 3/4) + muka depan papan.
  c.rect(5, 54, 98, 6, (x, y) => (y === 54 ? WOOD[2] : (x % 12 === 0 ? WOOD[0] : hash(x, y, 4) > 0.92 ? WOOD[0] : WOOD[1])));
  c.rect(5, 60, 98, 26, (x, y) => ((y - 60) % 6 === 5 ? WOOD_DK : x < 20 ? WOOD[2] : WOOD[1]));
  c.rect(5, 60, 98, 2, WOOD_DK);
  // Dagangan: apel, jeruk, labu hijau, kendi.
  const fruit = (cx, cy, r, rr) => c.ellipse(cx, cy, r, r, (x, y, nx, ny) => pick3(rr, sphereV(nx, ny), x, y));
  for (const [dx, dy] of [[0, 0], [5, 1], [2, -3], [9, -1], [7, -4]]) fruit(18 + dx, 52 + dy, 2.6, RED);
  for (const [dx, dy] of [[0, 0], [5, 0], [2, -3], [8, -3]]) fruit(40 + dx, 52 + dy, 2.6, R(0xa8561e, 0xe08a2a, 0xf6c060));
  fruit(63, 50, 5, R(0x2f5e2c, 0x5a9a3a, 0x9ccc5a)); fruit(72, 52, 4, R(0x2f5e2c, 0x5a9a3a, 0x9ccc5a));
  for (const kx of [84, 94]) {
    c.ellipse(kx, 50, 4, 5, (x, y, nx, ny) => pick3(R(0x7a3a22, 0xb0603a, 0xd88a5a), sphereV(nx, ny), x, y));
    c.rect(kx - 2, 43, 4, 2, hex(0x7a3a22));
  }
  c.rect(2, 36, 4, 52, (x) => (x === 2 ? WOOD[2] : WOOD[1])); c.rect(102, 36, 4, 52, (x) => (x === 105 ? WOOD[0] : WOOD[1])); // tiang depan
  return alignBottom(c.outline(OUTLINE));
}

// ---------------- Air mancur (108x85 -> tampil 216x170) ----------------
function fountain() {
  const c = new Canvas(108, 85);
  const cx = 54, cy = 58, rx = 50, ry = 17, wall = 11;
  // Dinding depan kolam (silinder): balok batu bergrout.
  for (let x = cx - rx; x <= cx + rx; x++) {
    const nx = (x + 0.5 - cx) / rx; if (Math.abs(nx) > 1) continue;
    const yb = cy + ry * Math.sqrt(1 - nx * nx);
    for (let y = cy; y <= yb + wall; y++) {
      const ly = Math.round(y - yb + wall);
      let col = nx < -0.45 ? STONE[2] : nx > 0.5 ? STONE[0] : STONE[1];
      if (Math.round(nx * 9 + (ly > wall / 2 ? 0.5 : 0)) !== Math.round((x + 1.5 - cx) / rx * 9 + (ly > wall / 2 ? 0.5 : 0))) col = STONE[0];
      if (ly === Math.floor(wall / 2)) col = STONE[0];
      c.set(x, y, col);
    }
  }
  // Bibir kolam (atas) lalu air.
  c.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => (ny < -0.2 && nx < 0.3 ? STONE[2] : STONE[1]));
  c.ellipse(cx, cy, rx - 6, ry - 4, (x, y, nx, ny) => {
    if (ny < -0.62) return WATER[0];                                   // bayangan bibir
    const n = hash(x, y, 44);
    return n > 0.93 ? WATER[2] : (Math.floor(x / 3) + y) % 9 === 0 ? WATER[2] : WATER[1];
  });
  // Tiang tengah + mangkuk atas.
  c.rect(49, 26, 11, 34, (x) => (x < 52 ? STONE[2] : x > 57 ? STONE[0] : STONE[1]));
  c.rect(47, 54, 15, 5, (x, y) => (y === 54 ? STONE[2] : STONE[1]));
  c.ellipse(54, 31, 19, 7, (x, y, nx, ny) => (ny > 0.2 ? STONE[0] : STONE[1]));       // bawah mangkuk
  c.ellipse(54, 28, 19, 6, (x, y, nx, ny) => (ny < -0.1 && nx < 0.3 ? STONE[2] : STONE[1]));
  c.ellipse(54, 28, 15, 4, (x, y, nx, ny) => (ny < -0.4 ? WATER[0] : hash(x, y, 45) > 0.85 ? WATER[2] : WATER[1]));
  c.rect(52, 12, 5, 16, (x) => (x === 52 ? STONE[2] : x === 56 ? STONE[0] : STONE[1]));
  c.ellipse(54.5, 9, 3.5, 3.5, (x, y, nx, ny) => pick3(GOLD, sphereV(nx, ny), x, y));
  // Pancuran air jatuh dari tepi mangkuk ke kolam.
  for (const sx of [36, 72]) {
    for (let y = 30; y < 56; y++) { c.set(sx, y, (y % 4 < 2) ? FOAM : WATER[2]); if (y > 40) c.set(sx + (sx < 54 ? -1 : 1), y, WATER[2]); }
    for (const [dx, dy] of [[-2, 0], [2, 0], [-3, -1], [3, -1], [0, 1]]) c.set(sx + dx, 56 + dy, FOAM);
  }
  for (const [x, y] of [[54, 6], [53, 5], [55, 5]]) c.set(x, y, FOAM);
  return alignBottom(c.outline(OUTLINE));
}

// ---------------- Pilar gerbang (36x88 -> tampil 72x175) ----------------
function pillar() {
  const c = new Canvas(36, 88);
  c.rect(4, 72, 28, 15, (x, y) => (y < 75 ? STONE[2] : x < 9 ? STONE[2] : x > 27 ? STONE[0] : STONE[1]));
  c.rect(4, 79, 28, 1, STONE[0]);
  c.rect(8, 18, 20, 54, (x) => ((x - 8) % 4 === 3 ? STONE[0] : x < 13 ? STONE[2] : x > 22 ? STONE[0] : STONE[1]));
  c.rect(4, 11, 28, 8, (x, y) => (y < 13 ? STONE[2] : x > 27 ? STONE[0] : STONE[1]));
  // Panji merah dengan matahari emas (Surya) menggantung dari kapital.
  c.poly([[10, 19], [26, 19], [26, 52], [18, 58], [10, 52]], (x, y) => (x < 13 ? RED[2] : x > 23 ? RED[0] : RED[1]));
  c.rect(10, 19, 17, 2, GOLD[1]);
  c.ellipse(18, 33, 4, 4, (x, y, nx, ny) => pick3(GOLD, sphereV(nx, ny), x, y));
  for (const [dx, dy] of [[0, -6], [0, 6], [-6, 0], [6, 0], [-4, -4], [4, -4], [-4, 4], [4, 4]]) c.set(18 + dx, 33 + dy, GOLD[2]);
  // Mangkuk api di puncak.
  c.ellipse(18, 9, 10, 3, (x, y, nx, ny) => (ny < 0 ? GOLD[2] : GOLD[0]));
  c.rect(10, 9, 17, 3, (x) => (x < 14 ? GOLD[2] : x > 22 ? GOLD[0] : GOLD[1]));
  const fire = [hex(0xb03a2e), hex(0xe8742a), hex(0xf6c04a), hex(0xfff0b0)];
  c.ellipse(18, 5, 6, 5, (x, y, nx, ny) => fire[Math.max(0, Math.min(3, Math.floor((1 - Math.hypot(nx, ny * 0.8)) * 4 + (ny < 0 ? 0.6 : 0))))]);
  c.set(18, 0, fire[2]); c.set(17, 1, fire[1]); c.set(20, 1, fire[1]);
  return alignBottom(c.outline(OUTLINE));
}

// ---------------- Peti + tong (54x40 -> tampil 108x80) ----------------
function crate() {
  const c = new Canvas(54, 40);
  c.rect(3, 10, 28, 8, (x, y) => (y === 10 ? WOOD[2] : (x - 3) % 7 === 6 ? WOOD[0] : hash(x, y, 8) > 0.9 ? WOOD[1] : WOOD[2])); // tutup (atas)
  c.rect(3, 18, 28, 20, (x, y) => ((y - 18) % 5 === 4 ? WOOD[0] : x < 8 ? WOOD[2] : WOOD[1]));
  c.rect(3, 18, 28, 2, WOOD_DK); c.rect(3, 18, 3, 20, WOOD_DK); c.rect(28, 18, 3, 20, WOOD_DK); c.rect(3, 36, 28, 2, WOOD_DK);
  c.line(6, 35, 27, 20, WOOD_DK); c.line(6, 34, 26, 20, WOOD[0]);
  barrel(c, 34, 12, 15, 26);
  // Karung kecil bersandar.
  c.ellipse(46, 34, 6, 5, (x, y, nx, ny) => pick3(CREAM, sphereV(nx, ny) - 0.1, x, y));
  return alignBottom(c.outline(OUTLINE));
}

// ---------------- Papan penunjuk (32x45 -> tampil 64x90) ----------------
function sign() {
  const c = new Canvas(32, 45);
  c.rect(14, 16, 4, 28, (x) => (x === 14 ? WOOD[2] : x === 17 ? WOOD[0] : WOOD[1]));
  c.poly([[2, 4], [24, 4], [30, 12], [24, 20], [2, 20]], (x, y) => (y === 4 ? CREAM[2] : (y - 4) % 6 === 5 ? WOOD[1] : x < 6 ? CREAM[2] : CREAM[1]));
  c.rect(2, 4, 1, 17, WOOD[0]);
  c.hline(6, 18, 9, WOOD[0]); c.hline(6, 15, 14, WOOD[0]); c.set(19, 8, WOOD[0]); c.set(20, 9, WOOD[0]); c.set(19, 10, WOOD[0]); // tulisan + panah
  return alignBottom(c.outline(OUTLINE));
}

// ---------------- Pagar (192x28 -> tampil 384x56) ----------------
function fence() {
  const c = new Canvas(192, 28);
  for (const ry of [8, 16]) c.rect(0, ry, 192, 4, (x, y) => (y === ry ? WOOD[2] : y === ry + 3 ? WOOD[0] : (x % 23 === 0 ? WOOD[0] : WOOD[1])));
  for (let i = 0; i < 6; i++) {
    const px = Math.min(185, 2 + Math.round(i * 36.6));
    c.poly([[px, 3], [px + 2.5, 0], [px + 5, 3], [px + 5, 27], [px, 27]], (x) => (x === px ? WOOD[2] : x >= px + 4 ? WOOD[0] : WOOD[1]));
  }
  return alignBottom(c.outline(OUTLINE));
}

// ---------------- Batu besar (64x45 -> tampil ±140x90) ----------------
function rock() {
  const c = new Canvas(64, 45);
  const parts = [[17, 33, 11, 8], [32, 27, 25, 16], [48, 33, 13, 9]];
  parts.forEach(([bx, by, rx, ry], i) => c.ellipse(bx, by, rx, ry, (x, y, nx, ny) => {
    // Faset: kuantisasi normal agar terasa batu berpermukaan, bukan bola halus.
    const qx = Math.round(nx * 3) / 3, qy = Math.round(ny * 3) / 3;
    let v = sphereV(qx, qy) + (hash(x >> 1, y >> 1, 50 + i) - 0.5) * 0.12;
    if (ny < -0.45 && hash(x, y, 51) > 0.35 - (-ny - 0.45)) return v > 0.6 ? LEAF[2] : LEAF[1];   // lumut di atas
    return Math.hypot(nx, ny) > 0.9 && nx + ny > 0.5 ? STONE[0] : pick3(STONE, v, x, y);
  }));
  c.line(28, 22, 33, 30, STONE[0]); c.line(33, 30, 31, 36, STONE[0]);
  return alignBottom(c.outline(OUTLINE));
}

const PROPS = { house, tree, stall, fountain, pillar, crate, sign, fence, rock };
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'client', 'maps', 'props');
for (const [kind, fn] of Object.entries(PROPS)) {
  const art = fn();
  art.scaled(2).save(join(dir, kind + '.png'));
  console.log('props/' + kind + '.png', art.w * 2 + 'x' + art.h * 2);
}

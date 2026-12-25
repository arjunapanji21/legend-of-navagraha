// Pustaka kecil untuk menggambar pixel art secara prosedural (Node built-ins saja).
// Dipakai make-tileset.mjs dan make-props.mjs. Semua warna RGB [r,g,b];
// kanvas RGBA, piksel tajam, tanpa anti-alias. Gaya: ART-STYLE-PIXEL.md
// (outline burgundy-brown, shading 3 tingkat, cahaya dari kiri-atas).
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const hex = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
export const shade = (rgb, f) => rgb.map((v) => Math.max(0, Math.min(255, Math.round(v * f))));
export const OUTLINE = hex(0x3a2222);
export const OUTLINE_SOFT = hex(0x4a2c2a);

// Hash deterministik 0..1 (tanpa Math.random agar hasil bisa diulang).
export function hash(x, y, s = 0) {
  let h = (x * 374761393 + y * 668265263 + s * 974634211) >>> 0;
  h = (h ^ (h >> 13)) >>> 0; h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}
// Matriks Bayer 4x4 untuk dither di batas tingkat shading.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

export class Canvas {
  constructor(w, h) { this.w = w; this.h = h; this.px = new Uint8Array(w * h * 4); }
  inside(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  set(x, y, rgb, a = 255) {
    x |= 0; y |= 0;
    if (!rgb || !this.inside(x, y)) return;
    const i = (y * this.w + x) * 4;
    if (a >= 255) { this.px[i] = rgb[0]; this.px[i + 1] = rgb[1]; this.px[i + 2] = rgb[2]; this.px[i + 3] = 255; return; }
    // Blend alfa (untuk bayangan setengah transparan).
    const da = this.px[i + 3] / 255, sa = a / 255, oa = sa + da * (1 - sa);
    for (let k = 0; k < 3; k++) this.px[i + k] = Math.round((rgb[k] * sa + this.px[i + k] * da * (1 - sa)) / (oa || 1));
    this.px[i + 3] = Math.round(oa * 255);
  }
  get(x, y) {
    if (!this.inside(x, y)) return null;
    const i = (y * this.w + x) * 4;
    return this.px[i + 3] ? [this.px[i], this.px[i + 1], this.px[i + 2]] : null;
  }
  alpha(x, y) { return this.inside(x, y) ? this.px[(y * this.w + x) * 4 + 3] : 0; }
  clear(x, y) { if (this.inside(x, y)) this.px[(y * this.w + x) * 4 + 3] = 0; }
  // Gelapkan piksel yang sudah ada (untuk bayangan yang menimpa tekstur).
  darken(x, y, f) { const c = this.get(x, y); if (c) this.set(x, y, shade(c, f)); }
  rect(x, y, w, h, rgb) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, typeof rgb === 'function' ? rgb(i, j) : rgb); }
  hline(x0, x1, y, rgb) { for (let i = Math.min(x0, x1); i <= Math.max(x0, x1); i++) this.set(i, y, rgb); }
  vline(x, y0, y1, rgb) { for (let j = Math.min(y0, y1); j <= Math.max(y0, y1); j++) this.set(x, j, rgb); }
  line(x0, y0, x1, y1, rgb) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, rgb);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  // Elips terisi; fn(x,y,nx,ny) -> warna, nx/ny = posisi ternormalisasi -1..1.
  ellipse(cx, cy, rx, ry, fn) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry;
        if (nx * nx + ny * ny <= 1) this.set(x, y, typeof fn === 'function' ? fn(x, y, nx, ny) : fn);
      }
    }
  }
  // Poligon terisi (scanline, aturan even-odd).
  poly(pts, fn) {
    const ys = pts.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
        const yc = y + 0.5;
        if ((y0 <= yc && y1 > yc) || (y1 <= yc && y0 > yc)) xs.push(x0 + (yc - y0) / (y1 - y0) * (x1 - x0));
      }
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) this.set(x, y, typeof fn === 'function' ? fn(x, y) : fn);
      }
    }
  }
  // Outline luar 1 px pada piksel transparan yang bersebelahan (4 arah) dengan piksel isi.
  outline(rgb = OUTLINE) {
    const marks = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.alpha(x, y) > 0) continue;
      if (this.alpha(x - 1, y) > 200 || this.alpha(x + 1, y) > 200 || this.alpha(x, y - 1) > 200 || this.alpha(x, y + 1) > 200) marks.push([x, y]);
    }
    for (const [x, y] of marks) this.set(x, y, rgb);
    return this;
  }
  blit(src, ox, oy) {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
      const a = src.alpha(x, y); if (a) this.set(ox + x, oy + y, src.get(x, y), a);
    }
  }
  scaled(k) {
    const out = new Canvas(this.w * k, this.h * k);
    for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) {
      const si = (((y / k) | 0) * this.w + ((x / k) | 0)) * 4, di = (y * out.w + x) * 4;
      for (let c = 0; c < 4; c++) out.px[di + c] = this.px[si + c];
    }
    return out;
  }
  save(path) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, encodePNG(this.w, this.h, this.px));
    return path;
  }
}

// Ramp 3 tingkat: pilih shadow/mid/highlight dari nilai terang 0..1, dengan
// dither Bayer tipis di sekitar ambang supaya transisi terasa "hi-bit".
export function ramp3(r, v, x, y, dither = 0.08) {
  const d = (bayer(x, y) - 0.5) * dither * 2;
  const t = v + d;
  return t < 0.34 ? r[0] : t < 0.7 ? r[1] : r[2];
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
export function encodePNG(W, H, px) {
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0;
    Buffer.from(px.buffer, px.byteOffset + y * W * 4, W * 4).copy(raw, y * (1 + W * 4) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

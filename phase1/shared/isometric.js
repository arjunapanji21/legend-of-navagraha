// Legend of Navagraha — matematika isometric murni bersama (client + server
// + tes). Tanpa Phaser/Colyseus. Di browser: window.NavIsometric.
// Di Node: require().
//
// KONTRAK TERKUNCI (dipakai client juga):
//   Posisi pemain/NPC = koordinat GRID float (gx, gy); field Player x = gx,
//   y = gy. Intent tetap {seq, dx, dy, run} dengan dx/dy vektor LAYAR.
//   Tile diamond 128x64 px. Grid -> layar:
//     sx = (gx - gy) * 64,  sy = (gx + gy) * 32
//   Layar -> grid (invers eksak):
//     gx = sx / 128 + sy / 64,  gy = sy / 64 - sx / 128
//   Depth (Y-sort isometric) = gx + gy: makin besar makin ke depan/bawah.
//   Footprint prop/blocked = rect sejajar sumbu grid berpusat (gx, gy)
//   dengan setengah-ekstensi footA (sumbu gx) dan footB (sumbu gy); di
//   layar bentuknya diamond. Pemain = titik grid + radius PLAYER_RADIUS
//   yang memperluas footprint saat uji tabrakan.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NavIsometric = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const TILE_W = 128;
  const TILE_H = 64;
  const HALF_W = TILE_W / 2; // 64
  const HALF_H = TILE_H / 2; // 32
  // Radius footprint pemain dalam satuan grid (memperluas penghalang).
  const PLAYER_RADIUS = 0.2;
  // Jarak minimum titik pemain ke tepi map (grid). Portal field mulai di
  // gx=0.5 dan portal town berakhir di gx=35.5 (map 36), jadi margin ini
  // tidak pernah menghalangi pemain mencapai rect portal.
  const EDGE_MARGIN = 0.25;
  // Substep gerak maks (grid per sumbu) — anti-tunneling menembus
  // penghalang setipis apa pun pada kecepatan lari.
  const MAX_SUBSTEP = 0.05;
  // Histeresis occlusion (prop menutupi pemain -> prop dibuat transparan):
  // buka pada rasio tertutup >= 0.4, tutup pada < 0.25, di antaranya
  // pertahankan state sebelumnya agar tidak berkedip di ambang.
  const OCCLUSION_OPEN_RATIO = 0.4;
  const OCCLUSION_CLOSE_RATIO = 0.25;

  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  // Grid -> layar. Terima (gx, gy) atau ({x, y} / {gx, gy}).
  function gridToScreen(gx, gy) {
    if (gx && typeof gx === 'object') {
      gy = isNum(gx.gy) ? gx.gy : gx.y;
      gx = isNum(gx.gx) ? gx.gx : gx.x;
    }
    return { x: (gx - gy) * HALF_W, y: (gx + gy) * HALF_H };
  }

  // Layar -> grid (invers gridToScreen). Terima (sx, sy) atau ({x, y}).
  function screenToGrid(sx, sy) {
    if (sx && typeof sx === 'object') { sy = sx.y; sx = sx.x; }
    return { x: sx / TILE_W + sy / TILE_H, y: sy / TILE_H - sx / TILE_W };
  }

  // Vektor layar (px) -> vektor grid. Transformasi linear yang sama dengan
  // screenToGrid, jadi kecepatan layar px/dtk dipertahankan persis:
  // perpindahan layar hasil langkah grid selalu speedPx * dt.
  function screenVecToGridVec(sx, sy) {
    if (sx && typeof sx === 'object') { sy = sx.y; sx = sx.x; }
    return { x: sx / TILE_W + sy / TILE_H, y: sy / TILE_H - sx / TILE_W };
  }

  // Arah hadap dari vektor LAYAR mengikuti sheet 8D: 0:S 1:SE 2:E 3:NE
  // 4:N 5:NW 6:W 7:SW. Vektor nol/tidak sah -> fallback (default 0/S).
  const OCTANT_TO_DIR = [6, 5, 4, 3, 2, 1, 0, 7, 6];
  function dirFromScreenVector(dx, dy, fallback) {
    if (!isNum(dx) || !isNum(dy) || (dx === 0 && dy === 0)) {
      return Number.isInteger(fallback) && fallback >= 0 && fallback <= 7 ? fallback : 0;
    }
    const octant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)); // -4..4, 0=E
    return OCTANT_TO_DIR[octant + 4];
  }

  // Depth Y-sort isometric: urutkan menaik, yang besar digambar terakhir.
  const depthOf = (gx, gy) => gx + gy;

  // Titik grid (gx, gy) di dalam footprint diamond berpusat (cx, cy)
  // dengan setengah-ekstensi footA/footB? radius memperluas footprint
  // (footprint pemain). Tepi inklusif.
  function diamondContains(cx, cy, footA, footB, gx, gy, radius) {
    const r = isNum(radius) ? radius : 0;
    const EPS = 1e-9; // tepi inklusif walau float (19.1 - 18 > 1.1)
    return Math.abs(gx - cx) <= footA + r + EPS && Math.abs(gy - cy) <= footB + r + EPS;
  }

  // Titik pemain (gx, gy) terhalang tepi map / footprint blocked?
  // map = hasil parseMap collision.js ({width, height, blocked:[{gx, gy,
  // footA, footB}]}; blocked sudah termasuk prop yang collide).
  // Tanpa data map: tidak terhalang (hanya bounds movement yang berlaku).
  function isBlockedGrid(map, gx, gy, radius) {
    if (!map) return false;
    const r = isNum(radius) ? radius : PLAYER_RADIUS;
    if (!isNum(gx) || !isNum(gy)) return true;
    if (gx < EDGE_MARGIN || gy < EDGE_MARGIN ||
        gx > map.width - EDGE_MARGIN || gy > map.height - EDGE_MARGIN) return true;
    for (const b of map.blocked || []) {
      if (diamondContains(b.gx, b.gy, b.footA, b.footB, gx, gy, r)) return true;
    }
    return false;
  }

  // Satu langkah gerak grid dari intent layar: screenDx/screenDy vektor
  // layar ternormalisasi, speedPx px layar/dtk (190 jalan / 285 lari),
  // dt detik (dibatasi 0.1 seperti movement). pos = {x: gx, y: gy}.
  // Gerak dipecah per sumbu GRID (gx lalu gy) supaya menabrak dinding
  // secara diagonal = meluncur di sepanjang dinding (sliding), dan jadi
  // substep <= MAX_SUBSTEP grid (anti-tunneling). Posisi akhir di-clamp
  // ke dalam bounds map [EDGE_MARGIN, width/height - EDGE_MARGIN].
  function stepGrid(map, pos, screenDx, screenDy, speedPx, dt) {
    const step = clamp(isNum(dt) ? dt : 0, 0, 0.1);
    const speed = isNum(speedPx) ? speedPx : 0;
    const v = screenVecToGridVec(
      (isNum(screenDx) ? screenDx : 0) * speed * step,
      (isNum(screenDy) ? screenDy : 0) * speed * step);
    let gx = pos.x, gy = pos.y;
    if (!map) return { x: gx + v.x, y: gy + v.y };
    const sub = Math.max(1, Math.ceil(Math.max(Math.abs(v.x), Math.abs(v.y)) / MAX_SUBSTEP));
    const sx = v.x / sub, sy = v.y / sub;
    for (let i = 0; i < sub; i++) {
      if (sx !== 0 && !isBlockedGrid(map, gx + sx, gy)) gx += sx;
      if (sy !== 0 && !isBlockedGrid(map, gx, gy + sy)) gy += sy;
    }
    return {
      x: clamp(gx, EDGE_MARGIN, map.width - EDGE_MARGIN),
      y: clamp(gy, EDGE_MARGIN, map.height - EDGE_MARGIN),
    };
  }

  // State occlusion berikutnya. prev = state sekarang (true = prop sedang
  // dibuat transparan karena menutupi pemain), ratio = fraksi sprite
  // pemain yang tertutup prop (0..1). Buka >= 0.4, tutup < 0.25.
  function nextOcclusionState(prev, ratio) {
    if (!isNum(ratio)) return !!prev;
    if (ratio >= OCCLUSION_OPEN_RATIO) return true;
    if (ratio < OCCLUSION_CLOSE_RATIO) return false;
    return !!prev;
  }

  return {
    TILE_W, TILE_H, PLAYER_RADIUS, EDGE_MARGIN, MAX_SUBSTEP,
    OCCLUSION_OPEN_RATIO, OCCLUSION_CLOSE_RATIO,
    gridToScreen, screenToGrid, screenVecToGridVec, dirFromScreenVector,
    depthOf, diamondContains, footprintContains: diamondContains,
    isBlockedGrid, stepGrid, nextOcclusionState,
  };
});

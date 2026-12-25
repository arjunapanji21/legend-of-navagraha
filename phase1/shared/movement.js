// Legend of Navagraha — Tier 1: logika gerak murni bersama (client + server + tes).
// Room per map: 1 map open world = 1 room Colyseus bernama sama dengan map-nya
// ('town' / 'field'). Semua pemain semap berbagi room yang sama dan bisa bertemu;
// tidak ada sharding diam-diam. Portal = keluar room map asal, masuk room map tujuan.
// Tanpa Phaser/Colyseus. Di browser: window.NavMovement (muat isometric.js
// SEBELUM file ini). Di Node: require().
// ISOMETRIC: posisi pemain = koordinat GRID float (x = gx, y = gy), tile
// diamond 128x64 (shared/isometric.js). Intent tetap {seq, dx, dy, run}
// dengan dx/dy vektor LAYAR; kecepatan tetap px layar/dtk dan dikonversi
// ke grid saat melangkah, jadi rasa gerak di layar tidak berubah.
// Arah mengikuti sheet 8D: 0:S 1:SE 2:E 3:NE 4:N 5:NW 6:W 7:SW.
(function (root, factory) {
  let iso = null;
  if (typeof module !== 'undefined' && module.exports) {
    try { iso = require('./isometric.js'); } catch (e) { iso = null; }
  }
  if (!iso && root) iso = root.NavIsometric || null;
  const api = factory(iso);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NavMovement = api;
})(typeof window !== 'undefined' ? window : null, function (iso) {
  'use strict';
  const TICK_HZ = 20;
  const TICK_MS = 1000 / TICK_HZ;
  const WALK_SPEED = 190; // px LAYAR/detik
  const RUN_SPEED = 285;  // px LAYAR/detik
  // Bounds dalam satuan GRID (ukuran map): town 36x36, field 40x40.
  const BOUNDS = {
    town: { w: 36, h: 36 },
    field: { w: 40, h: 40 },
  };
  // Spawn dipilih server, koordinat grid. town = spawn awal;
  // field/townPortal = titik keluar portal.
  const SPAWNS = {
    town: { x: 18, y: 20 },
    field: { x: 3, y: 20 },
    townPortal: { x: 32, y: 18 },
  };
  const DIR_NAMES = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];
  const SQ = Math.SQRT1_2;
  const DIR_VECTORS = [
    { x: 0, y: 1 }, { x: SQ, y: SQ }, { x: 1, y: 0 }, { x: SQ, y: -SQ },
    { x: 0, y: -1 }, { x: -SQ, y: -SQ }, { x: -1, y: 0 }, { x: -SQ, y: SQ },
  ];
  const GRAHA = ['Surya', 'Chandra', 'Mangala', 'Budha', 'Brihaspati', 'Shukra', 'Shani', 'Rahu', 'Ketu'];
  const ANIMS = ['idle', 'walk', 'run'];
  const DEFAULT_APPEARANCE = Object.freeze({
    gender: 'male', outfit: 'armor', hairStyle: 0, hairColor: 0, skinTone: 0, graha: 0,
  });

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

  // Oktan atan2 (-4..4, 0=E, 1=SE, 2=S) -> indeks arah sheet; indeks = oktan + 4.
  // Tabel statis: dipanggil tiap frame (client) dan tiap intent (server).
  const OCTANT_TO_DIR = [6, 5, 4, 3, 2, 1, 0, 7, 6];

  // Arah dari vektor LAYAR; delegasi isometric.dirFromScreenVector bila ada.
  function dirFromVector(dx, dy, fallback) {
    if (iso) return iso.dirFromScreenVector(dx, dy, fallback);
    if (!isNum(dx) || !isNum(dy) || (dx === 0 && dy === 0)) {
      return Number.isInteger(fallback) && fallback >= 0 && fallback <= 7 ? fallback : 0;
    }
    const octant = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)); // -4..4
    return OCTANT_TO_DIR[octant + 4];
  }

  function sanitizeSeq(v) {
    if (!isNum(v) || v < 0) return 0;
    return Math.min(Math.floor(v), 2147483647);
  }

  // Intent sah: {seq, dx, dy, run} atau {seq, dir, anim}. Posisi absolut x/y
  // SENGAJA diabaikan (anti-teleport) — server tidak pernah menerimanya.
  function sanitizeIntent(data, prevDir) {
    const d = data && typeof data === 'object' ? data : {};
    let dx = isNum(d.dx) ? clamp(d.dx, -1, 1) : 0;
    let dy = isNum(d.dy) ? clamp(d.dy, -1, 1) : 0;
    let dir = Number.isInteger(d.dir) && d.dir >= 0 && d.dir <= 7 ? d.dir : null;
    if (dx === 0 && dy === 0 && dir !== null && d.anim !== 'idle') {
      dx = DIR_VECTORS[dir].x; dy = DIR_VECTORS[dir].y;
    }
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    const moving = Math.hypot(dx, dy) > 0.001;
    let anim;
    if (!moving) anim = 'idle';
    else if (d.anim === 'run' || d.run === true) anim = 'run';
    else anim = 'walk';
    if (moving) dir = dirFromVector(dx, dy, prevDir);
    else if (dir === null) dir = dirFromVector(0, 0, prevDir);
    return { seq: sanitizeSeq(d.seq), dx, dy, dir, anim, run: anim === 'run' };
  }

  function speedForAnim(anim) {
    return anim === 'run' ? RUN_SPEED : anim === 'walk' ? WALK_SPEED : 0;
  }

  // Satu langkah simulasi TANPA collision (collision: stepWithCollision di
  // collision.js / stepGrid di isometric.js). Intent dx/dy vektor layar,
  // kecepatan px layar/dtk; perpindahan dikonversi ke grid lalu di-clamp
  // ke bounds grid. dt dibatasi agar lonjakan frame tidak jadi teleport.
  function stepPosition(pos, intent, dt, bounds) {
    const b = bounds || BOUNDS.town;
    const step = clamp(isNum(dt) ? dt : 0, 0, 0.1);
    const speed = speedForAnim(intent && intent.anim);
    const dx = intent && isNum(intent.dx) ? intent.dx : 0;
    const dy = intent && isNum(intent.dy) ? intent.dy : 0;
    const px = dx * speed * step, py = dy * speed * step;
    const v = iso ? iso.screenVecToGridVec(px, py)
      : { x: px / 128 + py / 64, y: py / 64 - px / 128 };
    return {
      x: clamp(pos.x + v.x, 0, b.w),
      y: clamp(pos.y + v.y, 0, b.h),
    };
  }

  function intIn(v, lo, hi, fallback) {
    return Number.isInteger(v) && v >= lo && v <= hi ? v : fallback;
  }

  // Penampilan disinkronkan sebagai ID/indeks kecil, tidak pernah gambar.
  function sanitizeAppearance(data) {
    const d = data && typeof data === 'object' ? data : {};
    const a = (d.appearance && typeof d.appearance === 'object') ? d.appearance : d;
    let graha = intIn(a.graha, 0, 8, -1);
    if (graha < 0 && typeof a.graha === 'string') {
      const i = GRAHA.findIndex((g) => g.toLowerCase() === a.graha.trim().toLowerCase());
      graha = i >= 0 ? i : 0;
    }
    if (graha < 0) graha = 0;
    return {
      gender: a.gender === 'female' ? 'female' : 'male',
      outfit: a.outfit === 'mannequin' ? 'mannequin' : 'armor',
      hairStyle: intIn(a.hairStyle, 0, 15, 0),
      hairColor: intIn(a.hairColor, 0, 5, 0), // 6 warna rambut
      skinTone: intIn(a.skinTone, 0, 3, 0),   // 4 tone kulit
      graha,                                    // 0..8, lihat GRAHA
    };
  }

  function sanitizeName(v) {
    const s = typeof v === 'string' ? v.trim().slice(0, 16) : '';
    return s || 'Petualang';
  }

  function spawnForMap(map, viaPortal) {
    if (map === 'field') return { ...SPAWNS.field };
    if (map === 'town' && viaPortal) return { ...SPAWNS.townPortal };
    return { ...SPAWNS.town };
  }

  // --- Room per map ---
  const MAPS = Object.freeze(Object.keys(BOUNDS)); // ['town', 'field']
  const isValidMap = (map) => MAPS.includes(map);
  // Nama room Colyseus = nama map. Inilah yang menjamin pemain semap bertemu:
  // joinOrCreate('town') selalu mendarat di room town yang sama (selama belum penuh).
  const roomNameForMap = (map) => (isValidMap(map) ? map : null);
  // Cara masuk map: 'spawn' (masuk pertama/respawn) atau 'portal' (dari map lain).
  // Nilai lain apa pun dianggap 'spawn' — client tidak bisa mengarang titik masuk.
  function sanitizeEntry(data) {
    const d = data && typeof data === 'object' ? data : {};
    if (d.entry === 'portal' || d.viaPortal === true) return 'portal';
    return 'spawn';
  }
  function spawnForEntry(map, entry) {
    return spawnForMap(map, entry === 'portal');
  }
  // Arah hadap saat tiba: keluar portal field (sisi barat) menghadap E,
  // keluar portal town (sisi timur) menghadap W, spawn awal menghadap S.
  function arrivalDir(map, entry) {
    if (entry !== 'portal') return 0;
    return map === 'field' ? 2 : 6;
  }

  return {
    TICK_HZ, TICK_MS, WALK_SPEED, RUN_SPEED, BOUNDS, SPAWNS,
    DIR_NAMES, DIR_VECTORS, GRAHA, ANIMS, DEFAULT_APPEARANCE,
    clamp, dirFromVector, sanitizeSeq, sanitizeIntent, speedForAnim,
    stepPosition, sanitizeAppearance, sanitizeName, spawnForMap,
    MAPS, isValidMap, roomNameForMap, sanitizeEntry, spawnForEntry, arrivalDir,
  };
});

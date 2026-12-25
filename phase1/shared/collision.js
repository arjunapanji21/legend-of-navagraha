// Legend of Navagraha — collision dari map isometric, logika murni bersama
// (server + client prediction + tes). Tanpa Phaser/Colyseus.
// Browser: window.NavCollision (muat isometric.js SEBELUM file ini).
// Node: require() (isometric.js dimuat otomatis).
//
// KONVENSI MAP (sumber kebenaran tunggal: phase1/client/maps/<map>.json,
// dihasilkan phase1/tools/make-iso-maps.mjs; town 36x36, field 40x40,
// tile diamond 128x64, orientation "isometric"):
//   { name, orientation:'isometric', width, height,
//     tilewidth:128, tileheight:64,
//     layers:[
//       { name:'ground', type:'tilelayer', data:[kindId...] },
//       { name:'objects', type:'objectgroup', objects:[...] } ] }
//   Ground kind id: 1 grass 2 plaza 3 path 4 water 5 sand 6 dirt.
//   Objek: { id, name, type, x, y, width, height, properties } — semua
//   x/y/width/height dalam satuan GRID:
//     type "prop"      x,y = PUSAT footprint; properties.kind salah satu
//                      house|stall|altar|lamp|banner|tree|fountain|crate|
//                      sign|fence|rock|pillar; footA/footB setengah-
//                      ekstensi footprint (default width/2, height/2);
//                      collide=false untuk prop dekoratif tanpa tabrakan.
//     type "blocked"   x,y = sudut min, width/height = ukuran rect
//                      penghalang tanpa visual prop (air kolam/sungai).
//                      properties.kind bebas (water|forest|...).
//     type "portal"    x,y = sudut min rect zona portal; properties.to =
//                      map tujuan.
//     type "spawn"     titik x,y; properties.entry = spawn|portal.
//                      Koordinat harus sama dengan SPAWNS di movement.js
//                      (server yang menentukan spawn).
//     type "encounter" x,y = sudut min rect zona monster (field);
//                      properties.kind (goblin|orc|elite), count, elite.
//   Properti objek boleh format array [{name,value}] (ekspor Tiled) atau
//   object biasa — keduanya dibaca.
//
// Hasil parseMap:
//   { name, orientation, width, height, tileW, tileH, groundData,
//     props:     [{id, name, kind, gx, gy, footA, footB, depth, collide}],
//     blocked:   [{id, name, kind, gx, gy, footA, footB}],
//     portals:   [{id, name, gx, gy, w, h, to}],
//     spawns:    [{id, name, gx, gy, x, y, entry}],
//     encounters:[{id, name, kind, gx, gy, w, h, count, elite}] }
//   props/blocked: gx,gy = PUSAT footprint, footA/footB setengah-ekstensi
//   (blocked di JSON sudut-min dikonversi ke pusat di sini, jadi uji
//   tabrakan seragam). blocked sudah termasuk footprint prop yang collide.
//   portals/encounters: gx,gy = sudut min, w/h = ukuran (satuan grid).
//   depth prop = gx + gy (Y-sort isometric, lihat isometric.js).
//
// Posisi pemain = titik grid (gx, gy) di field x/y. isBlocked dan
// stepWithCollision mendelegasikan ke isometric.js (isBlockedGrid /
// stepGrid): sliding per sumbu grid + substep anti-tunneling.
(function (root, factory) {
  let iso = null;
  if (typeof module !== 'undefined' && module.exports) {
    try { iso = require('./isometric.js'); } catch (e) { iso = null; }
  }
  if (!iso && root) iso = root.NavIsometric || null;
  const api = factory(iso);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NavCollision = api;
})(typeof window !== 'undefined' ? window : null, function (iso) {
  'use strict';
  // Fallback minimal bila isometric.js belum dimuat di browser (urutan
  // script salah): algoritme yang sama persis, supaya client tidak mati
  // total. Jalur normal selalu delegasi ke NavIsometric.
  if (!iso) {
    const PLAYER_RADIUS = 0.2, EDGE_MARGIN = 0.25, MAX_SUBSTEP = 0.05;
    const isNum0 = (v) => typeof v === 'number' && Number.isFinite(v);
    const clamp0 = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    iso = {
      TILE_W: 128, TILE_H: 64, PLAYER_RADIUS, EDGE_MARGIN,
      depthOf: (gx, gy) => gx + gy,
      isBlockedGrid(map, gx, gy, radius) {
        if (!map) return false;
        const r = isNum0(radius) ? radius : PLAYER_RADIUS;
        if (!isNum0(gx) || !isNum0(gy)) return true;
        if (gx < EDGE_MARGIN || gy < EDGE_MARGIN ||
            gx > map.width - EDGE_MARGIN || gy > map.height - EDGE_MARGIN) return true;
        for (const b of map.blocked || []) {
          if (Math.abs(gx - b.gx) <= b.footA + r && Math.abs(gy - b.gy) <= b.footB + r) return true;
        }
        return false;
      },
      stepGrid(map, pos, screenDx, screenDy, speedPx, dt) {
        const step = clamp0(isNum0(dt) ? dt : 0, 0, 0.1);
        const speed = isNum0(speedPx) ? speedPx : 0;
        const px = (isNum0(screenDx) ? screenDx : 0) * speed * step;
        const py = (isNum0(screenDy) ? screenDy : 0) * speed * step;
        const vx = px / 128 + py / 64, vy = py / 64 - px / 128;
        let gx = pos.x, gy = pos.y;
        if (!map) return { x: gx + vx, y: gy + vy };
        const sub = Math.max(1, Math.ceil(Math.max(Math.abs(vx), Math.abs(vy)) / MAX_SUBSTEP));
        const sx = vx / sub, sy = vy / sub;
        for (let i = 0; i < sub; i++) {
          if (sx !== 0 && !this.isBlockedGrid(map, gx + sx, gy)) gx += sx;
          if (sy !== 0 && !this.isBlockedGrid(map, gx, gy + sy)) gy += sy;
        }
        return {
          x: clamp0(gx, EDGE_MARGIN, map.width - EDGE_MARGIN),
          y: clamp0(gy, EDGE_MARGIN, map.height - EDGE_MARGIN),
        };
      },
    };
  }

  const TILE_W = iso.TILE_W;
  const TILE_H = iso.TILE_H;
  const PLAYER_RADIUS = iso.PLAYER_RADIUS;
  const GROUND_DEPTH = -1000; // ground selalu di bawah semua objek Y-sort
  const SHADOW_DEPTH = -500;  // bayangan kontak di atas ground, di bawah objek
  const GROUND_KINDS = Object.freeze({
    1: 'grass', 2: 'plaza', 3: 'path', 4: 'water', 5: 'sand', 6: 'dirt',
  });
  const PROP_KINDS = Object.freeze([
    'house', 'stall', 'altar', 'lamp', 'banner', 'tree',
    'fountain', 'crate', 'sign', 'fence', 'rock', 'pillar',
  ]);

  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

  function objectProps(obj) {
    const out = {};
    const p = obj && obj.properties;
    if (Array.isArray(p)) {
      for (const e of p) if (e && typeof e.name === 'string') out[e.name] = e.value;
    } else if (p && typeof p === 'object') {
      Object.assign(out, p);
    }
    return out;
  }

  // Parse + validasi JSON map isometric. Melempar Error dengan pesan jelas
  // bila struktur tidak sah — server gagal cepat saat boot, bukan diam-diam
  // berjalan tanpa collision.
  function parseMap(json, name) {
    if (!json || typeof json !== 'object') throw new Error('map ' + name + ': JSON kosong');
    if (json.orientation !== 'isometric') {
      throw new Error('map ' + name + ': orientation harus isometric');
    }
    const tileW = json.tilewidth, tileH = json.tileheight;
    const width = json.width, height = json.height;
    if (![width, height].every((v) => Number.isInteger(v) && v > 0)) {
      throw new Error('map ' + name + ': width/height tidak sah');
    }
    if (tileW !== TILE_W || tileH !== TILE_H) {
      throw new Error('map ' + name + ': tilewidth/tileheight harus ' + TILE_W + 'x' + TILE_H);
    }
    const layers = Array.isArray(json.layers) ? json.layers : [];
    const ground = layers.find((l) => l && l.type === 'tilelayer' && l.name === 'ground');
    if (!ground || !Array.isArray(ground.data) || ground.data.length !== width * height) {
      throw new Error('map ' + name + ': layer tile "ground" tidak ada / data tidak ' + width + 'x' + height);
    }
    if (!ground.data.every((g) => Number.isInteger(g) && GROUND_KINDS[g])) {
      throw new Error('map ' + name + ': ground kind id harus 1..6');
    }
    const objLayer = layers.find((l) => l && l.type === 'objectgroup' && l.name === 'objects');
    if (!objLayer || !Array.isArray(objLayer.objects)) {
      throw new Error('map ' + name + ': layer objek "objects" tidak ada');
    }
    const map = {
      name: name || json.name || '',
      orientation: 'isometric',
      width, height, tileW, tileH,
      groundData: ground.data,
      props: [], blocked: [], portals: [], spawns: [], encounters: [],
    };
    for (const o of objLayer.objects) {
      if (!o || !isNum(o.x) || !isNum(o.y)) continue;
      const props = objectProps(o);
      const w = isNum(o.width) ? o.width : 0;
      const h = isNum(o.height) ? o.height : 0;
      const base = { id: o.id, name: o.name || '' };
      if (o.type === 'prop') {
        const kind = props.kind || o.name || '';
        if (!PROP_KINDS.includes(kind)) {
          throw new Error('map ' + map.name + ': prop kind tidak dikenal: ' + kind);
        }
        const footA = isNum(props.footA) && props.footA > 0 ? props.footA : w / 2;
        const footB = isNum(props.footB) && props.footB > 0 ? props.footB : h / 2;
        const prop = {
          ...base, kind, gx: o.x, gy: o.y, footA, footB,
          depth: iso.depthOf(o.x, o.y),
          collide: props.collide !== false,
        };
        map.props.push(prop);
        if (prop.collide && footA > 0 && footB > 0) {
          map.blocked.push({ ...base, kind, gx: prop.gx, gy: prop.gy, footA, footB });
        }
      } else if (o.type === 'blocked') {
        if (w > 0 && h > 0) {
          map.blocked.push({
            ...base, kind: props.kind || o.name || 'blocked',
            gx: o.x + w / 2, gy: o.y + h / 2, footA: w / 2, footB: h / 2,
          });
        }
      } else if (o.type === 'portal') {
        map.portals.push({ ...base, gx: o.x, gy: o.y, w, h, to: props.to || '' });
      } else if (o.type === 'spawn') {
        map.spawns.push({
          ...base, gx: o.x, gy: o.y, x: o.x, y: o.y,
          entry: props.entry === 'portal' ? 'portal' : 'spawn',
        });
      } else if (o.type === 'encounter') {
        const kind = props.kind || 'goblin';
        map.encounters.push({
          ...base, kind, gx: o.x, gy: o.y, w, h,
          count: Number.isInteger(props.count) && props.count > 0 ? props.count : 1,
          elite: props.elite === true || kind === 'elite',
        });
      }
    }
    return map;
  }

  // Titik pemain (gx, gy) terhalang? Delegasi isometric.isBlockedGrid.
  const isBlocked = (map, gx, gy, radius) => iso.isBlockedGrid(map, gx, gy, radius);

  // Satu langkah gerak dengan collision. dx/dy = vektor LAYAR ternormalisasi
  // dari intent, speed px layar/dtk, dt detik. Delegasi isometric.stepGrid
  // (konversi layar->grid, sliding per sumbu grid, substep anti-tunneling,
  // clamp bounds). pos/return {x: gx, y: gy}.
  const stepWithCollision = (map, pos, dx, dy, speed, dt) =>
    iso.stepGrid(map, pos, dx, dy, speed, dt);

  const rectContains = (r, gx, gy) =>
    gx >= r.gx && gx <= r.gx + r.w && gy >= r.gy && gy <= r.gy + r.h;
  const portalAt = (map, gx, gy) =>
    (map ? map.portals.find((p) => rectContains(p, gx, gy)) || null : null);

  return {
    TILE_W, TILE_H, PLAYER_RADIUS, GROUND_DEPTH, SHADOW_DEPTH,
    GROUND_KINDS, PROP_KINDS,
    depthOf: iso.depthOf, objectProps, parseMap,
    isBlocked, stepWithCollision, rectContains, portalAt,
  };
});

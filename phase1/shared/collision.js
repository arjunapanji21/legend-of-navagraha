// Legend of Navagraha — collision dari map Tiled, logika murni bersama
// (server + client prediction + tes). Tanpa Phaser/Colyseus.
// Browser: window.NavCollision. Node: require().
//
// KONVENSI MAP (sumber kebenaran tunggal: phase1/client/maps/<map>.json,
// dibuka/diedit di editor Tiled, tile 32x32, orthogonal):
//   layer "ground"  : tile layer visual saja (gid tileset.png). TIDAK collision.
//   layer "objects" : object layer, satu-satunya sumber collision + gameplay:
//     type "prop"      rect = FOOTPRINT di tanah (x,y = kiri-atas footprint,
//                      y+height = garis pangkal/base untuk Y-sorting).
//                      Properti: kind (house|stall|fountain|tree|pillar|
//                      crate|sign|fence|rock), displayHeight (tinggi visual
//                      placeholder), flip (bool). collide=true default.
//     type "blocked"   rect penghalang tanpa visual prop (air kolam, hutan
//                      utara, pagar batas). Properti: kind (water|forest|
//                      border|rock...). Selalu collide.
//     type "portal"    rect zona portal. Properti: to (map tujuan).
//     type "spawn"     titik (width/height 0). Properti: entry
//                      (spawn|portal). Koordinat harus sama dengan SPAWNS
//                      di movement.js (server yang menentukan spawn).
//     type "encounter" rect zona monster koin (field). Properti: kind
//                      (goblin|orc|skeleton|wolf|elite), count, elite.
//   Properti objek di Tiled boleh format array [{name,value}] (ekspor Tiled)
//   atau object biasa — keduanya dibaca.
//
// Posisi pemain = titik PANGKAL (kaki), anchor sprite (0.5, 0.85).
// Footprint pemain: kotak halfW=11, halfH=7 px di sekitar titik pangkal.
// Gerak dipecah per sumbu (X lalu Y) + substep maks 4 px: menabrak dinding
// secara diagonal = meluncur di sepanjang dinding, tidak menempel, dan
// tidak bisa menembus penghalang setipis apa pun pada kecepatan lari
// 285 px/dtk dengan tick 20 Hz (14,25 px/tick < substep aman).
// Y-SORTING terpadu: depth = base Y (y pangkal) untuk pemain sendiri,
// pemain remote, prop, dan monster koin. Ground selalu di bawah (-1000),
// bayangan kontak di atas ground tapi di bawah semua objek Y-sort (-500),
// HUD DOM di atas semuanya. Jalan di belakang rumah/pohon/air mancur =
// tertutup prop; jalan di depannya = menggambar di atas prop.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NavCollision = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const TILE_SIZE = 32;
  const FOOTPRINT = Object.freeze({ halfW: 11, halfH: 7 });
  const MAX_SUBSTEP = 4; // px
  const GROUND_DEPTH = -1000;
  const SHADOW_DEPTH = -500;
  const ySortDepth = (baseY) => baseY;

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

  // Parse + validasi JSON Tiled. Melempar Error dengan pesan jelas bila
  // struktur tidak sah — server gagal cepat saat boot, bukan diam-diam
  // berjalan tanpa collision.
  function parseMap(json, name) {
    if (!json || typeof json !== 'object') throw new Error('map ' + name + ': JSON kosong');
    if (json.orientation !== 'orthogonal') throw new Error('map ' + name + ': orientation harus orthogonal');
    const tileW = json.tilewidth, tileH = json.tileheight;
    const width = json.width, height = json.height;
    if (![tileW, tileH, width, height].every((v) => Number.isInteger(v) && v > 0)) {
      throw new Error('map ' + name + ': width/height/tilewidth/tileheight tidak sah');
    }
    const layers = Array.isArray(json.layers) ? json.layers : [];
    const ground = layers.find((l) => l && l.type === 'tilelayer' && l.name === 'ground');
    if (!ground || !Array.isArray(ground.data) || ground.data.length !== width * height) {
      throw new Error('map ' + name + ': layer tile "ground" tidak ada / data tidak ' + width + 'x' + height);
    }
    const objLayer = layers.find((l) => l && l.type === 'objectgroup' && l.name === 'objects');
    if (!objLayer || !Array.isArray(objLayer.objects)) {
      throw new Error('map ' + name + ': layer objek "objects" tidak ada');
    }
    const map = {
      name: name || json.name || '',
      width, height, tileW, tileH,
      pixelW: width * tileW, pixelH: height * tileH,
      groundData: ground.data,
      tilesets: Array.isArray(json.tilesets) ? json.tilesets : [],
      props: [], blockedRects: [], portals: [], spawns: [], encounters: [],
      raw: json,
    };
    for (const o of objLayer.objects) {
      if (!o || !isNum(o.x) || !isNum(o.y)) continue;
      const props = objectProps(o);
      const rect = {
        id: o.id, name: o.name || '', type: o.type || '',
        x: o.x, y: o.y,
        w: isNum(o.width) ? o.width : 0,
        h: isNum(o.height) ? o.height : 0,
        props,
      };
      rect.baseY = rect.y + rect.h;       // garis pangkal (Y-sort)
      rect.centerX = rect.x + rect.w / 2;
      if (rect.type === 'prop') {
        rect.kind = props.kind || rect.name || 'crate';
        map.props.push(rect);
        if (props.collide !== false && rect.w > 0 && rect.h > 0) map.blockedRects.push(rect);
      } else if (rect.type === 'blocked') {
        rect.kind = props.kind || rect.name || 'blocked';
        if (rect.w > 0 && rect.h > 0) map.blockedRects.push(rect);
      } else if (rect.type === 'portal') {
        rect.to = props.to || '';
        map.portals.push(rect);
      } else if (rect.type === 'spawn') {
        rect.entry = props.entry === 'portal' ? 'portal' : 'spawn';
        map.spawns.push(rect);
      } else if (rect.type === 'encounter') {
        rect.kind = props.kind || 'goblin';
        rect.count = Number.isInteger(props.count) && props.count > 0 ? props.count : 1;
        rect.elite = props.elite === true || rect.kind === 'elite';
        map.encounters.push(rect);
      }
    }
    return map;
  }

  // Kotak footprint di (x,y) menabrak penghalang / tepi map?
  function isBlocked(map, x, y, footprint) {
    if (!map) return false; // tanpa data map: hanya bounds movement yang berlaku
    const fp = footprint || FOOTPRINT;
    if (x - fp.halfW < 0 || y - fp.halfH < 0 ||
        x + fp.halfW > map.pixelW || y + fp.halfH > map.pixelH) return true;
    for (const r of map.blockedRects) {
      if (x + fp.halfW > r.x && x - fp.halfW < r.x + r.w &&
          y + fp.halfH > r.y && y - fp.halfH < r.y + r.h) return true;
    }
    return false;
  }

  // Satu langkah gerak dengan collision: sumbu X dulu, lalu Y (sliding),
  // dipecah jadi substep <=4px (anti-tunneling). dx/dy = vektor arah
  // ternormalisasi, speed px/dtk, dt detik (dibatasi 0.1 seperti movement).
  function stepWithCollision(map, pos, dx, dy, speed, dt, footprint) {
    const step = Math.max(0, Math.min(isNum(dt) ? dt : 0, 0.1));
    const vx = (isNum(dx) ? dx : 0) * (isNum(speed) ? speed : 0) * step;
    const vy = (isNum(dy) ? dy : 0) * (isNum(speed) ? speed : 0) * step;
    let x = pos.x, y = pos.y;
    if (!map) return { x: x + vx, y: y + vy };
    const dist = Math.hypot(vx, vy);
    const sub = Math.max(1, Math.ceil(dist / MAX_SUBSTEP));
    const sx = vx / sub, sy = vy / sub;
    for (let i = 0; i < sub; i++) {
      if (sx !== 0 && !isBlocked(map, x + sx, y, footprint)) x += sx;
      if (sy !== 0 && !isBlocked(map, x, y + sy, footprint)) y += sy;
    }
    return { x, y };
  }

  const rectContains = (r, x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  const portalAt = (map, x, y) => (map ? map.portals.find((p) => rectContains(p, x, y)) || null : null);

  return {
    TILE_SIZE, FOOTPRINT, MAX_SUBSTEP, GROUND_DEPTH, SHADOW_DEPTH,
    ySortDepth, objectProps, parseMap, isBlocked, stepWithCollision,
    rectContains, portalAt,
  };
});

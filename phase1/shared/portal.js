// Legend of Navagraha — validasi portal murni bersama (client + server + tes).
// Portal = pindah room per map. Client TIDAK boleh pindah hanya karena
// mengklaim berada di portal: ia mengirim intent 'portal' {to}, server
// memeriksa posisi otoritatif pemain terhadap rect portal map saat ini
// (data map isometric yang sama, shared/collision.js; posisi + rect portal dalam satuan GRID), lalu menerbitkan token
// sekali pakai berumur pendek. Join room tujuan dengan entry 'portal'
// hanya diterima pada titik keluar portal bila token sah untuk map tujuan;
// tanpa token pemain mendarat di spawn awal map itu (client lama tetap bisa
// masuk, tapi tidak bisa teleport ke titik portal dari mana saja).
// Browser: window.NavPortal. Node: require().
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NavPortal = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const PORTAL_MARGIN = 0.75; // satuan grid toleransi di luar rect (prediksi client vs posisi server)
  const PORTAL_COOLDOWN_MS = 1000; // anti spam intent portal
  const TOKEN_TTL_MS = 15000; // token harus dipakai untuk join tujuan dalam 15 dtk
  const MAPS = ['town', 'field'];

  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

  // Jarak titik grid (x=gx, y=gy) ke rect portal grid (0 bila di dalam).
  // Rect hasil parseMap memakai gx/gy sudut min + w/h; format lama x/y
  // tetap diterima.
  function distToRect(r, x, y) {
    const rx = isNum(r.gx) ? r.gx : r.x;
    const ry = isNum(r.gy) ? r.gy : r.y;
    const dx = Math.max(rx - x, 0, x - (rx + r.w));
    const dy = Math.max(ry - y, 0, y - (ry + r.h));
    return Math.hypot(dx, dy);
  }

  // Validasi intent portal. player={x,y,map}, mapData hasil parseMap
  // collision.js untuk map pemain, dest klaim tujuan client (boleh kosong =
  // tujuan rect portal yang ditempati), lastAt waktu otorisasi terakhir (ms),
  // now waktu sekarang (ms). Mengembalikan {ok,to} atau {ok:false,error}.
  function validatePortal(player, mapData, dest, lastAt, now) {
    if (!player || !isNum(player.x) || !isNum(player.y) || !MAPS.includes(player.map)) {
      return { ok: false, error: 'invalid-player' };
    }
    if (!mapData || mapData.name !== player.map) return { ok: false, error: 'wrong-map' };
    if (isNum(lastAt) && isNum(now) && now - lastAt < PORTAL_COOLDOWN_MS) {
      return { ok: false, error: 'cooldown' };
    }
    const near = (mapData.portals || []).filter(
      (p) => distToRect(p, player.x, player.y) <= PORTAL_MARGIN);
    if (!near.length) return { ok: false, error: 'too-far' };
    const portal = dest ? near.find((p) => p.to === dest) : near[0];
    if (!portal) return { ok: false, error: 'invalid-dest' };
    if (!MAPS.includes(portal.to) || portal.to === player.map) {
      return { ok: false, error: 'invalid-dest' };
    }
    return { ok: true, to: portal.to, portal: portal.name || '' };
  }

  // Token sekali pakai: store = Map token -> {to, expiresAt} milik server
  // (satu proses, dibagi semua room map). rand = fungsi string acak server.
  function issueToken(store, to, now, rand) {
    const token = String(rand());
    store.set(token, { to, expiresAt: now + TOKEN_TTL_MS });
    return token;
  }
  function consumeToken(store, token, destMap, now) {
    if (!token || typeof token !== 'string') return false;
    const rec = store.get(token);
    if (!rec) return false;
    store.delete(token); // sekali pakai, sah atau tidak
    return rec.to === destMap && now <= rec.expiresAt;
  }
  // Bersihkan token kedaluwarsa agar store tidak tumbuh tanpa batas.
  function pruneTokens(store, now) {
    for (const [token, rec] of store) if (now > rec.expiresAt) store.delete(token);
  }

  return {
    PORTAL_MARGIN, PORTAL_COOLDOWN_MS, TOKEN_TTL_MS,
    distToRect, validatePortal, issueToken, consumeToken, pruneTokens,
  };
});

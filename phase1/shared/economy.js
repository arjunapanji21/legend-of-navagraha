// Legend of Navagraha — Ekonomi dasar (Tahap 4): logika murni bersama
// client (solo) + server (otoritatif) + tes. Tanpa DOM/Colyseus.
// Di browser: window.NavEconomy. Di Node: require().
//
// Semua transaksi adalah fungsi atas state karakter
//   { gold, bag: {itemId: qty}, equip: {weapon, armor}, hp, maxHp }
// yang memvalidasi SEMUA syarat sebelum mengubah apa pun: emas/item tidak
// pernah negatif, jumlah tidak sah ditolak, dan penolakan tidak mengubah
// state sama sekali (tidak ada transaksi setengah jadi). Harga toko NPC
// tetap dari katalog ini — client tidak pernah mengirim harga.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NavEconomy = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const BASE_HP = 620; // HP karakter utama (battle-engine defaultPlayerParty)
  const MAX_STACK = 999;
  const MAX_QTY = 99; // per transaksi

  // Katalog kecil Tahap 4. buy = harga beli dari NPC, sell = harga jual ke
  // NPC (selalu di bawah buy: toko tidak bisa jadi mesin uang).
  const ITEMS = Object.freeze([
    { id: 'ramuan-kecil', name: 'Ramuan Kecil', kind: 'consumable', icon: '🧪',
      desc: 'Memulihkan 150 HP karakter utama di luar battle.', heal: 150, buy: 30, sell: 12 },
    { id: 'ramuan-besar', name: 'Ramuan Besar', kind: 'consumable', icon: '⚗️',
      desc: 'Memulihkan 400 HP karakter utama di luar battle.', heal: 400, buy: 80, sell: 32 },
    { id: 'kulit-serigala', name: 'Kulit Serigala', kind: 'material', icon: '🐺',
      desc: 'Material drop Padang Rumput. Laku dijual ke pedagang.', buy: 40, sell: 15 },
    { id: 'bijih-besi', name: 'Bijih Besi', kind: 'material', icon: '⛏️',
      desc: 'Material tempa dari musuh yang lebih kuat.', buy: 60, sell: 25 },
    { id: 'kristal-graha', name: 'Kristal Graha', kind: 'material', icon: '💎',
      desc: 'Kristal langka bercahaya sembilan warna.', buy: 300, sell: 120 },
    { id: 'pedang-kayu', name: 'Pedang Kayu Latihan', kind: 'equipment', slot: 'weapon', icon: '🗡️',
      desc: 'ATK karakter utama +8.', atk: 8, buy: 150, sell: 60 },
    { id: 'pedang-besi', name: 'Pedang Besi', kind: 'equipment', slot: 'weapon', icon: '⚔️',
      desc: 'ATK karakter utama +18.', atk: 18, buy: 450, sell: 180 },
    { id: 'rompi-kulit', name: 'Rompi Kulit', kind: 'equipment', slot: 'armor', icon: '🥋',
      desc: 'DEF karakter utama +6.', def: 6, buy: 180, sell: 72 },
    { id: 'zirah-besi', name: 'Zirah Besi', kind: 'equipment', slot: 'armor', icon: '🛡️',
      desc: 'DEF karakter utama +14.', def: 14, buy: 500, sell: 200 },
  ]);
  const byId = new Map(ITEMS.map((i) => [i.id, i]));
  const getItem = (id) => (typeof id === 'string' ? byId.get(id) || null : null);
  const SLOTS = Object.freeze(['weapon', 'armor']);

  // --- Sanitasi state dari penyimpanan apa pun ---
  function sanitizeBag(input) {
    const bag = {};
    if (!input || typeof input !== 'object') return bag;
    for (const [id, qty] of Object.entries(input)) {
      if (!byId.has(id)) continue;
      if (Number.isInteger(qty) && qty > 0) bag[id] = Math.min(MAX_STACK, qty);
    }
    return bag;
  }
  function sanitizeEquip(input) {
    const equip = { weapon: null, armor: null };
    if (!input || typeof input !== 'object') return equip;
    for (const slot of SLOTS) {
      const item = getItem(input[slot]);
      if (item && item.kind === 'equipment' && item.slot === slot) equip[slot] = item.id;
    }
    return equip;
  }
  const sanitizeHp = (hp, maxHp) => {
    const max = Number.isFinite(maxHp) && maxHp > 0 ? Math.floor(maxHp) : BASE_HP;
    if (!Number.isFinite(hp)) return max;
    return Math.max(1, Math.min(max, Math.floor(hp)));
  };

  // State kerja ternormalisasi dari record karakter / save solo.
  function stateOf(char, maxHp) {
    const max = Number.isFinite(maxHp) && maxHp > 0 ? Math.floor(maxHp) : BASE_HP;
    return {
      gold: Number.isFinite(char && char.gold) && char.gold > 0 ? Math.floor(char.gold) : 0,
      bag: sanitizeBag(char && char.bag),
      equip: sanitizeEquip(char && char.equip),
      hp: sanitizeHp(char && char.hp, max),
      maxHp: max,
    };
  }
  // Tulis balik state kerja ke record (hanya field ekonomi).
  function applyTo(char, s) {
    char.gold = s.gold; char.bag = s.bag; char.equip = s.equip; char.hp = s.hp;
    return char;
  }

  const qtyOf = (s, id) => s.bag[id] || 0;
  function addItem(s, id, qty) {
    s.bag[id] = Math.min(MAX_STACK, qtyOf(s, id) + qty);
  }
  function removeItem(s, id, qty) {
    const left = qtyOf(s, id) - qty;
    if (left > 0) s.bag[id] = left; else delete s.bag[id];
  }
  const validQty = (qty) => Number.isInteger(qty) && qty >= 1 && qty <= MAX_QTY;
  const reject = (error) => ({ ok: false, error });

  // --- Toko NPC (harga tetap katalog) ---
  function buyFromNpc(s, itemId, qty) {
    const item = getItem(itemId);
    if (!item) return reject('unknown-item');
    if (!validQty(qty)) return reject('invalid-qty');
    const cost = item.buy * qty;
    if (s.gold < cost) return reject('not-enough-gold');
    if (qtyOf(s, itemId) + qty > MAX_STACK) return reject('bag-full');
    s.gold -= cost;
    addItem(s, itemId, qty);
    return { ok: true, itemId, qty, cost };
  }
  function sellToNpc(s, itemId, qty) {
    const item = getItem(itemId);
    if (!item) return reject('unknown-item');
    if (!validQty(qty)) return reject('invalid-qty');
    if (qtyOf(s, itemId) < qty) return reject('not-enough-item');
    const gain = item.sell * qty;
    removeItem(s, itemId, qty);
    s.gold += gain;
    return { ok: true, itemId, qty, gain };
  }

  // --- Pakai ramuan di luar battle (pemanggil memastikan bukan battle) ---
  function useItem(s, itemId) {
    const item = getItem(itemId);
    if (!item) return reject('unknown-item');
    if (item.kind !== 'consumable') return reject('not-consumable');
    if (qtyOf(s, itemId) < 1) return reject('not-enough-item');
    if (s.hp >= s.maxHp) return reject('full-hp'); // tidak membuang ramuan
    removeItem(s, itemId, 1);
    const healed = Math.min(item.heal, s.maxHp - s.hp);
    s.hp += healed;
    return { ok: true, itemId, healed, hp: s.hp, maxHp: s.maxHp };
  }

  // --- Perlengkapan: equip dari tas (yang lama kembali ke tas) ---
  function equipItem(s, itemId) {
    const item = getItem(itemId);
    if (!item) return reject('unknown-item');
    if (item.kind !== 'equipment') return reject('not-equipment');
    if (qtyOf(s, itemId) < 1) return reject('not-enough-item');
    removeItem(s, itemId, 1);
    const old = s.equip[item.slot];
    if (old) addItem(s, old, 1);
    s.equip[item.slot] = itemId;
    return { ok: true, itemId, slot: item.slot, replaced: old || null };
  }
  function unequipItem(s, slot) {
    if (!SLOTS.includes(slot)) return reject('unknown-slot');
    const old = s.equip[slot];
    if (!old) return reject('slot-empty');
    s.equip[slot] = null;
    addItem(s, old, 1);
    return { ok: true, slot, itemId: old };
  }
  function equipBonus(equip) {
    const e = sanitizeEquip(equip);
    let atk = 0, def = 0;
    for (const slot of SLOTS) {
      const item = getItem(e[slot]);
      if (item) { atk += item.atk || 0; def += item.def || 0; }
    }
    return { atk, def };
  }

  // --- Drop battle: tabel per tier, RNG dari pemanggil (server: kripto;
  // solo: Math.random). Menang saja; foes memperbesar peluang material.
  function rollDrops(tier, foes, rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const n = Number.isInteger(foes) && foes > 0 ? Math.min(9, foes) : 1;
    const drops = new Map();
    const add = (id, qty) => drops.set(id, (drops.get(id) || 0) + qty);
    if (tier === 'boss') {
      add('kristal-graha', 2); add('ramuan-besar', 2); add('bijih-besi', 3);
    } else if (tier === 'miniboss') {
      add('bijih-besi', 2);
      if (rand() < 0.5) add('ramuan-besar', 1);
      if (rand() < 0.25) add('kristal-graha', 1);
      if (rand() < 0.6) add('kulit-serigala', 2);
    } else {
      if (rand() < Math.min(0.9, 0.35 + 0.06 * n)) add('kulit-serigala', 1);
      if (rand() < 0.2) add('ramuan-kecil', 1);
      if (rand() < 0.1) add('bijih-besi', 1);
    }
    return [...drops.entries()].map(([id, qty]) => ({ id, qty }));
  }
  function grantDrops(s, drops) {
    for (const d of drops || []) {
      if (getItem(d.id) && Number.isInteger(d.qty) && d.qty > 0) addItem(s, d.id, d.qty);
    }
    return s;
  }

  // Payload ekonomi aman untuk client (katalog statis tidak perlu dikirim
  // ulang: client memuat modul yang sama).
  function publicEconomy(s) {
    return {
      gold: s.gold, bag: { ...s.bag }, equip: { ...s.equip },
      hp: s.hp, maxHp: s.maxHp, bonus: equipBonus(s.equip),
    };
  }

  return {
    BASE_HP, MAX_STACK, MAX_QTY, ITEMS, SLOTS, getItem,
    sanitizeBag, sanitizeEquip, sanitizeHp, stateOf, applyTo,
    qtyOf, addItem, removeItem, buyFromNpc, sellToNpc,
    useItem, equipItem, unequipItem, equipBonus,
    rollDrops, grantDrops, publicEconomy,
  };
});

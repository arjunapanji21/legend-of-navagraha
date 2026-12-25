// Persistence karakter server (Tahap 2): satu berkas JSON, tulis atomik
// (tulis berkas sementara di folder yang sama lalu rename — rename di
// filesystem yang sama atomik, jadi crash di tengah tulis tidak merusak
// berkas utama; berkas lama tetap utuh sampai rename selesai).
//
// Akun sederhana: karakter dibuat saat join pertama tanpa token; server
// menerbitkan token sesi acak 32 byte SEKALI (dikirim ke client, disimpan
// client di localStorage) dan hanya menyimpan hash SHA-256-nya di sini.
// Join berikutnya membawa token itu untuk memuat karakter yang sama.
// Ini BUKAN sistem akun penuh: tidak ada password/email/pemulihan — siapa
// pun yang memegang token adalah pemilik karakter (token bocor = karakter
// diambil alih), dan menghapus localStorage = kehilangan karakter. Cukup
// untuk tahap ini; akun sungguhan pekerjaan berikutnya.
//
// Yang disimpan per karakter: nama pilihan pemain, EXP, emas, map+posisi
// grid+arah, penampilan (gender/outfit/rambut/kulit/graha), formasi 3x3.
// Level TIDAK disimpan terpisah: level = floor(exp/100)+1, selalu konsisten.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const QUEST = require('../shared/quest.js');
const ECON = require('../shared/economy.js');

const levelOf = (exp) => Math.floor(Math.max(0, exp | 0) / 100) + 1;
// HP maks karakter utama = basis + Berkah HP guru (bila sudah memilih).
function maxHpOf(char) {
  const guru = QUEST.getGraha(char && char.quest && char.quest.guru);
  return ECON.BASE_HP + (guru && guru.blessing.stat === 'hp' ? guru.blessing.amount : 0);
}
const hashToken = (token) =>
  crypto.createHash('sha256').update(String(token)).digest('hex');

const FORMATION_UNITS = ['Arjuna', 'Swordsman', 'Viking', 'Spearman', 'Monk',
  'Archer', 'Shaman', 'Gunner', 'Artilleryman'];
const DEFAULT_FORMATION = {
  Arjuna: { row: 1, col: 1 }, Swordsman: { row: 0, col: 0 },
  Viking: { row: 0, col: 1 }, Spearman: { row: 0, col: 2 },
  Monk: { row: 1, col: 0 }, Archer: { row: 1, col: 2 },
  Shaman: { row: 2, col: 0 }, Gunner: { row: 2, col: 1 },
  Artilleryman: { row: 2, col: 2 },
};

// Formasi sah = 9 unit dikenal, sel 0..2, tidak ada sel duplikat.
// Apa pun selain itu -> formasi bawaan utuh (tidak pernah setengah sah).
function sanitizeFormation(input) {
  if (!input || typeof input !== 'object') return structuredClone(DEFAULT_FORMATION);
  const out = {};
  const used = new Set();
  for (const name of FORMATION_UNITS) {
    const f = input[name];
    if (!f || !Number.isInteger(f.row) || !Number.isInteger(f.col) ||
        f.row < 0 || f.row > 2 || f.col < 0 || f.col > 2) {
      return structuredClone(DEFAULT_FORMATION);
    }
    const key = f.row + ',' + f.col;
    if (used.has(key)) return structuredClone(DEFAULT_FORMATION);
    used.add(key);
    out[name] = { row: f.row, col: f.col };
  }
  return out;
}

class CharacterStore {
  constructor(file) {
    this.file = file || process.env.NAV_DATA_FILE ||
      path.join(__dirname, 'data', 'characters.json');
    this.characters = new Map(); // id -> record
    this.byTokenHash = new Map(); // hash -> id
    this.stalls = new Map(); // id -> listing lapak pemain (escrow)
    this.load();
  }

  load() {
    let raw = null;
    try { raw = fs.readFileSync(this.file, 'utf8'); } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
    if (!raw) return;
    const data = JSON.parse(raw);
    const list = Array.isArray(data && data.characters) ? data.characters : [];
    for (const c of list) {
      if (!c || typeof c.id !== 'string' || typeof c.tokenHash !== 'string') continue;
      c.exp = Number.isFinite(c.exp) && c.exp >= 0 ? Math.floor(c.exp) : 0;
      c.gold = Number.isFinite(c.gold) && c.gold >= 0 ? Math.floor(c.gold) : 0;
      c.formation = sanitizeFormation(c.formation);
      c.quest = QUEST.sanitizeQuest(c.quest); // Bab 1 (Tahap 3)
      c.bag = ECON.sanitizeBag(c.bag); // Ekonomi (Tahap 4)
      c.equip = ECON.sanitizeEquip(c.equip);
      c.hp = ECON.sanitizeHp(c.hp, maxHpOf(c));
      this.characters.set(c.id, c);
      this.byTokenHash.set(c.tokenHash, c.id);
    }
    // Listing lapak: hanya yang itemnya dikenal, qty/harga sah, dan
    // penjualnya masih ada. Sisanya dibuang (item escrow listing rusak
    // tidak bisa dikembalikan ke siapa pun — jangan sampai itu terjadi
    // dengan menulis listing hanya lewat jalur tervalidasi di index.js).
    const stalls = Array.isArray(data && data.stalls) ? data.stalls : [];
    for (const st of stalls) {
      if (!st || typeof st.id !== 'string' || !ECON.getItem(st.itemId)) continue;
      if (!Number.isInteger(st.qty) || st.qty < 1 || st.qty > ECON.MAX_QTY) continue;
      if (!Number.isInteger(st.price) || st.price < 1) continue;
      if (!this.characters.has(st.sellerId)) continue;
      this.stalls.set(st.id, st);
    }
  }

  // Tulis seluruh store secara atomik. Store kecil (karakter per pemain),
  // jadi tulis-ulang penuh lebih sederhana dan aman daripada append log.
  persist() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp-' + process.pid;
    const payload = JSON.stringify(
      { version: 1, characters: [...this.characters.values()], stalls: [...this.stalls.values()] }, null, 1);
    const fd = fs.openSync(tmp, 'w');
    try {
      fs.writeSync(fd, payload);
      fs.fsyncSync(fd);
    } finally { fs.closeSync(fd); }
    fs.renameSync(tmp, this.file);
  }

  findByToken(token) {
    if (typeof token !== 'string' || token.length < 16 || token.length > 128) return null;
    const id = this.byTokenHash.get(hashToken(token));
    return id ? this.characters.get(id) || null : null;
  }

  nameTaken(name, exceptId) {
    const wanted = String(name).trim().toLowerCase();
    for (const c of this.characters.values()) {
      if (c.id !== exceptId && c.name.toLowerCase() === wanted) return true;
    }
    return false;
  }

  uniqueName(name) {
    if (!this.nameTaken(name)) return name;
    for (let i = 2; i < 1000; i++) {
      const candidate = (name.slice(0, 13) + '-' + i).slice(0, 16);
      if (!this.nameTaken(candidate)) return candidate;
    }
    return name + '-' + crypto.randomBytes(2).toString('hex');
  }

  // Buat karakter baru; token mentah hanya dikembalikan di sini, sekali.
  create({ name, appearance, formation, map, x, y, dir }) {
    const token = crypto.randomBytes(32).toString('base64url');
    const now = new Date().toISOString();
    const char = {
      id: crypto.randomUUID(),
      name: this.uniqueName(name),
      tokenHash: hashToken(token),
      exp: 0, gold: 0,
      map, x, y, dir,
      appearance: { ...appearance },
      formation: sanitizeFormation(formation),
      quest: QUEST.defaultQuest(),
      bag: {}, equip: { weapon: null, armor: null }, hp: ECON.BASE_HP,
      createdAt: now, updatedAt: now,
    };
    this.characters.set(char.id, char);
    this.byTokenHash.set(char.tokenHash, char.id);
    this.persist();
    return { char, token };
  }

  // --- Lapak pemain (Tahap 4): item di-escrow keluar dari tas penjual
  // saat listing dibuat, jadi item yang sama tidak bisa dijual dua kali
  // atau dipakai selama terpasang. Transaksi beli di index.js menghapus
  // listing SEBELUM memindahkan emas/item (proses tunggal = atomik).
  addStall({ sellerId, sellerName, itemId, qty, price }) {
    const stall = {
      id: crypto.randomUUID(), sellerId, sellerName, itemId, qty, price,
      createdAt: new Date().toISOString(),
    };
    this.stalls.set(stall.id, stall);
    this.persist();
    return stall;
  }
  removeStall(id) {
    const stall = this.stalls.get(id) || null;
    if (stall) { this.stalls.delete(id); this.persist(); }
    return stall;
  }
  stallsOf(sellerId) {
    return [...this.stalls.values()].filter((st) => st.sellerId === sellerId);
  }
  publicStalls() {
    return [...this.stalls.values()]
      .sort((a, b) => a.createdAt < b.createdAt ? -1 : 1)
      .map((st) => ({
        id: st.id, sellerId: st.sellerId, sellerName: st.sellerName,
        itemId: st.itemId, qty: st.qty, price: st.price,
      }));
  }

  save(char) {
    char.updatedAt = new Date().toISOString();
    this.persist();
  }
}

// Payload aman untuk client (tanpa hash token; token hanya saat baru dibuat).
function publicCharacter(char, token) {
  return {
    id: char.id, name: char.name,
    ...(token ? { token } : {}),
    exp: char.exp, gold: char.gold, level: levelOf(char.exp),
    map: char.map, x: char.x, y: char.y, dir: char.dir,
    gender: char.appearance.gender, appearance: { ...char.appearance },
    formation: structuredClone(char.formation),
    quest: QUEST.publicQuest(char.quest),
    ...ECON.publicEconomy(ECON.stateOf(char, maxHpOf(char))),
  };
}

module.exports = {
  CharacterStore, publicCharacter, sanitizeFormation,
  FORMATION_UNITS, DEFAULT_FORMATION, levelOf, hashToken, maxHpOf,
};

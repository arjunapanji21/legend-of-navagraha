// Battle server-authoritative (Tahap 2).
//
// Server menjalankan mesin murni yang SAMA dengan client
// (prototype/battle-engine.mjs, state+move->state, tanpa DOM). Client
// hanya mengirim NIAT aksi {unitId, action, targetId}; server memvalidasi
// lewat canAct/legalTargets mesin, menerapkan aksi, menjalankan fase
// musuh dengan AI mesin, lalu mengirim snapshot state otoritatif +
// kelompok event untuk dianimasikan client. Hasil, EXP, dan drop emas
// ditentukan server dari state-nya sendiri — klaim menang/EXP dari
// client tidak pernah dibaca (tidak ada handler untuk itu).
//
// Encounter dibuat server: seed acak kripto + tier dari zona encounter
// tempat posisi otoritatif pemain berada (divalidasi di index.js).
// Formasi = formasi tersimpan karakter (store.js), bukan klaim sesaat.
const path = require('path');
const { pathToFileURL } = require('url');
const { sanitizeFormation } = require('./store.js');

let enginePromise = null;
function loadEngine() {
  if (!enginePromise) {
    const url = pathToFileURL(path.join(__dirname, '..', '..', 'prototype', 'battle-engine.mjs')).href;
    enginePromise = import(url);
  }
  return enginePromise;
}

// Hadiah ditentukan server. Menang: EXP 8 per musuh + bonus tier,
// emas 5 per musuh + bonus tier. Kalah/menyerah: EXP hiburan 10, emas 0.
function rewardsFor(tier, foes, winner) {
  if (winner !== 'P') return { exp: 10, gold: 0 };
  const expBonus = tier === 'boss' ? 100 : tier === 'miniboss' ? 40 : 0;
  const goldBonus = tier === 'boss' ? 150 : tier === 'miniboss' ? 50 : 0;
  return { exp: 8 * foes + expBonus, gold: 5 * foes + goldBonus };
}

// Snapshot yang dikirim ke client: state mesin apa adanya (JSON murni).
// rngState ikut terkirim demi kesederhanaan render; itu tidak memberi
// client kuasa apa pun karena aksi berikutnya tetap divalidasi server
// dari state server, bukan dari salinan client.
function snapshot(session) {
  const s = session.state;
  return {
    units: s.units, round: s.round, phase: s.phase, winner: s.winner,
    acting: s.acting, acted: s.acted, log: s.log.slice(-12),
    tier: session.tier, foes: session.foes,
  };
}

async function startEncounter({ charName, formation, tier, seed, blessing, equipBonus, hp }) {
  const E = await loadEngine();
  const party = E.defaultPlayerParty();
  // Nama karakter utama = nama pilihan pemain; kunci formasi tetap nama
  // unit bawaan ('Arjuna' adalah id internal unit utama, bukan nama tampil).
  const form = sanitizeFormation(formation);
  for (const u of party) {
    const f = form[u.name];
    if (f) { u.row = f.row; u.col = f.col; }
    if (u.kind === 'main') {
      u.name = charName;
      // Berkah guru Bab 1 (quest.js): bonus stat kecil karakter utama.
      if (blessing && ['atk', 'def', 'hp', 'apGain'].includes(blessing.stat) &&
          Number.isFinite(blessing.amount)) {
        u[blessing.stat] += blessing.amount;
        if (blessing.stat === 'hp') u.maxHp += blessing.amount;
      }
      // Perlengkapan terpasang (Tahap 4): bonus ATK/DEF karakter utama.
      if (equipBonus) {
        if (Number.isFinite(equipBonus.atk)) u.atk += equipBonus.atk;
        if (Number.isFinite(equipBonus.def)) u.def += equipBonus.def;
      }
      // HP persisten: battle mulai dari HP tersimpan (ramuan di luar
      // battle memulihkannya), dibatasi 1..maxHp.
      if (Number.isFinite(hp)) u.hp = Math.max(1, Math.min(u.maxHp, Math.floor(hp)));
    }
  }
  const state = E.createBattle({ seed, variance: true, tier, player: party });
  const foes = Object.values(state.units).filter((u) => u.side === 'E').length;
  return { state, tier, foes, seed, startedAt: Date.now(), rewarded: false };
}

// Jalankan fase musuh sampai kembali ke fase pemain / battle selesai.
// Mengembalikan kelompok event [{actor, action, events}] untuk animasi.
function runEnemyPhase(E, session) {
  const groups = [];
  const s = session.state;
  let guard = 0;
  while (s.phase === 'enemy' && !s.winner && guard++ < 30) {
    const actor = s.acting.find((id) => !s.acted[id] && s.units[id].alive);
    if (!actor) { E.endPhase(s); break; }
    const mv = E.chooseAiAction(s, actor);
    const events = E.applyAction(s, actor, mv.action, mv.targetId);
    groups.push({ actor, action: mv.action, events });
  }
  return groups;
}

// Satu niat aksi pemain. Melempar Error dengan .code bila tidak sah;
// state tidak berubah pada aksi yang ditolak (applyAction memvalidasi
// sebelum mengubah apa pun).
async function applyPlayerAction(session, data) {
  const E = await loadEngine();
  const s = session.state;
  if (s.winner) { const e = new Error('battle sudah selesai'); e.code = 'battle-over'; throw e; }
  if (s.phase !== 'player') { const e = new Error('bukan fase pemain'); e.code = 'not-player-phase'; throw e; }
  const unitId = data && typeof data.unitId === 'string' ? data.unitId : '';
  const action = data && typeof data.action === 'string' ? data.action : '';
  const targetId = data && typeof data.targetId === 'string' ? data.targetId : '';
  const unit = s.units[unitId];
  // Unit musuh / unit asing / aksi di luar daftar: tolak sebelum mesin.
  if (!unit || unit.side !== 'P' || !['attack', 'skill', 'guard'].includes(action)) {
    const e = new Error('aksi tidak sah'); e.code = 'invalid-action'; throw e;
  }
  let events;
  try {
    events = E.applyAction(s, unitId, action, targetId);
  } catch (err) {
    err.code = 'illegal-move';
    throw err;
  }
  const groups = [{ actor: unitId, action, events }];
  if (s.phase === 'enemy' && !s.winner) groups.push(...runEnemyPhase(E, session));
  return groups;
}

// Akhiri fase pemain lebih awal (tombol Akhiri Fase / timer habis / auto).
async function endPlayerPhase(session, auto) {
  const E = await loadEngine();
  const s = session.state;
  if (s.winner) { const e = new Error('battle sudah selesai'); e.code = 'battle-over'; throw e; }
  if (s.phase !== 'player') { const e = new Error('bukan fase pemain'); e.code = 'not-player-phase'; throw e; }
  const groups = [];
  if (auto) {
    let guard = 0;
    while (s.phase === 'player' && !s.winner && guard++ < 30) {
      const actor = s.acting.find((id) => !s.acted[id] && s.units[id].alive);
      if (!actor) break;
      const mv = E.chooseAiAction(s, actor);
      const events = E.applyAction(s, actor, mv.action, mv.targetId);
      groups.push({ actor, action: mv.action, events });
    }
  }
  if (s.phase === 'player' && !s.winner) E.endPhase(s);
  if (s.phase === 'enemy' && !s.winner) groups.push(...runEnemyPhase(E, session));
  return groups;
}

// HP karakter utama tersisa di state battle (untuk HP persisten).
function mainHp(session) {
  const main = Object.values(session.state.units).find((u) => u.kind === 'main');
  return main ? { hp: Math.max(0, main.hp), maxHp: main.maxHp } : null;
}

module.exports = { loadEngine, startEncounter, applyPlayerAction, endPlayerPhase, rewardsFor, snapshot, mainHp };

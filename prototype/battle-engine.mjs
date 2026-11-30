// battle-engine.mjs — Mesin battle murni (state + move -> state) untuk prototipe Fase 0.
// Pola Atlantica Online: formasi 3x3 per sisi, 1 main + 8 mercenary, aturan baris,
// pola serangan single/row/column/cross/splash, AP & inisiatif, main mati = party musnah.
// Tanpa DOM — bisa diuji di Node dan dipakai ulang untuk AI/server (Colyseus) nanti.

export const ACT_COST = 100;      // AP yang dibayar setiap aksi
export const MAX_ACTORS = 5;      // maks. unit yang boleh bertindak per fase (pola Atlantica)
export const PHASE_SECONDS = 30;  // timer fase pemain (dipakai UI)

// ---------- RNG deterministik (mulberry32) ----------
function nextRandom(state) {
  state.rngState = (state.rngState + 0x6D2B79F5) | 0;
  let t = state.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// ---------- Definisi unit ----------
function U(id, side, name, kind, cls, type, row, col, hp, atk, def, apGain, skill) {
  return { id, side, name, kind, cls, type, row, col,
           hp, maxHp: hp, atk, def, apGain, ap: 70, alive: true, guard: false, skill };
}

export function defaultPlayerParty() {
  return [
    U('p-main',  'P', 'Arjuna',        'main', 'Sword Main',   'melee',  1, 1, 620, 62, 28, 34,
      { name: 'Tebasan Silang', mult: 1.5, pattern: 'cross' }),
    U('p-sword', 'P', 'Swordsman',     'merc', 'Swordsman',    'melee',  0, 0, 500, 54, 30, 30,
      { name: 'Pedang Berat', mult: 1.6, pattern: 'single' }),
    U('p-viking','P', 'Viking',        'merc', 'Viking',       'melee',  0, 1, 560, 56, 26, 28,
      { name: 'Sapuan Baris', mult: 1.1, pattern: 'row' }),
    U('p-spear', 'P', 'Spearman',      'merc', 'Spearman',     'melee',  0, 2, 470, 55, 24, 32,
      { name: 'Tusukan Kolom', mult: 1.2, pattern: 'column' }),
    U('p-monk',  'P', 'Monk',          'merc', 'Monk',         'magic',  1, 0, 430, 44, 22, 36,
      { name: 'Berkah Penyembuh', mult: 1.4, pattern: 'heal' }),
    U('p-archer','P', 'Archer',        'merc', 'Archer',       'ranged', 1, 2, 390, 57, 18, 38,
      { name: 'Tembakan Presisi', mult: 1.7, pattern: 'single' }),
    U('p-shaman','P', 'Shaman',        'merc', 'Shaman',       'magic',  2, 0, 380, 46, 18, 40,
      { name: 'Sembuh Alam', mult: 1.8, pattern: 'heal' }),
    U('p-gunner','P', 'Gunner',        'merc', 'Gunner',       'ranged', 2, 1, 400, 58, 18, 37,
      { name: 'Tembakan Cepat', mult: 1.5, pattern: 'single' }),
    U('p-artil', 'P', 'Artilleryman',  'merc', 'Artilleryman', 'bombing',2, 2, 410, 52, 20, 30,
      { name: 'Bom Percik', mult: 1.1, pattern: 'splash' }),
  ];
}

export function defaultEnemyParty() {
  return [
    U('e-gob1',  'E', 'Goblin',        'mob', 'Goblin',        'melee',  0, 0, 300, 34, 12, 30, null),
    U('e-orc',   'E', 'Orc Brute',     'mob', 'Orc',           'melee',  0, 1, 540, 46, 16, 27,
      { name: 'Hantaman Baris', mult: 1.0, pattern: 'row' }),
    U('e-gob2',  'E', 'Goblin',        'mob', 'Goblin',        'melee',  0, 2, 300, 34, 12, 30, null),
    U('e-sarch', 'E', 'Skeleton Archer','mob','Skeleton Archer','ranged',1, 0, 280, 43, 10, 36, null),
    U('e-ogre',  'E', 'Ogre',          'mob', 'Ogre',          'melee',  1, 1, 800, 52, 18, 26,
      { name: 'Ayunan Raksasa', mult: 1.1, pattern: 'row' }),
    U('e-wolf',  'E', 'Dire Wolf',     'mob', 'Wolf',          'melee',  1, 2, 340, 45, 12, 42, null),
    U('e-dsham', 'E', 'Dark Shaman',   'mob', 'Dark Shaman',   'magic',  2, 0, 300, 46, 12, 38,
      { name: 'Ritual Gelap', mult: 1.5, pattern: 'heal' }),
    U('e-smage', 'E', 'Skeleton Mage', 'mob', 'Skeleton Mage', 'magic',  2, 1, 270, 50, 10, 39, null),
    U('e-slime', 'E', 'King Slime',    'mob', 'Slime',         'melee',  2, 2, 460, 30, 30, 24, null),
  ];
}

// ---------- Formasi musuh acak per tingkat ----------
// monster biasa: 2-5 unit · setara mini bos: 5-9 unit (memuat Ogre) ·
// bos: 9 unit penuh (King Slime + Ogre + pengawal). Penempatan menghormati
// peran: melee cenderung ke baris depan, ranged/magic ke belakang.
const MOB_DEFS = {
  goblin:  { name: 'Goblin',          cls: 'Goblin',         type: 'melee',  hp: 300, atk: 34, def: 12, apGain: 30, skill: null, dup: true },
  wolf:    { name: 'Dire Wolf',       cls: 'Wolf',           type: 'melee',  hp: 340, atk: 45, def: 12, apGain: 42, skill: null, dup: true },
  orc:     { name: 'Orc Brute',       cls: 'Orc',            type: 'melee',  hp: 540, atk: 46, def: 16, apGain: 27, skill: { name: 'Hantaman Baris', mult: 1.0, pattern: 'row' } },
  sarcher: { name: 'Skeleton Archer', cls: 'Skeleton Archer', type: 'ranged', hp: 280, atk: 43, def: 10, apGain: 36, skill: null },
  smage:   { name: 'Skeleton Mage',   cls: 'Skeleton Mage',  type: 'magic',  hp: 270, atk: 50, def: 10, apGain: 39, skill: null },
  dshaman: { name: 'Dark Shaman',     cls: 'Dark Shaman',    type: 'magic',  hp: 300, atk: 46, def: 12, apGain: 38, skill: { name: 'Ritual Gelap', mult: 1.5, pattern: 'heal' } },
  ogre:    { name: 'Ogre',            cls: 'Ogre',           type: 'melee',  hp: 800, atk: 52, def: 18, apGain: 26, skill: { name: 'Ayunan Raksasa', mult: 1.1, pattern: 'row' } },
  slime:   { name: 'King Slime',      cls: 'Slime',          type: 'melee',  hp: 460, atk: 30, def: 30, apGain: 24, skill: null },
};
const NORMAL_POOL = ['goblin', 'wolf', 'orc', 'sarcher', 'smage', 'dshaman'];

function mulberry(seed) {
  let a = seed | 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rollEnemyParty(tier, seed = 1) {
  const rng = mulberry((seed ^ 0x9e3779b9) | 0);
  let count, leaders = [];
  if (tier === 'boss') { count = 9; leaders = ['slime', 'ogre']; }
  else if (tier === 'miniboss') { count = 5 + Math.floor(rng() * 5); leaders = ['ogre']; }
  else { count = 2 + Math.floor(rng() * 4); }
  const need = count - leaders.length;
  const pool = [...NORMAL_POOL];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const picks = pool.slice(0, Math.min(need, pool.length));
  while (picks.length < need) picks.push(rng() < 0.5 ? 'goblin' : 'wolf');
  const keys = [...leaders, ...picks];
  // Penempatan: melee dulu (memperebutkan baris depan), lalu sisanya.
  const order = [...keys].sort((a, b) => (MOB_DEFS[a].type === 'melee' ? 0 : 1) - (MOB_DEFS[b].type === 'melee' ? 0 : 1));
  const used = new Set();
  const placed = new Map();
  for (const key of order) {
    const def = MOB_DEFS[key];
    const rowPref = def.type === 'melee' ? [0, 1, 2] : [2, 1, 0];
    const cells = [];
    for (const r of rowPref) for (const c of [0, 1, 2]) cells.push([r, c]);
    // acak ringan di dalam urutan preferensi baris
    cells.sort((a, b) => (rowPref.indexOf(a[0]) - rowPref.indexOf(b[0])) || (rng() - 0.5));
    const cell = cells.find(([r, c]) => !used.has(r + ',' + c));
    used.add(cell[0] + ',' + cell[1]);
    placed.set(key + '@' + cell[0] + ',' + cell[1], { key, row: cell[0], col: cell[1] });
  }
  const seen = {};
  return keys.map((key) => {
    const spot = [...placed.values()].find((p) => p.key === key && !p.taken);
    spot.taken = true;
    seen[key] = (seen[key] || 0) + 1;
    const d = MOB_DEFS[key];
    const id = 'e-' + key + (seen[key] > 1 ? seen[key] : '');
    return U(id, 'E', d.name, 'mob', d.cls, d.type, spot.row, spot.col, d.hp, d.atk, d.def, d.apGain, d.skill);
  });
}

// ---------- Pembuatan state ----------
export function createBattle({ seed = 1, variance = true, tier = null, player = defaultPlayerParty(), enemy = null } = {}) {
  if (!enemy) enemy = tier ? rollEnemyParty(tier, seed) : defaultEnemyParty();
  const units = {};
  for (const u of [...player, ...enemy]) units[u.id] = u;
  const state = {
    units, round: 1, phase: 'player', winner: null,
    rngState: seed | 0, variance, acting: [], acted: {},
    log: [],
  };
  beginPhase(state, 'P', true);
  return state;
}

export function unitAt(state, side, row, col) {
  for (const u of Object.values(state.units))
    if (u.side === side && u.row === row && u.col === col && u.alive) return u;
  return null;
}

export function livingUnits(state, side) {
  return Object.values(state.units).filter(u => u.side === side && u.alive);
}

// Baris terdepan yang masih hidup di satu sisi (untuk aturan baris melee).
export function frontRow(state, side) {
  const rows = livingUnits(state, side).map(u => u.row);
  return rows.length ? Math.min(...rows) : null;
}

// ---------- Fase & AP ----------
function beginPhase(state, side, first = false) {
  state.phase = side === 'P' ? 'player' : 'enemy';
  state.acted = {};
  // Guard dari fase sendiri sebelumnya kedaluwarsa saat fase sendiri dimulai lagi
  // (ia melindungi selama fase lawan berlangsung).
  for (const u of livingUnits(state, side)) u.guard = false;
  for (const u of livingUnits(state, side)) {
    u.ap += u.apGain;
    if (u.ap > 200) u.ap = 200;
  }
  const eligible = livingUnits(state, side)
    .filter(u => u.ap >= ACT_COST)
    .sort((a, b) => (b.ap - a.ap) || (b.apGain - a.apGain));
  state.acting = eligible.slice(0, MAX_ACTORS).map(u => u.id);
}

export function endPhase(state) {
  if (state.winner) return;
  if (state.phase === 'player') {
    beginPhase(state, 'E');
  } else {
    state.round += 1;
    beginPhase(state, 'P');
  }
}

export function canAct(state, unitId) {
  const u = state.units[unitId];
  if (!u || !u.alive || state.winner) return false;
  if ((state.phase === 'player') !== (u.side === 'P')) return false;
  return state.acting.includes(unitId) && !state.acted[unitId];
}

// ---------- Target legal ----------
function patternCells(pattern, target) {
  const { row, col } = target;
  switch (pattern) {
    case 'single': return [{ row, col }];
    case 'row':    return [0, 1, 2].map(c => ({ row, col: c }));
    case 'column': return [0, 1, 2].map(r => ({ row: r, col }));
    case 'cross':  return [{ row, col }, { row: row - 1, col }, { row: row + 1, col }, { row, col: col - 1 }, { row, col: col + 1 }];
    case 'splash': return [{ row, col }, { row, col: col - 1 }, { row, col: col + 1 }];
    default: return [{ row, col }];
  }
}

export function legalTargets(state, unitId, action) {
  const u = state.units[unitId];
  if (!u || !canAct(state, unitId)) return [];
  const foeSide = u.side === 'P' ? 'E' : 'P';
  if (action === 'guard') return [u.id];
  if (action === 'skill' && u.skill?.pattern === 'heal')
    return livingUnits(state, u.side).filter(a => a.hp < a.maxHp).map(a => a.id);
  if (action !== 'attack' && action !== 'skill') return [];
  const foes = livingUnits(state, foeSide);
  // Aturan baris: serangan melee (fisik jarak dekat) hanya boleh mengunci baris terdepan musuh.
  const isMeleeAction = u.type === 'melee';
  if (isMeleeAction) {
    const fr = frontRow(state, foeSide);
    return foes.filter(f => f.row === fr).map(f => f.id);
  }
  return foes.map(f => f.id);
}

// Unit yang benar-benar terkena pola dari target jangkar.
export function affectedUnits(state, attacker, action, targetId) {
  const target = state.units[targetId];
  if (!target) return [];
  if (action === 'guard') return [attacker];
  if (action === 'skill' && attacker.skill?.pattern === 'heal') return [target];
  const pattern = action === 'skill' ? attacker.skill.pattern : 'single';
  const side = target.side;
  return patternCells(pattern, target)
    .map(c => unitAt(state, side, c.row, c.col))
    .filter(Boolean);
}

// ---------- Terapkan aksi ----------
function rollDamage(state, attacker, defender, mult) {
  const base = attacker.atk * mult * (100 / (100 + defender.def));
  const v = state.variance ? 0.9 + nextRandom(state) * 0.2 : 1;
  let dmg = Math.max(1, Math.round(base * v));
  if (defender.guard) dmg = Math.max(1, Math.round(dmg / 2));
  return dmg;
}

export function applyAction(state, unitId, action, targetId) {
  const u = state.units[unitId];
  if (!canAct(state, unitId)) throw new Error(`Unit ${unitId} tidak bisa bertindak sekarang`);
  if (!legalTargets(state, unitId, action).includes(targetId))
    throw new Error(`Target ${targetId} tidak legal untuk ${action} oleh ${unitId}`);
  const events = [];
  u.ap -= ACT_COST;
  state.acted[unitId] = true;

  if (action === 'guard') {
    u.guard = true;
    events.push({ type: 'guard', unit: u.id });
    state.log.push(`${u.name} berjaga (damage berikutnya separuh).`);
    return finishAction(state, events);
  }

  const mult = action === 'skill' ? u.skill.mult : 1;
  const hit = affectedUnits(state, u, action, targetId);
  if (action === 'skill' && u.skill?.pattern === 'heal') {
    for (const t of hit) {
      const amount = Math.round(u.atk * mult * (state.variance ? 0.9 + nextRandom(state) * 0.2 : 1));
      t.hp = Math.min(t.maxHp, t.hp + amount);
      events.push({ type: 'heal', unit: t.id, amount });
      state.log.push(`${u.name} menyembuhkan ${t.name} sebesar ${amount}.`);
    }
    return finishAction(state, events);
  }

  const label = action === 'skill' ? `${u.name} memakai ${u.skill.name}` : `${u.name} menyerang`;
  for (const t of hit) {
    const dmg = rollDamage(state, u, t, mult);
    t.hp -= dmg;
    events.push({ type: 'damage', unit: t.id, amount: dmg, by: u.id, skill: action === 'skill' });
    state.log.push(`${label} → ${t.name} kena ${dmg}.`);
    if (t.hp <= 0 && t.alive) {
      t.hp = 0; t.alive = false;
      events.push({ type: 'death', unit: t.id });
      state.log.push(`${t.name} tumbang.`);
    }
  }
  return finishAction(state, events);
}

function finishAction(state, events) {
  const main = state.units['p-main'];
  if (main && !main.alive && !state.winner) {
    state.winner = 'E';
    state.log.push('Karakter utama tumbang — party musnah. KALAH.');
    events.push({ type: 'end', winner: 'E' });
  } else if (livingUnits(state, 'E').length === 0 && !state.winner) {
    state.winner = 'P';
    state.log.push('Semua musuh tumbang. MENANG!');
    events.push({ type: 'end', winner: 'P' });
  }
  // Fase selesai otomatis bila semua unit yang dijadwalkan sudah bertindak.
  if (!state.winner && state.acting.every(id => state.acted[id] || !state.units[id].alive)) {
    endPhase(state);
    events.push({ type: 'phase', phase: state.phase, round: state.round });
  }
  return events;
}

// ---------- AI musuh sederhana (juga dipakai auto-battle pemain) ----------
export function chooseAiAction(state, unitId) {
  const u = state.units[unitId];
  const foeSide = u.side === 'P' ? 'E' : 'P';
  // Sembuhkan kawan yang paling sekarat bila punya skill heal.
  if (u.skill?.pattern === 'heal') {
    const hurt = livingUnits(state, u.side).filter(a => a.hp < a.maxHp * 0.55)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurt) return { action: 'skill', targetId: hurt.id };
  }
  const atkTargets = legalTargets(state, unitId, 'attack');
  if (!atkTargets.length) return { action: 'guard', targetId: u.id };
  // Prioritas: karakter utama pemain bila terjangkau, lalu HP terendah.
  const main = atkTargets.find(id => state.units[id].kind === 'main');
  const weakest = atkTargets.slice().sort((a, b) => state.units[a].hp - state.units[b].hp)[0];
  // Pakai skill bila polanya mengenai >= 2 musuh, atau targetnya main.
  if (u.skill && u.skill.pattern !== 'heal') {
    for (const tid of atkTargets) {
      const hits = affectedUnits(state, u, 'skill', tid).length;
      if (hits >= 2) return { action: 'skill', targetId: tid };
    }
    if (main) return { action: 'skill', targetId: main };
  }
  return { action: 'attack', targetId: main || weakest };
}

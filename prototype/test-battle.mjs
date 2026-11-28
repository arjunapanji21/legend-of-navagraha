// test-battle.mjs — Uji otomatis aturan battle Fase 0. Jalankan: node test-battle.mjs
import { createBattle, legalTargets, applyAction, canAct, endPhase,
         livingUnits, frontRow, chooseAiAction, MAX_ACTORS, ACT_COST } from './battle-engine.mjs';

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ GAGAL: ${name}`); }
}
function fresh() { return createBattle({ seed: 42, variance: false }); }

console.log('== Formasi & roster ==');
{
  const s = fresh();
  check('pemain 9 unit (1 main + 8 merc)', livingUnits(s, 'P').length === 9);
  check('musuh 9 unit', livingUnits(s, 'E').length === 9);
  check('main ada di grid 3x3', s.units['p-main'].row === 1 && s.units['p-main'].col === 1);
}

console.log('== Aturan baris (melee hanya baris terdepan) ==');
{
  const s = fresh();
  for (const u of Object.values(s.units)) u.ap = 200;
  s.acting = ['p-sword', 'p-archer']; s.acted = {};
  const melee = legalTargets(s, 'p-sword', 'attack');
  check('swordsman hanya bisa target baris depan musuh', melee.length === 3 && melee.every(id => s.units[id].row === 0));
  check('dark shaman (baris 2) TIDAK terjangkau melee', !melee.includes('e-dsham'));
  const ranged = legalTargets(s, 'p-archer', 'attack');
  check('archer (ranged) bisa target semua baris', ranged.length === 9 && ranged.includes('e-dsham'));
  // Bunuh seluruh baris depan → baris berikutnya terbuka untuk melee.
  for (const id of ['e-gob1', 'e-orc', 'e-gob2']) { s.units[id].hp = 0; s.units[id].alive = false; }
  check('frontRow bergeser ke baris 1', frontRow(s, 'E') === 1);
  const melee2 = legalTargets(s, 'p-sword', 'attack');
  check('melee kini menjangkau baris 1', melee2.length === 3 && melee2.every(id => s.units[id].row === 1));
}

console.log('== AP & batas aktor per fase ==');
{
  const s = fresh();
  check('acting tidak lebih dari MAX_ACTORS', s.acting.length <= MAX_ACTORS);
  check('semua acting punya AP >= biaya aksi', s.acting.every(id => s.units[id].ap >= ACT_COST));
  const id = s.acting[0];
  const before = s.units[id].ap;
  const targets = legalTargets(s, id, 'attack');
  applyAction(s, id, 'attack', targets[0]);
  check('bertindak memotong 100 AP', s.units[id].ap === before - ACT_COST);
  check('unit yang sudah bertindak tidak bisa lagi fase ini', !canAct(s, id));
}

console.log('== Pola serangan ==');
{
  const s = fresh();
  // Beri AP penuh ke semua agar bisa bertindak, paksa fase pemain.
  for (const u of Object.values(s.units)) u.ap = 200;
  s.acting = ['p-spear', 'p-main', 'p-viking', 'p-artil', 'p-sword'];
  s.acted = {};
  // Kolom: spearman menusuk kolom 1 musuh → kena orc (0,1) + ogre (1,1) + skeleton mage (2,1).
  const hpBefore = ['e-orc', 'e-ogre', 'e-smage'].map(id => s.units[id].hp);
  applyAction(s, 'p-spear', 'skill', 'e-orc');
  const hpAfter = ['e-orc', 'e-ogre', 'e-smage'].map(id => s.units[id].hp);
  check('skill kolom mengenai 3 unit satu kolom', hpAfter.every((hp, i) => hp < hpBefore[i]));
  // Silang: main melee mengunci jangkar di baris depan (orc 0,1) → pola silang menjalar
  // ke ogre di belakangnya dan kedua goblin di samping.
  const crossTargets = ['e-orc', 'e-ogre', 'e-gob1', 'e-gob2'];
  const cb = crossTargets.map(id => s.units[id].hp);
  applyAction(s, 'p-main', 'skill', 'e-orc');
  const ca = crossTargets.map(id => s.units[id].hp);
  check('skill silang main mengenai jangkar + belakang + samping', ca.every((hp, i) => hp < cb[i]));
  // Baris: viking menyapu baris depan.
  const rb = ['e-gob1', 'e-orc', 'e-gob2'].map(id => s.units[id].hp);
  applyAction(s, 'p-viking', 'skill', 'e-gob1');
  const ra = ['e-gob1', 'e-orc', 'e-gob2'].map(id => s.units[id].hp);
  check('skill baris viking mengenai 3 unit sebaris', ra.every((hp, i) => hp < rb[i]));
  // Splash artileri: target gob2 (0,2) → kena gob2 + orc di kirinya.
  const sb = ['e-gob2', 'e-orc'].map(id => s.units[id].hp);
  applyAction(s, 'p-artil', 'skill', 'e-gob2');
  const sa = ['e-gob2', 'e-orc'].map(id => s.units[id].hp);
  check('skill splash artileri mengenai target + samping', sa.every((hp, i) => hp < sb[i]));
}

console.log('== Heal & guard ==');
{
  const s = fresh();
  for (const u of Object.values(s.units)) u.ap = 200;
  s.acting = ['p-shaman', 'p-sword']; s.acted = {};
  s.units['p-sword'].hp = 100;
  applyAction(s, 'p-shaman', 'skill', 'p-sword');
  check('heal shaman menambah HP kawan', s.units['p-sword'].hp > 100);
  s.units['p-sword'].hp = s.units['p-sword'].maxHp - 10;
  s.acted = {}; s.acting = ['p-shaman'];
  applyAction(s, 'p-shaman', 'skill', 'p-sword');
  check('heal tidak melewati maxHp', s.units['p-sword'].hp === s.units['p-sword'].maxHp);
  // Guard: damage separuh. (Guard adalah satu-satunya aktor fase pemain,
  // jadi applyAction otomatis menutup fase dan berpindah ke fase musuh.)
  const s2 = fresh();
  for (const u of Object.values(s2.units)) u.ap = 200;
  s2.acting = ['p-sword']; s2.acted = {};
  applyAction(s2, 'p-sword', 'guard', 'p-sword');
  if (s2.phase !== 'enemy') endPhase(s2);
  s2.acting = ['e-gob1']; s2.acted = {}; s2.units['e-gob1'].ap = 200;
  const hpB = s2.units['p-sword'].hp;
  applyAction(s2, 'e-gob1', 'attack', 'p-sword');
  const dmgGuarded = hpB - s2.units['p-sword'].hp;
  const s3 = fresh();
  s3.units['e-gob1'].ap = 200; endPhase(s3);
  s3.acting = ['e-gob1']; s3.acted = {};
  const hpB3 = s3.units['p-sword'].hp;
  applyAction(s3, 'e-gob1', 'attack', 'p-sword');
  const dmgPlain = hpB3 - s3.units['p-sword'].hp;
  check('guard memotong damage ~separuh', dmgGuarded <= Math.ceil(dmgPlain / 2) && dmgGuarded >= 1);
}

console.log('== Syarat menang/kalah ==');
{
  const s = fresh();
  for (const u of Object.values(s.units)) u.ap = 200;
  s.acting = ['p-archer']; s.acted = {};
  s.units['p-main'].hp = 1;
  // Musuh membunuh main lewat fase musuh: simulasikan dengan damage langsung + aksi pemicu.
  endPhase(s);
  s.acting = ['e-sarch']; s.acted = {};
  s.units['e-sarch'].ap = 200;
  applyAction(s, 'e-sarch', 'attack', 'p-main');
  check('main mati → KALAH seketika walau mercenary hidup', s.winner === 'E');
  const s2 = fresh();
  for (const id of Object.keys(s2.units)) if (id.startsWith('e-') && id !== 'e-gob1') { s2.units[id].hp = 0; s2.units[id].alive = false; }
  s2.units['e-gob1'].hp = 1;
  s2.acting = ['p-sword']; s2.acted = {}; s2.units['p-sword'].ap = 200;
  applyAction(s2, 'p-sword', 'attack', 'e-gob1');
  check('musuh terakhir mati → MENANG', s2.winner === 'P');
}

console.log('== Battle AI vs AI harus selesai ==');
{
  const s = createBattle({ seed: 7, variance: true });
  let steps = 0;
  while (!s.winner && steps < 4000) {
    const side = s.phase === 'player' ? 'P' : 'E';
    const actor = s.acting.find(id => !s.acted[id] && s.units[id].alive);
    if (!actor) { endPhase(s); steps++; continue; }
    const mv = chooseAiAction(s, actor);
    applyAction(s, actor, mv.action, mv.targetId);
    steps++;
  }
  check(`battle selesai dengan pemenang (${s.winner}) dalam ${steps} langkah, ronde ${s.round}`, !!s.winner && steps < 4000);
}

console.log(`\nHasil: ${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);

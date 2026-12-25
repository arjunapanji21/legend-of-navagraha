// Uji unit Quest Bab 1 (shared/quest.js + NPC Graha di events.js).
// Jalankan: node phase1/shared/test-quest.mjs
import { createRequire } from 'module';
import { readFileSync } from 'fs';
const require = createRequire(import.meta.url);
const Q = require('./quest.js');
const E = require('./events.js');
const C = require('./collision.js');

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra); }
};

// 1. Sembilan Graha lengkap, unik, Berkah beda-beda, NPC di town tidak terblokir
check('9 Graha berurutan Surya..Ketu',
  Q.GRAHA.map((g) => g.id).join(',') ===
  'surya,chandra,mangala,budha,brihaspati,shukra,shani,rahu,ketu');
check('ikon+warna+judul tiap Graha unik',
  new Set(Q.GRAHA.map((g) => g.icon)).size === 9 &&
  new Set(Q.GRAHA.map((g) => g.color)).size === 9 &&
  Q.GRAHA.every((g) => g.title && g.lore.length > 40));
check('Berkah tiap Graha stat sah + deskripsi',
  Q.GRAHA.every((g) => ['atk', 'def', 'hp', 'apGain'].includes(g.blessing.stat) &&
    g.blessing.amount > 0 && g.blessing.desc.includes(String(g.blessing.amount))));
const town = C.parseMap(JSON.parse(readFileSync(
  new URL('../client/maps/town.json', import.meta.url), 'utf8')), 'town');
const grahaNpcs = E.NPCS.filter((n) => n.graha);
check('9 NPC Graha di town + pedagang tetap ada',
  grahaNpcs.length === 9 && !!E.getNpc('pedagang-lapak') &&
  grahaNpcs.every((n) => n.map === 'town'));
check('posisi Graha tidak terblokir prop/air/tepi',
  grahaNpcs.every((n) => !C.isBlocked(town, n.x, n.y, 0.2)),
  grahaNpcs.filter((n) => C.isBlocked(town, n.x, n.y, 0.2)).map((n) => n.id).join(','));
check('posisi Graha tidak di spawn/portal (tidak menghalangi jalan)',
  grahaNpcs.every((n) => Math.hypot(n.x - 18, n.y - 20) > 1.5 &&
    !(n.x >= 32 && n.y >= 15 && n.y <= 21)));

// 2. Rantai penuh
let q = Q.defaultQuest();
check('awal belum-mulai, tujuan bicara Surya',
  q.stage === 'belum-mulai' && Q.objective(q).text.includes('Surya'));
check('menang sebelum terima tugas tidak dihitung',
  Q.recordBattleWin(q).counted === false);
check('lapor sebelum tugas ditolak', Q.applyAction(q, { type: 'report' }).ok === false);
check('pilih guru sebelum waktunya ditolak',
  Q.applyAction(q, { type: 'choose-guru', graha: 'mangala' }).ok === false);
let r = Q.applyAction(q, { type: 'accept' });
check('terima tugas -> tugas-surya', r.ok && r.quest.stage === 'tugas-surya');
q = r.quest;
check('terima tugas dua kali ditolak (double)',
  Q.applyAction(q, { type: 'accept' }).ok === false);
check('lapor sebelum 3 menang ditolak',
  Q.applyAction(q, { type: 'report' }).ok === false);
for (let i = 1; i <= 3; i++) {
  const w = Q.recordBattleWin(q);
  check('kemenangan ' + i + ' tercatat', w.counted && w.quest.wins === i);
  q = w.quest;
}
check('3 menang -> lapor-surya', q.stage === 'lapor-surya');
check('menang ke-4 tidak menambah progres',
  Q.recordBattleWin(q).counted === false);
r = Q.applyAction(q, { type: 'report' });
check('lapor -> temui-chandra + reward EXP/emas',
  r.ok && r.quest.stage === 'temui-chandra' &&
  r.rewards.exp === Q.REPORT_REWARD.exp && r.rewards.gold === Q.REPORT_REWARD.gold);
q = r.quest;
check('double-claim reward ditolak',
  Q.applyAction(q, { type: 'report' }).ok === false);
check('pilih guru sebelum Chandra ditolak',
  Q.applyAction(q, { type: 'choose-guru', graha: 'shani' }).ok === false);
r = Q.applyAction(q, { type: 'meet-chandra' });
check('temui Chandra -> pilih-guru', r.ok && r.quest.stage === 'pilih-guru');
q = r.quest;
check('temui Chandra dua kali ditolak',
  Q.applyAction(q, { type: 'meet-chandra' }).ok === false);
check('guru tidak dikenal ditolak',
  Q.applyAction(q, { type: 'choose-guru', graha: 'pluto' }).error === 'unknown-graha');
r = Q.applyAction(q, { type: 'choose-guru', graha: 'mangala' });
check('pilih Mangala -> selesai + Berkah ATK +10',
  r.ok && r.quest.stage === 'selesai' && r.quest.guru === 'mangala' &&
  r.blessing.stat === 'atk' && r.blessing.amount === 10);
q = r.quest;
check('ganti guru sesudah selesai ditolak',
  Q.applyAction(q, { type: 'choose-guru', graha: 'surya' }).ok === false);
check('aksi asing ditolak', Q.applyAction(q, { type: 'cheat' }).ok === false);
check('publicQuest selesai: guru+Berkah+tujuan',
  Q.publicQuest(q).guruName === 'Mangala' &&
  Q.publicQuest(q).objective.title.includes('Selesai'));

// 3. Dialog per tahap
check('dialog Surya awal menawarkan terima tugas',
  Q.dialogFor('surya', Q.defaultQuest()).choices[0].action.type === 'accept');
check('dialog Surya lapor menawarkan reward',
  Q.dialogFor('surya', { stage: 'lapor-surya', wins: 3 }).choices[0].action.type === 'report');
check('dialog Chandra temui-chandra membuka pilih guru',
  Q.dialogFor('chandra', { stage: 'temui-chandra', wins: 3 }).choices[0].action.type === 'meet-chandra');
check('dialog Graha pilih-guru menawarkan jadi guru dirinya',
  Q.dialogFor('ketu', { stage: 'pilih-guru', wins: 3 }).choices[0].action.graha === 'ketu');
check('dialog Graha awal hanya lore/petunjuk (tanpa aksi quest)',
  Q.dialogFor('rahu', Q.defaultQuest()).choices.every((c) => !c.action || c.action.type === 'lore'));
check('dialog bukan Graha = null', Q.dialogFor('pedagang-lapak', q) === null);
check('dialog guru sesudah selesai menyebut Berkah',
  Q.dialogFor('mangala', q).text.includes('Berkah Mangala'));

// 4. Sanitasi state rusak/curang dari penyimpanan
check('selesai tanpa guru dibetulkan ke pilih-guru',
  Q.sanitizeQuest({ stage: 'selesai', wins: 3, guru: null }).stage === 'pilih-guru');
check('guru sebelum selesai dibuang',
  Q.sanitizeQuest({ stage: 'tugas-surya', wins: 1, guru: 'surya' }).guru === null);
check('wins berlebih dipotong + tahap naik',
  Q.sanitizeQuest({ stage: 'tugas-surya', wins: 99 }).stage === 'lapor-surya');
check('state sampah -> default',
  Q.sanitizeQuest('curang').stage === 'belum-mulai' &&
  Q.sanitizeQuest(null).stage === 'belum-mulai');

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);

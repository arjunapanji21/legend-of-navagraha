// Uji unit Event script API v1 (dialog NPC berbasis data).
// Jalankan: node phase1/shared/test-events.mjs
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const E = require('./events.js');

let pass = 0, fail = 0;
function check(name, cond, extra = '') {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra); }
}

const nearSurya = { map: 'town', x: 19, y: 19 }; // dekat Surya (20.5,17.5) grid, juga dekat spawn (18,20)

// 1. Data NPC sah dan lengkap
check('data NPC lolos validasi', E.validateNpcData(E.NPCS).length === 0);
check('ada NPC Surya (Graha) di town (20.5,17.5) grid',
  !!E.getNpc('surya') && E.getNpc('surya').map === 'town' &&
  E.getNpc('surya').x === 20.5 && E.getNpc('surya').y === 17.5);
check('INTERACT_RADIUS = 3 grid', E.INTERACT_RADIUS === 3);
check('ada NPC pedagang lapak di town', !!E.getNpc('pedagang-lapak'));
check('npcsForMap(field) kosong', E.npcsForMap('field').length === 0);
check('getNpc id asing = null', E.getNpc('tidak-ada') === null && E.getNpc(42) === null);

// 2. Validasi data menolak data rusak / efek tak dikenal
check('validasi menolak next tidak sah',
  E.validateNpcData([{ id: 'x', start: 'a', nodes: { a: { text: 't', choices: [{ label: 'l', next: 'hilang' }] } } }]).length > 0);
check('validasi menolak efek tak dikenal (v1 dialog saja)',
  E.validateNpcData([{ id: 'x', start: 'a', nodes: { a: { text: 't', choices: [{ label: 'l', next: null, effects: [{ type: 'gold', amount: 999 }] }] } } }]).length > 0);

// 3. Mulai dialog + payload aman untuk client
{
  const r = E.startDialog(nearSurya, 'surya');
  check('startDialog dekat Surya ok', r.ok && r.state.nodeId === 'sapa');
  check('payload berisi nama/teks/label pilihan',
    r.dialog.name === 'Surya' && r.dialog.text.length > 0 && r.dialog.choices.length === 3);
  check('payload tidak membocorkan next/effects',
    !JSON.stringify(r.dialog).includes('"next"') && !JSON.stringify(r.dialog).includes('effects'));
}

// 4. Cabang pilihan: sapa -> tugas -> battle -> kembali sapa -> tutup
{
  let r = E.startDialog(nearSurya, 'surya');
  r = E.chooseDialog(r.state, nearSurya, 'surya', 'sapa', 0);
  check('pilihan 0: sapa -> tugas', r.ok && r.state.nodeId === 'tugas');
  r = E.chooseDialog(r.state, nearSurya, 'surya', 'tugas', 0);
  check('pilihan 0: tugas -> battle', r.ok && r.state.nodeId === 'battle');
  r = E.chooseDialog(r.state, nearSurya, 'surya', 'battle', 0);
  check('pilihan 0: battle -> sapa (loop sah)', r.ok && r.state.nodeId === 'sapa');
  r = E.chooseDialog(r.state, nearSurya, 'surya', 'sapa', 2);
  check('pilihan terakhir menutup dialog', r.ok && r.closed === true && r.state === null);
}

// 5. Cabang lain: sapa -> graha -> tugas; pedagang sapa -> buka -> tutup
{
  let r = E.startDialog(nearSurya, 'surya');
  r = E.chooseDialog(r.state, nearSurya, 'surya', 'sapa', 1);
  check('pilihan 1: sapa -> graha', r.ok && r.state.nodeId === 'graha');
  const nearStall = { map: 'town', x: 14, y: 22.5 }; // dekat Pedagang (14,21) grid
  let m = E.startDialog(nearStall, 'pedagang-lapak');
  check('startDialog pedagang ok', m.ok && m.dialog.name === 'Pedagang Lapak');
  m = E.chooseDialog(m.state, nearStall, 'pedagang-lapak', 'sapa', 0);
  check('pedagang: sapa -> buka', m.ok && m.state.nodeId === 'buka');
  m = E.chooseDialog(m.state, nearStall, 'pedagang-lapak', 'buka', 0);
  check('pedagang: buka -> tutup', m.ok && m.closed === true);
}

// 6. Anti-cheat: jarak, map, node, pilihan, state
check('interaksi dari jauh ditolak (too-far)',
  E.startDialog({ map: 'town', x: 18, y: 5 }, 'surya').error === 'too-far');
check('interaksi beda map ditolak (wrong-map)',
  E.startDialog({ map: 'field', x: 20.5, y: 17.5 }, 'surya').error === 'wrong-map');
check('interaksi NPC asing ditolak (unknown-npc)',
  E.startDialog(nearSurya, 'hantu').error === 'unknown-npc');
check('pemain tidak sah ditolak (invalid-player)',
  E.startDialog({ map: 'town', x: '20', y: 17 }, 'surya').error === 'invalid-player');
{
  const r = E.startDialog(nearSurya, 'surya');
  check('lompat node ditolak (wrong-node)',
    E.chooseDialog(r.state, nearSurya, 'surya', 'battle', 0).error === 'wrong-node');
  check('ganti NPC di tengah dialog ditolak (wrong-npc)',
    E.chooseDialog(r.state, nearSurya, 'pedagang-lapak', 'sapa', 0).error === 'wrong-npc');
  check('indeks pilihan di luar rentang ditolak',
    E.chooseDialog(r.state, nearSurya, 'surya', 'sapa', 99).error === 'invalid-choice');
  check('indeks pilihan negatif/non-integer ditolak',
    E.chooseDialog(r.state, nearSurya, 'surya', 'sapa', -1).error === 'invalid-choice' &&
    E.chooseDialog(r.state, nearSurya, 'surya', 'sapa', 0.5).error === 'invalid-choice' &&
    E.chooseDialog(r.state, nearSurya, 'surya', 'sapa', '0').error === 'invalid-choice');
  check('pilihan tanpa dialog aktif ditolak (no-dialog)',
    E.chooseDialog(null, nearSurya, 'surya', 'sapa', 0).error === 'no-dialog');
  check('menjauh di tengah dialog ditolak (too-far)',
    E.chooseDialog(r.state, { map: 'town', x: 5, y: 5 }, 'surya', 'sapa', 0).error === 'too-far');
  check('state tidak berubah sesudah penolakan',
    E.chooseDialog(r.state, nearSurya, 'surya', 'sapa', 0).ok === true);
}

// 7. Batas radius inklusif
check('tepat di radius 3 grid boleh interaksi',
  E.canInteract({ map: 'town', x: E.getNpc('surya').x - E.INTERACT_RADIUS, y: E.getNpc('surya').y }, E.getNpc('surya')) === true);
check('0.01 grid di luar radius tidak boleh',
  E.canInteract({ map: 'town', x: E.getNpc('surya').x - E.INTERACT_RADIUS - 0.01, y: E.getNpc('surya').y }, E.getNpc('surya')) === false);

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);

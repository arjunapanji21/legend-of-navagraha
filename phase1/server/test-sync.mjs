// Uji sinkronisasi Tier 1: dua klien, A bergerak via INTENT (bukan teleport),
// B harus melihat posisi/dir/anim/penampilan A, lalu portal changeMap.
// Jalankan saat server menyala: node phase1/server/test-sync.mjs
// URL server bisa diganti: NAV_SERVER_URL=ws://localhost:2567
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let Colyseus;
try { Colyseus = require('../client/colyseus.js'); }
catch (e) { Colyseus = require('colyseus.js'); }

const URL = process.env.NAV_SERVER_URL || 'ws://localhost:2567';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra); }
};

const clientA = new Colyseus.Client(URL);
const clientB = new Colyseus.Client(URL);
const roomA = await clientA.joinOrCreate('world', {
  name: 'UjiA', gender: 'female', outfit: 'armor', hairStyle: 1, hairColor: 4, skinTone: 2, graha: 8,
});
const roomB = await clientB.joinOrCreate('world', {
  name: 'UjiB', gender: 'salah', hairColor: 99, skinTone: -1, graha: 'Pluto',
});
await sleep(500);

const seenA = () => {
  let s = null;
  roomB.state.players.forEach((p, id) => { if (id === roomA.sessionId) s = p; });
  return s;
};
const seenB = () => {
  let s = null;
  roomA.state.players.forEach((p, id) => { if (id === roomB.sessionId) s = p; });
  return s;
};

let a = seenA();
console.log('B melihat A sebelum gerak:', a && JSON.stringify({
  x: a.x, y: a.y, map: a.map, dir: a.dir, anim: a.anim,
  gender: a.gender, hairColor: a.hairColor, skinTone: a.skinTone, graha: a.graha, ack: a.ack,
}));
check('A spawn town dari server', a && a.map === 'town' && a.x === 1024 && a.y === 714);
check('penampilan A tersinkron', a && a.gender === 'female' && a.hairColor === 4 && a.skinTone === 2 && a.graha === 8);
const b = seenB();
check('penampilan tidak sah B -> default', b && b.gender === 'male' && b.hairColor === 0 && b.skinTone === 0 && b.graha === 0,
  b && JSON.stringify({ gender: b.gender, hairColor: b.hairColor, skinTone: b.skinTone, graha: b.graha }));

// Anti-teleport: pesan lama {x,y,map} tidak boleh memindahkan A.
roomA.send('move', { x: 1500, y: 400, map: 'field' });
await sleep(400);
a = seenA();
check('anti-teleport: move {x,y,map} diabaikan', a && a.x === 1024 && a.y === 714 && a.map === 'town',
  a && JSON.stringify({ x: a.x, y: a.y, map: a.map }));

// Gerak intent ke timur (dir 2) jalan, ~0.6 dtk pada 190 px/dtk = ±114 px.
let seq = 0;
const sendIntent = (dx, dy, run) => roomA.send('intent', { seq: ++seq, dx, dy, run: !!run });
for (let i = 0; i < 6; i++) { sendIntent(1, 0, false); await sleep(100); }
a = seenA();
console.log('B melihat A sesudah intent E:', a && JSON.stringify({ x: a.x, y: a.y, dir: a.dir, anim: a.anim, ack: a.ack }));
check('A bergerak ke timur via intent', a && a.x > 1024 + 60 && a.x < 1024 + 220, a && String(a.x));
check('dir A = 2 (E), anim walk', a && a.dir === 2 && a.anim === 'walk');
check('ack A maju mengikuti seq', a && a.ack >= 1, a && String(a.ack));

// Lari diagonal NE (dir 3), lalu berhenti (idle mempertahankan arah).
for (let i = 0; i < 4; i++) { sendIntent(1, -1, true); await sleep(100); }
a = seenA();
check('dir A = 3 (NE), anim run', a && a.dir === 3 && a.anim === 'run',
  a && JSON.stringify({ dir: a.dir, anim: a.anim }));
sendIntent(0, 0, false);
await sleep(300);
a = seenA();
check('idle mempertahankan dir 3', a && a.anim === 'idle' && a.dir === 3,
  a && JSON.stringify({ dir: a.dir, anim: a.anim }));

// Portal: changeMap ke field, spawn dipilih server; map tidak sah ditolak.
roomA.send('changeMap', { to: 'field' });
await sleep(400);
a = seenA();
console.log('B melihat A sesudah portal:', a && JSON.stringify({ x: a.x, y: a.y, map: a.map }));
check('portal ke field + spawn server', a && a.map === 'field' && a.x === 86 && a.y === 531);
roomA.send('changeMap', { to: 'dungeon-rahasia' });
await sleep(300);
a = seenA();
check('changeMap tidak sah ditolak', a && a.map === 'field');

console.log(`\n${pass} PASS, ${fail} FAIL`);
console.log(fail === 0 ? 'SYNC PASS' : 'SYNC FAIL');
await roomA.leave(); await roomB.leave();
process.exit(fail ? 1 : 0);

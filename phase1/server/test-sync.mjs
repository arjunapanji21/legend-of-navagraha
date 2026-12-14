// Uji sinkronisasi room-per-map: aturan Arjuna "1 map open world = 1 room".
//   (a) A+B join town -> roomId SAMA, saling melihat.
//   (b) C join field -> room berbeda, TIDAK terlihat dari town, dan sebaliknya.
//   (c) Intent movement + dir/anim/penampilan tersinkron di dalam room map.
//   (d) Portal A: leave town + join field entry 'portal' -> B melihat A hilang,
//       C melihat A tiba di spawn portal dengan nama/penampilan utuh, roomId
//       A kini SAMA dengan C. Lalu portal balik ke town di spawn portal town.
//   (e) Anti-teleport: move {x,y,map} dan changeMap lama tidak memindahkan.
//   (f) Join room asing ('world', map tidak dikenal) gagal bersih.
//   (g) Collision Tiled di server: intent utara dari spawn town berhenti
//       di selatan air mancur (tidak menembus), gerak plaza terbuka jalan.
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
const find = (room, sessionId) => {
  let s = null;
  if (room && room.state && room.state.players) {
    room.state.players.forEach((p, id) => { if (id === sessionId) s = p; });
  }
  return s;
};
const count = (room) => {
  let n = 0;
  if (room && room.state && room.state.players) room.state.players.forEach(() => n++);
  return n;
};

const lookA = { gender: 'female', outfit: 'armor', hairStyle: 1, hairColor: 4, skinTone: 2, graha: 8 };
const clientA = new Colyseus.Client(URL);
const clientB = new Colyseus.Client(URL);
const clientC = new Colyseus.Client(URL);

// (a) Dua client town -> room yang sama.
let roomA = await clientA.joinOrCreate('town', { name: 'UjiA', entry: 'spawn', ...lookA });
const roomB = await clientB.joinOrCreate('town', {
  name: 'UjiB', entry: 'spawn', gender: 'salah', hairColor: 99, skinTone: -1, graha: 'Pluto',
});
await sleep(500);
console.log('roomId town A/B:', roomA.roomId, roomB.roomId, 'state.map:', roomA.state.map, roomB.state.map);
check('(a) A dan B town di roomId yang SAMA', roomA.roomId === roomB.roomId);
check('(a) state.map town untuk keduanya', roomA.state.map === 'town' && roomB.state.map === 'town');
let a = find(roomB, roomA.sessionId);
console.log('B melihat A:', a && JSON.stringify({
  x: a.x, y: a.y, map: a.map, dir: a.dir, anim: a.anim,
  gender: a.gender, hairColor: a.hairColor, skinTone: a.skinTone, graha: a.graha,
}));
check('(a) A spawn town dari server', a && a.map === 'town' && a.x === 1024 && a.y === 714);
check('(c) penampilan A tersinkron', a && a.gender === 'female' && a.hairColor === 4 && a.skinTone === 2 && a.graha === 8);
const b = find(roomA, roomB.sessionId);
check('(c) penampilan tidak sah B -> default', b && b.gender === 'male' && b.hairColor === 0 && b.skinTone === 0 && b.graha === 0,
  b && JSON.stringify({ gender: b.gender, hairColor: b.hairColor, skinTone: b.skinTone, graha: b.graha }));

// (b) Client field terpisah total dari town.
const roomC = await clientC.joinOrCreate('field', {
  name: 'UjiC', entry: 'spawn', gender: 'male', outfit: 'mannequin', hairColor: 1, skinTone: 1, graha: 0,
});
await sleep(500);
console.log('roomId field C:', roomC.roomId, 'state.map:', roomC.state.map,
  'jumlah pemain terlihat A/B/C:', count(roomA), count(roomB), count(roomC));
check('(b) room field berbeda dari room town', roomC.roomId !== roomA.roomId && roomC.state.map === 'field');
check('(b) town tidak melihat C', !find(roomA, roomC.sessionId) && !find(roomB, roomC.sessionId));
check('(b) field tidak melihat A/B', !find(roomC, roomA.sessionId) && !find(roomC, roomB.sessionId) && count(roomC) === 1);
const c = find(roomC, roomC.sessionId);
check('(b) C spawn field dari server', c && c.map === 'field' && c.x === 86 && c.y === 531,
  c && JSON.stringify({ x: c.x, y: c.y, map: c.map }));

// (e) Anti-teleport + pesan lama tidak memindahkan A keluar town.
roomA.send('move', { x: 1500, y: 400, map: 'field' });
roomA.send('changeMap', { to: 'field' });
await sleep(400);
a = find(roomB, roomA.sessionId);
check('(e) anti-teleport: move {x,y,map} + changeMap diabaikan',
  a && a.x === 1024 && a.y === 714 && a.map === 'town',
  a && JSON.stringify({ x: a.x, y: a.y, map: a.map }));

// (g) Collision server dari map Tiled yang sama dengan client: A jalan ke
// utara dari spawn (1024,714) menuju air mancur (footprint y496..560) —
// harus berhenti di selatannya, tidak menembus. Lalu kembali ke selatan
// melintasi plaza terbuka.
let seq = 0;
const sendIntent = (room, dx, dy, run) => room.send('intent', { seq: ++seq, dx, dy, run: !!run });
for (let i = 0; i < 16; i++) { sendIntent(roomA, 0, -1, false); await sleep(100); }
a = find(roomB, roomA.sessionId);
console.log('B melihat A sesudah intent utara ke air mancur:', a && JSON.stringify({ x: a.x, y: a.y, dir: a.dir, anim: a.anim }));
check('(g) A berhenti di selatan air mancur, tidak menembus',
  a && a.x === 1024 && a.y > 560 && a.y < 590 && a.dir === 4,
  a && JSON.stringify({ x: a.x, y: a.y, dir: a.dir }));
for (let i = 0; i < 8; i++) { sendIntent(roomA, 0, 1, false); await sleep(100); }
sendIntent(roomA, 0, 0, false);
await sleep(300);
a = find(roomB, roomA.sessionId);
check('(g) gerak plaza terbuka ke selatan tetap jalan',
  a && a.x === 1024 && a.y > 660 && a.y < 780,
  a && JSON.stringify({ x: a.x, y: a.y }));

// (c) Intent movement di dalam room town.
for (let i = 0; i < 6; i++) { sendIntent(roomA, 1, 0, false); await sleep(100); }
a = find(roomB, roomA.sessionId);
console.log('B melihat A sesudah intent E:', a && JSON.stringify({ x: a.x, y: a.y, dir: a.dir, anim: a.anim, ack: a.ack }));
check('(c) A bergerak ke timur via intent', a && a.x > 1024 + 60 && a.x < 1024 + 220, a && String(a.x));
check('(c) dir A = 2 (E), anim walk', a && a.dir === 2 && a.anim === 'walk');
check('(c) ack A maju mengikuti seq', a && a.ack >= 1, a && String(a.ack));
for (let i = 0; i < 4; i++) { sendIntent(roomA, 1, -1, true); await sleep(100); }
a = find(roomB, roomA.sessionId);
check('(c) dir A = 3 (NE), anim run', a && a.dir === 3 && a.anim === 'run',
  a && JSON.stringify({ dir: a.dir, anim: a.anim }));
sendIntent(roomA, 0, 0, false);
await sleep(300);
a = find(roomB, roomA.sessionId);
check('(c) idle mempertahankan dir 3', a && a.anim === 'idle' && a.dir === 3,
  a && JSON.stringify({ dir: a.dir, anim: a.anim }));

// (d) Portal A: leave town, join field entry 'portal' (nama+penampilan sama).
const oldSessionA = roomA.sessionId;
const townRoomId = roomB.roomId;
await roomA.leave();
await sleep(300);
check('(d) B melihat A hilang dari town', !find(roomB, oldSessionA) && count(roomB) === 1);
seq = 0; // seq/ack reset untuk room baru, seperti client
roomA = await clientA.joinOrCreate('field', { name: 'UjiA', entry: 'portal', ...lookA });
await sleep(500);
a = find(roomC, roomA.sessionId);
console.log('C melihat A tiba di field:', a && JSON.stringify({
  x: a.x, y: a.y, map: a.map, dir: a.dir, name: a.name,
  gender: a.gender, hairColor: a.hairColor, graha: a.graha,
}), 'roomId A/C:', roomA.roomId, roomC.roomId);
check('(d) A tiba di room field yang SAMA dengan C', roomA.roomId === roomC.roomId);
check('(d) A di spawn portal field, dir E', a && a.map === 'field' && a.x === 86 && a.y === 531 && a.dir === 2,
  a && JSON.stringify({ x: a.x, y: a.y, map: a.map, dir: a.dir }));
check('(d) nama+penampilan A utuh sesudah portal',
  a && a.name === 'UjiA' && a.gender === 'female' && a.hairColor === 4 && a.skinTone === 2 && a.graha === 8);
check('(d) town tetap tidak melihat A/C', count(roomB) === 1 && !find(roomB, roomA.sessionId));
// Gerak di field tersinkron ke C.
for (let i = 0; i < 5; i++) { sendIntent(roomA, 1, 0, false); await sleep(100); }
a = find(roomC, roomA.sessionId);
check('(d) A bergerak di field, C melihatnya', a && a.x > 86 + 50 && a.dir === 2 && a.anim === 'walk',
  a && JSON.stringify({ x: a.x, dir: a.dir, anim: a.anim }));

// Portal balik A: leave field, join town entry 'portal'.
await roomA.leave();
await sleep(300);
check('(d) C melihat A hilang dari field', count(roomC) === 1);
seq = 0;
roomA = await clientA.joinOrCreate('town', { name: 'UjiA', entry: 'portal', ...lookA });
await sleep(500);
a = find(roomB, roomA.sessionId);
console.log('B melihat A kembali di town:', a && JSON.stringify({ x: a.x, y: a.y, map: a.map, dir: a.dir }));
check('(d) A kembali ke room town yang SAMA dengan B', roomA.roomId === townRoomId && roomA.roomId === roomB.roomId);
check('(d) A di spawn portal town, dir W', a && a.map === 'town' && a.x === 1833 && a.y === 576 && a.dir === 6,
  a && JSON.stringify({ x: a.x, y: a.y, map: a.map, dir: a.dir }));

// (f) Room asing gagal bersih (termasuk 'world' lama yang sudah dihapus).
for (const badRoom of ['world', 'dungeon-rahasia']) {
  let rejected = false;
  try {
    const bad = await new Colyseus.Client(URL).joinOrCreate(badRoom, { name: 'Penyusup' });
    await bad.leave();
  } catch (e) { rejected = true; }
  check(`(f) join room asing '${badRoom}' ditolak`, rejected);
}

console.log(`\n${pass} PASS, ${fail} FAIL`);
console.log(fail === 0 ? 'SYNC PASS' : 'SYNC FAIL');
await roomA.leave(); await roomB.leave(); await roomC.leave();
process.exit(fail ? 1 : 0);

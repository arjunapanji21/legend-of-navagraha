// Uji sinkronisasi room-per-map: aturan Arjuna "1 map open world = 1 room".
//   (a) A+B join town -> roomId SAMA, saling melihat di spawn grid (18,20).
//   (b) C join field -> room berbeda, TIDAK terlihat dari town, dan sebaliknya.
//   (c) Intent movement + dir/anim/penampilan tersinkron di dalam room map.
//   (d) Portal tanpa token sah: leave town + join field entry 'portal' ->
//       B melihat A hilang, C melihat A di spawn field (3,20), roomId sama
//       dengan C; balik ke town entry 'portal' tanpa token -> spawn awal
//       town (18,20), BUKAN titik keluar portal (32,18). Jalur token sah
//       diuji test-multiplayer.mjs.
//   (e) Anti-teleport: move {x,y,map} dan changeMap dari jauh tidak memindahkan.
//   (f) Join room asing ('world', map tidak dikenal) gagal bersih.
//   (g) Collision Tiled di server: intent grid-utara dari spawn town berhenti
//       di selatan air mancur (18,17), tidak menembus; gerak terbuka jalan.
// Client = bundle browser asli phase1/client/colyseus.js (@colyseus/sdk 0.18)
// dimuat lewat vm; tanpa NAV_SERVER_URL test mem-boot server sendiri.
// Jalankan: node phase1/server/test-sync.mjs
import { spawn } from 'node:child_process';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import net from 'node:net';
import vm from 'node:vm';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const HERE = dirname(fileURLToPath(import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra); }
};

// --- Muat bundle client browser apa adanya ---
// Bundle browser (@colyseus/sdk 0.18) memakai fetch untuk matchmaking
// (fallback XMLHttpRequest); di Node sediakan fetch +
// shim minimum di atas fetch (hanya harness test, client tidak diubah).
class XMLHttpRequestShim {
  open(method, url) { this.method = method; this.url = url; this.headers = {}; }
  setRequestHeader(k, v) { this.headers[k] = v; }
  getAllResponseHeaders() { return this.responseHeaders || ''; }
  getResponseHeader(k) {
    const line = (this.responseHeaders || '').split('\r\n')
      .find((l) => l.toLowerCase().startsWith(k.toLowerCase() + ':'));
    return line ? line.slice(k.length + 1).trim() : null;
  }
  send(body) {
    fetch(this.url, { method: this.method, headers: this.headers, body: body || undefined })
      .then(async (res) => {
        this.status = res.status;
        this.responseHeaders = [...res.headers.entries()].map(([k, v]) => k + ': ' + v).join('\r\n');
        this.responseText = await res.text();
        this.response = this.responseText;
        if (this.onload) this.onload();
      })
      .catch((e) => { this.status = 0; if (this.onerror) this.onerror(e); });
  }
}
// WebSocket global Node mengantar Blob yang tidak bisa didekode bundle;
// paket 'ws' (dependensi server yang sudah terpasang) mengantar ArrayBuffer
// lewat API mirip browser yang dipakai bundle.
const WsWebSocket = createRequire(import.meta.url)('ws');
const ctx = {
  console, Buffer, process, setTimeout, clearTimeout, setInterval, clearInterval,
  WebSocket: WsWebSocket, URL, TextEncoder, TextDecoder, XMLHttpRequest: XMLHttpRequestShim, fetch, Headers, Request, Response, AbortController, Blob, FormData, URLSearchParams, Event, EventTarget, MessageEvent, CloseEvent, crypto, performance, queueMicrotask, atob, btoa,
  // Intrinsik realm utama: decoder msgpack bundle memakai instanceof
  // ArrayBuffer, yang gagal untuk ArrayBuffer dari 'ws' bila realm-nya beda.
  ArrayBuffer, Uint8Array, DataView,
};
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(readFileSync(join(HERE, '..', 'client', 'colyseus.js'), 'utf8'), ctx);
const Colyseus = ctx.Colyseus;
if (!Colyseus || typeof Colyseus.Client !== 'function') {
  console.log('FAIL bundle phase1/client/colyseus.js tidak mengekspos Client');
  process.exit(1);
}

// --- Boot server (kecuali URL eksternal diberikan) ---
let serverProc = null;
let URL_ = process.env.NAV_SERVER_URL || null;
if (!URL_) {
  const port = await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
  });
  serverProc = spawn(process.execPath, [join(HERE, 'index.js')], {
    // Data karakter sementara: test tidak menyentuh data asli dan nama
    // uji selalu karakter baru (nama unik server tidak memberi akhiran).
    env: { ...process.env, PORT: String(port),
      NAV_DATA_FILE: join(mkdtempSync(join(tmpdir(), 'navagraha-mp-')), 'characters.json') },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let bootLog = '';
  const booted = new Promise((resolve, reject) => {
    const to = setTimeout(() => reject(new Error('server tidak boot dalam 15 dtk:\n' + bootLog)), 15000);
    serverProc.stdout.on('data', (d) => {
      bootLog += d;
      process.stdout.write('[server] ' + d);
      if (bootLog.includes('mendengarkan')) { clearTimeout(to); resolve(); }
    });
    serverProc.stderr.on('data', (d) => process.stderr.write('[server!] ' + d));
    serverProc.once('exit', (code) => { clearTimeout(to); reject(new Error('server keluar dini, kode ' + code)); });
  });
  URL_ = `ws://127.0.0.1:${port}`;
  await booted;
}
console.log('menguji server di', URL_);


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
const clientA = new Colyseus.Client(URL_);
const clientB = new Colyseus.Client(URL_);
const clientC = new Colyseus.Client(URL_);
let roomA, roomB, roomC;
try {
  // (a) Dua client town -> room yang sama.
  roomA = await clientA.joinOrCreate('town', { name: 'UjiSyncA', entry: 'spawn', ...lookA });
  roomB = await clientB.joinOrCreate('town', {
    name: 'UjiSyncB', entry: 'spawn', gender: 'salah', hairColor: 99, skinTone: -1, graha: 'Pluto',
  });
  await sleep(500);
  check('(a) A dan B town di roomId yang SAMA', roomA.roomId === roomB.roomId);
  check('(a) state.map town untuk keduanya', roomA.state.map === 'town' && roomB.state.map === 'town');
  let a = find(roomB, roomA.sessionId);
  check('(a) A spawn town grid dari server (18,20)', a && a.map === 'town' && a.x === 18 && a.y === 20,
    a && JSON.stringify({ x: a.x, y: a.y, map: a.map }));
  check('(c) penampilan A tersinkron', a && a.gender === 'female' && a.hairColor === 4 && a.skinTone === 2 && a.graha === 8);
  const b = find(roomA, roomB.sessionId);
  check('(c) penampilan tidak sah B -> default', b && b.gender === 'male' && b.hairColor === 0 && b.skinTone === 0 && b.graha === 0,
    b && JSON.stringify({ gender: b.gender, hairColor: b.hairColor, skinTone: b.skinTone, graha: b.graha }));

  // (b) Client field terpisah total dari town.
  roomC = await clientC.joinOrCreate('field', {
    name: 'UjiSyncC', entry: 'spawn', gender: 'male', outfit: 'mannequin', hairColor: 1, skinTone: 1, graha: 0,
  });
  await sleep(500);
  check('(b) room field berbeda dari room town', roomC.roomId !== roomA.roomId && roomC.state.map === 'field');
  check('(b) town tidak melihat C', !find(roomA, roomC.sessionId) && !find(roomB, roomC.sessionId));
  check('(b) field tidak melihat A/B', !find(roomC, roomA.sessionId) && !find(roomC, roomB.sessionId) && count(roomC) === 1);
  const c = find(roomC, roomC.sessionId);
  check('(b) C spawn field grid dari server (3,20)', c && c.map === 'field' && c.x === 3 && c.y === 20,
    c && JSON.stringify({ x: c.x, y: c.y, map: c.map }));

  // (e) Anti-teleport + pesan lama tidak memindahkan A keluar town.
  roomA.send('move', { x: 30, y: 5, map: 'field' });
  roomA.send('changeMap', { to: 'field' });
  await sleep(400);
  a = find(roomB, roomA.sessionId);
  check('(e) anti-teleport: move {x,y,map} + changeMap jauh diabaikan',
    a && a.x === 18 && a.y === 20 && a.map === 'town',
    a && JSON.stringify({ x: a.x, y: a.y, map: a.map }));

  // (g) Collision server dari map Tiled yang sama dengan client: intent
  // layar (0.894,-0.447) = grid-utara murni; dari spawn (18,20) menuju air
  // mancur (18,17) harus berhenti di selatannya, tidak menembus.
  let seq = 0;
  const sendIntent = (room, dx, dy, run) => room.send('intent', { seq: ++seq, dx, dy, run: !!run });
  for (let i = 0; i < 16; i++) { sendIntent(roomA, 0.894, -0.447, false); await sleep(100); }
  a = find(roomB, roomA.sessionId);
  console.log('B melihat A sesudah intent grid-utara ke air mancur:', a && JSON.stringify({ x: a.x, y: a.y, dir: a.dir, anim: a.anim }));
  check('(g) A berhenti di selatan air mancur, tidak menembus',
    a && Math.abs(a.x - 18) < 0.6 && a.y > 17.8 && a.y < 19.2,
    a && JSON.stringify({ x: a.x, y: a.y, dir: a.dir }));
  for (let i = 0; i < 8; i++) { sendIntent(roomA, -0.894, 0.447, false); await sleep(100); }
  sendIntent(roomA, 0, 0, false);
  await sleep(300);
  a = find(roomB, roomA.sessionId);
  check('(g) gerak plaza terbuka ke grid-selatan tetap jalan',
    a && a.y > 19.5 && a.y < 22,
    a && JSON.stringify({ x: a.x, y: a.y }));

  // (c) Intent movement layar-timur di dalam room town.
  const x0 = a.x;
  for (let i = 0; i < 6; i++) { sendIntent(roomA, 1, 0, false); await sleep(100); }
  a = find(roomB, roomA.sessionId);
  check('(c) A bergerak ke timur via intent', a && a.x > x0 + 0.5 && a.x < x0 + 3, a && String(a.x));
  check('(c) dir A = 2 (E), anim walk', a && a.dir === 2 && a.anim === 'walk',
    a && JSON.stringify({ dir: a.dir, anim: a.anim }));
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

  // (d) Portal tanpa token: leave town, join field entry 'portal'.
  const oldSessionA = roomA.sessionId;
  const townRoomId = roomB.roomId;
  await roomA.leave();
  await sleep(300);
  check('(d) B melihat A hilang dari town', !find(roomB, oldSessionA) && count(roomB) === 1);
  seq = 0;
  roomA = await clientA.joinOrCreate('field', { name: 'UjiSyncA', entry: 'portal', ...lookA });
  await sleep(500);
  a = find(roomC, roomA.sessionId);
  check('(d) A tiba di room field yang SAMA dengan C', roomA.roomId === roomC.roomId);
  check('(d) A di spawn field (3,20) dir S (entry diturunkan ke spawn)', a && a.map === 'field' && a.x === 3 && a.y === 20 && a.dir === 0,
    a && JSON.stringify({ x: a.x, y: a.y, map: a.map, dir: a.dir }));
  check('(d) penampilan A utuh sesudah portal', a && a.gender === 'female' && a.hairColor === 4 && a.skinTone === 2 && a.graha === 8);
  check('(d) town tetap tidak melihat A/C', count(roomB) === 1 && !find(roomB, roomA.sessionId));
  for (let i = 0; i < 5; i++) { sendIntent(roomA, 1, 0, false); await sleep(100); }
  a = find(roomC, roomA.sessionId);
  check('(d) A bergerak di field, C melihatnya', a && a.x > 3.4 && a.dir === 2 && a.anim === 'walk',
    a && JSON.stringify({ x: a.x, dir: a.dir, anim: a.anim }));

  // Portal balik tanpa token: mendarat spawn awal town, bukan titik portal.
  await roomA.leave();
  await sleep(300);
  check('(d) C melihat A hilang dari field', count(roomC) === 1);
  seq = 0;
  roomA = await clientA.joinOrCreate('town', { name: 'UjiSyncA', entry: 'portal', ...lookA });
  await sleep(500);
  a = find(roomB, roomA.sessionId);
  check('(d) A kembali ke room town yang SAMA dengan B', roomA.roomId === townRoomId && roomA.roomId === roomB.roomId);
  check('(d) tanpa token mendarat spawn town (18,20), bukan titik portal (32,18)',
    a && a.map === 'town' && a.x === 18 && a.y === 20,
    a && JSON.stringify({ x: a.x, y: a.y, map: a.map }));

  // (f) Room asing gagal bersih.
  for (const badRoom of ['world', 'dungeon-rahasia']) {
    let rejected = false;
    try {
      const bad = await new Colyseus.Client(URL_).joinOrCreate(badRoom, { name: 'Penyusup' });
      await bad.leave();
    } catch (e) { rejected = true; }
    check(`(f) join room asing '${badRoom}' ditolak`, rejected);
  }
} catch (e) {
  fail++;
  console.log('FAIL pengecualian:', e && e.stack || e);
} finally {
  for (const r of [roomA, roomB, roomC]) { try { if (r) await r.leave(); } catch (e) {} }
  if (serverProc) { serverProc.kill('SIGTERM'); await sleep(300); }
}
console.log(`\n${pass} PASS, ${fail} FAIL`);
console.log(fail === 0 ? 'SYNC PASS' : 'SYNC FAIL');
process.exit(fail ? 1 : 0);

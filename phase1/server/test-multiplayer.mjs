// Uji multiplayer hidup 2 client melawan server Colyseus 0.18 sungguhan.
//
//   node phase1/server/test-multiplayer.mjs
//
// Tanpa NAV_SERVER_URL, test ini mem-boot server sendiri (node index.js di
// port bebas), menjalankan skenario, lalu mematikan server. Dengan
// NAV_SERVER_URL=ws://host:port ia menguji server yang sudah menyala dan
// tidak mematikannya.
//
// Client yang dipakai adalah bundle yang benar-benar dikirim ke browser
// (phase1/client/colyseus.js), dimuat lewat vm karena bundle itu IIFE
// tanpa ekspor CommonJS. Skenario:
//   1. A+B join room 'town' -> roomId sama, saling melihat di spawn server.
//   2. Minta portal dari spawn (jauh) -> portalError 'too-far' (validasi).
//   3. A bergerak (intent) -> posisi/anim/ack A berubah terlihat oleh B.
//   4. A interact NPC Surya -> dialog; dialogChoice -> node berikutnya;
//      pilihan penutup -> dialogClose.
//   5. A berjalan (steering tertutup dari posisi otoritatif yang dilihat B)
//      ke rect portal timur town, minta izin -> portalOk + token sekali pakai.
//   6. A leave town (B melihatnya hilang) + join 'field' entry 'portal'
//      dengan token -> mendarat di titik keluar portal field (3,20).
//   7. Token yang sama dipakai ulang B untuk join town entry 'portal' ->
//      ditolak diam-diam ke spawn awal town (18,20), bukan titik portal.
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

// --- Helper state/pesan ---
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
async function waitFor(name, fn, timeoutMs = 10000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const v = fn();
    if (v) return v;
    await sleep(50);
  }
  throw new Error('timeout menunggu: ' + name);
}
// Antrean pesan per tipe, supaya tidak ada balasan yang terlewat balapan.
function inbox(room, types) {
  const queues = {};
  for (const t of types) {
    queues[t] = [];
    room.onMessage(t, (msg) => queues[t].push(msg));
  }
  return {
    async next(type, timeoutMs = 8000) {
      return waitFor('pesan ' + type, () => queues[type].shift(), timeoutMs);
    },
  };
}

const clientA = new Colyseus.Client(URL_);
const clientB = new Colyseus.Client(URL_);
let roomA = null, roomB = null;
try {
  // 1. Keduanya join town.
  roomA = await clientA.joinOrCreate('town', { name: 'UjiA', entry: 'spawn' });
  roomB = await clientB.joinOrCreate('town', { name: 'UjiB', entry: 'spawn' });
  const boxA = inbox(roomA, ['portalOk', 'portalError', 'dialog', 'dialogClose', 'dialogError']);
  await waitFor('A terlihat oleh B', () => find(roomB, roomA.sessionId));
  await waitFor('B terlihat oleh A', () => find(roomA, roomB.sessionId));
  let a = find(roomB, roomA.sessionId);
  console.log('roomId town A/B:', roomA.roomId, roomB.roomId,
    '| A di mata B:', JSON.stringify({ x: a.x, y: a.y, map: a.map, name: a.name }));
  check('A+B join town di roomId yang sama', roomA.roomId === roomB.roomId);
  check('state.map town untuk keduanya', roomA.state.map === 'town' && roomB.state.map === 'town');
  check('A spawn town dari server (18,20)', a.x === 18 && a.y === 20 && a.map === 'town' && a.name === 'UjiA',
    JSON.stringify({ x: a.x, y: a.y, map: a.map }));

  // 2. Portal dari spawn harus ditolak server (validasi posisi otoritatif).
  roomA.send('portal', { to: 'field' });
  const denied = await boxA.next('portalError');
  check('portal dari spawn ditolak too-far', denied && denied.error === 'too-far', JSON.stringify(denied));

  // Steering tertutup: intent layar dihitung dari delta grid yang diinginkan
  // (layar: sx=64*(dgx-dgy), sy=32*(dgx+dgy)), posisi dibaca dari mata B.
  let seq = 0;
  async function steerTo(gx, gy, tol = 0.3, timeoutMs = 20000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      const p = find(roomB, roomA.sessionId);
      if (!p) throw new Error('A hilang dari mata B saat steering');
      const dgx = gx - p.x, dgy = gy - p.y;
      if (Math.hypot(dgx, dgy) <= tol) break;
      let sx = 64 * (dgx - dgy), sy = 32 * (dgx + dgy);
      const len = Math.hypot(sx, sy); sx /= len; sy /= len;
      roomA.send('intent', { seq: ++seq, dx: sx, dy: sy, run: true });
      await sleep(80);
    }
    roomA.send('intent', { seq: ++seq, dx: 0, dy: 0, run: false });
    await sleep(250);
    return find(roomB, roomA.sessionId);
  }

  // 3. Gerak A tersinkron ke B (sekalian mendekati Surya di 20.5,17.5).
  const before = { x: a.x, y: a.y };
  a = await steerTo(19.6, 20);
  console.log('B melihat A sesudah gerak:', JSON.stringify({ x: a.x, y: a.y, anim: a.anim, ack: a.ack }));
  check('gerak A terlihat tersinkron di B (>0,8 grid ke timur)',
    a.x - before.x > 0.8 && Math.abs(a.y - before.y) < 0.6,
    JSON.stringify({ before, after: { x: a.x, y: a.y } }));
  check('ack A maju mengikuti seq intent', a.ack >= 1, 'ack=' + a.ack);

  // 4. Dialog NPC Surya lewat server.
  roomA.send('interact', { npcId: 'surya' });
  const dlg = await boxA.next('dialog');
  console.log('dialog Surya:', JSON.stringify({ npcId: dlg.npcId, name: dlg.name, nodeId: dlg.nodeId, choices: dlg.choices }));
  check('interact surya -> dialog quest Bab 1 (Tahap 3)',
    dlg.npcId === 'surya' && dlg.name === 'Surya' && dlg.nodeId === 'quest' &&
    typeof dlg.text === 'string' && dlg.text.length > 0 && dlg.choices.length === 3,
    JSON.stringify(dlg));
  roomA.send('dialogChoice', { npcId: 'surya', nodeId: 'quest', choiceIndex: 1 });
  const dlg2 = await boxA.next('dialog');
  check('dialogChoice lore -> node quest-lore', dlg2.nodeId === 'quest-lore', JSON.stringify(dlg2));
  roomA.send('dialogChoice', { npcId: 'surya', nodeId: 'quest-lore', choiceIndex: 0 });
  const dlg3 = await boxA.next('dialog');
  check('kembali -> dialog quest', dlg3.nodeId === 'quest', JSON.stringify(dlg3));
  roomA.send('dialogChoice', { npcId: 'surya', nodeId: 'quest', choiceIndex: 2 });
  const closed = await boxA.next('dialogClose');
  check('pilihan penutup -> dialogClose', closed && closed.npcId === 'surya', JSON.stringify(closed));

  // 5. Jalan ke area portal timur town (rect grid gx33..35.5, gy16..20).
  a = await steerTo(21, 20);
  a = await steerTo(21, 18);
  a = await steerTo(33.4, 18);
  console.log('B melihat A di area portal:', JSON.stringify({ x: a.x, y: a.y }));
  check('A sampai di rect portal town', a.x >= 32.25 && a.y >= 15.25 && a.y <= 20.75,
    JSON.stringify({ x: a.x, y: a.y }));
  roomA.send('portal', { to: 'field' });
  const ok = await boxA.next('portalOk');
  console.log('portalOk:', JSON.stringify({ to: ok.to, entry: ok.entry, token: ok.token ? '(ada, ' + ok.token.length + ' char)' : null }));
  check('minta izin di area portal -> portalOk field + token',
    ok.to === 'field' && ok.entry === 'portal' && typeof ok.token === 'string' && ok.token.length >= 16,
    JSON.stringify(ok));

  // 6. Pindah room dengan token.
  const oldSessionA = roomA.sessionId;
  await roomA.leave();
  await waitFor('A hilang dari town di mata B', () => !find(roomB, oldSessionA) && count(roomB) === 1);
  check('B melihat A hilang dari town', count(roomB) === 1);
  roomA = await clientA.joinOrCreate('field', {
    name: 'UjiA', entry: 'portal', portalToken: ok.token,
  });
  const aField = await waitFor('A terlihat di field', () => find(roomA, roomA.sessionId));
  console.log('A di field:', JSON.stringify({ x: aField.x, y: aField.y, map: aField.map, dir: aField.dir }),
    '| pemain terlihat A/B:', count(roomA), count(roomB));
  check('join field dengan token -> map field', roomA.state.map === 'field' && aField.map === 'field');
  check('A mendarat di titik keluar portal field (3,20) dir E',
    aField.x === 3 && aField.y === 20 && aField.dir === 2,
    JSON.stringify({ x: aField.x, y: aField.y, dir: aField.dir }));
  check('field hanya berisi A, town hanya B (room per map)',
    count(roomA) === 1 && count(roomB) === 1);

  // 7. Token sekali pakai: B memakai ulang token yang sama -> spawn awal.
  await roomB.leave();
  roomB = await clientB.joinOrCreate('town', {
    name: 'UjiB', entry: 'portal', portalToken: ok.token,
  });
  const bBack = await waitFor('B terlihat lagi di town', () => find(roomB, roomB.sessionId));
  console.log('B join town token bekas:', JSON.stringify({ x: bBack.x, y: bBack.y, map: bBack.map }));
  check('token bekas tidak memberi titik portal town (mendarat spawn 18,20)',
    bBack.x === 18 && bBack.y === 20 && bBack.map === 'town',
    JSON.stringify({ x: bBack.x, y: bBack.y }));
} catch (e) {
  fail++;
  console.log('FAIL pengecualian:', e && e.stack || e);
} finally {
  try { if (roomA) await roomA.leave(); } catch (e) {}
  try { if (roomB) await roomB.leave(); } catch (e) {}
  if (serverProc) {
    serverProc.kill('SIGTERM');
    await Promise.race([new Promise((r) => serverProc.once('exit', r)), sleep(3000)]);
    if (serverProc.exitCode === null) serverProc.kill('SIGKILL');
    console.log('server dimatikan (exitCode=' + serverProc.exitCode + ', signal=' + serverProc.signalCode + ')');
  }
}
console.log(`\n${pass} PASS, ${fail} FAIL`);
console.log(fail === 0 ? 'MULTIPLAYER PASS' : 'MULTIPLAYER FAIL');
process.exit(fail ? 1 : 0);

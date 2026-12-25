// Uji Tahap 2: persistence karakter + battle server-authoritative.
//
//   node phase1/server/test-persistence-battle.mjs
//
// Mem-boot server sendiri dengan NAV_DATA_FILE sementara (data asli tidak
// disentuh). Skenario:
//   1. Join town nama pilihan + formasi kustom -> karakter baru + token.
//   2. Curang: klaim battleResult & battleAction tanpa battle -> ditolak,
//      EXP tetap 0. Encounter di town -> ditolak.
//   3. Portal ke field (token karakter sama) -> karakter sama, formasi sama.
//   4. Encounter jauh dari zona -> ditolak; di zona goblin -> battleStart
//      dari server (tier/seed/foes server, nama utama = nama karakter,
//      formasi tersimpan berlaku).
//   5. Aksi unit musuh & aksi ganda unit sama -> battleError, state utuh.
//      Aksi sah -> battleState berubah.
//   6. Auto sampai selesai -> battleResult dari server, EXP/emas bertambah
//      persis sebesar hadiah server.
//   7. Disconnect + join lagi dengan token -> EXP/nama/formasi sama.
//      Token salah -> karakter baru EXP 0. Berkas data tidak memuat token mentah.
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
const WsWebSocket = createRequire(import.meta.url)('ws');
const ctx = {
  console, Buffer, process, setTimeout, clearTimeout, setInterval, clearInterval,
  WebSocket: WsWebSocket, URL, TextEncoder, TextDecoder, XMLHttpRequest: XMLHttpRequestShim, fetch, Headers, Request, Response, AbortController, Blob, FormData, URLSearchParams, Event, EventTarget, MessageEvent, CloseEvent, crypto, performance, queueMicrotask, atob, btoa,
  ArrayBuffer, Uint8Array, DataView,
};
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(readFileSync(join(HERE, '..', 'client', 'colyseus.js'), 'utf8'), ctx);
const Colyseus = ctx.Colyseus;

const dataFile = join(mkdtempSync(join(tmpdir(), 'navagraha-data-')), 'characters.json');
const port = await new Promise((resolve, reject) => {
  const s = net.createServer();
  s.once('error', reject);
  s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); });
});
const serverProc = spawn(process.execPath, [join(HERE, 'index.js')], {
  env: { ...process.env, PORT: String(port), NAV_DATA_FILE: dataFile },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let bootLog = '';
await new Promise((resolve, reject) => {
  const to = setTimeout(() => reject(new Error('server tidak boot:\n' + bootLog)), 15000);
  serverProc.stdout.on('data', (d) => {
    bootLog += d; process.stdout.write('[server] ' + d);
    if (bootLog.includes('mendengarkan')) { clearTimeout(to); resolve(); }
  });
  serverProc.stderr.on('data', (d) => process.stderr.write('[server!] ' + d));
});
const URL_ = `ws://127.0.0.1:${port}`;

const find = (room, sessionId) => {
  let s = null;
  if (room && room.state && room.state.players) {
    room.state.players.forEach((p, id) => { if (id === sessionId) s = p; });
  }
  return s;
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
function inbox(room, types) {
  const queues = {};
  for (const t of types) {
    queues[t] = [];
    room.onMessage(t, (msg) => queues[t].push(msg));
  }
  return {
    queues,
    async next(type, timeoutMs = 10000) {
      return waitFor('pesan ' + type, () => queues[type].shift(), timeoutMs);
    },
  };
}
const MSG = ['character', 'portalOk', 'portalError', 'battleStart', 'battleState',
  'battleResult', 'battleError', 'renameError'];

const FORMATION = {
  Arjuna: { row: 0, col: 0 }, Swordsman: { row: 1, col: 1 },
  Viking: { row: 0, col: 1 }, Spearman: { row: 0, col: 2 },
  Monk: { row: 1, col: 0 }, Archer: { row: 1, col: 2 },
  Shaman: { row: 2, col: 0 }, Gunner: { row: 2, col: 1 },
  Artilleryman: { row: 2, col: 2 },
};

const client = new Colyseus.Client(URL_);
let room = null, token = null, charId = null;
try {
  // 1. Karakter baru nama pilihan + formasi kustom.
  room = await client.joinOrCreate('town', {
    name: 'UjiPersist', entry: 'spawn', gender: 'female', formation: FORMATION,
  });
  let box = inbox(room, MSG);
  room.send('whoami', {});
  const c1 = await box.next('character');
  token = c1.token; charId = c1.id;
  console.log('karakter baru:', JSON.stringify({ name: c1.name, exp: c1.exp, gold: c1.gold, map: c1.map, token: token ? token.length + ' char' : null }));
  check('karakter baru: nama pilihan, EXP/emas 0, token diterbitkan',
    c1.name === 'UjiPersist' && c1.exp === 0 && c1.gold === 0 &&
    typeof token === 'string' && token.length >= 32, JSON.stringify(c1));
  check('formasi kustom tersimpan', c1.formation.Arjuna.row === 0 && c1.formation.Arjuna.col === 0);
  const me1 = await waitFor('diri terlihat', () => find(room, room.sessionId));
  check('state pemain memuat exp/gold/level server',
    me1.exp === 0 && me1.gold === 0 && me1.level === 1 && me1.gender === 'female');

  // 2. Percobaan curang.
  room.send('battleResult', { winner: 'P', expGain: 9999, goldGain: 9999 });
  room.send('battleAction', { unitId: 'p-main', action: 'attack', targetId: 'e-gob1' });
  const cheatErr = await box.next('battleError');
  check('battleAction tanpa battle ditolak', cheatErr.error === 'no-battle', JSON.stringify(cheatErr));
  room.send('encounter', {});
  const townErr = await box.next('battleError');
  check('encounter di town ditolak', townErr.error === 'not-field', JSON.stringify(townErr));
  room.send('whoami', {});
  const c2 = await box.next('character');
  check('klaim menang client tidak mengubah EXP/emas', c2.exp === 0 && c2.gold === 0, JSON.stringify(c2));

  // Steering dari posisi otoritatif sendiri.
  let seq = 0;
  async function steerTo(gx, gy, tol = 0.35, timeoutMs = 25000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      const p = find(room, room.sessionId);
      if (!p) throw new Error('diri hilang saat steering');
      const dgx = gx - p.x, dgy = gy - p.y;
      if (Math.hypot(dgx, dgy) <= tol) break;
      let sx = 64 * (dgx - dgy), sy = 32 * (dgx + dgy);
      const len = Math.hypot(sx, sy); sx /= len; sy /= len;
      room.send('intent', { seq: ++seq, dx: sx, dy: sy, run: true });
      await sleep(80);
    }
    room.send('intent', { seq: ++seq, dx: 0, dy: 0, run: false });
    console.log('steer ke', gx, gy, Math.round((Date.now()-t0)/100)/10 + 'dtk');
    await sleep(300);
    return find(room, room.sessionId);
  }

  // 3. Portal ke field dengan token karakter yang sama.
  await steerTo(21, 20); await steerTo(21, 18); await steerTo(33.4, 18);
  room.send('portal', { to: 'field' });
  const ok = await box.next('portalOk');
  await room.leave();
  room = await client.joinOrCreate('field', {
    name: 'NamaKlaimPalsu', entry: 'portal', portalToken: ok.token, token,
  });
  box = inbox(room, MSG);
  room.send('whoami', {});
  const c3 = await box.next('character');
  const meField = await waitFor('diri di field', () => find(room, room.sessionId));
  check('portal: karakter sama dimuat (id/nama/formasi), klaim nama diabaikan',
    c3.id === charId && c3.name === 'UjiPersist' && c3.formation.Arjuna.row === 0,
    JSON.stringify({ id: c3.id, name: c3.name }));
  check('mendarat titik keluar portal field (3,20)', meField.x === 3 && meField.y === 20);

  // 4. Encounter jauh dari zona ditolak; di zona dibuat server.
  room.send('encounter', {});
  const farErr = await box.next('battleError');
  check('encounter jauh dari zona ditolak', farErr.error === 'no-encounter-zone', JSON.stringify(farErr));
  await steerTo(3.2, 13.5);
  const atZone = await steerTo(9.5, 13);
  console.log('di zona goblin:', JSON.stringify({ x: atZone.x, y: atZone.y }));
  room.send('encounter', { tier: 'boss', seed: 1 }); // klaim harus diabaikan
  const start = await box.next('battleStart');
  const units = Object.values(start.state.units);
  const main = start.state.units['p-main'];
  console.log('battleStart:', JSON.stringify({ tier: start.tier, foes: start.state.foes, main: main.name, mainPos: [main.row, main.col] }));
  check('encounter server: tier normal (klaim boss diabaikan), foes 2-5',
    start.tier === 'normal' && start.state.foes >= 2 && start.state.foes <= 5,
    JSON.stringify({ tier: start.tier, foes: start.state.foes }));
  check('nama utama = nama karakter, formasi tersimpan berlaku (0,0)',
    main.name === 'UjiPersist' && main.row === 0 && main.col === 0);
  check('party 9 unit fase pemain', units.filter((u) => u.side === 'P').length === 9 &&
    start.state.phase === 'player');

  // 5. Aksi curang ditolak, aksi sah jalan.
  const enemyId = units.find((u) => u.side === 'E').id;
  room.send('battleAction', { unitId: enemyId, action: 'attack', targetId: 'p-main' });
  const e1 = await box.next('battleError');
  check('menggerakkan unit musuh ditolak', e1.error === 'invalid-action', JSON.stringify(e1));
  const actorId = start.state.acting[0];
  const actor = start.state.units[actorId];
  let targetId;
  if (actor.type === 'melee') {
    const foes = units.filter((u) => u.side === 'E' && u.alive);
    const front = Math.min(...foes.map((u) => u.row));
    targetId = foes.find((u) => u.row === front).id;
  } else {
    targetId = enemyId;
  }
  room.send('battleAction', { unitId: actorId, action: 'attack', targetId });
  const st1 = await box.next('battleState');
  check('aksi sah diterapkan server (acted tercatat)',
    st1.state.acted[actorId] === true || st1.state.phase === 'player',
    JSON.stringify({ acted: st1.state.acted, phase: st1.state.phase }));
  if (st1.state.phase === 'player' && !st1.state.winner) {
    room.send('battleAction', { unitId: actorId, action: 'attack', targetId });
    const e2 = await box.next('battleError');
    check('aksi ganda unit sama ditolak', e2.error === 'illegal-move', JSON.stringify(e2));
  }

  // 6. Auto sampai selesai; hadiah hanya dari server.
  let result = null;
  for (let i = 0; i < 80 && !result; i++) {
    room.send('battleAuto', {});
    const t0 = Date.now();
    while (Date.now() - t0 < 8000 && !result) {
      if (box.queues.battleResult.length) result = box.queues.battleResult.shift();
      else if (box.queues.battleState.length) { box.queues.battleState.shift(); break; }
      else if (box.queues.battleError.length) { box.queues.battleError.shift(); break; }
      else await sleep(50);
    }
  }
  check('battle selesai dengan battleResult server', !!result, 'tidak ada hasil');
  console.log('hasil server:', JSON.stringify(result));
  check('hadiah server: EXP>0, total = hadiah (mulai 0)',
    result.expGain > 0 && result.exp === result.expGain && result.gold === result.goldGain);
  if (result.winner === 'P') {
    check('menang: EXP = 8*foes (normal), emas = 5*foes',
      result.expGain === 8 * result.foes && result.goldGain === 5 * result.foes);
  } else {
    check('kalah: EXP hiburan 10, emas 0', result.expGain === 10 && result.goldGain === 0);
  }
  const expAfter = result.exp, goldAfter = result.gold;
  const mapAfter = result.winner === 'P' ? 'field' : 'town';

  // 7. Disconnect + join lagi: karakter yang sama persis.
  await room.leave();
  await sleep(300);
  room = await client.joinOrCreate(mapAfter, { name: 'ApaSaja', entry: 'spawn', token });
  box = inbox(room, MSG);
  room.send('whoami', {});
  const c4 = await box.next('character');
  console.log('join ulang:', JSON.stringify({ name: c4.name, exp: c4.exp, gold: c4.gold, map: c4.map }));
  check('join ulang token: EXP/emas/nama/formasi sama',
    c4.id === charId && c4.exp === expAfter && c4.gold === goldAfter &&
    c4.name === 'UjiPersist' && c4.formation.Arjuna.row === 0 && c4.formation.Arjuna.col === 0);
  await room.leave();

  // Token salah = karakter baru, bukan karakter orang lain.
  room = await client.joinOrCreate('town', {
    name: 'UjiPersist', entry: 'spawn', token: 'token-salah-yang-panjang-sekali-123456',
  });
  box = inbox(room, MSG);
  room.send('whoami', {});
  const c5 = await box.next('character');
  check('token salah: karakter baru EXP 0, nama unik diberi akhiran',
    c5.id !== charId && c5.exp === 0 && c5.name !== 'UjiPersist', JSON.stringify(c5));
  await room.leave();
  room = null; // leave kedua pada room yang sama tidak pernah resolve

  // Berkas data: hash saja, token mentah tidak pernah disimpan.
  const raw = readFileSync(dataFile, 'utf8');
  check('berkas data tidak memuat token mentah', !raw.includes(token));
  check('berkas data memuat karakter persisten', raw.includes('UjiPersist'));
} catch (e) {
  fail++;
  console.log('FAIL pengecualian:', e && e.stack || e);
} finally {
  try { if (room) await room.leave(); } catch (e) {}
  serverProc.kill('SIGTERM');
  await Promise.race([new Promise((r) => serverProc.once('exit', r)), sleep(3000)]);
  if (serverProc.exitCode === null) serverProc.kill('SIGKILL');
  console.log('server dimatikan (exitCode=' + serverProc.exitCode + ')');
}
console.log(`\n${pass} PASS, ${fail} FAIL`);
console.log(fail === 0 ? 'PERSISTENCE+BATTLE PASS' : 'PERSISTENCE+BATTLE FAIL');
process.exit(fail ? 1 : 0);

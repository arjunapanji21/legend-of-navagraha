// Uji Tahap 2: Quest Bab 1 server.
//
//   node phase1/server/test-quest.mjs
//
// Server sendiri + NAV_DATA_FILE sementara. Rantai penuh: terima tugas
// Surya -> menang 3 battle field (server) -> lapor (reward sekali,
// double-claim ditolak) -> Chandra -> pilih guru Mangala -> Berkah
// berlaku di battle -> join ulang quest persisten. Klaim quest client
// diabaikan; lompat tahap lewat dialog ditolak server.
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
  'battleResult', 'battleError', 'dialog', 'dialogClose', 'dialogError',
  'quest', 'questEvent'];
const client = new Colyseus.Client(URL_);
let room = null, token = null, seq = 0, box = null;

async function steerTo(gx, gy, tol = 0.4, timeoutMs = 30000) {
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
  await sleep(300);
  return find(room, room.sessionId);
}
async function joinRoom(map, opts) {
  room = await client.joinOrCreate(map, opts);
  box = inbox(room, MSG);
  room.send('whoami', {});
  return box.next('character');
}
async function portalTo(dest) {
  room.send('portal', { to: dest });
  const ok = await box.next('portalOk');
  await room.leave(); await sleep(200);
  return joinRoom(dest, { name: 'Klaim', entry: 'portal', portalToken: ok.token, token });
}
async function talk(npcId, choiceIndex) {
  room.send('interact', { npcId });
  const d = await box.next('dialog');
  if (choiceIndex === undefined) return d;
  room.send('dialogChoice', { npcId, nodeId: d.nodeId, choiceIndex });
  return d;
}
async function closeDialog() {
  room.send('dialogClose', {});
  await box.next('dialogClose');
}
async function autoBattle() {
  await sleep(1200); // cooldown encounter server 1 dtk
  room.send('encounter', {});
  const start = await box.next('battleStart');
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
  return { start, result };
}

try {
  // 1. Karakter baru: quest belum-mulai.
  const c1 = await joinRoom('town', { name: 'UjiQuest', entry: 'spawn' });
  token = c1.token;
  check('karakter baru quest belum-mulai',
    c1.quest && c1.quest.stage === 'belum-mulai' && c1.quest.wins === 0,
    JSON.stringify(c1.quest));

  // Curang: klaim quest langsung + lompat dialog node quest palsu.
  room.send('questAction', { type: 'choose-guru', graha: 'mangala' });
  room.send('quest', { stage: 'selesai', guru: 'mangala' });
  room.send('dialogChoice', { npcId: 'surya', nodeId: 'quest', choiceIndex: 0 });
  const cheatErr = await box.next('dialogError');
  check('dialogChoice tanpa dialog ditolak', !!cheatErr.error, JSON.stringify(cheatErr));
  room.send('whoami', {});
  const cCheat = await box.next('character');
  check('klaim quest client tidak mengubah tahap/guru',
    cCheat.quest.stage === 'belum-mulai' && cCheat.quest.guru === null);

  // 2. Terima tugas dari Surya (spawn 18,20 dekat Surya 20.5,17.5).
  await steerTo(19.5, 18.5);
  const dSurya = await talk('surya');
  check('dialog Surya menawarkan terima tugas',
    dSurya.nodeId === 'quest' && dSurya.choices[0].includes('terima tugas'),
    JSON.stringify(dSurya.choices));
  room.send('dialogChoice', { npcId: 'surya', nodeId: 'quest', choiceIndex: 0 });
  const evAccept = await box.next('questEvent');
  const dAfter = await box.next('dialog');
  check('tugas diterima server -> tugas-surya',
    evAccept.event === 'quest-accepted' && evAccept.quest.stage === 'tugas-surya' &&
    dAfter.text.includes('0 dari 3'), JSON.stringify(evAccept));
  // Double-accept: pilihan 0 sekarang lore, bukan accept lagi.
  room.send('dialogChoice', { npcId: 'surya', nodeId: 'quest', choiceIndex: 0 });
  const dLore = await box.next('dialog');
  check('double-accept tidak ada (pilihan 0 = lore)',
    dLore.nodeId === 'quest-lore' && box.queues.questEvent.length === 0);
  await closeDialog();

  // 3. Portal field, menangkan battle sampai 3 (kalah = bangun town, ulangi).
  let wins = 0, expBeforeReport = 0, goldBeforeReport = 0, attempts = 0, inField = false;
  while (wins < 3 && attempts < 10) {
    attempts++;
    if (!inField) {
      await steerTo(21, 20); await steerTo(21, 18); await steerTo(33.4, 18);
      await portalTo('field'); inField = true;
      await steerTo(3.2, 13.5); await steerTo(9.5, 13);
    }
    const { result } = await autoBattle();
    check('battle field ' + attempts + ' hasil dari server', !!result);
    if (result.winner === 'P') {
      wins = result.quest.wins;
      check('kemenangan tercatat quest ' + wins + '/3',
        result.questCounted === true && wins >= 1, JSON.stringify(result.quest));
      expBeforeReport = result.exp; goldBeforeReport = result.gold;
      // tetap di zona untuk battle berikutnya
    } else {
      check('kalah tidak menambah progres quest', result.quest.wins === wins);
      await room.leave(); await sleep(200);
      await joinRoom('town', { name: 'Klaim', entry: 'spawn', token });
      inField = false;
    }
  }
  check('3 kemenangan tercapai', wins === 3, 'wins=' + wins + ' attempts=' + attempts);

  // 4. Kembali town, lapor Surya: reward tepat sekali.
  await steerTo(3.2, 20); await steerTo(1.6, 20);
  const cTown = await portalTo('town');
  check('tahap lapor-surya persisten lintas portal',
    cTown.quest.stage === 'lapor-surya', JSON.stringify(cTown.quest));
  await steerTo(21, 18); await steerTo(19.5, 18.5);
  const dReport = await talk('surya');
  check('dialog lapor menawarkan reward', dReport.choices[0].includes('Terima hadiah'));
  room.send('dialogChoice', { npcId: 'surya', nodeId: 'quest', choiceIndex: 0 });
  const evReport = await box.next('questEvent');
  await box.next('dialog');
  check('reward lapor +100 EXP +150 emas dari server',
    evReport.event === 'quest-reported' && evReport.rewards.exp === 100 &&
    evReport.rewards.gold === 150 && evReport.quest.stage === 'temui-chandra',
    JSON.stringify(evReport));
  // Double-claim: dialog berikutnya tidak menawarkan reward; klaim langsung diabaikan.
  room.send('questAction', { type: 'report' });
  room.send('whoami', {});
  const cAfterReport = await box.next('character');
  check('double-claim reward ditolak (EXP/emas tepat +100/+150 sekali)',
    cAfterReport.exp === expBeforeReport + 100 &&
    cAfterReport.gold === goldBeforeReport + 150,
    JSON.stringify({ exp: cAfterReport.exp, gold: cAfterReport.gold, expBeforeReport, goldBeforeReport }));
  await closeDialog();

  // 5. Chandra membuka pilih-guru; pilih Mangala di tempatnya (24,14).
  await steerTo(16.5, 18.5);
  const dChandra = await talk('chandra');
  check('dialog Chandra membuka pilihan guru',
    dChandra.choices[0].includes('kesembilan Graha'), JSON.stringify(dChandra.choices));
  room.send('dialogChoice', { npcId: 'chandra', nodeId: 'quest', choiceIndex: 0 });
  const evChandra = await box.next('questEvent');
  await box.next('dialog');
  check('temui Chandra -> pilih-guru', evChandra.quest.stage === 'pilih-guru');
  await closeDialog();
  await steerTo(21, 16); await steerTo(23, 15);
  const dMangala = await talk('mangala');
  check('dialog Mangala menawarkan Berkah ATK +10',
    dMangala.choices[0].includes('guruku') && dMangala.choices[0].includes('ATK'),
    JSON.stringify(dMangala.choices));
  room.send('dialogChoice', { npcId: 'mangala', nodeId: 'quest', choiceIndex: 0 });
  const evGuru = await box.next('questEvent');
  await box.next('dialog');
  check('pilih guru Mangala -> selesai + Berkah',
    evGuru.event === 'quest-guru' && evGuru.quest.stage === 'selesai' &&
    evGuru.quest.guru === 'mangala' && evGuru.blessing.amount === 10,
    JSON.stringify(evGuru));
  await closeDialog();
  // Ganti guru ditolak: dialog Shani tidak menawarkan guru; klaim diabaikan.
  await steerTo(18, 20); await steerTo(14, 22.5);
  const dShani = await talk('shani');
  check('sesudah selesai Graha lain tidak menawarkan ganti guru',
    !dShani.choices.some((c) => c.includes('guruku')), JSON.stringify(dShani.choices));
  await closeDialog();
  room.send('questAction', { type: 'choose-guru', graha: 'shani' });
  room.send('whoami', {});
  const cFinal = await box.next('character');
  check('guru tetap Mangala, penampilan graha=2 (Mangala)',
    cFinal.quest.guru === 'mangala' && cFinal.appearance.graha === 2,
    JSON.stringify({ quest: cFinal.quest, graha: cFinal.appearance.graha }));

  // 6. Berkah berlaku di battle server berikutnya (ATK utama 62+10=72).
  await steerTo(21, 20); await steerTo(21, 18); await steerTo(33.4, 18);
  await portalTo('field');
  await steerTo(3.2, 13.5); await steerTo(9.5, 13);
  room.send('encounter', {});
  const startB = await box.next('battleStart');
  check('Berkah Mangala di battle: ATK utama 72',
    startB.state.units['p-main'].atk === 72,
    'atk=' + startB.state.units['p-main'].atk);
  room.send('battleAbort', {});
  await box.next('battleResult');

  // 7. Join ulang: quest selesai persisten.
  await room.leave(); await sleep(300);
  const cRejoin = await joinRoom('town', { name: 'Klaim', entry: 'spawn', token });
  check('join ulang: quest selesai + guru Mangala persisten',
    cRejoin.quest.stage === 'selesai' && cRejoin.quest.guru === 'mangala' &&
    cRejoin.quest.blessing.amount === 10, JSON.stringify(cRejoin.quest));
  await room.leave(); room = null;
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
console.log(fail === 0 ? 'QUEST BAB1 PASS' : 'QUEST BAB1 FAIL');
process.exit(fail ? 1 : 0);

// Uji Tahap 4: Ekonomi dasar server (toko NPC, tas, equip, ramuan,
// lapak pemain 2 client, drop battle, anti-curang).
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
// Seed dua karakter lewat store yang sama dengan server (emas/tas/HP awal),
// token mentah hanya dipegang test ini.
const { CharacterStore } = createRequire(import.meta.url)('./store.js');
const seedStore = new CharacterStore(dataFile);
function seedChar(name, gold, bag, hp) {
  const { char, token } = seedStore.create({
    name, appearance: { gender: 'male', outfit: 'armor', hairStyle: 0, hairColor: 0, skinTone: 0, graha: 0 },
    map: 'town', x: 15, y: 21, dir: 0,
  });
  char.gold = gold; char.bag = bag; char.hp = hp;
  seedStore.save(char);
  return token;
}
const tokenA = seedChar('PenjualA', 1000, { 'kulit-serigala': 5 }, 300);
const tokenB = seedChar('PembeliB', 300, {}, 620);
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
  'quest', 'questEvent', 'economy', 'economyError', 'stallBoard'];
const client = new Colyseus.Client(URL_);
let room = null, token = null, seq = 0, box = null;


let seqB = 0;
async function joinAs(map, token, name) {
  const r = await client.joinOrCreate(map, { name, entry: 'spawn', token });
  const b = inbox(r, MSG);
  r.send('whoami', {});
  const c = await b.next('character');
  return { room: r, box: b, char: c };
}
async function steer(roomX, gx, gy, tol = 0.4, timeoutMs = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const p = find(roomX, roomX.sessionId);
    const dgx = gx - p.x, dgy = gy - p.y;
    if (Math.hypot(dgx, dgy) <= tol) break;
    let sx = 64 * (dgx - dgy), sy = 32 * (dgx + dgy);
    const len = Math.hypot(sx, sy); sx /= len; sy /= len;
    roomX.send('intent', { seq: ++seqB, dx: sx, dy: sy, run: true });
    await sleep(80);
  }
  roomX.send('intent', { seq: ++seqB, dx: 0, dy: 0, run: false });
  await sleep(300);
}

try {
  const A = await joinAs('town', tokenA, 'KlaimA');
  const B = await joinAs('town', tokenB, 'KlaimB');
  check('seed termuat: A emas 1000 tas kulit 5 HP 300',
    A.char.gold === 1000 && A.char.bag['kulit-serigala'] === 5 && A.char.hp === 300,
    JSON.stringify(A.char));
  await A.box.next('stallBoard'); await B.box.next('stallBoard');

  // Toko NPC dekat pedagang (15,21; pedagang 14,21).
  A.room.send('shopBuy', { itemId: 'ramuan-kecil', qty: 2 });
  let e = await A.box.next('economy');
  check('beli 2 ramuan: emas 940, tas ramuan 2',
    e.gold === 940 && e.bag['ramuan-kecil'] === 2, JSON.stringify(e));
  A.room.send('shopBuy', { itemId: 'zirah-besi', qty: 3 });
  let err = await A.box.next('economyError');
  check('beli melebihi emas ditolak', err.error === 'not-enough-gold', JSON.stringify(err));
  A.room.send('shopSell', { itemId: 'kulit-serigala', qty: 2 });
  e = await A.box.next('economy');
  check('jual 2 kulit: emas 970, kulit sisa 3',
    e.gold === 970 && e.bag['kulit-serigala'] === 3, JSON.stringify(e));
  A.room.send('shopSell', { itemId: 'kulit-serigala', qty: 99 });
  err = await A.box.next('economyError');
  check('jual melebihi tas ditolak', err.error === 'not-enough-item');

  // Ramuan di luar battle memulihkan HP persisten.
  A.room.send('useItem', { itemId: 'ramuan-kecil' });
  e = await A.box.next('economy');
  check('ramuan: HP 300->450, ramuan sisa 1', e.hp === 450 && e.bag['ramuan-kecil'] === 1,
    JSON.stringify(e));

  // Equip memberi bonus.
  A.room.send('shopBuy', { itemId: 'pedang-besi', qty: 1 });
  e = await A.box.next('economy');
  A.room.send('equipItem', { itemId: 'pedang-besi' });
  e = await A.box.next('economy');
  check('equip pedang besi: bonus ATK +18, emas 520',
    e.equip.weapon === 'pedang-besi' && e.bonus.atk === 18 && e.gold === 520,
    JSON.stringify(e));

  // Lapak: A pasang 3 kulit @100 (escrow keluar tas), B beli.
  A.room.send('stallCreate', { itemId: 'kulit-serigala', qty: 3, price: 100 });
  e = await A.box.next('economy');
  check('lapak terpasang: kulit escrow keluar tas', !e.bag['kulit-serigala'], JSON.stringify(e.bag));
  let board = await B.box.next('stallBoard');
  // papan bisa tiba beberapa kali; ambil yang berisi 1 listing
  while (!board.stalls.length) board = await B.box.next('stallBoard');
  const stallId = board.stalls[0].id;
  check('papan lapak terlihat B: 3 kulit @100 oleh PenjualA',
    board.stalls[0].qty === 3 && board.stalls[0].price === 100 &&
    board.stalls[0].sellerName === 'PenjualA', JSON.stringify(board.stalls));
  A.room.send('stallBuy', { stallId });
  err = await A.box.next('economyError');
  check('beli lapak sendiri ditolak', err.error === 'own-stall');
  B.room.send('stallBuy', { stallId });
  e = await B.box.next('economy');
  check('B beli lapak: emas 200, kulit 3',
    e.gold === 200 && e.bag['kulit-serigala'] === 3, JSON.stringify(e));
  const sold = await A.box.next('economy');
  check('A menerima emas lapak: 620', sold.event === 'stall-sold' && sold.gold === 620,
    JSON.stringify(sold));
  B.room.send('stallBuy', { stallId });
  err = await B.box.next('economyError');
  check('double-buy lapak yang sama ditolak (stall-gone)', err.error === 'stall-gone');

  // Batal lapak mengembalikan item.
  A.box.queues.stallBoard.length = 0;
  A.room.send('stallCreate', { itemId: 'ramuan-kecil', qty: 1, price: 999 });
  e = await A.box.next('economy');
  board = await A.box.next('stallBoard');
  while (!board.stalls.some((st) => st.price === 999)) board = await A.box.next('stallBoard');
  board = { stalls: board.stalls.filter((st) => st.price === 999) };
  A.room.send('stallCancel', { stallId: board.stalls[0].id });
  e = await A.box.next('economy');
  check('batal lapak: ramuan kembali ke tas', e.bag['ramuan-kecil'] === 1, JSON.stringify(e.bag));

  // Curang: klaim emas/item langsung diabaikan server.
  B.room.send('gold', { gold: 999999 });
  B.room.send('economy', { gold: 999999, bag: { 'kristal-graha': 99 } });
  B.room.send('whoami', {});
  const cB = await B.box.next('character');
  check('klaim emas/item client tidak berpengaruh',
    cB.gold === 200 && !cB.bag['kristal-graha'], JSON.stringify(cB));

  // Toko dari jauh ditolak.
  await steer(B.room, 24, 24);
  B.room.send('shopBuy', { itemId: 'ramuan-kecil', qty: 1 });
  err = await B.box.next('economyError');
  check('beli dari jauh ditolak (too-far)', err.error === 'too-far', JSON.stringify(err));

  // Drop battle: A ke field, auto battle sampai menang, drop masuk tas.
  room = A.room; box = A.box; seq = seqB;
  await steer(A.room, 21, 20); await steer(A.room, 21, 18); await steer(A.room, 33.4, 18);
  A.room.send('portal', { to: 'field' });
  const ok = await A.box.next('portalOk');
  await A.room.leave(); await sleep(200);
  const A2 = await joinAs('field', tokenA, 'KlaimA');
  // joinAs entry spawn di field; posisi spawn field dekat portal.
  room = A2.room; box = A2.box;
  await steer(A2.room, 3.2, 13.5); await steer(A2.room, 9.5, 13);
  let result = null, start = null;
  for (let attempt = 0; attempt < 4 && !(result && result.winner === 'P'); attempt++) {
    await sleep(1200);
    A2.room.send('encounter', {});
    start = await A2.box.next('battleStart');
    const main = Object.values(start.state.units).find((u) => u.kind === 'main');
    if (attempt === 0) {
      check('battle mulai dengan HP persisten 450 + ATK equip (62+18=80)',
        main.hp === 450 && main.atk === 80, JSON.stringify({ hp: main.hp, atk: main.atk }));
    }
    result = null;
    for (let i = 0; i < 80 && !result; i++) {
      A2.room.send('battleAuto', {});
      const t0 = Date.now();
      while (Date.now() - t0 < 8000 && !result) {
        if (A2.box.queues.battleResult.length) result = A2.box.queues.battleResult.shift();
        else if (A2.box.queues.battleState.length) { A2.box.queues.battleState.shift(); break; }
        else if (A2.box.queues.battleError.length) { A2.box.queues.battleError.shift(); break; }
        else await sleep(50);
      }
    }
    if (result && result.winner !== 'P') {
      // kalah = bangun di town; kembali ke field untuk coba lagi
      await A2.room.leave(); await sleep(200);
      const back = await joinAs('town', tokenA, 'KlaimA');
      await steer(back.room, 21, 20); await steer(back.room, 21, 18); await steer(back.room, 33.4, 18);
      back.room.send('portal', { to: 'field' });
      await back.box.next('portalOk');
      await back.room.leave(); await sleep(200);
      const again = await joinAs('field', tokenA, 'KlaimA');
      A2.room = again.room; A2.box = again.box;
      await steer(A2.room, 3.2, 13.5); await steer(A2.room, 9.5, 13);
    }
  }
  check('menang battle field (auto)', !!result && result.winner === 'P',
    JSON.stringify(result && result.winner));
  check('hasil battle membawa drops + tas + HP',
    !!result && Array.isArray(result.drops) && !!result.bag &&
    Number.isFinite(result.hp) && result.hp >= 1 && result.hp <= result.maxHp,
    JSON.stringify(result && { drops: result.drops, hp: result.hp }));
  const dropInBag = (result.drops || []).every((d) => (result.bag[d.id] || 0) >= d.qty);
  check('drop benar-benar masuk tas', dropInBag, JSON.stringify(result.bag));

  // Persistence: join ulang A, equip/emas/tas sama.
  await A2.room.leave(); await sleep(200);
  const A3 = await joinAs('field', tokenA, 'KlaimA');
  check('persisten lintas join: equip pedang besi + emas hasil battle',
    A3.char.equip.weapon === 'pedang-besi' && A3.char.gold === result.gold,
    JSON.stringify({ equip: A3.char.equip, gold: A3.char.gold }));
  await A3.room.leave(); await B.room.leave();
} catch (e) {
  fail++; console.log('FAIL exception', e && e.stack || e);
} finally {
  serverProc.kill();
  console.log(`\n${pass} PASS, ${fail} FAIL`);
  process.exit(fail ? 1 : 0);
}

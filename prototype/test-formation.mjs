// Uji formasi tersimpan berlaku di battle yang dimainkan.
//
//   node prototype/test-formation.mjs [path-html]
//
// Default menguji prototype/battle-fase0-standalone.html (battle yang
// dipakai client iframe + ditanam sehalaman di preview). Path lain boleh
// diberikan, mis. preview hasil rebuild (script battle sehalaman
// diekstrak dari window.__bootEmbeddedBattle).
//
// Membuktikan posisi unit pemain berubah sesuai formasi custom vs default
// lewat tiga jalur: (1) localStorage 'mmorpg-formation' saat boot
// standalone, (2) argumen formation yang diteruskan client ke
// __startBattle(seed, tier, formation), (3) tanpa formasi = bawaan.
// Formasi rusak (sel duplikat) harus diabaikan utuh.
import fs from 'node:fs';
import vm from 'node:vm';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const target = process.argv[2] ? resolve(process.argv[2]) : join(HERE, 'battle-fase0-standalone.html');
const html = fs.readFileSync(target, 'utf8');
console.log('menguji', target);

let battleCode, embedded = false;
const mEmbedded = html.match(/window\.__bootEmbeddedBattle = function \(\) \{\n([\s\S]*?)\n\};\n<\/script>/);
if (mEmbedded) { battleCode = mEmbedded[1]; embedded = true; }
else {
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  battleCode = scripts.sort((a, b) => b.length - a.length)[0];
}
if (!battleCode || !battleCode.includes('applyFormationOverride')) {
  console.log('FAIL script battle / applyFormationOverride tidak ditemukan');
  process.exit(1);
}

// Formasi custom: Arjuna (utama) ditukar ke depan-kiri, Swordsman ke
// tengah (tempat bawaan Arjuna), Archer ke belakang-kanan ditukar
// Artilleryman ke tengah-kanan. Sisanya bawaan.
const DEFAULTS = {
  Arjuna: [1, 1], Swordsman: [0, 0], Viking: [0, 1], Spearman: [0, 2],
  Monk: [1, 0], Archer: [1, 2], Shaman: [2, 0], Gunner: [2, 1], Artilleryman: [2, 2],
};
const CUSTOM = {
  Arjuna: { row: 0, col: 0 }, Swordsman: { row: 1, col: 1 },
  Viking: { row: 0, col: 1 }, Spearman: { row: 0, col: 2 },
  Monk: { row: 1, col: 0 }, Archer: { row: 2, col: 2 },
  Shaman: { row: 2, col: 0 }, Gunner: { row: 2, col: 1 }, Artilleryman: { row: 1, col: 2 },
};

// DOM stub minimal (pola yang sama dengan preview/test-battle-boot.mjs).
function makeEl(id = '') {
  const el = {
    id, children: [], dataset: {}, textContent: '', innerHTML: '',
    style: new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => (t[k] = v, true) }),
    className: '', clientWidth: 900, clientHeight: 600, width: 1060, height: 660,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    appendChild(c) { el.children.push(c); return c; },
    removeChild(c) { el.children = el.children.filter((x) => x !== c); },
    setAttribute() {}, getAttribute: () => null, addEventListener() {},
    querySelector: (sel) => { el._q ??= new Map(); if (!el._q.has(sel)) el._q.set(sel, makeEl(sel)); return el._q.get(sel); },
    querySelectorAll: () => [],
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 900, height: 600 }),
    getContext: () => new Proxy({}, { get: () => () => {} }),
    click() { if (el.onclick) el.onclick(); },
    remove() {}, focus() {}, scrollIntoView() {}, animate: () => ({}),
  };
  return el;
}
const els = new Map();
const store = new Map();
const sandbox = {
  console, clearTimeout, clearInterval,
  setTimeout: (fn, ms, ...a) => setTimeout(fn, Math.min(ms || 0, (ms || 0) * 0.02), ...a),
  setInterval: (fn, ms, ...a) => setInterval(fn, Math.max(10, (ms || 0) * 0.02), ...a),
  URLSearchParams, Math, JSON, Promise, Date,
  location: { search: '', reload() {} },
  innerWidth: 1280, innerHeight: 800,
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  },
  requestAnimationFrame: (fn) => setTimeout(fn, 0),
  document: {
    getElementById: (id) => { if (!els.has(id)) els.set(id, makeEl(id)); return els.get(id); },
    createElement: (tag) => makeEl(tag),
    querySelector: (sel) => { if (!els.has(sel)) els.set(sel, makeEl(sel)); return els.get(sel); },
    querySelectorAll: () => [], addEventListener() {},
    body: makeEl('body'),
  },
};
sandbox.window = sandbox;
sandbox.parent = sandbox;
sandbox.postMessage = () => {};
sandbox.addEventListener = () => {};
if (embedded) sandbox.__EMBEDDED_BATTLE__ = true;
vm.createContext(sandbox);

let pass = 0, fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra); }
};
const positions = () => {
  const out = {};
  for (const u of Object.values(sandbox.__battle.units)) {
    if (u.side === 'P') out[u.name] = [u.row, u.col];
  }
  return out;
};
const samePos = (a, b) => Object.keys(b).every((k) => a[k] && a[k][0] === b[k][0] && a[k][1] === b[k][1]);
const customPos = Object.fromEntries(Object.entries(CUSTOM).map(([k, v]) => [k, [v.row, v.col]]));

// 1. Boot dengan formasi tersimpan di localStorage (jalur standalone).
store.set('mmorpg-formation', JSON.stringify(CUSTOM));
if (embedded) {
  vm.runInContext('window.__bootEmbeddedBattle = function () {\n' + battleCode + '\n};', sandbox);
  sandbox.__bootEmbeddedBattle(); // auto-start dimatikan builder preview
  sandbox.__startBattle(7, 'normal');
} else {
  vm.runInContext(battleCode, sandbox); // auto-start __startBattle(7) di akhir script
}
let pos = positions();
console.log('posisi custom (localStorage):', JSON.stringify(pos));
check('formasi localStorage berlaku saat boot', samePos(pos, customPos), JSON.stringify(pos));
check('Arjuna pindah dari tengah (1,1) ke depan-kiri (0,0)',
  pos.Arjuna[0] === 0 && pos.Arjuna[1] === 0 && DEFAULTS.Arjuna[0] === 1);
check('9 unit pemain, 9 sel unik',
  Object.keys(pos).length === 9 && new Set(Object.values(pos).map((p) => p.join(','))).size === 9);

// 2. Tanpa formasi tersimpan = susunan bawaan.
store.delete('mmorpg-formation');
sandbox.__startBattle(7, 'normal');
pos = positions();
console.log('posisi default:', JSON.stringify(pos));
check('tanpa formasi tersimpan = bawaan', samePos(pos, DEFAULTS), JSON.stringify(pos));

// 3. Argumen formation dari client (jalur sehalaman/iframe) mengalahkan
//    localStorage kosong.
sandbox.__startBattle(7, 'normal', CUSTOM);
pos = positions();
check('formasi argumen client berlaku', samePos(pos, customPos), JSON.stringify(pos));

// 4. Formasi rusak (dua unit satu sel) diabaikan utuh, bukan setengah.
const broken = { ...CUSTOM, Viking: { row: 0, col: 0 } }; // tabrakan Arjuna
sandbox.__startBattle(7, 'normal', broken);
pos = positions();
check('formasi duplikat diabaikan utuh (tetap bawaan)', samePos(pos, DEFAULTS), JSON.stringify(pos));

// 5. Client dunia benar-benar meneruskan formasi saat boot battle.
const client = fs.readFileSync(join(HERE, '..', 'phase1', 'client', 'index.html'), 'utf8');
check('client meneruskan currentFormation() ke battle sehalaman',
  client.includes('window.__startBattle(7 + Math.floor(Math.random() * 1000), nextBattleTier, currentFormation(), soloBattleOpts())'));
check('client meneruskan currentFormation() ke battle iframe',
  client.includes('w.__startBattle(7 + Math.floor(Math.random() * 1000), nextBattleTier, currentFormation(), soloBattleOpts())'));

console.log(`\n${pass} PASS, ${fail} FAIL`);
console.log(fail === 0 ? 'FORMATION PASS' : 'FORMATION FAIL');
process.exit(fail ? 1 : 0);

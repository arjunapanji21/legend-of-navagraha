// verify-world.mjs — Verifikasi end-to-end Fase 1 (Town → Field → Battle → EXP)
// via Chromium sandbox + CDP pipe (tanpa jaringan; halaman via file://).
// Jalankan: node verify-world.mjs
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const CHROME = '/opt/hatch/bin/hatch-chromium-sandbox';
const PAGE = new URL('./world-fase1-standalone-v13.html', import.meta.url).pathname;
const OUT = new URL('./captures/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PROFILE = '/var/tmp/cdp-pipe-world';
mkdirSync(PROFILE, { recursive: true });
const proc = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu',
  '--remote-debugging-pipe', '--window-size=1280,1024',
  '--user-data-dir=' + PROFILE, '--hide-scrollbars', 'about:blank',
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

const cdpIn = proc.stdio[3], cdpOut = proc.stdio[4];
let msgId = 0; const pending = new Map();
let buf = '';
cdpOut.on('data', (chunk) => {
  buf += chunk.toString('utf8');
  let idx;
  while ((idx = buf.indexOf('\0')) >= 0) {
    const raw = buf.slice(0, idx); buf = buf.slice(idx + 1);
    if (!raw) continue;
    const m = JSON.parse(raw);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); }
  }
});
const sendRaw = (method, params = {}, sessionId) => new Promise((res) => {
  const id = ++msgId; pending.set(id, res);
  cdpIn.write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
});
const targets = await sendRaw('Target.getTargets');
const page = targets.targetInfos.find((t) => t.type === 'page');
const SID = (await sendRaw('Target.attachToTarget', { targetId: page.targetId, flatten: true })).sessionId;
const send = (m, p = {}) => sendRaw(m, p, SID);
await send('Page.enable'); await send('Runtime.enable');
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `window.__errs = []; window.addEventListener('error', (e) => window.__errs.push('ERR: ' + e.message));
           window.addEventListener('unhandledrejection', (e) => window.__errs.push('REJ: ' + (e.reason && e.reason.message || e.reason)));`,
});

async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${OUT}${name}.png`, Buffer.from(r.data, 'base64'));
  console.log('  📸', name);
}
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text) + ' :: ' + expr);
  return r.result.value;
}
async function holdKey(code, key, ms) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key, windowsVirtualKeyCode: code === 'KeyD' ? 68 : 65 });
  await sleep(ms);
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: code === 'KeyD' ? 68 : 65 });
}
const VK = { KeyD: 68, KeyA: 65, KeyW: 87, KeyS: 83 };
async function keyEvt(type, code, key) {
  await send('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: VK[code] || 68 });
}
async function waitFor(expr, timeoutMs, label) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    if (await ev(expr)) return true;
    await sleep(700);
  }
  throw new Error('Timeout menunggu: ' + label);
}

const checks = [];
const check = (name, ok, extra = '') => { checks.push([name, ok]); console.log((ok ? '  ✓ ' : '  ✗ ') + name + (extra ? ' — ' + extra : '')); };

console.log('== Muat dunia ==');
await send('Page.navigate', { url: 'file://' + PAGE });
try {
  await waitFor('!!window.__world', 240000, 'window.__world');
} catch (e) {
  const diag = await ev(`({ phaser: typeof Phaser, colyseus: typeof Colyseus, scene: !!window.__worldScene,
    bootlog: window.__bootlog, errs: window.__errs,
    loadingShown: getComputedStyle(document.getElementById('loading')).display })`).catch((err) => String(err));
  console.log('  diagnostik:', JSON.stringify(diag));
  throw e;
}
await sleep(1200);
check('Dunia termuat, peta awal town', (await ev('__world.map()')) === 'town');
const net = await ev(`document.getElementById('hud-net').textContent`);
console.log('  status jaringan di HUD:', net);
await shot('01-town');
  const dw = await ev('__worldScene.player.displayWidth');
  check('Ukuran tampil karakter 100 px', dw === 100, 'displayWidth=' + dw);
  const zm = await ev('__worldScene.cameras.main.zoom');
  check('Zoom kamera 1,5x', Math.abs(zm - 1.5) < 0.01, 'zoom=' + zm);

console.log('== Berjalan ke kanan (tombol D) ==');
const p0 = await ev('__world.pos()');
// Tahan tombol sampai ambang jarak tercapai (polling) — tahan durasi tetap tidak
// andal karena fps sandbox berayun liar antar-run (28-128 px untuk 1,8 dtk yang sama).
await keyEvt('keyDown', 'KeyD', 'd');
let moved = false;
try { await waitFor(`__world.pos().x > ${p0.x + 40}`, 30000, 'bergerak ke kanan'); moved = true; } catch (e) { /* ambang tak tercapai */ }
await keyEvt('keyUp', 'KeyD', 'd');
const p1 = await ev('__world.pos()');
check('Pemain bergerak ke kanan', moved, `${p0.x} -> ${p1.x}`);
await shot('02-town-jalan');

console.log('== Cek arah hadap (belakang & samping) ==');
{
  const q0 = await ev('__world.pos()');
  await keyEvt('keyDown', 'KeyW', 'w');
  let up = false;
  try { await waitFor(`__world.pos().y < ${q0.y - 40}`, 30000, 'bergerak ke atas'); up = true; } catch (e) {}
  const fUp = await ev('__world.facing()');
  await keyEvt('keyUp', 'KeyW', 'w');
  check('Jalan ke atas memakai tampang belakang', up && fUp.tex === 'heroDir' && fUp.anim === 'walk-back', JSON.stringify(fUp));
  await shot('02b-jalan-ke-atas');
  const q1 = await ev('__world.pos()');
  await keyEvt('keyDown', 'KeyA', 'a');
  let left = false;
  try { await waitFor(`__world.pos().x < ${q1.x - 40}`, 30000, 'bergerak ke kiri'); left = true; } catch (e) {}
  const fLeft = await ev('__world.facing()');
  await keyEvt('keyUp', 'KeyA', 'a');
  check('Jalan ke kiri memakai profil samping terbalik', left && fLeft.anim === 'walk-side' && fLeft.flip === true, JSON.stringify(fLeft));
  await shot('02c-jalan-ke-kiri');
}

console.log('== Lewat gerbang ke Field ==');
await ev(`__world.teleport(0.70, 0.345)`);
await sleep(300);
await keyEvt('keyDown', 'KeyD', 'd');
try { await waitFor(`__world.map() === 'field'`, 30000, 'pindah ke field'); }
finally { await keyEvt('keyUp', 'KeyD', 'd'); }
check('Portal gerbang bekerja (town -> field)', true);
await sleep(1400);
await shot('03-field');

console.log('== Pohon sebagai objek (kedalaman 2.5D) ==');
{
  const nTrees = await ev('__world.trees()');
  check('16 objek pohon tampil di field', nTrees === 16, 'jumlah=' + nTrees);
  const td = await ev('__world.treeDepth(0)');
  await ev('__world.teleport(0.07, 0.320)');
  await sleep(600);
  const pdBack = await ev('__world.playerDepth()');
  check('Kaki di atas pangkal: pemain di belakang pohon', pdBack < td, 'depth pemain ' + pdBack + ' < pohon ' + td);
  await shot('03b-di-belakang-pohon');
  await ev('__world.teleport(0.07, 0.385)');
  await sleep(600);
  const pdFront = await ev('__world.playerDepth()');
  check('Kaki di bawah pangkal: pemain di depan pohon', pdFront > td, 'depth pemain ' + pdFront + ' > pohon ' + td);
  await shot('03c-di-depan-pohon');
}

console.log('== Pagar batas + fisika hutan/selatan ==');
check('Pagar batas tergambar di field', (await ev('__world.fences()')) > 20, 'ruas=' + (await ev('__world.fences()')));
await ev('__world.teleport(0.88, 0.32)');
await sleep(250);
check('Tidak sedang battle sebelum uji pagar utara', !(await ev('__world.inBattle()')));
const yU0 = await ev('__world.pos().y');
await keyEvt('keyDown', 'KeyW', 'w'); await sleep(1700); await keyEvt('keyUp', 'KeyW', 'w');
const yU = await ev('__world.pos().y');
check('Tertahan pagar hutan setelah benar-benar bergerak ke utara', yU < yU0 - 120 && yU >= 120 && yU <= 205, yU0 + ' -> ' + yU + ' battle=' + (await ev('__world.inBattle()')));
await shot('03f-pagar-hutan');
await ev('__world.teleport(0.55, 0.80)');
await sleep(250);
const yD0 = await ev('__world.pos().y');
await keyEvt('keyDown', 'KeyS', 's'); await sleep(1700); await keyEvt('keyUp', 'KeyS', 's');
const yD = await ev('__world.pos().y');
check('Tertahan pagar selatan setelah benar-benar bergerak ke selatan', yD > yD0 + 80 && yD >= 1140 && yD <= 1205, yD0 + ' -> ' + yD);

console.log('== Monster koin di field ==');
await waitFor('__world.monsters() === 9', 15000, '9 monster koin muncul');
check('9 monster koin berkeliaran di field (8 biasa + 1 elite)', true);
const mPos0 = await ev('[0,1,2,3,4,5,6,7,8].map(i => __world.monsterPos(i))');
await sleep(4000);
const mPos1 = await ev('[0,1,2,3,4,5,6,7,8].map(i => __world.monsterPos(i))');
const movedPx = mPos0.map((p, i) => Math.hypot(p.x - mPos1[i].x, p.y - mPos1[i].y));
check('Monster bergerak acak (ada yang berpindah > 4 px)', movedPx.some(d => d > 4), JSON.stringify(movedPx.map(Math.round)));
await shot('03d-monster-koin');
const mp = mPos1[0];
await ev(`__world.teleport(${(mp.x + 130) / 1920}, ${mp.y / 1280})`);
await sleep(300);
await ev(`__world.teleport(${mp.x / 1920}, ${mp.y / 1280})`);
await waitFor('__world.inBattle()', 10000, 'battle dari sentuhan monster');
check('Menyentuh monster koin memicu battle', true);

console.log('== Encounter -> battle sematan ==');
await ev('__world.forceEncounter()');
await waitFor('__world.inBattle()', 8000, 'battle terbuka');
await sleep(1500);
const stageOk = await ev(`!!document.querySelector('#stage')`);
check('Mode battle sehalaman aktif (tanpa iframe)', await ev(`typeof window.__bootEmbeddedBattle === 'function'`));
check('Battle terbuka di dalam iframe', stageOk);
await waitFor('__battleState().ready', 20000, 'sinyal battle-ready dari iframe');
check('Sinyal battle-ready diterima induk', true);
const fsOk = await ev(`(() => { const w = document.querySelector('#stage-wrap'); return w && w.clientWidth >= innerWidth - 1 && w.clientHeight >= innerHeight - 1; })()`);
check('Panggung battle fullscreen (wadah = jendela)', !!fsOk);
await waitFor(`!!document.querySelector('.unit.selected')`, 8000, 'unit terpilih otomatis');
check('Unit terpilih otomatis + target menyala', await ev(`document.querySelectorAll('.unit.targetable').length > 0`));
const foeCount = await ev(`Object.values(__battle.units).filter(u => u.side === 'E').length`);
check('Formasi monster biasa acak 2-5 unit', foeCount >= 2 && foeCount <= 5, 'musuh=' + foeCount);
await waitFor(`parseFloat(document.querySelector('#timer-fill').style.width) < 92`, 20000, 'timer fase berjalan turun');
const w0 = await ev(`parseFloat(document.querySelector('#timer-fill').style.width)`);
await ev(`document.querySelector('.unit.targetable').click()`);
await waitFor(`Object.keys(__battle.acted).length > 0`, 12000, 'satu serangan manual terjadi');
await sleep(500);
const w1 = await ev(`parseFloat(document.querySelector('#timer-fill').style.width)`);
check('Timer fase GLOBAL (tidak reset setelah 1 serangan)', w1 < 97 && w1 <= w0 + 1, w0.toFixed(1) + '% -> ' + w1.toFixed(1) + '%');
await shot('04-battle');

console.log('== Auto-battle sampai selesai, EXP bertambah ==');
await ev(`document.querySelector('#btn-auto').click()`);
const exp0 = await ev('__world.exp()');
await waitFor(`__world.exp() > ${exp0}`, 180000, 'EXP bertambah dari hasil battle');
const exp1 = await ev('__world.exp()');
check('Hasil battle memberi EXP', exp1 > exp0, `${exp0} -> ${exp1}`);
await sleep(600);
await shot('05-battle-selesai');
await ev(`document.querySelector('#btn-again').click()`);
await sleep(900);
check('Kembali ke dunia setelah battle', !(await ev('__world.inBattle()')));
const mapAfter = await ev('__world.map()');
console.log('  peta setelah battle:', mapAfter, mapAfter === 'town' ? '(jalur kalah -> respawn kota)' : '(jalur menang -> tetap di field)');
await shot('06-kembali-ke-dunia');

console.log('== Responsif: HP portrait 390x844 ==');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: 'file://' + PAGE });
await waitFor('!!window.__world', 240000, 'window.__world (portrait)');
await sleep(1200);
const fit = await ev(`(() => { const c = document.querySelector('#game canvas'); const b = c.getBoundingClientRect();
  return { w: Math.round(b.width), h: Math.round(b.height), vw: innerWidth, vh: innerHeight }; })()`);
check('Canvas pas di layar portrait', fit.w <= fit.vw && fit.h <= fit.vh, JSON.stringify(fit));
await shot('07-mobile-portrait');
console.log('== Battle dalam keadaan portrait (kasus layar hitam di HP) ==');
await ev("__world.gotoMap('field')");
await sleep(800);
await ev('__world.forceEncounter()');
await waitFor('__world.inBattle()', 8000, 'battle portrait terbuka');
await waitFor('__battleState().ready', 20000, 'battle-ready portrait');
await sleep(1500);
await waitFor(`(() => { const st = document.querySelector('#stage');
  const m = st && (st.style.transform || '').match(/scale\\(([\\d.]+)\\)/);
  return !!m && parseFloat(m[1]) > 0.05; })()`, 25000, 'skala panggung portrait > 0');
check('Panggung battle portrait ter-skala > 0 (tidak hitam)', true);
await shot('08-battle-portrait');
await ev(`document.querySelector('#btn-auto').click()`);
const expP0 = await ev('__world.exp()');
await waitFor(`__world.exp() > ${expP0}`, 180000, 'EXP portrait bertambah');
await ev(`document.querySelector('#btn-again').click()`);
await sleep(900);
await send('Emulation.clearDeviceMetricsOverride', {});

const failed = checks.filter(([, ok]) => !ok);
console.log(failed.length === 0 ? 'VERIFIKASI FASE 1 LULUS (' + checks.length + ' cek)' : 'VERIFIKASI GAGAL: ' + failed.map(([n]) => n).join('; '));
proc.kill();
process.exit(failed.length ? 1 : 0);

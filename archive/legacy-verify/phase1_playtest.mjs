// verify-world.mjs — Verifikasi end-to-end Fase 1 (Town → Field → Battle → EXP)
// via Chromium sandbox + CDP pipe (tanpa jaringan; halaman via file://).
// Jalankan: node verify-world.mjs
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const CHROME = '/opt/hatch/bin/hatch-chromium-sandbox';
const PAGE = new URL('./world-fase1-standalone-v11.html', import.meta.url).pathname;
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


const t0 = Date.now();
await send('Page.navigate', { url: 'file://' + PAGE });
await waitFor('!!window.__world', 240000, 'dunia termuat');
console.log('WAKTU MUAT ke dunia interaktif:', Date.now() - t0, 'ms');
await ev(`window.__fps = { n: 0, last: performance.now(), v: 0 };
  (function loop(t) { const F = window.__fps; F.n++;
    if (t - F.last >= 1000) { F.v = F.n; F.n = 0; F.last = t; }
    requestAnimationFrame(loop); })(performance.now());`);
await sleep(3500);
console.log('FPS di kota (idle):', await ev('__fps.v'));
await shot('pt-01-kota');
// Jalan bebas: kanan lalu atas
await keyEvt('keyDown', 'KeyD', 'd'); await sleep(1600); await shot('pt-02-jalan-kanan');
await keyEvt('keyUp', 'KeyD', 'd');
await keyEvt('keyDown', 'KeyW', 'w'); await sleep(1200); await keyEvt('keyUp', 'KeyW', 'w');
console.log('posisi setelah jalan bebas:', JSON.stringify(await ev('__world.pos()')));
// Rute ke gerbang: kanan sampai mentok semak, lalu naik menembus portal
await keyEvt('keyDown', 'KeyD', 'd');
{ const s = Date.now(); while (Date.now() - s < 20000) { const p = await ev('__world.pos()'); if (p.x >= 1495) break; await sleep(250); } }
await keyEvt('keyUp', 'KeyD', 'd');
await keyEvt('keyDown', 'KeyW', 'w');
{ const s = Date.now(); while (Date.now() - s < 30000) { if ((await ev('__world.map()')) === 'field') break; await sleep(300); } }
await keyEvt('keyUp', 'KeyW', 'w');
console.log('peta sekarang:', await ev('__world.map()'));
await sleep(800); await shot('pt-03-field');
// Berjalan di rumput menunggu encounter alami (maks ~75 dtk)
console.log('menunggu encounter alami sambil berjalan di rumput...');
let natural = false;
{ const s = Date.now(); const dirs = [['KeyS','s'],['KeyD','d'],['KeyW','w'],['KeyA','a']]; let i = 0;
  while (Date.now() - s < 75000) {
    if (await ev('__world.inBattle()')) { natural = true; break; }
    const [c, k] = dirs[i++ % 4];
    await keyEvt('keyDown', c, k); await sleep(1800); await keyEvt('keyUp', c, k);
  } }
console.log('encounter alami terjadi:', natural);
if (!natural) { await ev('__world.forceEncounter()'); await waitFor('__world.inBattle()', 10000, 'battle paksa'); }
await sleep(1800); await shot('pt-04-battle-awal');
console.log('FPS di battle:', await ev('__fps.v'));
// Aksi manual: klik unit bisa-bertindak, lalu klik target
async function clickSel(sel) {
  const r = await ev(`(() => { const el = document.querySelector('${sel}'); if (!el) return null;
    const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })()`);
  if (!r) return false;
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: r.x, y: r.y, button: 'left', clickCount: 1 });
  return true;
}
const picked = await clickSel('.unit.can-act');
console.log('klik unit can-act:', picked);
await sleep(500);
const targeted = await clickSel('.unit.targetable');
console.log('klik target musuh:', targeted);
await sleep(1400); await shot('pt-05-battle-serang');
// Auto sampai selesai
await clickSel('#btn-auto');
const exp0 = await ev('__world.exp()');
await waitFor(`__world.exp() > ${exp0}`, 300000, 'battle selesai (EXP naik)');
console.log('battle selesai, EXP:', exp0, '->', await ev('__world.exp()'));
await sleep(700); await shot('pt-06-battle-selesai');
await clickSel('#btn-again');
await sleep(1000);
console.log('kembali ke dunia, battle tertutup:', !(await ev('__world.inBattle()')), '| peta:', await ev('__world.map()'));
await shot('pt-07-kembali');
console.log('error halaman:', JSON.stringify(await ev('window.__errs || []')));
proc.kill('SIGKILL'); process.exit(0);

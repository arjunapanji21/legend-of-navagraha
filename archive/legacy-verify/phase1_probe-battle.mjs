// verify-world.mjs — Verifikasi end-to-end Fase 1 (Town → Field → Battle → EXP)
// via Chromium sandbox + CDP pipe (tanpa jaringan; halaman via file://).
// Jalankan: node verify-world.mjs
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const CHROME = '/opt/hatch/bin/hatch-chromium-sandbox';
const PAGE = new URL('./world-fase1-standalone-v9.html', import.meta.url).pathname;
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


await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: 'file://' + PAGE });
await waitFor('!!window.__world', 240000, 'world portrait');
await ev("__world.gotoMap('field')");
await sleep(600);
await ev('__world.forceEncounter()');
for (let i = 0; i < 16; i++) {
  const row = await ev(`(() => { const f = document.querySelector('#battle-frame');
    const d = f && f.contentDocument; const w = f && f.contentWindow;
    const sw = d && d.querySelector('#stage-wrap'); const st = d && d.querySelector('#stage');
    return { state: window.__battleState ? window.__battleState() : null,
      iw: w ? w.innerWidth : -1, ih: w ? w.innerHeight : -1,
      wrapW: sw ? sw.clientWidth : -1, wrapH: sw ? sw.clientHeight : -1,
      tf: st ? (st.style.transform || 'kosong') : 'tak-ada' }; })()`);
  console.log(i, JSON.stringify(row));
  await sleep(300);
}
proc.kill('SIGKILL'); process.exit(0);

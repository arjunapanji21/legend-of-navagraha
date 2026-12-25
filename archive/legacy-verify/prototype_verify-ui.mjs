// verify-ui.mjs — Verifikasi visual UI battle via Chromium sandbox + CDP pipe.
// Chromium unduhan tidak tersedia di VM ini; gunakan /opt/hatch/bin/hatch-chromium-sandbox
// yang hanya mendukung --remote-debugging-pipe dan tanpa jaringan → halaman dimuat via file://.
// Jalankan: node verify-ui.mjs [pathHtml] (default: battle-fase0-standalone.html)
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';

const CHROME = '/opt/hatch/bin/hatch-chromium-sandbox';
const PAGE = process.argv[2] || new URL('./battle-fase0-standalone.html', import.meta.url).pathname;
const OUT = new URL('./captures/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));

const PROFILE = '/var/tmp/cdp-pipe-battle';
mkdirSync(PROFILE, { recursive: true }); // sandbox Chromium menuntut direktori profil sudah ada
const proc = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu',
  '--remote-debugging-pipe', '--window-size=1280,1024',
  '--user-data-dir=' + PROFILE, '--hide-scrollbars', 'about:blank',
], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });

// Transport CDP pipe: tulis ke fd 3, baca dari fd 4, pesan JSON dibatasi '\0'.
const cdpIn = proc.stdio[3], cdpOut = proc.stdio[4];
let msgId = 0; const pending = new Map();
let buf = '';
cdpOut.on('data', chunk => {
  buf += chunk.toString('utf8');
  let idx;
  while ((idx = buf.indexOf('\0')) >= 0) {
    const raw = buf.slice(0, idx); buf = buf.slice(idx + 1);
    if (!raw) continue;
    const m = JSON.parse(raw);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); }
  }
});
const sendRaw = (method, params = {}, sessionId) => new Promise(res => {
  const id = ++msgId; pending.set(id, res);
  cdpIn.write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
});
const targets = await sendRaw('Target.getTargets');
const page = targets.targetInfos.find(t => t.type === 'page');
const SID = (await sendRaw('Target.attachToTarget', { targetId: page.targetId, flatten: true })).sessionId;
const send = (m, p = {}) => sendRaw(m, p, SID);
await send('Page.enable'); await send('Runtime.enable');

async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${OUT}${name}.png`, Buffer.from(r.data, 'base64'));
  console.log('  📸', name);
}
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' :: ' + expr);
  return r.result.value;
}
async function clickSel(sel) {
  const pt = await ev(`(() => { const el = document.querySelector('${sel}');
    if (!el) return null; el.scrollIntoView({ block: 'center' });
    const b = el.getBoundingClientRect();
    // Klik di sepertiga atas elemen: di panggung 2.5D bagian bawah unit bisa tertutup unit di depannya.
    return { x: b.left + b.width / 2, y: b.top + b.height * 0.3 }; })()`);
  await sleep(120);
  if (!pt) throw new Error('Elemen tidak ditemukan: ' + sel);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pt.x, y: pt.y, button: 'left', clickCount: 1 });
}

console.log('== Mode manual: pilih unit → serang → target ==');
await send('Page.navigate', { url: 'file://' + PAGE });
await sleep(2200);
await shot('01-awal');
const actorId = await ev(`document.querySelector('.unit.can-act')?.id`);
console.log('  unit siap bertindak pertama:', actorId);
await clickSel('.unit.can-act');
await sleep(250);
await shot('02-unit-terpilih');
await clickSel('[data-act="attack"]');
await sleep(250);
const targetId = await ev(`document.querySelector('.unit.targetable')?.id`);
console.log('  target pertama yang menyala:', targetId);
await shot('03-target-menyala');
await clickSel('.unit.targetable');
await sleep(1100);
await shot('04-setelah-serangan');
const snap = await ev(`(() => { const s = window.__battle;
  return { round: s.round, phase: s.phase,
           logTail: s.log.slice(-3) }; })()`);
console.log('  state:', JSON.stringify(snap));

console.log('== Mode auto (?auto=1): AI vs AI sampai selesai ==');
await send('Page.navigate', { url: 'file://' + PAGE + '?auto=1' });
await sleep(1500);
await shot('05-auto-mulai');
let result = null;
for (let i = 0; i < 150; i++) {
  await sleep(2000);
  result = await ev(`window.__battleResult || null`);
  if (result) break;
  if (i === 14) await shot('06-auto-tengah');
}
const endSnap = await ev(`(() => { const s = window.__battle;
  return { winner: s.winner, round: s.round,
           mainHp: s.units['p-main'].hp,
           aliveP: Object.values(s.units).filter(u => u.side === 'P' && u.alive).length,
           aliveE: Object.values(s.units).filter(u => u.side === 'E' && u.alive).length }; })()`);
console.log('  hasil akhir:', JSON.stringify(endSnap));
await sleep(400);
await shot('07-auto-selesai');
console.log('== Responsif: HP portrait 390×844 & HP landscape 844×390 ==');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: 'file://' + PAGE });
await sleep(2200);
await clickSel('.unit.can-act');
await sleep(250);
await clickSel('[data-act="attack"]');
await sleep(250);
await shot('08-mobile-portrait');
const portState = await ev(`(() => { const st = document.getElementById('stage');
  return { cls: st.className, w: st.style.width, h: st.style.height,
           targetable: document.querySelectorAll('.unit.targetable').length }; })()`);
console.log('  portrait:', JSON.stringify(portState));
await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true });
await send('Page.navigate', { url: 'file://' + PAGE });
await sleep(2200);
await shot('09-mobile-landscape');
const landState = await ev(`document.getElementById('stage').className + ' ' + document.getElementById('stage').style.width`);
console.log('  landscape:', landState);
await send('Emulation.clearDeviceMetricsOverride', {});

console.log(result ? 'VERIFIKASI UI LULUS' : 'VERIFIKASI GAGAL: battle auto tidak selesai');
proc.kill();
process.exit(result ? 0 : 1);

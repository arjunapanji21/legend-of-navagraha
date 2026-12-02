// Verifikasi v18: pixel-snap — kamera grid utuh + geser sub-piksel kanvas (pola UNDERSHINE).
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const CHROME = '/opt/hatch/bin/hatch-chromium-sandbox';
const PAGE = new URL('./world-fase1-standalone-v18.html', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFILE = '/var/tmp/cdp-pipe-v18'; mkdirSync(PROFILE, { recursive: true });
const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-pipe',
  '--window-size=1100,720', '--user-data-dir=' + PROFILE, '--hide-scrollbars', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const cdpIn = proc.stdio[3], cdpOut = proc.stdio[4];
let msgId = 0; const pending = new Map(); let buf = '';
cdpOut.on('data', (chunk) => { buf += chunk.toString('utf8'); let idx;
  while ((idx = buf.indexOf('\0')) >= 0) { const raw = buf.slice(0, idx); buf = buf.slice(idx + 1);
    if (!raw) continue; const m = JSON.parse(raw);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); } } });
const sendRaw = (method, params = {}, sessionId) => new Promise((res) => { const id = ++msgId; pending.set(id, res);
  cdpIn.write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0'); });
const targets = await sendRaw('Target.getTargets');
const page = targets.targetInfos.find((t) => t.type === 'page');
const SID = (await sendRaw('Target.attachToTarget', { targetId: page.targetId, flatten: true })).sessionId;
const send = (m, p = {}) => sendRaw(m, p, SID);
await send('Page.enable'); await send('Runtime.enable');
await send('Page.navigate', { url: 'file://' + PAGE });
async function ev(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value; }
async function waitFor(expr, label, ms = 40000) { const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await ev(expr)) return true; await sleep(300); }
  throw new Error('timeout: ' + label); }
async function shot(name) { const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(new URL('./captures/' + name + '.png', import.meta.url).pathname, Buffer.from(r.data, 'base64'));
  console.log('shot', name); }
const VK = { KeyD: 68, KeyA: 65, KeyW: 87, KeyS: 83 };
async function keyEvt(type, code, key) {
  await send('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: VK[code] || 68 }); }

const log = (s) => console.log(s);
try {
  await waitFor(`!!(window.__worldScene && window.__worldScene.ready)`, 'siap');
  await sleep(1200);
  const awal = await ev(`window.__world.snapInfo()`);
  log('snap awal: ' + JSON.stringify(awal));

  // Jalan ke kanan sambil menahan tombol SELAMA sampling (VM lambat — jangan lepas)
  await keyEvt('keyDown', 'KeyD', 'd');
  const sampel = [];
  const t0 = Date.now();
  while (Date.now() - t0 < 6000) {
    sampel.push(await ev(`window.__world.snapInfo()`));
    await sleep(120);
  }
  await shot('v18-01-jalan-snap');
  await keyEvt('keyUp', 'KeyD', 'd');
  const txs = sampel.map((s) => { const m = /translate\((-?[\d.]+)px/.exec(s.transform || ''); return m ? parseFloat(m[1]) : null; });
  const valid = txs.filter((v) => v !== null);
  const berubah = new Set(valid.map((v) => v.toFixed(2))).size;
  const maks = valid.length ? Math.max(...valid.map(Math.abs)) : -1;
  const scrollBulat = sampel.filter((s) => Number.isInteger(s.scrollX)).length;
  log(`sampel transform: ${valid.length}/${sampel.length} valid, ${berubah} nilai tx berbeda, |tx| maks ${maks.toFixed(2)}px, scroll bulat ${scrollBulat}/${sampel.length}`);
  log(valid.length >= 10 && berubah >= 5 && maks <= 0.85 && scrollBulat >= sampel.length * 0.9 ? 'SLIDE AKTIF, SCROLL BULAT, DALAM BATAS — LULUS' : 'SLIDE BERMASALAH — GAGAL');

  // Toggle mati: transform harus bersih & snapOn false
  await ev(`window.__world.pixelSnap(false)`);
  await sleep(400);
  const mati = await ev(`window.__world.snapInfo()`);
  log('snap mati: ' + JSON.stringify(mati) + (mati.on === false && mati.transform === '' ? ' — LULUS' : ' — GAGAL'));
  // Toggle hidup lagi
  await ev(`window.__world.pixelSnap(true)`);
  await sleep(400);
  const hidup = await ev(`window.__world.snapInfo()`);
  log('snap hidup lagi: on=' + hidup.on + (hidup.on === true ? ' — LULUS' : ' — GAGAL'));

  // Battle masih bisa dibuka (regresi)
  await ev(`window.__world.gotoMap('field')`);
  await sleep(1500);
  await ev(`window.__world.forceEncounter()`);
  await waitFor(`window.__battleState().open === true`, 'battle terbuka', 25000);
  log('battle terbuka — LULUS');
  await shot('v18-02-battle');
  log('SELESAI');
} catch (e) {
  log('ERROR: ' + e.message);
} finally {
  proc.kill();
}

// Verifikasi v17: siklus jalan 8 frame semua arah benar-benar berputar di game
// (sampling nama frame sprite saat tombol ditahan) + idle yoyo + battle.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const CHROME = '/opt/hatch/bin/hatch-chromium-sandbox';
const PAGE = new URL('./world-fase1-standalone-v17.html', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFILE = '/var/tmp/cdp-pipe-v17'; mkdirSync(PROFILE, { recursive: true });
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
async function waitFor(expr, label, ms = 30000) { const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await ev(expr)) return true; await sleep(300); }
  throw new Error('timeout: ' + label); }
async function shot(name) { const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(new URL('./captures/' + name + '.png', import.meta.url).pathname, Buffer.from(r.data, 'base64'));
  console.log('shot', name); }
const VK = { KeyD: 68, KeyA: 65, KeyW: 87, KeyS: 83 };
async function keyEvt(type, code, key) {
  await send('Input.dispatchKeyEvent', { type, code, key, windowsVirtualKeyCode: VK[code] || 68 }); }

const FRAME = `window.__worldScene.player.frame.name`;
async function sampleFrames(detikMs, targetDistinct = 6) {
  const seen = []; const t0 = Date.now();
  while (Date.now() - t0 < detikMs) {
    const f = await ev(FRAME);
    if (seen[seen.length - 1] !== f) seen.push(f);
    if (new Set(seen).size >= targetDistinct && seen.length >= targetDistinct + 2) break;
    await sleep(110);
  }
  return seen;
}

const hasil = [];
const log = (s) => { hasil.push(s); console.log(s); };
try {
  await waitFor(`!!(window.__worldScene && window.__worldScene.ready)`, 'siap');
  await ev(`localStorage.removeItem('mmorpg-formation')`);
  await sleep(1500);

  // --- idle yoyo: urutan frame harus naik lalu turun (atau sebaliknya) ---
  const idleSeq = await sampleFrames(14000, 99);
  const idleNums = idleSeq.map(Number);
  let reversals = 0;
  for (let i = 2; i < idleNums.length; i++) {
    const d1 = Math.sign(idleNums[i - 1] - idleNums[i - 2]), d2 = Math.sign(idleNums[i] - idleNums[i - 1]);
    if (d1 && d2 && d1 !== d2) reversals++;
  }
  log(`idle: frame terlihat ${JSON.stringify(idleSeq)} | pembalikan arah (yoyo): ${reversals}`);
  await shot('v17-01-idle');

  // --- jalan tiap arah: kumpulkan frame berbeda ---
  const arah = [
    ['KeyS', 's', 'walk', 'depan', [5, 6, 7, 8, 9, 10, 11, 12]],
    ['KeyW', 'w', 'walk-back', 'belakang', [1, 2, 3, 4, 5, 6, 7, 8]],
    ['KeyD', 'd', 'walk-side', 'kanan', [10, 11, 12, 13, 14, 15, 16, 17]],
    ['KeyA', 'a', 'walk-side', 'kiri', [10, 11, 12, 13, 14, 15, 16, 17]],
  ];
  let n = 1;
  for (const [code, key, anim, label, expect] of arah) {
    n++;
    await keyEvt('keyDown', code, key);
    await waitFor(`window.__world.facing().anim === '${anim}'`, 'anim ' + label, 20000);
    const seq = await sampleFrames(16000, 6);
    await shot('v17-0' + n + '-jalan-' + label);
    await keyEvt('keyUp', code, key);
    const distinct = [...new Set(seq.map(Number))];
    const valid = distinct.filter((f) => expect.includes(f));
    log(`jalan ${label}: ${distinct.length} frame berbeda ${JSON.stringify(distinct)} | valid ${valid.length}/${distinct.length} | flip=${await ev(`window.__world.facing().flip`)}`);
    await sleep(600);
  }

  // --- battle: tangkap pose ancang-ancang (atkReady) saat Auto berjalan ---
  await ev(`window.__world.gotoMap('field')`);
  await sleep(2500);
  await ev(`window.__world.forceEncounter()`);
  await waitFor(`window.__world.inBattle()`, 'battle terbuka', 25000);
  await sleep(1200);
  await shot('v17-06-battle');
  await ev(`document.querySelector('#btn-auto')?.click()`);
  const framesSeen = new Set(); const posSeen = new Set(); const t0 = Date.now();
  while (Date.now() - t0 < 45000) {
    const hf = await ev(`typeof heroFrame !== 'undefined' ? heroFrame : ''`);
    if (hf) framesSeen.add(hf);
    const bp = await ev(`(document.querySelector('.hero-art')||{}).style?.backgroundPosition || ''`);
    if (bp) posSeen.add(bp);
    if (framesSeen.has('atkReady') && framesSeen.has('atkSlash')) break;
    await sleep(80);
  }
  log('battle: heroFrame terlihat: ' + JSON.stringify([...framesSeen]) + ' | posisi latar: ' + JSON.stringify([...posSeen]));
  await shot('v17-07-battle-auto');
  log('battle OK');
} catch (e) {
  log('GAGAL: ' + e.message);
} finally {
  console.log(hasil.join('\n'));
  proc.kill();
}

// Verifikasi v16: hero desain A (atlas v7 + dir v2) tampil benar di dunia + battle.
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const CHROME = '/opt/hatch/bin/hatch-chromium-sandbox';
const PAGE = new URL('./world-fase1-standalone-v16.html', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFILE = '/var/tmp/cdp-pipe-v16'; mkdirSync(PROFILE, { recursive: true });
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

const hasil = [];
try {
  await waitFor(`!!(window.__worldScene && window.__worldScene.ready)`, 'siap');
  await ev(`localStorage.removeItem('mmorpg-formation')`);
  await sleep(2500);
  await shot('v16-01-idle-depan');
  hasil.push('idle depan OK: ' + JSON.stringify(await ev(`window.__world.facing()`)));

  // jalan ke bawah (depan)
  await keyEvt('keyDown', 'KeyS', 's');
  await waitFor(`window.__world.facing().anim === 'walk'`, 'walk depan', 15000);
  await sleep(500); await shot('v16-02-jalan-depan');
  await keyEvt('keyUp', 'KeyS', 's');
  hasil.push('jalan depan OK');

  // jalan ke atas (belakang)
  await keyEvt('keyDown', 'KeyW', 'w');
  await waitFor(`window.__world.facing().anim === 'walk-back'`, 'walk belakang', 15000);
  await sleep(500); await shot('v16-03-jalan-belakang');
  await keyEvt('keyUp', 'KeyW', 'w');
  hasil.push('jalan belakang OK');

  // jalan ke kanan (samping)
  await keyEvt('keyDown', 'KeyD', 'd');
  await waitFor(`window.__world.facing().anim === 'walk-side'`, 'walk samping', 15000);
  await sleep(500); await shot('v16-04-jalan-kanan');
  await keyEvt('keyUp', 'KeyD', 'd');
  hasil.push('jalan kanan OK: ' + JSON.stringify(await ev(`window.__world.facing()`)));

  // jalan ke kiri (samping terbalik)
  await keyEvt('keyDown', 'KeyA', 'a');
  await sleep(2500); await shot('v16-05-jalan-kiri');
  await keyEvt('keyUp', 'KeyA', 'a');
  hasil.push('jalan kiri OK: ' + JSON.stringify(await ev(`window.__world.facing()`)));

  // battle: ke field lalu paksa encounter
  await ev(`window.__world.gotoMap('field')`);
  await waitFor(`window.__world.map() === 'field'`, 'peta field', 40000);
  await sleep(1500);
  await ev(`window.__world.forceEncounter()`);
  await waitFor(`window.__world.inBattle()`, 'battle terbuka', 30000);
  await waitFor(`!!(window.__battle && window.__battle.units)`, 'state battle', 30000);
  await sleep(2500);
  await shot('v16-06-battle');
  hasil.push('battle OK: ronde ' + await ev(`window.__battle.round`) + ', unit ' + await ev(`window.__battle.units.length`));
  // nyalakan Auto untuk menangkap frame aksi
  await ev(`document.querySelector('#btn-auto') && document.querySelector('#btn-auto').click()`);
  await sleep(7000);
  await shot('v16-07-battle-auto');
  hasil.push('battle auto OK');
} catch (e) {
  hasil.push('GAGAL: ' + e.message);
}
console.log(hasil.join('\n'));
proc.kill();

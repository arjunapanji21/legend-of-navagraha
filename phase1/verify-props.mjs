import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const CHROME = '/opt/hatch/bin/hatch-chromium-sandbox';
const PAGE = new URL('./world-fase1-standalone-v15.html', import.meta.url).pathname;
const OUT = new URL('./captures/', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFILE = '/var/tmp/cdp-pipe-v15'; mkdirSync(PROFILE, { recursive: true });
const proc = spawn(CHROME, ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-pipe',
  '--window-size=1100,720', '--user-data-dir=' + PROFILE, '--hide-scrollbars', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const cdpIn = proc.stdio[3], cdpOut = proc.stdio[4];
let msgId = 0; const pending = new Map(); let buf = '';
const errors = [];
cdpOut.on('data', (chunk) => { buf += chunk.toString('utf8'); let idx;
  while ((idx = buf.indexOf('\0')) >= 0) { const raw = buf.slice(0, idx); buf = buf.slice(idx + 1);
    if (!raw) continue; const m = JSON.parse(raw);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result || m.error); pending.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.exception?.description || 'exception'); } });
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
async function waitFor(expr, label, ms = 15000) { const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await ev(expr)) return; await sleep(250); }
  throw new Error('timeout: ' + label); }
async function shot(name) { const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${OUT}${name}.png`, Buffer.from(r.data, 'base64')); console.log('📸', name); }
const VK = { KeyW: 87, KeyA: 65, KeyS: 83, KeyD: 68 };
async function keyEvt(type, code) {
  await send('Input.dispatchKeyEvent', { type, code, key: code.replace('Key', '').toLowerCase(),
    windowsVirtualKeyCode: VK[code], nativeVirtualKeyCode: VK[code] });
}
async function hold(code, ms) { await keyEvt('keyDown', code); await sleep(ms); await keyEvt('keyUp', code); await sleep(150); }
let pass = 0, fail = 0;
const check = (label, cond) => { console.log((cond ? '✅' : '❌') + ' ' + label); cond ? pass++ : fail++; };

await waitFor(`!!(window.__worldScene && window.__worldScene.ready)`, 'dunia siap');
await sleep(900);
const counts = await ev(`({ props: window.__world.props(), trees: window.__world.trees(), map: window.__world.map() })`);
check('peta kota: 12 props terpasang (' + counts.props + ')', counts.props === 12);
check('peta kota: 5 pohon objek (' + counts.trees + ')', counts.trees === 5);
await shot('v15-kota');
// 1) Tabrak air mancur dari selatan: jalan ke utara dari spawn
await hold('KeyW', 2600);
let pos = await ev(`window.__world.pos()`);
check('tertahan di selatan air mancur (y=' + pos.y + ' > 500)', pos.y > 500);
// 2) Tabrak rumah A dari selatan
await ev(`window.__world.teleport(0.115, 0.44); 1`); await sleep(300);
await hold('KeyW', 1800);
pos = await ev(`window.__world.pos()`);
check('tertahan di bawah rumah (y=' + pos.y + ' > 385)', pos.y > 385);
// 3) Tabrak lapak dari timur
await ev(`window.__world.teleport(0.315, 0.475); 1`); await sleep(300);
await hold('KeyA', 1800);
pos = await ev(`window.__world.pos()`);
check('tertahan di timur lapak (x=' + pos.x + ' > 545)', pos.x > 545);
// 4) Jalan bebas di plaza selatan + jalan tanah
await ev(`window.__world.teleport(0.50, 0.66); 1`); await sleep(300);
await hold('KeyS', 1200);
pos = await ev(`window.__world.pos()`);
check('bisa berjalan di lantai/jalan ke selatan (y=' + pos.y + ' > 772 dari 760)', pos.y > 772);
// 5) Portal gerbang timur → field
await ev(`window.__world.teleport(0.90, 0.50); 1`); await sleep(300);
await keyEvt('keyDown', 'KeyD'); // tahan tombol selama menunggu (VM lambat: waktu game berjalan pelan)
try { await waitFor(`window.__world.map() === 'field'`, 'portal ke field', 45000); }
finally { await keyEvt('keyUp', 'KeyD'); }
check('portal gerbang berfungsi → field', true);
await shot('v15-field');
check('tanpa error halaman', errors.length === 0);
if (errors.length) console.log(errors.slice(0, 3).join('\n'));
console.log(`\nHASIL PROPS KOTA v15: ${pass} lulus, ${fail} gagal`);
proc.kill();
process.exit(fail ? 1 : 0);

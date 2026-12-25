import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const CHROME = '/opt/hatch/bin/hatch-chromium-sandbox';
const PAGE = new URL('./world-fase1-standalone-v15.html', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFILE = '/var/tmp/cdp-pipe-dbg2'; mkdirSync(PROFILE, { recursive: true });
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
async function waitFor(expr, label, ms = 20000) { const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await ev(expr)) return; await sleep(250); }
  throw new Error('timeout: ' + label); }
await waitFor(`!!(window.__worldScene && window.__worldScene.ready)`, 'siap');
await sleep(3500);
const info = await ev(`(() => { const sc = window.__worldScene; const cam = sc.cameras.main;
  const cv = document.querySelector('canvas');
  return { pos: window.__world.pos(), scroll: [Math.round(cam.scrollX), Math.round(cam.scrollY)],
    zoom: cam.zoom, canvas: [cv.width, cv.height], bootlog: window.__bootlog.slice(-4) }; })()`);
console.log(JSON.stringify(info, null, 1));
const r = await send('Page.captureScreenshot', { format: 'png' });
writeFileSync(new URL('./captures/v15-kota2.png', import.meta.url).pathname, Buffer.from(r.data, 'base64'));
console.log('shot ok');
proc.kill();

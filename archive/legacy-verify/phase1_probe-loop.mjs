// probe-world.mjs — tangkap error halaman dunia untuk diagnosis.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const CHROME = '/opt/hatch/bin/hatch-chromium-sandbox';
const PAGE = new URL('./world-fase1-standalone.html', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFILE = '/var/tmp/cdp-pipe-probe';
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
  source: `window.__errs = []; window.addEventListener('error', (e) => window.__errs.push('ERR: ' + e.message + ' @' + (e.filename||'') + ':' + (e.lineno||'')));
           window.addEventListener('unhandledrejection', (e) => window.__errs.push('REJ: ' + (e.reason && e.reason.stack || e.reason)));`,
});
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  if (r.exceptionDetails) return 'EXC: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
await send('Page.navigate', { url: 'file://' + PAGE });
for (let i = 0; i < 40 && !(await ev('!!window.__world')); i++) await sleep(3000);
await sleep(1500);
console.log('errs:', JSON.stringify(await ev('window.__errs'), null, 1));
console.log('bootlog:', JSON.stringify(await ev('window.__bootlog')));
const st1 = await ev(`(() => { const g = window.__game; return { rendererType: g.renderer.type, frame: g.loop.frame, fps: Math.round(g.loop.actualFps || 0), sceneActive: window.__worldScene?.scene.isActive(), camScroll: window.__worldScene ? [Math.round(window.__worldScene.cameras.main.scrollX), Math.round(window.__worldScene.cameras.main.scrollY)] : null }; })()`);
await sleep(2500);
const st2 = await ev(`(() => { const g = window.__game; return { frame: g.loop.frame }; })()`);
console.log('loop:', JSON.stringify({ ...st1, frame2: st2.frame }));
proc.kill();

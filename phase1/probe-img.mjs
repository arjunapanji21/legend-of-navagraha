// probe-img.mjs — uji mentah: apakah Image() dengan data URI WebP besar selesai
// dimuat di Chromium sandbox? Membangun halaman uji dari town-s.webp lalu membacanya.
import { spawn } from 'node:child_process';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';

const uri = 'data:image/webp;base64,' + readFileSync(new URL('./client/assets/town-s.webp', import.meta.url)).toString('base64');
writeFileSync('/tmp/img-test.html', `<!DOCTYPE html><html><body><script>
window.__log = ['mulai ' + performance.now().toFixed(0)];
const img = new Image();
img.onload = () => window.__log.push('onload ' + performance.now().toFixed(0) + ' ' + img.naturalWidth + 'x' + img.naturalHeight);
img.onerror = (e) => window.__log.push('onerror ' + performance.now().toFixed(0));
img.src = ${JSON.stringify(uri)};
window.__log.push('src-diatur ' + performance.now().toFixed(0));
</script></body></html>`);

const CHROME = '/opt/hatch/bin/hatch-chromium-sandbox';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFILE = '/var/tmp/cdp-pipe-img';
mkdirSync(PROFILE, { recursive: true });
const proc = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu',
  '--remote-debugging-pipe', '--window-size=800,600',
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
async function ev(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
  if (r.exceptionDetails) return 'EXC: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
await send('Page.navigate', { url: 'file://' + new URL('./test-img.html', import.meta.url).pathname });
for (let i = 0; i < 20; i++) {
  await sleep(3000);
  const log = await ev('window.__log');
  console.log('cek', i, JSON.stringify(log));
  if (Array.isArray(log) && log.some((s) => s.startsWith('onload') || s.startsWith('onerror'))) break;
}
proc.kill();

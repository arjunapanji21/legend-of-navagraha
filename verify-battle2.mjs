import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const CHROME = '/opt/hatch/bin/hatch-chromium-sandbox';
const PAGE = new URL('./prototype/index.html', import.meta.url).pathname;
const OUT = new URL('./phase1/captures/', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFILE = '/var/tmp/cdp-pipe-bt2'; mkdirSync(PROFILE, { recursive: true });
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
const sleep0 = sleep;
async function ev(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value; }
async function waitFor(expr, label, ms = 9000) { const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await ev(expr)) return; await sleep(200); }
  throw new Error('timeout: ' + label); }
async function shot(name) { const r = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${OUT}${name}.png`, Buffer.from(r.data, 'base64')); console.log('📸', name); }
let pass = 0, fail = 0;
const check = (label, cond) => { console.log((cond ? '✅' : '❌') + ' ' + label); cond ? pass++ : fail++; };

await waitFor(`!!window.__battle`, 'battle boot');
await sleep(900);
const layout = await ev(`(() => { const a = document.getElementById('actions').getBoundingClientRect();
  const st = document.getElementById('stage').getBoundingClientRect();
  const tp = document.getElementById('target-panel').getBoundingClientRect();
  const strip = document.getElementById('party-strip');
  return { actRight: Math.round(st.right - a.right), actTop: Math.round(a.top - st.top),
    tpLeft: Math.round(tp.left - st.left), stripCards: strip ? strip.querySelectorAll('.ucard').length : 0,
    phase: document.getElementById('phase-pill').textContent,
    strip: document.querySelectorAll('.ucard').length }; })()`);
check('panel aksi menempel kanan (selisih ≤ 20px): ' + layout.actRight, layout.actRight <= 20);
check('panel aksi di ATAS (top < 120): ' + layout.actTop, layout.actTop < 120);
check('panel target di kiri atas', layout.tpLeft <= 20);
check('strip kartu party SUDAH DIHAPUS (0 kartu)', layout.strip === 0);
await shot('battle-baru');
// Serang lewat klik target yang sah
const hp0 = await ev(`(() => { const t = document.querySelector('.unit.targetable'); if (!t) return null;
  window.__tid = t.id; window.__uid = t.id.replace('cell-', ''); return window.__battle.units[window.__uid].hp; })()`);
await ev(`document.getElementById(window.__tid).click(); 1`);
await sleep(1600);
const hp1 = await ev(`window.__battle.units[window.__uid].hp`);
check('serangan dari panel baru bekerja (HP musuh ' + hp0 + ' → ' + hp1 + ')', hp1 < hp0);
// Override formasi: tukar Viking <-> Archer lalu mulai ulang
await ev(`localStorage.setItem('mmorpg-formation', JSON.stringify({Viking:{row:1,col:2},Archer:{row:0,col:1}})); window.__startBattle(42); 1`);
await sleep(600);
const pos = await ev(`(() => { const u = Object.values(window.__battle.units);
  const v = u.find(x => x.name === 'Viking'), a = u.find(x => x.name === 'Archer');
  return v.row + ',' + v.col + ' | ' + a.row + ',' + a.col; })()`);
check('override formasi diterapkan (Viking 1,2 · Archer 0,1): ' + pos, pos === '1,2 | 0,1');
await ev(`localStorage.removeItem('mmorpg-formation'); 1`);
// Auto-end fase: mainkan semua unit dengan Bertahan, lalu TANPA menekan
// Akhiri Fase, fase harus berganti sendiri dalam ±3 detik.
await ev(`window.__startBattle(11); 1`);
await sleep(800);
for (let i = 0; i < 6; i++) {
  const st = await ev(`(() => { const S = window.__battle;
    const next = S.acting.find(id => !S.acted[id] && S.units[id].alive);
    return { phase: S.phase, next: next || null }; })()`);
  if (st.phase !== 'player' || !st.next) break;
  await ev(`(() => { const S = window.__battle;
    const id = S.acting.find(x => !S.acted[x] && S.units[x].alive);
    const u = S.units[id];
    document.querySelector('.unit[data-side="P"][data-row="' + u.row + '"][data-col="' + u.col + '"]').click(); })()`);
  await sleep(250);
  await ev(`document.querySelector('#actions [data-act="guard"]').click(); 1`);
  await sleep(900);
}
const before = await ev(`window.__battle.phase + ':' + window.__battle.round`);
await sleep(4200);
const after = await ev(`window.__battle.phase + ':' + window.__battle.round`);
check('fase berakhir OTOMATIS ±3 detik tanpa tombol Akhiri (' + before + ' → ' + after + ')', before !== after);
check('tanpa error halaman', errors.length === 0);
console.log(`\nHASIL BATTLE UI BARU: ${pass} lulus, ${fail} gagal`);
proc.kill();
process.exit(fail ? 1 : 0);

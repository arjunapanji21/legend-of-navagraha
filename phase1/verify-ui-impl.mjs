import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
const CHROME = '/opt/hatch/bin/hatch-chromium-sandbox';
const PAGE = new URL('./world-fase1-standalone-v15.html', import.meta.url).pathname;
const OUT = new URL('./captures/', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PROFILE = '/var/tmp/cdp-pipe-v14'; mkdirSync(PROFILE, { recursive: true });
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
let pass = 0, fail = 0;
const check = (label, cond) => { console.log((cond ? '✅' : '❌') + ' ' + label); cond ? pass++ : fail++; };

await ev(`try { localStorage.removeItem('mmorpg-formation'); } catch (e) {} 1`);
await send('Page.navigate', { url: 'file://' + PAGE });
await waitFor(`!!(window.__worldScene && window.__worldScene.ready)`, 'dunia siap');
await sleep(800);
const hud = await ev(`(() => { const av = document.getElementById('plate-av');
  return { plate: !!document.getElementById('plate'), avOk: av.complete && av.naturalWidth > 0,
    lv: document.getElementById('plate-lv').textContent,
    mmLabel: document.getElementById('mm-label').textContent,
    mmImg: document.getElementById('mm-img').src.slice(0, 30),
    dot: document.getElementById('mm-dot').style.left }; })()`);
check('pelat pemain tampil + avatar termuat', hud.plate && hud.avOk);
check('label minimap KOTA AWAL', hud.mmLabel === 'KOTA AWAL');
check('titik minimap terposisi: ' + hud.dot, !!hud.dot);
await shot('v14-dunia');
// Buka panel formasi
await ev(`document.getElementById('btn-formasi').click(); 1`);
await sleep(500);
const fp = await ev(`(() => { const cells = [...document.querySelectorAll('#fp-grid .fcell b')].map(e => e.textContent);
  return { open: document.getElementById('formasi-panel').classList.contains('open'),
    row0: cells.slice(0, 3).join(','), row2: cells.slice(6, 9).join(',') }; })()`);
check('panel formasi terbuka', fp.open);
check('baris atas = DEPAN (Swordsman,Viking,Spearman): ' + fp.row0, fp.row0 === 'Swordsman,Viking,Spearman');
check('baris bawah = BELAKANG (Shaman,Gunner,Artilleryman): ' + fp.row2, fp.row2 === 'Shaman,Gunner,Artilleryman');
await shot('v14-formasi');
// Tukar Viking <-> Archer lewat klik sel
await ev(`(() => { const cells = [...document.querySelectorAll('#fp-grid .fcell')];
  cells.find(c => c.querySelector('b')?.textContent === 'Viking').click();
  [...document.querySelectorAll('#fp-grid .fcell')].find(c => c.querySelector('b')?.textContent === 'Archer').click(); 1 })()`);
await sleep(400);
const swapped = await ev(`(() => { const m = JSON.parse(localStorage.getItem('mmorpg-formation'));
  const cells = [...document.querySelectorAll('#fp-grid .fcell b')].map(e => e.textContent);
  return { ls: m.Viking.row + ',' + m.Viking.col + '|' + m.Archer.row + ',' + m.Archer.col,
    row0: cells.slice(0, 3).join(','), row1: cells.slice(3, 6).join(',') }; })()`);
check('tukar tersimpan di localStorage (Viking 1,2 · Archer 0,1): ' + swapped.ls, swapped.ls === '1,2|0,1');
check('grid mencerminkan tukar (Archer naik ke DEPAN): ' + swapped.row0, swapped.row0.includes('Archer'));
// Tutup panel, picu battle, pastikan override terbaca engine
await ev(`document.getElementById('fp-close').click(); window.__world.gotoMap('field'); 1`);
await sleep(1500);
await ev(`window.__world.forceEncounter(); 1`);
await waitFor(`window.__world.inBattle()`, 'battle terbuka', 12000);
await sleep(1200);
await waitFor(`!!window.__battle`, 'state battle', 10000);
const bpos = await ev(`(() => { const S = window.__battle;
  const u = Object.values(S.units); const v = u.find(x => x.name === 'Viking'), a = u.find(x => x.name === 'Archer');
  return v.row + ',' + v.col + '|' + a.row + ',' + a.col; })()`);
check('battle memakai formasi kustom (Viking 1,2 · Archer 0,1): ' + bpos, bpos === '1,2|0,1');
const act = await ev(`(() => { const a = document.querySelector('#battle-host #actions').getBoundingClientRect();
  const st = document.querySelector('#battle-host #stage').getBoundingClientRect();
  return { top: Math.round(a.top - st.top), right: Math.round(st.right - a.right),
    strip: document.querySelectorAll('#battle-host .ucard').length }; })()`);
check('aksi battle di kanan atas dalam game (top ' + act.top + ', kanan ' + act.right + ')', act.top < 130 && act.right <= 24);
check('strip kartu party tetap dihapus dalam game', act.strip === 0);
await shot('v14-battle');
check('tanpa error halaman', errors.length === 0);
if (errors.length) console.log(errors.slice(0, 3).join('\n'));
console.log(`\nHASIL IMPLEMENTASI UI v14: ${pass} lulus, ${fail} gagal`);
proc.kill();
process.exit(fail ? 1 : 0);

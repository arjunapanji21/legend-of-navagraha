// qa-e2e.mjs — Uji browser resmi Fase 1 (boot klien, battle sehalaman, tanpa error JS).
// Memakai Chrome lokal lewat CDP. Dependensi `ws` diambil dari phase1/server/node_modules,
// jadi jalankan `npm install` di phase1/server dahulu.
// Pakai:  node phase1/qa-e2e.mjs [url-klien] [detik-tunggu-battle]
// Default url: http://localhost:8080/phase1/client/index.html (server web statis harus jalan).
// Uji ini memakai server web dan Chrome sendiri, tidak mengubah server yang sedang berjalan.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(here, 'server', 'package.json'));
const WebSocket = require('ws');

const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PAGE = process.argv[2] || 'http://localhost:8080/phase1/client/index.html';
const BATTLE_WAIT_S = Number(process.argv[3] || 15);
const PORT = 9444;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

const profile = mkdtempSync(join(tmpdir(), 'nav-qa-'));
const chrome = spawn(CHROME, [
  '--headless=new', '--no-sandbox', '--disable-gpu', '--mute-audio',
  `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--window-size=1280,800', 'about:blank',
], { stdio: 'ignore' });

let ws;
try {
  let targets = null;
  for (let i = 0; i < 150 && !Array.isArray(targets); i++) {
    try { targets = await (await fetch(`http://localhost:${PORT}/json`)).json(); } catch { await sleep(300); }
  }
  if (!Array.isArray(targets)) throw new Error('Chrome tidak membuka port debug');
  const page = targets.find((t) => t.type === 'page');
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.on('open', r); ws.on('error', j); });

  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.on('message', (raw) => {
    const msg = JSON.parse(raw);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); return; }
    if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails;
      errors.push('exception: ' + ((d.exception && d.exception.description) || d.text || '').split('\n')[0]);
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push('console.error: ' + msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 200));
    }
  });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const evalJs = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.exceptionDetails) return { error: r.result.exceptionDetails.exception?.description || 'exception' };
    return { value: r.result?.result?.value };
  };

  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate', { url: PAGE });

  // 1) Boot klien: scene dunia dan fungsi battle tersedia.
  let booted = false;
  for (let i = 0; i < 30 && !booted; i++) {
    await sleep(500);
    const r = await evalJs('!!(window.__worldScene && typeof window.openBattle === "function")');
    booted = r.value === true;
  }
  check('klien dunia boot', booted, booted ? '' : 'scene atau openBattle belum ada');

  // 2) Battle sehalaman terbuka dan mengirim battle-ready.
  if (booted) {
    await evalJs(`window.__qaMsgs = []; window.addEventListener('message', (e) => { if (e.data && e.data.type) __qaMsgs.push(e.data.type); })`);
    const open = await evalJs('(() => { try { openBattle(); return "ok"; } catch (e) { return "THROW " + e.message; } })()');
    check('openBattle() tidak melempar error', open.value === 'ok', open.value || open.error);
    let ready = false;
    for (let t = 0; t < BATTLE_WAIT_S * 2 && !ready; t++) {
      await sleep(500);
      const st = await evalJs('JSON.stringify(window.__battleState && window.__battleState())');
      ready = !!(st.value && JSON.parse(st.value).ready);
    }
    const loading = await evalJs('document.getElementById("battle-loading").classList.contains("show")');
    check('battle siap (battle-ready diterima)', ready && loading.value === false, ready ? '' : `tidak siap dalam ${BATTLE_WAIT_S} detik`);
    const msgs = await evalJs('JSON.stringify(window.__qaMsgs)');
    check('sinyal battle-ready tercatat', !!(msgs.value && msgs.value.includes('battle-ready')), msgs.value || '');
  }

  // 3) Tidak ada error JS selama uji (favicon 404 diabaikan).
  check('tidak ada error JS', errors.length === 0, errors.slice(0, 3).join(' | '));
} catch (err) {
  check('uji berjalan', false, err.message);
} finally {
  if (ws) ws.close();
  chrome.kill('SIGTERM');
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\nHasil: ${results.length - failed} PASS, ${failed} FAIL`);
process.exitCode = failed ? 1 : 0;

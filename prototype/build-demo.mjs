// build-demo.mjs — Rakit index.html mandiri: sisipkan battle-engine.mjs ke battle-ui.html.
// Jalankan: node build-demo.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const engine = readFileSync(dir + '/battle-engine.mjs', 'utf8')
  .replace(/^export\s+/gm, ''); // satu scope dengan UI — lepas kata kunci export
const ui = readFileSync(dir + '/battle-ui.html', 'utf8');
if (!ui.includes('/*__ENGINE__*/')) throw new Error('Penanda /*__ENGINE__*/ tidak ditemukan di battle-ui.html');
writeFileSync(dir + '/index.html', ui.replace('/*__ENGINE__*/', engine));
console.log('index.html terakit:', (dir + '/index.html'));

// build-world.mjs — Rakit berkas mandiri Fase 1 (satu HTML, semua aset tersisip).
// Langkah:
//   1) Segarkan prototype/index.html + battle-fase0-standalone.html dari battle-ui.html
//      (termasuk dukungan mode sematan postMessage untuk dunia).
//   2) Sisipkan Phaser + colyseus.js + peta/atlas (data URI) + HTML battle (string JSON)
//      ke phase1/client/index.html -> phase1/world-fase1-standalone.html
// Jalankan: node build-world.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url)) + '/..'; // game-mmorpg-turnbase/
const proto = root + '/prototype';
const client = root + '/phase1/client';

const dataUri = (path) => 'data:image/webp;base64,' + readFileSync(path).toString('base64');

// --- 1) Battle: engine + UI -> index.html, lalu atlas data URI -> standalone ---
const engine = readFileSync(proto + '/battle-engine.mjs', 'utf8').replace(/^export\s+/gm, '');
const battleUi = readFileSync(proto + '/battle-ui.html', 'utf8');
if (!battleUi.includes('/*__ENGINE__*/')) throw new Error('Penanda /*__ENGINE__*/ tidak ditemukan');
const battleIndex = battleUi.replace('/*__ENGINE__*/', () => engine);
writeFileSync(proto + '/index.html', battleIndex);
const atlasUri = dataUri(proto + '/assets/hero-frames-atlas-v6.webp');
const battleStandalone = battleIndex.replaceAll('assets/hero-frames-atlas-v6.webp', () => atlasUri);
if (battleStandalone === battleIndex) throw new Error('URL atlas battle tidak ditemukan');
writeFileSync(proto + '/battle-fase0-standalone.html', battleStandalone);
console.log('battle standalone:', battleStandalone.length, 'byte');

// --- 2) Dunia: sisipkan semua ke client/index.html ---
let html = readFileSync(client + '/index.html', 'utf8');
const phaser = readFileSync(client + '/phaser.min.js', 'utf8');
const colyseus = readFileSync(client + '/colyseus.js', 'utf8');
if (phaser.includes('</script') || colyseus.includes('</script')) throw new Error('Lib mengandung </script — perlu pelolosan');
// WAJIB fungsi replacer: string pengganti mentah menafsirkan pola $&, $', $` di
// dalam kode lib sebagai ekspansi String.replace -> dokumen korup (terbukti 2026-11-28).
html = html.replace('<script src="phaser.min.js"></script>', () => '<script>\n' + phaser + '\n</script>');
html = html.replace('<script src="colyseus.js"></script>', () => '<script>\n' + colyseus + '\n</script>');

// '<' lolos sebagai < di string JS — wajib, karena HTML battle memuat tag
// </script> yang akan menutup blok script halaman dunia bila ditulis mentah.
const jsStr = (s) => JSON.stringify(s).replace(/</g, '\\u003c');
const assetsBlock = `const ASSETS = {
  town: ${jsStr(dataUri(client + '/assets/town-s.webp'))},
  field: ${jsStr(dataUri(client + '/assets/field-s.webp'))},
  atlas: ${jsStr(atlasUri)},
  heroDir: ${jsStr(dataUri(client + '/assets/hero-dir-atlas.webp'))},
  battleUrl: null,
  battleHtml: ${jsStr(battleStandalone)},
};`;
const re = /\/\/ __ASSETS_START__[\s\S]*?\/\/ __ASSETS_END__/;
if (!re.test(html)) throw new Error('Blok __ASSETS__ tidak ditemukan di client/index.html');
html = html.replace(re, () => assetsBlock);

const out = root + '/phase1/' + (process.argv[2] || 'world-fase1-standalone.html');
writeFileSync(out, html);
console.log('world standalone:', html.length, 'byte ->', out);

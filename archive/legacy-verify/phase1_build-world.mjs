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
const atlasUri = dataUri(proto + '/assets/hero-frames-atlas-v8.webp');
const battleStandalone = battleIndex.replaceAll('assets/hero-frames-atlas-v8.webp', () => atlasUri);
if (battleStandalone === battleIndex) throw new Error('URL atlas battle tidak ditemukan');
writeFileSync(proto + '/battle-fase0-standalone.html', battleStandalone);
console.log('battle standalone:', battleStandalone.length, 'byte');

// --- 1b) Bedah battle untuk mode SEHALAMAN (tanpa iframe) ---
// Iframe srcdoc terbukti tidak dapat dimuat oleh WebView HP (battle layar
// hitam / gagal muat), jadi pada berkas standalone dunia, battle ditanam di
// dokumen yang sama: CSS di-scope ke #battle-host, DOM ditaruh di dalam
// #battle-wrap, dan skripnya dibungkus fungsi boot yang dipanggil saat
// battle pertama dibuka.
const bCssRaw = battleStandalone.match(/<style>([\s\S]*?)<\/style>/)[1];
const bDom = battleStandalone.match(/<body>([\s\S]*?)<script>/)[1];
const bScript = battleStandalone.match(/<script>([\s\S]*?)<\/script>/)[1];

function scopeBattleCss(css) {
  const KF = ['pulse', 'floatUp', 'lungeP', 'lungeE', 'hitF'];
  const HOST = '#battle-host';
  let out = css.replace(/@keyframes\s+(pulse|floatUp|lungeP|lungeE|hitF)\b/g, '@keyframes btl-$1');
  for (const k of KF) {
    out = out.replace(new RegExp('(animation(?:-name)?\\s*:[^;}]*?)\\b' + k + '\\b', 'g'), '$1btl-' + k);
  }
  function scopeRules(text) {
    let res = '', i = 0;
    while (i < text.length) {
      const brace = text.indexOf('{', i);
      if (brace < 0) { res += text.slice(i); break; }
      // Komentar CSS dibuang dari prelude: beberapa @media didahului komentar
      // sehingga klasifikasi harus membaca prelude yang sudah bersih.
      const prelude = text.slice(i, brace).replace(/\/\*[\s\S]*?\*\//g, '').trim();
      let depth = 1, j = brace + 1;
      while (j < text.length && depth > 0) { if (text[j] === '{') depth++; else if (text[j] === '}') depth--; j++; }
      const body = text.slice(brace + 1, j - 1);
      if (prelude.startsWith('@media')) res += prelude + ' {\n' + scopeRules(body) + '\n}\n';
      else if (prelude.startsWith('@')) res += prelude + ' {' + body + '}\n';
      else if (prelude) {
        const sels = prelude.split(',').map((s) => {
          s = s.trim();
          if (s === '*') return HOST + ', ' + HOST + ' *';
          if (/^(html|body)\b/.test(s)) return s.replace(/^(html\s+body|html|body)\b/, HOST);
          return HOST + ' ' + s;
        });
        res += sels.join(', ') + ' { ' + body.trim() + ' }\n';
      }
      i = j;
    }
    return res;
  }
  return scopeRules(out);
}
const bCssScoped = scopeBattleCss(bCssRaw);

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
  heroDir: ${jsStr(dataUri(client + '/assets/hero-dir-atlas-v3.webp'))},
  treeA: ${jsStr(dataUri(client + '/assets/tree-a.webp'))},
  treeB: ${jsStr(dataUri(client + '/assets/tree-b.webp'))},
  avatar: ${jsStr(dataUri(client + '/assets/avatar.png'))},
  houseA: ${jsStr(dataUri(client + '/assets/prop-house-a.webp'))},
  houseB: ${jsStr(dataUri(client + '/assets/prop-house-b.webp'))},
  stall: ${jsStr(dataUri(client + '/assets/prop-stall.webp'))},
  fountain: ${jsStr(dataUri(client + '/assets/prop-fountain.webp'))},
  sign: ${jsStr(dataUri(client + '/assets/prop-sign.webp'))},
  crates: ${jsStr(dataUri(client + '/assets/prop-crates.webp'))},
  pillar: ${jsStr(dataUri(client + '/assets/prop-pillar.webp'))},
  battleUrl: null,
  battleHtml: null,
};`;
const re = /\/\/ __ASSETS_START__[\s\S]*?\/\/ __ASSETS_END__/;
if (!re.test(html)) throw new Error('Blok __ASSETS__ tidak ditemukan di client/index.html');
html = html.replace(re, () => assetsBlock);

// Tanam battle sehalaman pada penanda-penanda klien.
for (const marker of ['<!--__BATTLE_STYLE__-->', '<!--__BATTLE_DOM__-->', '<!--__BATTLE_SCRIPT__-->']) {
  if (!html.includes(marker)) throw new Error('Penanda ' + marker + ' tidak ditemukan di client/index.html');
}
html = html.replace('<!--__BATTLE_STYLE__-->', () => '<style>\n' + bCssScoped + '\n</style>');
html = html.replace('<!--__BATTLE_DOM__-->', () => '<div id="battle-host">' + bDom + '</div>');
// Dedupe atlas: skrip battle membawa salinan data URI atlasnya sendiri —
// ganti dengan referensi ke ASSETS.atlas milik dunia (hemat ±700 KB berkas).
const bScriptDedup = bScript.replace(/const ATLAS_URL = 'data:[^']+';/, 'const ATLAS_URL = ASSETS.atlas;');
if (bScriptDedup === bScript) throw new Error('Dedupe atlas battle gagal: pola ATLAS_URL tidak ditemukan');
html = html.replace('<!--__BATTLE_SCRIPT__-->', () =>
  '<script>\nwindow.__bootEmbeddedBattle = function () {\n' +
  bScriptDedup.replaceAll('</script', '<\\/script') +
  '\n};\n</script>');

const out = root + '/phase1/' + (process.argv[2] || 'world-fase1-standalone.html');
writeFileSync(out, html);
console.log('world standalone:', html.length, 'byte ->', out);

// Tes validasi portal (shared/portal.js) dengan data map isometric asli (grid).
// Jalankan: node phase1/shared/test-portal.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const C = require('./collision.js');
const P = require('./portal.js');

let pass = 0, fail = 0;
const check = (name, cond) => { if (cond) pass++; else { fail++; console.log('FAIL', name); } };
const load = (m) => C.parseMap(JSON.parse(readFileSync(new URL(`../client/maps/${m}.json`, import.meta.url), 'utf8')), m);
const town = load('town'), field = load('field');
const NOW = 100000;

// Di dalam rect portal town (gx33 gy16 2.5x4 -> field)
check('PORTAL_MARGIN = 0.75 grid', P.PORTAL_MARGIN === 0.75);
let r = P.validatePortal({ x: 34, y: 18, map: 'town' }, town, 'field', 0, NOW);
check('inside town portal ok', r.ok && r.to === 'field');
// Tanpa klaim tujuan: tujuan dari rect
r = P.validatePortal({ x: 34, y: 18, map: 'town' }, town, undefined, 0, NOW);
check('dest inferred from rect', r.ok && r.to === 'field');
// Tepi rect + margin inklusif (0.75 grid di barat rect gx33)
r = P.validatePortal({ x: 33 - P.PORTAL_MARGIN, y: 18, map: 'town' }, town, 'field', 0, NOW);
check('near edge within margin ok', r.ok);
r = P.validatePortal({ x: 33 - P.PORTAL_MARGIN - 0.01, y: 18, map: 'town' }, town, 'field', 0, NOW);
check('just beyond margin rejected', !r.ok && r.error === 'too-far');
// Jauh (spawn awal) ditolak
r = P.validatePortal({ x: 18, y: 20, map: 'town' }, town, 'field', 0, NOW);
check('far rejected', !r.ok && r.error === 'too-far');
// Map salah: data field untuk pemain town
r = P.validatePortal({ x: 1.5, y: 20, map: 'town' }, field, 'town', 0, NOW);
check('wrong map data rejected', !r.ok && r.error === 'wrong-map');
// Tujuan tidak cocok dengan rect yang ditempati
r = P.validatePortal({ x: 34, y: 18, map: 'town' }, town, 'town', 0, NOW);
check('invalid dest rejected', !r.ok && r.error === 'invalid-dest');
r = P.validatePortal({ x: 34, y: 18, map: 'town' }, town, 'dungeon', 0, NOW);
check('unknown dest rejected', !r.ok && r.error === 'invalid-dest');
// Portal field -> town (rect gx0.5 gy18 2.5x4)
r = P.validatePortal({ x: 1.5, y: 20, map: 'field' }, field, 'town', 0, NOW);
check('inside field portal ok', r.ok && r.to === 'town');
// Pemain tidak sah
r = P.validatePortal(null, town, 'field', 0, NOW);
check('null player rejected', !r.ok && r.error === 'invalid-player');
r = P.validatePortal({ x: NaN, y: 18, map: 'town' }, town, 'field', 0, NOW);
check('NaN pos rejected', !r.ok && r.error === 'invalid-player');
r = P.validatePortal({ x: 34, y: 18, map: 'dungeon' }, town, 'field', 0, NOW);
check('unknown player map rejected', !r.ok && r.error === 'invalid-player');
// Cooldown anti spam
r = P.validatePortal({ x: 34, y: 18, map: 'town' }, town, 'field', NOW - 500, NOW);
check('cooldown rejected', !r.ok && r.error === 'cooldown');
r = P.validatePortal({ x: 34, y: 18, map: 'town' }, town, 'field', NOW - P.PORTAL_COOLDOWN_MS, NOW);
check('cooldown boundary ok', r.ok);

// distToRect grid (gx/gy sudut min)
check('distToRect di dalam = 0', P.distToRect(town.portals[0], 34, 18) === 0);
check('distToRect titik keluar portal town (32,18) = 1 > margin',
  P.distToRect(town.portals[0], 32, 18) === 1 && 1 > P.PORTAL_MARGIN);

// Token sekali pakai
const store = new Map();
let n = 0; const rand = () => 'tok' + (++n);
const t1 = P.issueToken(store, 'field', NOW, rand);
check('token valid for dest', P.consumeToken(store, t1, 'field', NOW + 1000));
check('token single use', !P.consumeToken(store, t1, 'field', NOW + 1000));
const t2 = P.issueToken(store, 'field', NOW, rand);
check('token wrong dest rejected+consumed', !P.consumeToken(store, t2, 'town', NOW) && store.size === 0);
const t3 = P.issueToken(store, 'town', NOW, rand);
check('expired token rejected', !P.consumeToken(store, t3, 'town', NOW + P.TOKEN_TTL_MS + 1));
const t4 = P.issueToken(store, 'town', NOW, rand);
check('token ttl boundary ok', P.consumeToken(store, t4, 'town', NOW + P.TOKEN_TTL_MS));
check('missing token rejected', !P.consumeToken(store, null, 'town', NOW));
check('unknown token rejected', !P.consumeToken(store, 'nope', 'town', NOW));
P.issueToken(store, 'field', NOW, rand);
P.pruneTokens(store, NOW + P.TOKEN_TTL_MS + 1);
check('prune expired', store.size === 0);

console.log(`\n${pass} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);

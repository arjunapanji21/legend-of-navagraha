// Uji sinkronisasi server Fase 1: dua klien bergabung, klien A bergerak,
// klien B harus melihat posisi A berubah. Jalankan saat server menyala.
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const Colyseus = require('../client/colyseus.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const clientA = new Colyseus.Client('ws://localhost:2567');
const clientB = new Colyseus.Client('ws://localhost:2567');
const roomA = await clientA.joinOrCreate('world', { name: 'UjiA' });
const roomB = await clientB.joinOrCreate('world', { name: 'UjiB' });
await sleep(400);

let seen = null;
roomB.state.players.forEach((p, id) => { if (id === roomA.sessionId) seen = { x: p.x, y: p.y, map: p.map }; });
console.log('B melihat A sebelum gerak:', JSON.stringify(seen));

roomA.send('move', { x: 1500, y: 400, map: 'field' });
await sleep(500);
roomB.state.players.forEach((p, id) => { if (id === roomA.sessionId) seen = { x: p.x, y: p.y, map: p.map }; });
console.log('B melihat A sesudah gerak:', JSON.stringify(seen));

const ok = seen && seen.x === 1500 && seen.y === 400 && seen.map === 'field';
console.log(ok ? 'SYNC PASS' : 'SYNC FAIL');
await roomA.leave(); await roomB.leave();
process.exit(ok ? 0 : 1);

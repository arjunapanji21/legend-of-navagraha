// Server Fase 1 — Tier 1: movement intent + sinkronisasi karakter + ROOM PER MAP.
//
// Aturan desain (keputusan Arjuna 2026-12-14): 1 map open world = 1 room.
//   room 'town'  = SEMUA pemain di Kota Awal, satu room yang sama -> bisa bertemu,
//                  trade, dan buka lapak.
//   room 'field' = SEMUA pemain di Padang Rumput, satu room yang sama.
// Pemain semap TIDAK PERNAH dipecah diam-diam ke room berbeda. Pemisahan yang
// disengaja hanya untuk masa depan: dungeon instance per party dan battle room
// per encounter (belum diimplementasikan di sini). Channel juga belum ada.
//
// KAPASITAS (jujur): tiap room map menampung maks MAX_CLIENTS_PER_MAP pemain.
// Bila room town sudah penuh, joinOrCreate('town') dari Colyseus AKAN membuat
// instance town kedua — pemain ke-101 dst. tidak akan melihat 100 pemain pertama.
// Itu batas yang diketahui, bukan perilaku yang disembunyikan: solusinya kelak
// antrean masuk atau channel yang terlihat jelas dan bisa dipilih pemain,
// bukan sharding diam-diam. autoDispose=false menjaga room map tetap hidup
// walau kosong, supaya identitas room map tidak berganti-ganti.
//
// Protokol:
//   join room    : 'town' | 'field' (nama room = nama map). Room lain tidak ada;
//                  joinOrCreate('world') / map asing akan gagal dari matchmaker.
//   join options : { name, entry: 'spawn'|'portal', gender, outfit, hairStyle,
//                    hairColor, skinTone, graha } (atau { name, entry,
//                    appearance: {...} }) — semua disanitasi server. entry
//                    'portal' = tiba lewat portal dari map lain; spawn dipilih
//                    server (town awal 1024,714; keluar portal field 86,531;
//                    keluar portal town 1833,576). Klaim map/posisi dari client
//                    diabaikan: map pemain adalah map room-nya, titik.
//   'intent'     : { seq, dx, dy, run } atau { seq, dir, anim }
//                  Posisi absolut x/y/map SENGAJA diabaikan (anti-teleport).
//                  Alias lama 'move' diterima dengan semantik intent yang sama.
//   Portal       : TIDAK ada lagi pesan changeMap/portal di dalam room.
//                  Pindah map = client keluar (leave) dari room map asal lalu
//                  join room map tujuan dengan entry:'portal'. BREAKING CHANGE
//                  dari Tier 1 movement: room 'world' dan pesan 'changeMap'
//                  dihapus, karena alias apa pun yang mempertahankan populasi
//                  campuran town+field akan melanggar aturan 1 map = 1 room.
//   State        : { map, players } — map adalah map room ini.
//   State Player : x, y, map (selalu = map room), name, dir (0:S 1:SE 2:E 3:NE
//                  4:N 5:NW 6:W 7:SW), anim (idle|walk|run), gender, outfit,
//                  hairStyle, hairColor, skinTone, graha (0..8), ack (seq intent
//                  terakhir yang sudah masuk ke posisi server — rekonsiliasi).
// Simulasi server 20 Hz per room map, walk 190 px/dtk, run 285 px/dtk,
// diagonal dinormalisasi. Pemain di map lain tidak pernah dikirim ke client ini.
// Chat global/party/guild lintas map BELUM ada (pekerjaan berikutnya, jalur
// terpisah dari room map). EXP/drop/damage tetap fase berikutnya.
//
// TILED + COLLISION: map adalah sumber kebenaran tunggal di
// phase1/client/maps/<map>.json (tile 32px, layer ground visual + layer
// objects untuk prop/blocked/portal/spawn/encounter). Server memuat file
// JSON yang SAMA dengan client (../client/maps/) dan memakai logika murni
// phase1/shared/collision.js — tidak ada data collision duplikat. Intent
// disimulasikan dengan stepWithCollision (per sumbu + substep anti-tunneling,
// footprint pemain halfW=11 halfH=7 di titik pangkal/kaki), jadi pemain
// tidak bisa menembus rumah/air mancur/pohon/air/tepi map, dan prediksi
// client yang memakai logika sama akan cocok dengan server.
//
// Jalankan: npm install lalu node index.js (port 2567, atau PORT=xxxx)
const fs = require('fs');
const path = require('path');
const http = require('http');
const { Server, Room } = require('colyseus');
const { WebSocketTransport } = require('@colyseus/ws-transport');
const { Schema, MapSchema, defineTypes } = require('@colyseus/schema');
const M = require('../shared/movement.js');
const C = require('../shared/collision.js');

// Muat map Tiled yang sama persis dengan yang dirender client. Gagal muat =
// gagal boot dengan pesan jelas, bukan server jalan tanpa collision.
const MAP_DATA = {};
for (const map of M.MAPS) {
  const file = path.join(__dirname, '..', 'client', 'maps', map + '.json');
  MAP_DATA[map] = C.parseMap(JSON.parse(fs.readFileSync(file, 'utf8')), map);
  if (MAP_DATA[map].pixelW !== M.BOUNDS[map].w || MAP_DATA[map].pixelH !== M.BOUNDS[map].h) {
    throw new Error('map ' + map + ': ukuran Tiled ' + MAP_DATA[map].pixelW + 'x' + MAP_DATA[map].pixelH +
      ' != BOUNDS movement ' + M.BOUNDS[map].w + 'x' + M.BOUNDS[map].h);
  }
}

const MAX_CLIENTS_PER_MAP = 100;

class Player extends Schema {}
defineTypes(Player, {
  x: 'number',
  y: 'number',
  map: 'string',
  name: 'string',
  dir: 'uint8',
  anim: 'string',
  gender: 'string',
  outfit: 'string',
  hairStyle: 'uint8',
  hairColor: 'uint8',
  skinTone: 'uint8',
  graha: 'uint8',
  ack: 'number',
});

class MapState extends Schema {
  constructor(map) {
    super();
    this.map = map;
    this.players = new MapSchema();
  }
}
defineTypes(MapState, { map: 'string', players: { map: Player } });

// Satu kelas untuk semua map open world; map-nya ditentukan server saat
// define('town', MapRoom, { map: 'town' }), BUKAN dari klaim client.
class MapRoom extends Room {
  onCreate(options) {
    this.map = M.isValidMap(options && options.map) ? options.map : 'town';
    this.bounds = M.BOUNDS[this.map];
    this.mapData = MAP_DATA[this.map];
    this.setState(new MapState(this.map));
    this.maxClients = MAX_CLIENTS_PER_MAP;
    this.autoDispose = false; // room map hidup terus; identitasnya stabil
    this.setPatchRate(M.TICK_MS);
    this.setMetadata({ map: this.map, kind: 'open-world' });
    this.intents = new Map(); // sessionId -> intent tersanitasi terakhir

    const onIntent = (client, data) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !data || typeof data !== 'object') return;
      const intent = M.sanitizeIntent(data, p.dir);
      // Intent basi/duplikat tidak boleh menggerakkan ulang karakter.
      if (intent.seq > 0 && intent.seq <= p.ack) return;
      const prev = this.intents.get(client.sessionId);
      if (prev && intent.seq > 0 && intent.seq < prev.seq) return;
      this.intents.set(client.sessionId, intent);
    };
    this.onMessage('intent', onIntent);
    this.onMessage('move', onIntent); // alias lama, semantik intent (bukan teleport)
    // 'changeMap'/'portal' lama SENGAJA tidak melakukan apa-apa: pindah map
    // adalah leave room ini + join room map tujuan (lihat protokol di atas).
    // Handler kosong ini hanya agar client lama tidak membuat server error.
    this.onMessage('changeMap', () => {});
    this.onMessage('portal', () => {});

    // Simulasi otoritatif server, 20 Hz, hanya pemain di map ini.
    this.setSimulationInterval((dtMs) => {
      const dt = Math.min(dtMs, 100) / 1000;
      this.state.players.forEach((p, sessionId) => {
        const intent = this.intents.get(sessionId);
        if (!intent) return;
        const next = C.stepWithCollision(this.mapData, p, intent.dx, intent.dy,
          M.speedForAnim(intent.anim), dt);
        p.x = next.x;
        p.y = next.y;
        p.dir = intent.dir;
        p.anim = intent.anim;
        if (intent.seq > p.ack) p.ack = intent.seq;
      });
    }, M.TICK_MS);
    console.log(`[room] map '${this.map}' dibuat (${this.roomId}), maks ${this.maxClients} pemain`);
  }

  onJoin(client, options) {
    const look = M.sanitizeAppearance(options || {});
    const entry = M.sanitizeEntry(options || {});
    const spawn = M.spawnForEntry(this.map, entry);
    const p = new Player();
    p.x = spawn.x; p.y = spawn.y; p.map = this.map;
    p.name = M.sanitizeName(options && options.name);
    p.dir = M.arrivalDir(this.map, entry); p.anim = 'idle'; p.ack = 0;
    p.gender = look.gender; p.outfit = look.outfit;
    p.hairStyle = look.hairStyle; p.hairColor = look.hairColor;
    p.skinTone = look.skinTone; p.graha = look.graha;
    this.state.players.set(client.sessionId, p);
    console.log(`[+] ${p.name} (${client.sessionId}) masuk ${this.map} via ${entry} — total ${this.state.players.size}`);
  }

  onLeave(client) {
    const p = this.state.players.get(client.sessionId);
    this.intents.delete(client.sessionId);
    this.state.players.delete(client.sessionId);
    console.log(`[-] ${p ? p.name : client.sessionId} keluar ${this.map} — total ${this.state.players.size}`);
  }
}

function defineMapRooms(gameServer) {
  // 1 map open world = 1 definisi room bernama sama dengan map-nya.
  for (const map of M.MAPS) gameServer.define(map, MapRoom, { map });
  return gameServer;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 2567;
  const httpServer = http.createServer();
  const gameServer = new Server({ transport: new WebSocketTransport({ server: httpServer }) });
  defineMapRooms(gameServer);
  gameServer.listen(port).then(() => {
    console.log(`Colyseus server room-per-map (town+field, ${M.TICK_HZ}Hz, maks ${MAX_CLIENTS_PER_MAP}/map) mendengarkan di ws://localhost:${port}`);
  });
}

module.exports = { MapRoom, Player, MapState, defineMapRooms, MAX_CLIENTS_PER_MAP, MAP_DATA };

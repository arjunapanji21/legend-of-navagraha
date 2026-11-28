// Server Fase 1 — kerangka multiplayer Colyseus (room dunia).
// Tugasnya tahap ini: sinkronisasi posisi pemain antar klien secara server-authoritative-lite
// (server menyimpan state resmi; klien mengirim intent gerak). EXP/drop/damage akan
// diputuskan server pada fase berikutnya — lihat REFERENSI-GAME.md.
//
// Jalankan:  npm install  lalu  node index.js   (port 2567)
const http = require('http');
const { Server, Room } = require('colyseus');
const { WebSocketTransport } = require('@colyseus/ws-transport');
const schema = require('@colyseus/schema');
const { Schema, MapSchema, defineTypes } = schema;

class Player extends Schema {}
defineTypes(Player, {
  x: 'number',
  y: 'number',
  map: 'string',
  name: 'string',
});

class WorldState extends Schema {
  constructor() {
    super();
    this.players = new MapSchema();
  }
}
defineTypes(WorldState, { players: { map: Player } });

const VALID_MAPS = new Set(['town', 'field']);
const BOUNDS = { town: { w: 2048, h: 1152 }, field: { w: 1920, h: 1280 } };

class WorldRoom extends Room {
  onCreate() {
    this.setState(new WorldState());
    this.maxClients = 64;

    // Intent gerak dari klien: angka dijepit ke batas peta; peta harus dikenal.
    this.onMessage('move', (client, data) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !data) return;
      const map = VALID_MAPS.has(data.map) ? data.map : p.map;
      const b = BOUNDS[map];
      const x = Math.max(0, Math.min(b.w, Number(data.x) || 0));
      const y = Math.max(0, Math.min(b.h, Number(data.y) || 0));
      p.x = x; p.y = y; p.map = map;
    });
  }

  onJoin(client, options) {
    const p = new Player();
    p.x = 960; p.y = 780; p.map = 'town';
    p.name = String((options && options.name) || 'Petualang').slice(0, 16);
    this.state.players.set(client.sessionId, p);
    console.log(`[+] ${p.name} (${client.sessionId}) masuk — total ${this.state.players.size}`);
  }

  onLeave(client) {
    const p = this.state.players.get(client.sessionId);
    this.state.players.delete(client.sessionId);
    console.log(`[-] ${p ? p.name : client.sessionId} keluar — total ${this.state.players.size}`);
  }
}

const httpServer = http.createServer();
const gameServer = new Server({ transport: new WebSocketTransport({ server: httpServer }) });
gameServer.define('world', WorldRoom);
gameServer.listen(2567).then(() => {
  console.log('Colyseus world server mendengarkan di ws://localhost:2567');
});

// Server Fase 1 — Tier 1: movement intent + sinkronisasi karakter (Colyseus, room 'world').
//
// Protokol:
//   join options : { name, gender, outfit, hairStyle, hairColor, skinTone, graha }
//                  (atau { name, appearance: {...} }) — disanitasi server.
//   'intent'     : { seq, dx, dy, run } atau { seq, dir, anim }
//                  Posisi absolut x/y/map SENGAJA diabaikan (anti-teleport).
//                  Alias lama 'move' diterima dengan semantik intent yang sama.
//   'changeMap'  : { to: 'town'|'field' } (alias 'portal') — spawn dipilih server.
//   State Player : x, y, map, name, dir (0:S 1:SE 2:E 3:NE 4:N 5:NW 6:W 7:SW),
//                  anim (idle|walk|run), gender, outfit, hairStyle, hairColor,
//                  skinTone, graha (0..8), ack (seq intent terakhir yang sudah
//                  masuk ke posisi server — untuk rekonsiliasi client).
// Simulasi server 20 Hz, walk 190 px/dtk, run 285 px/dtk, diagonal dinormalisasi.
// Room per-map adalah tier berikutnya; room tetap 'world'.
// EXP/drop/damage tetap fase berikutnya — lihat REFERENSI-GAME.md.
//
// Jalankan: npm install lalu node index.js (port 2567, atau PORT=xxxx)
const http = require('http');
const { Server, Room } = require('colyseus');
const { WebSocketTransport } = require('@colyseus/ws-transport');
const { Schema, MapSchema, defineTypes } = require('@colyseus/schema');
const M = require('../shared/movement.js');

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

class WorldState extends Schema {
  constructor() {
    super();
    this.players = new MapSchema();
  }
}
defineTypes(WorldState, { players: { map: Player } });

const VALID_MAPS = new Set(Object.keys(M.BOUNDS));

class WorldRoom extends Room {
  onCreate() {
    this.setState(new WorldState());
    this.maxClients = 64;
    this.setPatchRate(M.TICK_MS);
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

    const onChangeMap = (client, data) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !data || !VALID_MAPS.has(data.to) || data.to === p.map) return;
      const spawn = M.spawnForMap(data.to, true);
      p.map = data.to;
      p.x = spawn.x;
      p.y = spawn.y;
      p.anim = 'idle';
      this.intents.delete(client.sessionId);
    };
    this.onMessage('changeMap', onChangeMap);
    this.onMessage('portal', onChangeMap);

    // Simulasi otoritatif server, 20 Hz.
    this.setSimulationInterval((dtMs) => {
      const dt = Math.min(dtMs, 100) / 1000;
      this.state.players.forEach((p, sessionId) => {
        const intent = this.intents.get(sessionId);
        if (!intent) return;
        const next = M.stepPosition(p, intent, dt, M.BOUNDS[p.map] || M.BOUNDS.town);
        p.x = next.x;
        p.y = next.y;
        p.dir = intent.dir;
        p.anim = intent.anim;
        if (intent.seq > p.ack) p.ack = intent.seq;
      });
    }, M.TICK_MS);
  }

  onJoin(client, options) {
    const look = M.sanitizeAppearance(options || {});
    const spawn = M.spawnForMap('town', false);
    const p = new Player();
    p.x = spawn.x; p.y = spawn.y; p.map = 'town';
    p.name = M.sanitizeName(options && options.name);
    p.dir = 0; p.anim = 'idle'; p.ack = 0;
    p.gender = look.gender; p.outfit = look.outfit;
    p.hairStyle = look.hairStyle; p.hairColor = look.hairColor;
    p.skinTone = look.skinTone; p.graha = look.graha;
    this.state.players.set(client.sessionId, p);
    console.log(`[+] ${p.name} (${client.sessionId}) masuk — total ${this.state.players.size}`);
  }

  onLeave(client) {
    const p = this.state.players.get(client.sessionId);
    this.intents.delete(client.sessionId);
    this.state.players.delete(client.sessionId);
    console.log(`[-] ${p ? p.name : client.sessionId} keluar — total ${this.state.players.size}`);
  }
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 2567;
  const httpServer = http.createServer();
  const gameServer = new Server({ transport: new WebSocketTransport({ server: httpServer }) });
  gameServer.define('world', WorldRoom);
  gameServer.listen(port).then(() => {
    console.log(`Colyseus world server (Tier 1 intent, ${M.TICK_HZ}Hz) mendengarkan di ws://localhost:${port}`);
  });
}

module.exports = { WorldRoom, Player, WorldState };

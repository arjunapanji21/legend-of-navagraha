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
//                    server dalam koordinat GRID isometric (town awal
//                    18,20; keluar portal field 3,20; keluar portal town
//                    32,18). Klaim map/posisi dari client
//                    diabaikan: map pemain adalah map room-nya, titik.
//   'intent'     : { seq, dx, dy, run } atau { seq, dir, anim }
//                  Posisi absolut x/y/map SENGAJA diabaikan (anti-teleport).
//                  Alias lama 'move' diterima dengan semantik intent yang sama.
//                  Intent bergerak kedaluwarsa (jadi idle) bila tidak
//                  diperbarui selama INTENT_TIMEOUT_MS (500 ms).
//   Portal       : client mengirim 'portal' {to} (alias lama 'changeMap'
//                  sama). Server memvalidasi posisi otoritatif pemain
//                  terhadap rect portal map ini (shared/portal.js: di dalam
//                  rect grid + margin 0.75 grid, tujuan cocok, cooldown
//                  1 dtk), lalu
//                  membalas 'portalOk' {to, entry:'portal', token} atau
//                  'portalError' {error}. Barulah client leave room asal +
//                  join room tujuan entry:'portal' dengan portalToken;
//                  token sekali pakai 15 dtk. Join entry 'portal' tanpa
//                  token sah mendarat di spawn awal map tujuan (client lama
//                  tetap bisa masuk, tidak bisa teleport ke titik portal).
//                  Selama menunggu pindah, intent gerak diabaikan server.
//   State        : { map, players } — map adalah map room ini.
//   State Player : x, y (koordinat GRID float isometric, x=gx y=gy; tile
//                  diamond 128x64, lihat shared/isometric.js), map (selalu
//                  = map room), name, dir (0:S 1:SE 2:E 3:NE
//                  4:N 5:NW 6:W 7:SW), anim (idle|walk|run), gender, outfit,
//                  hairStyle, hairColor, skinTone, graha (0..8), ack (seq intent
//                  terakhir yang sudah masuk ke posisi server — rekonsiliasi).
// Simulasi server 20 Hz per room map, walk 190 px LAYAR/dtk, run 285 px
// LAYAR/dtk (intent dx/dy vektor layar, dikonversi ke grid saat melangkah),
// diagonal dinormalisasi. Pemain di map lain tidak pernah dikirim ke client ini.
// Event script API v1 (dialog NPC berbasis data, phase1/shared/events.js):
//   'interact' {npcId} -> 'dialog' {npcId,name,title,nodeId,text,choices}
//   'dialogChoice' {npcId,nodeId,choiceIndex} -> 'dialog' | 'dialogClose'
//   'dialogClose' {} -> 'dialogClose'
//   gagal validasi -> 'dialogError' {error}
// State dialog per pemain disimpan server; map/jarak/node/pilihan divalidasi
// server (client tidak bisa melompat node atau bicara dari jauh/map lain).
// Selama dialog terbuka intent gerak diabaikan (karakter diam). v1 dialog
// saja: tidak ada perubahan emas/item.
// Chat global/party/guild lintas map BELUM ada (pekerjaan berikutnya, jalur
// terpisah dari room map).
// Persistence + battle server (Tahap 2): karakter persisten di store.js
// (token sesi, EXP/emas/posisi/formasi); encounter/battleAction/
// battleEndPhase/battleAuto/battleAbort di battle.js — hasil+EXP+drop
// ditentukan server, klaim client tidak dibaca. Lihat kedua berkas itu.
//
// MAP ISOMETRIC + COLLISION: map adalah sumber kebenaran tunggal di
// phase1/client/maps/<map>.json (orientation isometric, tile diamond
// 128x64, town 36x36 / field 40x40 grid, layer ground kindId + layer
// objects untuk prop/blocked/portal/spawn/encounter; dihasilkan
// phase1/tools/make-iso-maps.mjs). Server memuat file JSON yang SAMA
// dengan client (../client/maps/) dan memakai logika murni
// phase1/shared/collision.js + isometric.js — tidak ada data collision
// duplikat. Intent layar disimulasikan dengan stepWithCollision (konversi
// layar->grid, sliding per sumbu grid + substep anti-tunneling, radius
// pemain 0.2 grid), jadi pemain tidak bisa menembus rumah/air mancur/
// pohon/air/tepi map, dan prediksi client yang memakai logika sama akan
// cocok dengan server.
//
// Jalankan: npm install lalu node index.js (port 2567, atau PORT=xxxx)
const fs = require('fs');
const path = require('path');
const http = require('http');
const { Server, Room } = require('colyseus');
const { WebSocketTransport } = require('@colyseus/ws-transport');
const { schema, t } = require('@colyseus/schema');
const M = require('../shared/movement.js');
const C = require('../shared/collision.js');
const EV = require('../shared/events.js');
const PO = require('../shared/portal.js');
const crypto = require('crypto');
const { CharacterStore, publicCharacter, sanitizeFormation, levelOf, maxHpOf } = require('./store.js');
const ECON = require('../shared/economy.js');
const BATTLE = require('./battle.js');
const QUEST = require('../shared/quest.js');
// Persistence karakter (Tahap 2): berkas JSON atomik, lihat store.js.
// NAV_DATA_FILE menimpa lokasi (dipakai test agar tidak menyentuh data asli).
const store = new CharacterStore();
// Token portal sekali pakai, dibagi semua room map dalam proses ini:
// diterbitkan room asal sesudah validasi posisi, dikonsumsi saat join
// room tujuan dengan entry 'portal'.
const portalTokens = new Map();

// Muat map Tiled yang sama persis dengan yang dirender client. Gagal muat =
// gagal boot dengan pesan jelas, bukan server jalan tanpa collision.
const MAP_DATA = {};
for (const map of M.MAPS) {
  const file = path.join(__dirname, '..', 'client', 'maps', map + '.json');
  MAP_DATA[map] = C.parseMap(JSON.parse(fs.readFileSync(file, 'utf8')), map);
  if (MAP_DATA[map].width !== M.BOUNDS[map].w || MAP_DATA[map].height !== M.BOUNDS[map].h) {
    throw new Error('map ' + map + ': ukuran grid ' + MAP_DATA[map].width + 'x' + MAP_DATA[map].height +
      ' != BOUNDS movement ' + M.BOUNDS[map].w + 'x' + M.BOUNDS[map].h);
  }
}

const MAX_CLIENTS_PER_MAP = 100;
// Intent bergerak berlaku selama client terus memperbaruinya (client mengirim
// tiap ±50 ms saat bergerak). Bila tidak ada intent baru selama ini (tab
// disembunyikan, battle dibuka di client lama, koneksi tersendat), server
// menghentikan karakter — tanpa ini ia berjalan terus sampai menabrak tepi map.
const INTENT_TIMEOUT_MS = 500;

// Schema v5 (Colyseus 0.18): defineTypes() lama deprecated, diganti
// builder schema()/t.* — urutan field sama persis dengan definisi lama
// supaya indeks field di wire tidak berubah makna.
const Player = schema({
  x: t.number(),
  y: t.number(),
  map: t.string(),
  name: t.string(),
  dir: t.uint8(),
  anim: t.string(),
  gender: t.string(),
  outfit: t.string(),
  hairStyle: t.uint8(),
  hairColor: t.uint8(),
  skinTone: t.uint8(),
  graha: t.uint8(),
  ack: t.number(),
  exp: t.number(),
  gold: t.number(),
  level: t.uint16(),
}, 'Player');

const MapState = schema({
  map: t.string(),
  players: t.map(Player),
  initialize(map) { this.map = map; },
}, 'MapState');

// Satu kelas untuk semua map open world; map-nya ditentukan server saat
// define('town', MapRoom, { map: 'town' }), BUKAN dari klaim client.
class MapRoom extends Room {
  onCreate(options) {
    this.map = M.isValidMap(options && options.map) ? options.map : 'town';
    this.bounds = M.BOUNDS[this.map];
    this.mapData = MAP_DATA[this.map];
    this.state = new MapState(this.map); // 0.18: setState() deprecated
    this.maxClients = MAX_CLIENTS_PER_MAP;
    this.autoDispose = false; // room map hidup terus; identitasnya stabil
    this.patchRate = M.TICK_MS; // 0.18: setPatchRate() deprecated
    this.setMetadata({ map: this.map, kind: 'open-world' });
    this.intents = new Map(); // sessionId -> intent tersanitasi terakhir
    this.dialogs = new Map(); // sessionId -> {npcId,nodeId} dialog aktif (server)
    this.portalAt = new Map(); // sessionId -> waktu otorisasi portal terakhir
    this.portalPending = new Set(); // sessionId yang sudah diotorisasi pindah
    this.sessions = new Map(); // sessionId -> {char, newToken, battle, battleTimer, respawnTown, encounterAt}

    const onIntent = (client, data) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !data || typeof data !== 'object') return;
      // Dialog terbuka = karakter diam; intent gerak apa pun diabaikan
      // server (bukan hanya dibekukan client) sampai dialog ditutup.
      const sess0 = this.sessions.get(client.sessionId);
      if (this.dialogs.has(client.sessionId) || this.portalPending.has(client.sessionId) ||
          (sess0 && sess0.battle)) {
        const prev = this.intents.get(client.sessionId);
        this.intents.set(client.sessionId, {
          seq: prev ? prev.seq : p.ack, dx: 0, dy: 0, dir: p.dir,
          anim: 'idle', run: false, at: this.clock.currentTime,
        });
        return;
      }
      const intent = M.sanitizeIntent(data, p.dir);
      // Intent basi/duplikat tidak boleh menggerakkan ulang karakter.
      if (intent.seq > 0 && intent.seq <= p.ack) return;
      const prev = this.intents.get(client.sessionId);
      if (prev && intent.seq > 0 && intent.seq < prev.seq) return;
      intent.at = this.clock.currentTime;
      this.intents.set(client.sessionId, intent);
    };
    this.onMessage('intent', onIntent);
    this.onMessage('move', onIntent); // alias lama, semantik intent (bukan teleport)
    // --- Portal tervalidasi server (shared/portal.js) ---
    const onPortal = (client, data) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return client.send('portalError', { error: 'invalid-player' });
      if (this.dialogs.has(client.sessionId)) {
        return client.send('portalError', { error: 'in-dialog' });
      }
      const now = Date.now();
      PO.pruneTokens(portalTokens, now);
      const r = PO.validatePortal(p, this.mapData,
        data && typeof data === 'object' ? data.to : undefined,
        this.portalAt.get(client.sessionId) || 0, now);
      if (!r.ok) return client.send('portalError', { error: r.error });
      this.portalAt.set(client.sessionId, now);
      this.portalPending.add(client.sessionId);
      const token = PO.issueToken(portalTokens, r.to, now,
        () => crypto.randomBytes(18).toString('base64url'));
      client.send('portalOk', { to: r.to, entry: 'portal', token });
    };
    this.onMessage('portal', onPortal);
    this.onMessage('changeMap', onPortal); // alias lama, semantik sama

    // --- Event script API v1: dialog NPC + Quest Bab 1 (Tahap 3) ---
    // NPC Graha: dialog dari shared/quest.js menurut tahap quest karakter
    // TERSIMPAN. Client hanya mengirim indeks pilihan; aksi quest dipetakan
    // server dari daftar yang server sendiri buat untuk tahap saat ini,
    // lalu divalidasi tahap+NPC oleh quest.applyAction (anti lompat tahap/
    // double reward/ganti guru). NPC non-Graha tetap dialog data events.js.
    const dialogError = (client, error) => client.send('dialogError', { error });
    const sendQuest = (client) => {
      const sess = this.sessions.get(client.sessionId);
      if (sess) client.send('quest', QUEST.publicQuest(sess.char.quest));
    };
    const sendGrahaDialog = (client, npc) => {
      const sess = this.sessions.get(client.sessionId);
      const d = QUEST.dialogFor(npc.id, sess.char.quest);
      this.dialogs.set(client.sessionId, {
        npcId: npc.id, nodeId: 'quest', actions: d.choices.map((c) => c.action),
      });
      client.send('dialog', {
        npcId: npc.id, name: npc.name, title: npc.title, nodeId: 'quest',
        text: d.text, choices: d.choices.map((c) => c.label),
      });
    };
    this.onMessage('interact', (client, data) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || !data || typeof data !== 'object') return dialogError(client, 'invalid-player');
      const r = EV.startDialog(p, data.npcId); // validasi map+jarak bersama
      if (!r.ok) return dialogError(client, r.error);
      const npc = EV.getNpc(data.npcId);
      if (npc.graha) return sendGrahaDialog(client, npc);
      this.dialogs.set(client.sessionId, r.state);
      client.send('dialog', r.dialog);
    });
    this.onMessage('dialogChoice', (client, data) => {
      const p = this.state.players.get(client.sessionId);
      const sess = this.sessions.get(client.sessionId);
      if (!p || !sess || !data || typeof data !== 'object') return dialogError(client, 'invalid-player');
      const state = this.dialogs.get(client.sessionId);
      if (state && (state.nodeId === 'quest' || state.nodeId === 'quest-lore')) {
        if (data.npcId !== state.npcId) return dialogError(client, 'wrong-npc');
        if (data.nodeId !== state.nodeId) return dialogError(client, 'wrong-node');
        const npc = EV.getNpc(state.npcId);
        if (!npc || !EV.canInteract(p, npc)) return dialogError(client, 'too-far');
        const i = data.choiceIndex;
        if (!Number.isInteger(i) || i < 0 || i >= state.actions.length) {
          return dialogError(client, 'invalid-choice');
        }
        const action = state.actions[i];
        if (action === null) {
          this.dialogs.delete(client.sessionId);
          return client.send('dialogClose', { npcId: npc.id });
        }
        if (action.type === 'lore') {
          const g = QUEST.getGraha(npc.id);
          this.dialogs.set(client.sessionId, {
            npcId: npc.id, nodeId: 'quest-lore', actions: [{ type: 'back' }],
          });
          return client.send('dialog', {
            npcId: npc.id, name: npc.name, title: npc.title, nodeId: 'quest-lore',
            text: g.lore + ' Berkahku bila kau berguru padaku: ' + g.blessing.desc + '.',
            choices: ['Kembali.'],
          });
        }
        if (action.type === 'back') return sendGrahaDialog(client, npc);
        // Aksi quest hanya dari NPC yang tepat.
        const npcOk = (action.type === 'accept' || action.type === 'report')
          ? npc.id === 'surya'
          : action.type === 'meet-chandra' ? npc.id === 'chandra'
          : action.type === 'choose-guru' ? action.graha === npc.id
          : false;
        if (!npcOk) return dialogError(client, 'wrong-npc');
        const r = QUEST.applyAction(sess.char.quest, action);
        if (!r.ok) return dialogError(client, r.error);
        sess.char.quest = r.quest;
        if (r.rewards) {
          sess.char.exp += r.rewards.exp;
          sess.char.gold += r.rewards.gold;
          p.exp = sess.char.exp; p.gold = sess.char.gold; p.level = levelOf(sess.char.exp);
        }
        if (r.event === 'quest-guru') {
          const idx = QUEST.GRAHA.findIndex((g) => g.id === r.guru);
          sess.char.appearance.graha = idx;
          p.graha = idx;
        }
        store.save(sess.char);
        client.send('questEvent', {
          event: r.event, rewards: r.rewards || null,
          guru: r.guru || null, blessing: r.blessing || null,
          quest: QUEST.publicQuest(sess.char.quest),
        });
        return sendGrahaDialog(client, npc); // dialog tahap baru = umpan balik
      }
      const r = EV.chooseDialog(state, p, data.npcId, data.nodeId, data.choiceIndex);
      if (!r.ok) return dialogError(client, r.error);
      if (r.closed) {
        this.dialogs.delete(client.sessionId);
        client.send('dialogClose', { npcId: r.npcId });
      } else {
        this.dialogs.set(client.sessionId, r.state);
        client.send('dialog', r.dialog);
      }
    });
    // Klaim quest dari client diabaikan eksplisit (sama seperti klaim battle).
    this.onMessage('quest', () => {});
    this.onMessage('questAction', () => {});
    this.onMessage('dialogClose', (client) => {
      const state = this.dialogs.get(client.sessionId);
      this.dialogs.delete(client.sessionId);
      client.send('dialogClose', { npcId: state ? state.npcId : null });
    });


    // --- Persistence karakter (Tahap 2, store.js) ---
    const sendCharacter = (client) => {
      const sess = this.sessions.get(client.sessionId);
      if (!sess) return;
      client.send('character', publicCharacter(sess.char, sess.newToken || undefined));
      sess.newToken = null; // token mentah hanya dikirim sekali
    };
    // Client meminta sesudah handler-nya terdaftar (pesan saat onJoin bisa
    // tiba sebelum handler client siap dan hilang).
    this.onMessage('whoami', (client) => {
      sendCharacter(client);
      if (this.map === 'town') client.send('stallBoard', { stalls: store.publicStalls() });
    });
    this.onMessage('formation', (client, data) => {
      const sess = this.sessions.get(client.sessionId);
      if (!sess) return;
      sess.char.formation = sanitizeFormation(data && data.formation);
      store.save(sess.char);
      sendCharacter(client);
    });
    this.onMessage('rename', (client, data) => {
      const sess = this.sessions.get(client.sessionId);
      const p = this.state.players.get(client.sessionId);
      if (!sess || !p) return;
      const wanted = M.sanitizeName(data && data.name);
      if (store.nameTaken(wanted, sess.char.id)) {
        return client.send('renameError', { error: 'name-taken' });
      }
      sess.char.name = wanted;
      p.name = wanted;
      store.save(sess.char);
      sendCharacter(client);
    });


    // --- Ekonomi dasar (Tahap 4, shared/economy.js) ---
    // Semua transaksi divalidasi dari state karakter TERSIMPAN; harga
    // toko dari katalog server, klaim emas/item/harga client tidak dibaca.
    const econError = (client, error) => client.send('economyError', { error });
    const econState = (sess) => ECON.stateOf(sess.char, maxHpOf(sess.char));
    const sendEconomy = (client, sess, extra) => {
      const p = this.state.players.get(client.sessionId);
      if (p) p.gold = sess.char.gold;
      client.send('economy', {
        ...ECON.publicEconomy(econState(sess)), ...(extra || {}),
      });
    };
    const commitEconomy = (client, sess, state, extra) => {
      ECON.applyTo(sess.char, state);
      store.save(sess.char);
      sendEconomy(client, sess, extra);
    };
    const nearPedagang = (client) => {
      const p = this.state.players.get(client.sessionId);
      const npc = EV.getNpc('pedagang-lapak');
      return !!p && EV.canInteract(p, npc);
    };
    const onShop = (kind) => (client, data) => {
      const sess = this.sessions.get(client.sessionId);
      if (!sess) return econError(client, 'invalid-player');
      if (sess.battle) return econError(client, 'in-battle');
      if (!nearPedagang(client)) return econError(client, 'too-far');
      const state = econState(sess);
      const r = kind === 'buy'
        ? ECON.buyFromNpc(state, data && data.itemId, data && data.qty)
        : ECON.sellToNpc(state, data && data.itemId, data && data.qty);
      if (!r.ok) return econError(client, r.error);
      commitEconomy(client, sess, state, { event: kind === 'buy' ? 'shop-buy' : 'shop-sell', ...r });
    };
    this.onMessage('shopBuy', onShop('buy'));
    this.onMessage('shopSell', onShop('sell'));
    this.onMessage('useItem', (client, data) => {
      const sess = this.sessions.get(client.sessionId);
      if (!sess) return econError(client, 'invalid-player');
      if (sess.battle) return econError(client, 'in-battle');
      const state = econState(sess);
      const r = ECON.useItem(state, data && data.itemId);
      if (!r.ok) return econError(client, r.error);
      commitEconomy(client, sess, state, { event: 'use-item', ...r });
    });
    this.onMessage('equipItem', (client, data) => {
      const sess = this.sessions.get(client.sessionId);
      if (!sess) return econError(client, 'invalid-player');
      if (sess.battle) return econError(client, 'in-battle');
      const state = econState(sess);
      const r = ECON.equipItem(state, data && data.itemId);
      if (!r.ok) return econError(client, r.error);
      commitEconomy(client, sess, state, { event: 'equip', ...r });
    });
    this.onMessage('unequipItem', (client, data) => {
      const sess = this.sessions.get(client.sessionId);
      if (!sess) return econError(client, 'invalid-player');
      if (sess.battle) return econError(client, 'in-battle');
      const state = econState(sess);
      const r = ECON.unequipItem(state, data && data.slot);
      if (!r.ok) return econError(client, r.error);
      commitEconomy(client, sess, state, { event: 'unequip', ...r });
    });
    // --- Lapak pemain (town saja): papan listing + transaksi atomik ---
    const sendStallBoard = (client) =>
      client.send('stallBoard', { stalls: store.publicStalls() });
    const broadcastStallBoard = () => {
      if (this.map !== 'town') return;
      this.clients.forEach((c) => sendStallBoard(c));
    };
    this.onMessage('stallList', (client) => sendStallBoard(client));
    this.onMessage('stallCreate', (client, data) => {
      const sess = this.sessions.get(client.sessionId);
      if (!sess) return econError(client, 'invalid-player');
      if (this.map !== 'town') return econError(client, 'not-town');
      if (sess.battle) return econError(client, 'in-battle');
      const item = ECON.getItem(data && data.itemId);
      if (!item) return econError(client, 'unknown-item');
      const qty = data && data.qty, price = data && data.price;
      if (!Number.isInteger(qty) || qty < 1 || qty > ECON.MAX_QTY) return econError(client, 'invalid-qty');
      if (!Number.isInteger(price) || price < 1 || price > 1000000) return econError(client, 'invalid-price');
      if (store.stallsOf(sess.char.id).length >= 5) return econError(client, 'stall-limit');
      const state = econState(sess);
      if (ECON.qtyOf(state, item.id) < qty) return econError(client, 'not-enough-item');
      // Escrow: item keluar tas DULU, baru listing terbit — tidak ada
      // jendela di mana item bisa dipakai/dijual di tempat lain.
      ECON.removeItem(state, item.id, qty);
      ECON.applyTo(sess.char, state);
      store.save(sess.char);
      const stall = store.addStall({
        sellerId: sess.char.id, sellerName: sess.char.name,
        itemId: item.id, qty, price,
      });
      sendEconomy(client, sess, { event: 'stall-created', stallId: stall.id });
      broadcastStallBoard();
    });
    this.onMessage('stallBuy', (client, data) => {
      const sess = this.sessions.get(client.sessionId);
      if (!sess) return econError(client, 'invalid-player');
      if (this.map !== 'town') return econError(client, 'not-town');
      if (sess.battle) return econError(client, 'in-battle');
      const stall = store.stalls.get(data && data.stallId);
      if (!stall) return econError(client, 'stall-gone'); // sudah terbeli/dibatalkan
      if (stall.sellerId === sess.char.id) return econError(client, 'own-stall');
      const seller = store.characters.get(stall.sellerId);
      if (!seller) return econError(client, 'stall-gone');
      const buyer = econState(sess);
      if (buyer.gold < stall.price) return econError(client, 'not-enough-gold');
      if (ECON.qtyOf(buyer, stall.itemId) + stall.qty > ECON.MAX_STACK) {
        return econError(client, 'bag-full');
      }
      // Atomik: semua syarat lolos -> listing dihapus PERTAMA (pembeli
      // kedua sesudah ini melihat stall-gone), lalu emas+item berpindah
      // dalam tick yang sama dan disimpan sekali.
      store.stalls.delete(stall.id);
      buyer.gold -= stall.price;
      ECON.addItem(buyer, stall.itemId, stall.qty);
      ECON.applyTo(sess.char, buyer);
      seller.gold += stall.price;
      store.persist();
      sendEconomy(client, sess, {
        event: 'stall-bought', itemId: stall.itemId, qty: stall.qty, price: stall.price,
      });
      // Penjual online di room ini: perbarui emasnya langsung.
      this.clients.forEach((c) => {
        const s2 = this.sessions.get(c.sessionId);
        if (s2 && s2.char.id === seller.id) {
          sendEconomy(c, s2, { event: 'stall-sold', itemId: stall.itemId, qty: stall.qty, price: stall.price });
        }
      });
      broadcastStallBoard();
    });
    this.onMessage('stallCancel', (client, data) => {
      const sess = this.sessions.get(client.sessionId);
      if (!sess) return econError(client, 'invalid-player');
      const stall = store.stalls.get(data && data.stallId);
      if (!stall) return econError(client, 'stall-gone');
      if (stall.sellerId !== sess.char.id) return econError(client, 'not-own-stall');
      store.stalls.delete(stall.id);
      const state = econState(sess);
      ECON.addItem(state, stall.itemId, stall.qty);
      ECON.applyTo(sess.char, state);
      store.persist();
      sendEconomy(client, sess, { event: 'stall-cancelled', itemId: stall.itemId, qty: stall.qty });
      broadcastStallBoard();
    });
    // Klaim ekonomi dari client diabaikan eksplisit.
    this.onMessage('economy', () => {});
    this.onMessage('gold', () => {});
    this.onMessage('item', () => {});

    // --- Battle server-authoritative (Tahap 2, battle.js) ---
    const battleError = (client, error) => client.send('battleError', { error });
    const clearBattleTimer = (sess) => {
      if (sess && sess.battleTimer) { clearTimeout(sess.battleTimer); sess.battleTimer = null; }
    };
    // Selesaikan battle yang sudah ada pemenangnya: hadiah dari server,
    // disimpan ke karakter, dikirim sekali saja (rewarded flag).
    const finishBattleIfOver = (client, sess) => {
      const b = sess.battle;
      if (!b || !b.state.winner || b.rewarded) return false;
      b.rewarded = true;
      clearBattleTimer(sess);
      const rewards = BATTLE.rewardsFor(b.tier, b.foes, b.state.winner);
      // Progres quest Bab 1 hanya dari kemenangan battle server ini.
      let questCounted = false;
      if (b.state.winner === 'P') {
        const qr = QUEST.recordBattleWin(sess.char.quest);
        if (qr.counted) { sess.char.quest = qr.quest; questCounted = true; }
      }
      sess.char.exp += rewards.exp;
      sess.char.gold += rewards.gold;
      // Drop item (Tahap 4): tabel per tier, RNG kripto server, hanya
      // menang. HP persisten: menang = HP utama tersisa; kalah = pulih
      // penuh saat terbangun di Kota Awal.
      let drops = [];
      const econ = ECON.stateOf(sess.char, maxHpOf(sess.char));
      if (b.state.winner === 'P') {
        drops = ECON.rollDrops(b.tier, b.foes,
          () => crypto.randomInt(0, 1000000) / 1000000);
        ECON.grantDrops(econ, drops);
        const mh = BATTLE.mainHp(b);
        if (mh) econ.hp = Math.max(1, mh.hp);
      } else {
        econ.hp = econ.maxHp;
      }
      ECON.applyTo(sess.char, econ);
      const p = this.state.players.get(client.sessionId);
      if (p) { p.exp = sess.char.exp; p.gold = sess.char.gold; p.level = levelOf(sess.char.exp); }
      if (b.state.winner === 'E') {
        // Kalah = terbangun di Kota Awal; posisi tersimpan diarahkan ke
        // spawn town dan tidak ditimpa posisi field saat leave.
        const spawn = M.spawnForEntry('town', 'spawn');
        sess.char.map = 'town'; sess.char.x = spawn.x; sess.char.y = spawn.y; sess.char.dir = 0;
        sess.respawnTown = true;
      }
      store.save(sess.char);
      client.send('battleResult', {
        winner: b.state.winner, tier: b.tier, foes: b.foes,
        expGain: rewards.exp, goldGain: rewards.gold,
        exp: sess.char.exp, gold: sess.char.gold, level: levelOf(sess.char.exp),
        quest: QUEST.publicQuest(sess.char.quest), questCounted,
        drops, ...ECON.publicEconomy(ECON.stateOf(sess.char, maxHpOf(sess.char))),
      });
      sess.battle = null;
      return true;
    };
    const sendBattleState = (client, sess, groups) => {
      client.send('battleState', { state: BATTLE.snapshot(sess.battle), groups: groups || [] });
    };
    // Timer fase pemain di server: 35 dtk tanpa aksi -> fase dijalankan
    // auto oleh AI server, battle tidak bisa digantung selamanya.
    const armBattleTimer = (client, sess) => {
      clearBattleTimer(sess);
      sess.battleTimer = setTimeout(async () => {
        if (!sess.battle || sess.battle.state.winner) return;
        try {
          const groups = await BATTLE.endPlayerPhase(sess.battle, true);
          sendBattleState(client, sess, groups);
          if (!finishBattleIfOver(client, sess)) armBattleTimer(client, sess);
        } catch (e) { /* fase sudah berganti */ }
      }, 35000);
      if (sess.battleTimer.unref) sess.battleTimer.unref();
    };
    this.onMessage('encounter', async (client) => {
      const sess = this.sessions.get(client.sessionId);
      const p = this.state.players.get(client.sessionId);
      if (!sess || !p) return battleError(client, 'invalid-player');
      if (sess.battle) return battleError(client, 'already-in-battle');
      if (this.dialogs.has(client.sessionId)) return battleError(client, 'in-dialog');
      if (this.map !== 'field') return battleError(client, 'not-field');
      const now = Date.now();
      if (now - (sess.encounterAt || 0) < 1000) return battleError(client, 'cooldown');
      // Tier dari zona tempat posisi OTORITATIF pemain berada (margin
      // 1 grid untuk lag posisi client); klaim tier/seed client diabaikan.
      const zone = (this.mapData.encounters || []).find((z) =>
        p.x >= z.gx - 1 && p.x <= z.gx + z.w + 1 && p.y >= z.gy - 1 && p.y <= z.gy + z.h + 1);
      if (!zone) return battleError(client, 'no-encounter-zone');
      sess.encounterAt = now;
      const tier = zone.elite ? 'miniboss' : 'normal';
      const seed = crypto.randomInt(1, 0x7fffffff);
      const guru = QUEST.getGraha(QUEST.sanitizeQuest(sess.char.quest).guru);
      sess.battle = await BATTLE.startEncounter({
        charName: sess.char.name, formation: sess.char.formation, tier, seed,
        blessing: guru ? guru.blessing : null,
        equipBonus: ECON.equipBonus(sess.char.equip),
        hp: sess.char.hp,
      });
      client.send('battleStart', {
        tier, seed, formation: structuredClone(sess.char.formation),
        state: BATTLE.snapshot(sess.battle),
      });
      armBattleTimer(client, sess);
    });
    const onBattleMove = (kind) => async (client, data) => {
      const sess = this.sessions.get(client.sessionId);
      if (!sess || !sess.battle) return battleError(client, 'no-battle');
      try {
        const groups = kind === 'action'
          ? await BATTLE.applyPlayerAction(sess.battle, data || {})
          : await BATTLE.endPlayerPhase(sess.battle, kind === 'auto');
        sendBattleState(client, sess, groups);
        if (!finishBattleIfOver(client, sess)) armBattleTimer(client, sess);
      } catch (e) {
        battleError(client, e.code || 'illegal-move');
      }
    };
    this.onMessage('battleAction', onBattleMove('action'));
    this.onMessage('battleEndPhase', onBattleMove('end'));
    this.onMessage('battleAuto', onBattleMove('auto'));
    // Menyerah/keluar battle = kalah (EXP hiburan, bangun di town).
    // Tanpa ini pemain bisa menghindari kekalahan dengan menutup battle.
    this.onMessage('battleAbort', (client) => {
      const sess = this.sessions.get(client.sessionId);
      if (!sess || !sess.battle) return battleError(client, 'no-battle');
      sess.battle.state.winner = 'E';
      sendBattleState(client, sess, []);
      finishBattleIfOver(client, sess);
    });
    // Klaim hasil dari client diabaikan eksplisit (handler kosong):
    // tanpa handler, Colyseus memutus client pengirim pesan tak dikenal —
    // klaim curang cukup tidak berpengaruh, tidak perlu memutus koneksi.
    this.onMessage('battleResult', () => {});
    this.onMessage('battle-result', () => {});

    // Simulasi otoritatif server, 20 Hz, hanya pemain di map ini.
    this.setSimulationInterval((dtMs) => {
      const dt = Math.min(dtMs, 100) / 1000;
      const now = this.clock.currentTime;
      this.state.players.forEach((p, sessionId) => {
        let intent = this.intents.get(sessionId);
        if (!intent) return;
        if (intent.anim !== 'idle' && now - intent.at > INTENT_TIMEOUT_MS) {
          intent = { ...intent, dx: 0, dy: 0, anim: 'idle', run: false };
          this.intents.set(sessionId, intent);
        }
        const next = C.stepWithCollision(this.mapData, p, intent.dx, intent.dy,
          M.speedForAnim(intent.anim), dt);
        p.x = next.x;
        p.y = next.y;
        p.dir = intent.dir;
        p.anim = intent.anim;
        if (intent.seq > p.ack) p.ack = intent.seq;
      });
    }, M.TICK_MS);
    // Simpan posisi berkala (10 dtk) supaya crash server tidak mengembalikan
    // pemain jauh; simpan utama tetap saat leave/battle/formasi.
    this.clock.setInterval(() => {
      let dirty = false;
      this.state.players.forEach((p, sessionId) => {
        const sess = this.sessions.get(sessionId);
        if (!sess || sess.respawnTown) return;
        sess.char.map = this.map; sess.char.x = p.x; sess.char.y = p.y; sess.char.dir = p.dir;
        dirty = true;
      });
      if (dirty) store.persist();
    }, 10000);
    console.log(`[room] map '${this.map}' dibuat (${this.roomId}), maks ${this.maxClients} pemain`);
  }

  onJoin(client, options) {
    const look = M.sanitizeAppearance(options || {});
    let entry = M.sanitizeEntry(options || {});
    // Titik keluar portal hanya untuk pemegang token sah tujuan map ini.
    const portalOk = entry === 'portal' &&
      PO.consumeToken(portalTokens, options && options.portalToken, this.map, Date.now());
    if (entry === 'portal' && !portalOk) entry = 'spawn';
    const spawn = M.spawnForEntry(this.map, entry);

    // Karakter persisten: token sesi sah -> muat karakter lama (klaim
    // nama/EXP/posisi dari client diabaikan). Tanpa token -> karakter
    // baru dengan nama pilihan pemain + token baru diterbitkan sekali.
    let char = store.findByToken(options && options.token);
    let newToken = null;
    if (!char) {
      const created = store.create({
        name: M.sanitizeName(options && options.name),
        appearance: look,
        formation: options && options.formation,
        map: this.map, x: spawn.x, y: spawn.y, dir: M.arrivalDir(this.map, entry),
      });
      char = created.char;
      newToken = created.token;
    }
    // Posisi masuk: portal sah -> titik keluar portal; join ulang di map
    // yang sama dengan posisi tersimpan -> kembali ke posisi itu; selain
    // itu (karakter baru / respawn map lain) -> spawn map ini.
    let px, py, pdir;
    if (portalOk) {
      px = spawn.x; py = spawn.y; pdir = M.arrivalDir(this.map, 'portal');
    } else if (char.map === this.map && Number.isFinite(char.x) && Number.isFinite(char.y) &&
               !newToken) {
      px = char.x; py = char.y;
      pdir = Number.isInteger(char.dir) && char.dir >= 0 && char.dir <= 7 ? char.dir : 0;
    } else {
      px = spawn.x; py = spawn.y; pdir = M.arrivalDir(this.map, entry);
    }
    char.map = this.map; char.x = px; char.y = py; char.dir = pdir;
    // Penampilan tersimpan menang untuk karakter lama; client bisa
    // mengubahnya kelak lewat pesan khusus (belum ada di tahap ini).
    const finalLook = newToken ? look : M.sanitizeAppearance(char.appearance);
    char.appearance = { ...finalLook };
    store.save(char);

    const p = new Player();
    p.x = px; p.y = py; p.map = this.map;
    p.name = char.name;
    p.dir = pdir; p.anim = 'idle'; p.ack = 0;
    p.gender = finalLook.gender; p.outfit = finalLook.outfit;
    p.hairStyle = finalLook.hairStyle; p.hairColor = finalLook.hairColor;
    p.skinTone = finalLook.skinTone; p.graha = finalLook.graha;
    p.exp = char.exp; p.gold = char.gold; p.level = levelOf(char.exp);
    this.state.players.set(client.sessionId, p);
    this.sessions.set(client.sessionId, {
      char, newToken, battle: null, battleTimer: null,
      respawnTown: false, encounterAt: 0,
    });
    console.log(`[+] ${p.name} (${client.sessionId}) masuk ${this.map} via ${entry}` +
      `${newToken ? ' (karakter baru)' : ' (karakter dimuat)'} — total ${this.state.players.size}`);
  }

  onLeave(client, code) { // 0.18: argumen kedua = CloseCode (bukan boolean consented); tidak dipakai di sini
    const p = this.state.players.get(client.sessionId);
    const sess = this.sessions.get(client.sessionId);
    if (sess) {
      if (sess.battleTimer) clearTimeout(sess.battleTimer);
      // Keluar di tengah battle = menyerah: hadiah kalah + bangun di town,
      // sama seperti battleAbort, supaya disconnect tidak menghindari kalah.
      if (sess.battle && !sess.battle.rewarded) {
        const rewards = BATTLE.rewardsFor(sess.battle.tier, sess.battle.foes, 'E');
        sess.char.exp += rewards.exp;
        sess.char.hp = maxHpOf(sess.char);
        const spawn = M.spawnForEntry('town', 'spawn');
        sess.char.map = 'town'; sess.char.x = spawn.x; sess.char.y = spawn.y; sess.char.dir = 0;
        sess.respawnTown = true;
      }
      if (p && !sess.respawnTown) {
        sess.char.map = this.map; sess.char.x = p.x; sess.char.y = p.y; sess.char.dir = p.dir;
      }
      store.save(sess.char);
    }
    this.sessions.delete(client.sessionId);
    this.intents.delete(client.sessionId);
    this.dialogs.delete(client.sessionId);
    this.portalAt.delete(client.sessionId);
    this.portalPending.delete(client.sessionId);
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

module.exports = { MapRoom, Player, MapState, defineMapRooms, MAX_CLIENTS_PER_MAP, INTENT_TIMEOUT_MS, MAP_DATA, portalTokens, store };

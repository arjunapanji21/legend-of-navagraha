// Legend of Navagraha — Event script API v1: dialog NPC berbasis data.
// Definisi NPC/dialog adalah DATA (bukan kode per NPC): tambah NPC = tambah
// entri di NPCS. Logika murni bersama client + server + tes, tanpa
// Phaser/Colyseus. Di browser: window.NavEvents. Di Node: require().
//
// Protokol (server authoritative):
//   client -> 'interact'     { npcId }
//   client -> 'dialogChoice' { npcId, nodeId, choiceIndex }
//   client -> 'dialogClose'  {}
//   server -> 'dialog'       { npcId, name, nodeId, text, choices:[label] }
//   server -> 'dialogClose'  { npcId }
//   server -> 'dialogError'  { error }
// Server menyimpan state dialog per pemain { npcId, nodeId } dan memvalidasi
// map, jarak, node, dan pilihan. Client tidak bisa melompat node: pilihan
// hanya sah dari node yang sedang aktif di server.
//
// v1 dialog saja: TIDAK ada perubahan emas/item. Kolom `effects` pada pilihan
// disiapkan untuk fase berikutnya; isinya divalidasi terhadap daftar tipe
// yang dikenal (saat ini kosong = belum ada efek yang boleh dipakai), dan
// tidak pernah dikirim ke client.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NavEvents = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const INTERACT_RADIUS = 3; // satuan grid dari titik pemain ke titik NPC
  // Tipe efek yang dikenal server. v1: belum ada (dialog saja). Fase ekonomi
  // menambah tipe di sini + handler server; data dengan efek tak dikenal
  // ditolak saat validasi data, bukan diam-diam dijalankan.
  const KNOWN_EFFECT_TYPES = Object.freeze([]);

  // Posisi = titik grid (x = gx, y = gy), map isometric town 36x36.
  // Surya di timur air mancur plaza (18,17), dekat spawn awal (18,20).
  // Pedagang di depan lapak barat (stall berpusat 12.5,19.5).
  const NPCS = Object.freeze([
    {
      id: 'surya',
      name: 'Surya',
      title: 'Graha Matahari',
      map: 'town',
      x: 20.5,
      y: 17.5,
      tint: 0xffd76a,
      icon: '☀', color: '#ffd76a', gender: 'male', graha: true,
      start: 'sapa',
      nodes: {
        sapa: {
          text: 'Selamat datang di Kota Awal, Orang Luar. Aku Surya, salah satu dari sembilan Graha. Takdirmu tidak tertulis di bintang — itu sebabnya kau bisa memilih jalanmu sendiri.',
          choices: [
            { label: 'Apa yang harus kulakukan di sini?', next: 'tugas' },
            { label: 'Ceritakan tentang sembilan Graha.', next: 'graha' },
            { label: 'Sampai jumpa, Surya.', next: null },
          ],
        },
        tugas: {
          text: 'Kenali kota ini, bicara dengan penduduknya, lalu beranikan diri ke Padang Rumput di timur. Di sana koin monster berkeliaran — sentuh satu untuk bertarung dalam formasi 3×3.',
          choices: [
            { label: 'Bagaimana cara bertarung?', next: 'battle' },
            { label: 'Baik, aku akan berangkat.', next: null },
          ],
        },
        battle: {
          text: 'Satu karakter utama dan delapan mercenary dalam formasi 3×3. Baris depan melindungi baris belakang. Ingat: jika karakter utamamu gugur, seluruh party kalah.',
          choices: [
            { label: 'Kembali ke pertanyaan awal.', next: 'sapa' },
            { label: 'Mengerti. Terima kasih.', next: null },
          ],
        },
        graha: {
          text: 'Kami sembilan: Surya, Chandra, Mangala, Budha, Brihaspati, Shukra, Shani, Rahu, dan Ketu. Di akhir Bab 1 kau akan berguru pada salah satu dari kami dan menerima berkahnya.',
          choices: [
            { label: 'Apa yang harus kulakukan di sini?', next: 'tugas' },
            { label: 'Sampai jumpa, Surya.', next: null },
          ],
        },
      },
    },

    // Delapan Graha lain (Tahap 3): pemandu Bab 1 tersebar di plaza/kota,
    // tidak di jalur portal/spawn. Dialog quest-nya dari shared/quest.js;
    // nodes di sini lore cadangan bila quest tidak tersedia.
    ...[
      ['chandra', 'Chandra', 'Graha Bulan', 15.5, 17.5, 0xcfe3ff, '☾', '#cfe3ff', 'female'],
      ['mangala', 'Mangala', 'Graha Mars', 24, 14, 0xff7a5c, '♂', '#ff7a5c', 'male'],
      ['budha', 'Budha', 'Graha Merkurius', 12, 15, 0x7fe0c3, '☿', '#7fe0c3', 'male'],
      ['brihaspati', 'Brihaspati', 'Graha Jupiter', 18, 13.8, 0xffca7a, '♃', '#ffca7a', 'male'],
      ['shukra', 'Shukra', 'Graha Venus', 23, 24, 0xffb3d9, '♀', '#ffb3d9', 'female'],
      ['shani', 'Shani', 'Graha Saturnus', 13, 23.5, 0x9aa7ff, '♄', '#9aa7ff', 'male'],
      ['rahu', 'Rahu', 'Graha Gerhana', 27, 18, 0xc39aff, '☊', '#c39aff', 'male'],
      ['ketu', 'Ketu', 'Graha Ekor Gerhana', 9.5, 20.5, 0xa8e6a1, '☋', '#a8e6a1', 'female'],
    ].map(([id, name, title, x, y, tint, icon, color, gender]) => ({
      id, name, title, map: 'town', x, y, tint, icon, color, gender, graha: true,
      start: 'sapa',
      nodes: {
        sapa: {
          text: 'Aku ' + name + ', ' + title + '. Mulailah Bab 1 dari Surya di timur air mancur plaza.',
          choices: [{ label: 'Sampai jumpa, ' + name + '.', next: null }],
        },
      },
    })),
    {
      id: 'pedagang-lapak',
      name: 'Pedagang Lapak',
      title: 'Lapak Kota Awal',
      map: 'town',
      x: 14,
      y: 21,
      tint: 0xa9c9ff,
      start: 'sapa',
      nodes: {
        sapa: {
          text: 'Halo, petualang! Lapakku sudah buka: ramuan, material, dan perlengkapan. Aku juga membeli hasil buruanmu dari Padang Rumput — dan pemain lain bisa membuka lapak sendiri di kota ini.',
          choices: [
            { label: 'Apa saja yang dijual?', next: 'buka' },
            { label: 'Baik, kutunggu.', next: null },
          ],
        },
        buka: {
          text: 'Ramuan pemulih, pedang dan zirah sederhana. Klik aku untuk membuka toko. Material drop seperti Kulit Serigala dan Bijih Besi kubeli dengan harga tetap.',
          choices: [{ label: 'Sampai jumpa.', next: null }],
        },
      },
    },
  ]);

  const byId = new Map(NPCS.map((n) => [n.id, n]));
  const getNpc = (npcId) => (typeof npcId === 'string' ? byId.get(npcId) || null : null);
  const npcsForMap = (map) => NPCS.filter((n) => n.map === map);

  // Validasi data saat boot: node awal ada, semua `next` menunjuk node sah
  // atau null (tutup), label/teks tidak kosong, efek hanya tipe yang dikenal.
  function validateNpcData(npcs) {
    const errors = [];
    const seen = new Set();
    for (const npc of npcs || []) {
      if (!npc || typeof npc.id !== 'string' || !npc.id) { errors.push('npc tanpa id'); continue; }
      if (seen.has(npc.id)) errors.push(npc.id + ': id duplikat');
      seen.add(npc.id);
      if (!npc.nodes || !npc.nodes[npc.start]) errors.push(npc.id + ': node awal tidak ada');
      for (const [nodeId, node] of Object.entries(npc.nodes || {})) {
        if (!node || typeof node.text !== 'string' || !node.text) {
          errors.push(npc.id + '/' + nodeId + ': teks kosong');
        }
        for (const c of (node && node.choices) || []) {
          if (!c || typeof c.label !== 'string' || !c.label) {
            errors.push(npc.id + '/' + nodeId + ': label pilihan kosong');
          }
          if (c && c.next !== null && !(npc.nodes && npc.nodes[c.next])) {
            errors.push(npc.id + '/' + nodeId + ': next tidak sah: ' + c.next);
          }
          for (const e of (c && c.effects) || []) {
            if (!e || !KNOWN_EFFECT_TYPES.includes(e.type)) {
              errors.push(npc.id + '/' + nodeId + ': efek tidak dikenal: ' + (e && e.type));
            }
          }
        }
      }
    }
    return errors;
  }

  const dataErrors = validateNpcData(NPCS);
  if (dataErrors.length) throw new Error('data NPC tidak sah: ' + dataErrors.join('; '));

  const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

  // Pemain sah = punya map + posisi numerik (dari state server / posisi solo).
  function checkReach(player, npc) {
    if (!player || typeof player.map !== 'string' || !isNum(player.x) || !isNum(player.y)) {
      return 'invalid-player';
    }
    if (player.map !== npc.map) return 'wrong-map';
    if (Math.hypot(player.x - npc.x, player.y - npc.y) > INTERACT_RADIUS) return 'too-far';
    return null;
  }
  const canInteract = (player, npc) => !!npc && checkReach(player, npc) === null;

  // Payload yang boleh dilihat client: tanpa `next`/`effects` (itu urusan server).
  function dialogPayload(npc, nodeId) {
    const node = npc.nodes[nodeId];
    return {
      npcId: npc.id,
      name: npc.name,
      title: npc.title || '',
      nodeId,
      text: node.text,
      choices: (node.choices || []).map((c) => c.label),
    };
  }

  // Mulai dialog. Mengembalikan { ok, state, dialog } atau { ok:false, error }.
  function startDialog(player, npcId) {
    const npc = getNpc(npcId);
    if (!npc) return { ok: false, error: 'unknown-npc' };
    const err = checkReach(player, npc);
    if (err) return { ok: false, error: err };
    const state = { npcId: npc.id, nodeId: npc.start };
    return { ok: true, state, dialog: dialogPayload(npc, state.nodeId) };
  }

  // Pilih opsi dari node aktif. State server adalah sumber kebenaran: npcId
  // dan nodeId dari client harus cocok dengan state, indeks harus sah, dan
  // pemain harus masih dalam jangkauan. next=null -> dialog selesai.
  function chooseDialog(state, player, npcId, nodeId, choiceIndex) {
    if (!state || typeof state !== 'object') return { ok: false, error: 'no-dialog' };
    if (npcId !== state.npcId) return { ok: false, error: 'wrong-npc' };
    if (nodeId !== state.nodeId) return { ok: false, error: 'wrong-node' };
    const npc = getNpc(state.npcId);
    if (!npc || !npc.nodes[state.nodeId]) return { ok: false, error: 'unknown-npc' };
    const err = checkReach(player, npc);
    if (err) return { ok: false, error: err };
    const choices = npc.nodes[state.nodeId].choices || [];
    if (!Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex >= choices.length) {
      return { ok: false, error: 'invalid-choice' };
    }
    const next = choices[choiceIndex].next;
    if (next === null) return { ok: true, state: null, dialog: null, closed: true, npcId: npc.id };
    const nextState = { npcId: npc.id, nodeId: next };
    return { ok: true, state: nextState, dialog: dialogPayload(npc, next) };
  }

  return {
    INTERACT_RADIUS, KNOWN_EFFECT_TYPES, NPCS,
    getNpc, npcsForMap, validateNpcData, canInteract,
    dialogPayload, startDialog, chooseDialog,
  };
});

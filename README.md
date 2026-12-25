# Legend of Navagraha

Game browser yang sedang dibangun: **adventure turn-based MMORPG** dengan

- **Grafis** pixel art hi-bit HD, karakter mannequin semi-chibi ±3,5 kepala,
  dunia **isometric 2.5D** (tile diamond 128×64) dirender Canvas 2D —
  bukan Phaser, bukan lagi ilustrasi cat air HD-2D,
- **Battle** formasi 3×3 ala *Atlantica Online* — 1 karakter utama + 8 mercenary
  (tetap, tidak berubah oleh migrasi isometric),
- **Dunia** *Town & Field* ala *Ragnarok Classic* — trade antar player, lapak (stall)
  persisten, boss field (MVP) bertimer, dan dungeon dengan rare drop,
- **Ekonomi player-driven** — seluruh item dapat diperjualbelikan antar player.

Judul *Navagraha* merujuk sembilan Graha (benda langit/dewa) dalam cerita utama:
sembilan Graha adalah NPC pemandu cerita; karakter pemain adalah **Orang Luar**
yang takdirnya tidak tertulis di bintang, dan di akhir Bab 1 ia berguru ke satu
Graha untuk menerima berkahnya sebagai identitas build. Dokumen desain, cerita,
dan referensi lengkap: [REFERENSI-GAME.md](REFERENSI-GAME.md)

## Prototipe Fase 0 — Battle

`prototype/` berisi battle lokal yang sudah bisa dimainkan:

- `battle-engine.mjs` — mesin battle murni (state + move → state): formasi 3×3,
  aturan baris, pola serangan single/row/column/cross/splash, AP & inisiatif
  (maks. 5 aktor per fase), guard, heal, aturan main mati = party musnah, dan
  **formasi musuh acak bertingkat** — normal 2–5 monster, miniboss 5–9, bos tepat 9.
- `test-battle.mjs` — 22 uji otomatis untuk semua aturan di atas.
  Jalankan: `node test-battle.mjs`
- `battle-ui.html` + `build-demo.mjs` — UI battle bergaya kertas-perunggu:
  panel aksi kanan atas, panel info target, timer fase **global** 30 detik,
  unit siap bertindak terpilih otomatis, fase berakhir otomatis 3 detik bila
  tidak ada unit yang bisa bertindak, SFX + BGM prosedural WebAudio.
  Rakit demo mandiri dengan `node build-demo.mjs` lalu buka `index.html`
  (tambah `?auto=1` untuk menonton battle AI vs AI sampai selesai).
- `assets/` — atlas hero battle `hero-frames-atlas-v6.webp` (watercolor lama,
  dikembalikan dari Mac pada merge 2026-12-25; arah visual battle masih
  menunggu keputusan — klien saat ini menunjuk atlas v8 yang belum ada).

## Fase 1 — Town & Field

`phase1/` berisi dunia yang bisa dijelajahi dan terhubung ke battle Fase 0:

- `client/` — klien **Canvas 2D isometric 2.5D** (Phaser sudah dilepas dari
  world): Kota Awal (town 36×36 grid) + Padang Rumput (field 40×40 grid),
  tile diamond 128×64, gerak 8 arah WASD/panah/sentuh dengan sheet mannequin
  semi-chibi 3,5 kepala idle/walk 8D, depth gx+gy, occlusion reveal,
  siang-malam + hujan/fog, dan portal gerbang kota ↔ field tervalidasi
  server. **Lingkungan tersusun dari lantai + props**: rumah, lapak, air
  mancur, pohon, dan benda lain adalah objek terpisah dengan collider
  footprint diamond di pangkalnya — pemain hanya berjalan di lantai.
  Encounter kini berasal dari **monster koin yang berkeliaran** di field
  (termasuk satu koin elite ★ = miniboss): sentuh koinnya untuk masuk battle.
  EXP kemenangan berskala menurut jumlah musuh dan tingkatannya; EXP & level
  tersimpan lokal. HUD bergaya desain UI proyek: pelat pemain, minimap
  lingkaran, dan **panel Formasi & Karakter** (tombol F) — susunan formasi
  bisa ditukar, tersimpan, dan dipakai battle berikutnya.
  Sajikan root repo ini dengan server statis apa pun, lalu buka
  `phase1/client/index.html`.
- `server/` — server Colyseus (Node.js): room `world` menyinkronkan posisi &
  peta setiap pemain ke semua klien (pemain lain tampak berjalan di dunia).
  Jalankan: `cd phase1/server && npm install && node index.js` (port 2567),
  uji: `node test-sync.mjs`. Tanpa server, klien otomatis bermain solo.
- `build-world.mjs` — rakit satu berkas HTML mandiri
  (`world-fase1-standalone.html`, semua aset tersisip) untuk dibuka langsung.

## Desain UI

`ui-design/ui.html` — sumber desain antarmuka (7 layar: Judul, HUD Dunia,
Battle, Formasi & Karakter, Tas, Lapak, Dialog & Quest) yang menjadi acuan
implementasi HUD dunia dan battle di atas.

## Status (2026-12-25)

P0 tahap 1 — merge Mac→VM **selesai**: file Mac-only (arsip legacy-verify,
atlas hero v6, tools props/pixel, skill `.claude/`) sudah masuk repo ini,
file VM yang lebih baru tidak ditimpa; belum di-commit, menunggu konfirmasi
Arjuna. Arah sekarang: isometric 2.5D Canvas 2D, semi-chibi 3,5 kepala
(chibi ±2,7 kepala ditolak dan dibersihkan 2026-12-25), battle 3×3 tetap.
P0 berikutnya: buktikan boot server Colyseus + multiplayer nyata,
akun/persistence server, validasi hasil battle di server. Detail:
[DESIGN.md](DESIGN.md) §8 dan [HANDOVER.md](HANDOVER.md).

## Roadmap

1. **Fase 0** — Prototipe battle lokal *(selesai: mesin + UI + uji)*.
2. **Fase 1** — Dunia online minimal: satu town + satu field isometric
   (Canvas 2D + Colyseus) *(klien + integrasi battle selesai; boot server
   dan multiplayer nyata belum teruji)*.
3. **Bab 1 / Fase 2** — Konten cerita Bab 1 (quest pembuka + pilihan guru Graha) dan ekonomi: trade langsung, lapak persisten, mail, crafting dasar.
4. **Fase 3** — Satu dungeon multi-lantai + satu boss field (MVP) dengan rare drop.
5. **Fase 4** — Party multi-grup, guild, dan fitur sosial lanjutan.

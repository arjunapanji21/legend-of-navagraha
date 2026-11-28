# Adventure Turn-Based MMORPG

Game browser WebGL yang sedang dibangun: **adventure turn-based MMORPG** dengan

- **Grafis** ilustrasi cat air gaya *Suikoden Star Leap* (HD-2D),
- **Battle** formasi 3×3 ala *Atlantica Online* — 1 karakter utama + 8 mercenary,
- **Dunia** *Town & Field* ala *Ragnarok Classic* — trade antar player, lapak (stall)
  persisten, boss field (MVP) bertimer, dan dungeon dengan rare drop,
- **Ekonomi player-driven** — seluruh item dapat diperjualbelikan antar player.

Dokumen desain & referensi lengkap: [REFERENSI-GAME.md](REFERENSI-GAME.md)

## Prototipe Fase 0 — Battle

`prototype/` berisi prototipe battle lokal yang sudah bisa dimainkan:

- `battle-engine.mjs` — mesin battle murni (state + move → state): formasi 3×3,
  aturan baris, pola serangan single/row/column/cross/splash, AP & inisiatif
  (maks. 5 aktor per fase), guard, heal, dan aturan main mati = party musnah.
- `test-battle.mjs` — 22 uji otomatis untuk semua aturan di atas.
  Jalankan: `node test-battle.mjs`
- `battle-ui.html` + `build-demo.mjs` — UI battle; rakit demo mandiri dengan
  `node build-demo.mjs` lalu buka `index.html` (tambah `?auto=1` untuk
  menonton battle AI vs AI sampai selesai).
- `assets/` — atlas karakter utama (hero) hasil pipeline ilustrasi proyek ini.

## Fase 1 — Town & Field

`phase1/` berisi dunia yang bisa dijelajahi dan terhubung ke battle Fase 0:

- `client/` — klien Phaser 3 (WebGL): Kota Awal (town) + Padang Rumput (field)
  dengan gerak WASD/panah/sentuh, kamera mengikuti pemain, collider bangunan &
  pohon, portal gerbang kota ↔ field, dan encounter acak di rumput tinggi yang
  membuka battle Fase 0 sebagai overlay. Menang: +40 EXP; kalah: party musnah
  dan terbangun kembali di kota (+10 EXP). EXP & level tersimpan lokal.
  Sajikan root repo ini dengan server statis apa pun, lalu buka
  `phase1/client/index.html`.
- `server/` — server Colyseus (Node.js): room `world` menyinkronkan posisi &
  peta setiap pemain ke semua klien (pemain lain tampak berjalan di dunia).
  Jalankan: `cd phase1/server && npm install && node index.js` (port 2567),
  uji: `node test-sync.mjs`. Tanpa server, klien otomatis bermain solo.
- `build-world.mjs` — rakit satu berkas HTML mandiri
  (`world-fase1-standalone.html`, semua aset tersisip) untuk dibuka langsung.
- `verify-world.mjs` — verifikasi headless end-to-end: muat dunia → berjalan →
  portal → encounter → auto-battle → EXP bertambah → kembali ke dunia →
  tampilan portrait HP.

## Roadmap

1. **Fase 0** — Prototipe battle lokal *(selesai: mesin + UI + uji)*.
2. **Fase 1** — Dunia online minimal: satu town + satu field (Phaser + Colyseus) *(selesai: klien + server sinkronisasi posisi + integrasi battle)*.
3. **Fase 2** — Ekonomi: trade langsung, lapak persisten, mail, crafting dasar.
4. **Fase 3** — Satu dungeon multi-lantai + satu boss field (MVP) dengan rare drop.
5. **Fase 4** — Party multi-grup, guild, dan fitur sosial lanjutan.

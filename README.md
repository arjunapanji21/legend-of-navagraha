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

## Roadmap

1. **Fase 0** — Prototipe battle lokal *(selesai: mesin + UI + uji)*.
2. **Fase 1** — Dunia online minimal: satu town + satu field (Phaser + Colyseus).
3. **Fase 2** — Ekonomi: trade langsung, lapak persisten, mail, crafting dasar.
4. **Fase 3** — Satu dungeon multi-lantai + satu boss field (MVP) dengan rare drop.
5. **Fase 4** — Party multi-grup, guild, dan fitur sosial lanjutan.

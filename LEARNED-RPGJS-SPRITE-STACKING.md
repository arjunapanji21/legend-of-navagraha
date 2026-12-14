# Legend of Navagraha — Learned: RPG-JS + sprite-stacking
**Dip pelajari 2026-12-14 atas permintaan Arjuna. Belum ada kode repo Navagraha yang diubah.**

Konteks Navagraha saat ini: browser WebGL turn-based MMORPG, battle formasi 3×3 (Fase 0 selesai, sistem battle sudah bagus — dijaga), Town & Field Phaser + Colyseus (Fase 1 selesai), art style baru hi-bit pixel art semi-chibi 3,5 kepala, kamera 45° top-down 3/4, sheet 4×2 8 arah, paper-doll mannequin. Aset lama sudah dihapus (head cb1c430). Walk/run masih menunggu sheet contoh dari Arjuna.

---

## 1. RSamaium/RPG-JS — v5
- URL: https://github.com/RSamaium/RPG-JS.git
- Branch default `v5`, head `467cbb3`, 2.204 commit, 1.739 stars, MIT, TypeScript.
- Klaim inti: **satu codebase untuk RPG single-player dan MMORPG** — pindah mode adalah pilihan runtime (`provideRpg` vs `provideMmorpg`), bukan rewrite. Server authoritative sejak hari pertama, tiap map jadi room tersinkron, client memprediksi gerakan.
- Sudah ada: maps, events, dialog, inventory, skills, combat, save/load, GUI, multiplayer sync — "you write the game, not the engine".
- Gameplay ditulis seperti script event, contoh Merchant: `onInit()` pasang graphic, `async onAction(player)` → `await player.showChoices(...)`, `await player.showText(...)`, ubah `player.gold`, `player.addItem(...)`.
- Tiga battle mode, masing-masing package sendiri, server yang pegang aturan, semua di atas `@rpgjs/battle-kit`:
  - `@rpgjs/action-battle` — real-time di map, AI, combo, dash, projectile
  - `@rpgjs/turn-battle` — battle scene di atas map, solo/co-op/PvP, `await startTurnBattle(player, "goblins")`
  - `@rpgjs/tactical-rpg` — unit di grid di map, fase, objektif
- Package (monorepo): account, action-battle, battle-kit, calendar, chat, client, common, map-builder, physic, render-map2d, script, server, studio, tactical-rpg, testing, tiledmap, turn-battle, ui-css, vite, vue.
- World: Tiled + RPGJS Studio (map builder visual di browser), weather, lighting, day/night, world map, event bersama/per-player.
- Interface: title, dialog, menu, shop, HUD, character select siap pakai, tema, mobile controls, gamepad, Vue overlay. i18n satu katalog untuk server+client. Deploy Node atau Cloudflare Workers.
- Skill AI: `npx skills add https://github.com/RSamaium/RPG-JS#v5` — repo punya folder `skills/`.

### Yang berguna untuk Navagraha (ambil polanya, bukan ganti engine)
1. **Event script API** — pola Merchant di atas sangat cocok untuk NPC Graha, merchant, lapak, quest Bab 1. Di Phaser/Colyseus kita, buat lapisan event server-side dengan `onInit/onAction`, `showText/showChoices` yang di-await — jauh lebih rapi daripada logika dialog tersebar di client.
2. **Standalone = MMORPG, satu model server** — Fase 1 kita sudah solo fallback tanpa server; formalkan: logika dunia/battle selalu jalan di model server (Colyseus room), client hanya render + prediksi. Solo mode = server lokal di browser, bukan jalur kode terpisah.
3. **Map = room + client prediction/reconciliation** — sudah searah dengan Colyseus kita; RPG-JS membuktikan pola ini cukup untuk MMORPG browser. Yang perlu ditambah di kita: prediksi gerakan pemain sendiri + rekonsiliasi, supaya town terasa instan.
4. **Tiled sebagai sumber map** — daripada peta lukisan sekali jadi, tilemap Tiled bisa diedit, collision layer jelas, props terpisah. Ini selaras dengan rencana tileset pixel baru.
5. **Character select + GUI siap tema** — Character Creation Preview Space kita bisa jadi acuan layar character select di game, dengan pola layar prebuilt RPG-JS sebagai pembanding layout, bukan dicopy mentah.
6. **Weather / lighting / day-night** — nyambung dengan referensi Witchbrook (hujan di Mossport): hujan, cahaya jendela malam, siklus hari adalah fitur dunia, bukan dekorasi tempelan.
7. **Battle-kit separation** — pisahkan aturan battle (mesin murni kita yang sudah bagus) dari presentasi battle scene. Itu sudah kita lakukan di Fase 0; jaga batas itu saat integrasi Fase 2.

### Yang TIDAK disarankan
- **Migrasi total ke RPG-JS.** Battle kita khas: formasi 3×3 9v9, row protection, main mati = party musnah, AP/inisiatif maks 5 aktor per fase. Turn-battle/tactical RPG-JS adalah model lain — migrasi berarti membuang battle engine yang Arjuna bilang sudah bagus, plus Phaser/Colyseus Fase 1. Risiko besar, manfaat tidak sebanding.
- Mengambil Vue GUI / Studio-nya mentah-mentah — UI kita harus pixel-UI senada hero, bukan tema generik.
- Menginstal skill RPG-JS sekarang tanpa keputusan migrasi — skill itu mengajari framework-nya, bukan pola umumnya.

### Usulan uji kecil (kalau Arjuna mau)
Buat prototype RPG-JS terpisah di folder sendiri (starter v5, 30 detik) hanya untuk merasakan event API + Tiled + character select, lalu bandingkan dengan Navagraha. Repo Navagraha tidak disentuh. Keputusan adopsi pola diambil dari bukti prototype, bukan dari README.

---

## 2. danielwh2/sprite-stacking
- URL: https://github.com/danielwh2/sprite-stacking.git
- Branch `main`, head `4293ace`, 39 commit, 2.346 stars, MIT, dibuat 2026-11-20.
- Ini **agent skill**, bukan engine: mengubah empat view pixel art jadi sprite fake-3D yang bisa diputar. Instal: `npx skills add danielwh2/sprite-stacking`, atau copy `skills/sprite-stacking` ke folder skills agent. Isi skill: `SKILL.md`, `references/`, `scripts/`.
- Cara kerja:
  1. **Views:** top, side, front, back — orthographic, satu baris.
  2. **Carve:** voxel hanya bertahan kalau keempat view menutupinya (intersection).
  3. **Slices:** volume dipotong jadi strip layer datar, dari tanah dulu.
  4. **Render:** tiap layer dirotasi, di-squash untuk pitch, diangkat 1 px.
- Slicer CLI: `python3 skills/sprite-stacking/scripts/views_to_slices.py views.png slices.png --slices 36 --preview check.png --html viewer.html`
  - `--slices 15-20` chunky, `32-48` detail; `--round` untuk menara/balon/pot agar bulat bukan kotak; `--colours N` palet bersama; `--normals` normal-map strip; `--emissive` mask cahaya (lampu, jendela, neon).
- Viewer HTML standalone: turntable, scene diorama (props prosedural, Y-sorting terpadu, drop PNG), slice scan, exploded view, play mode drive WASD.
- Lighting & weather di viewer: time of day (day→sunset→night, emissive glow), matahari bisa digeser dengan bayangan 3D terproyeksi, **rain** (streak pixel, ripple tanah, refleksi basah) dan **snow** (salju menumpuk di voxel menghadap atas via normal Z).
- Export: **16-direction baked PNG sprite sheet**. Performa rasterizer software ~0,2–1,5 ms/frame di Chrome dengan cache per sudut/cahaya.
- Syarat: Python 3 + Pillow + NumPy. Prior art diakui: sprite stacking teknik indie lama, skill ini menambah four-view carving + workflow agent.

### Yang berguna untuk Navagraha
1. **Props dunia fake-3D yang senada pixel art** — rumah, lapak, air mancur, pohon, pilar, batu, peti: semua props Fase 1 yang kemarin dihapus bisa dibuat ulang sebagai sprite-stacked, bisa diputar, Y-sorting benar, bayangan konsisten. Ini jawaban langsung untuk "art style dunia harus disesuaikan dengan karakter" tanpa menggambar 8 arah manual untuk tiap prop.
2. **Export 16 arah** — bake prop jadi sheet arah, lalu Phaser tinggal pakai sprite biasa. Tidak perlu rasterizer live di game; cukup pipeline aset.
3. **Emissive + normals** — jendela rumah menyala malam hari, lampu lapak, kristal Graha bercahaya; normal strip memungkinkan lighting day/night dan hujan Witchbrook-style.
4. **Rain di viewer** — referensi teknis untuk cuaca hujan Mossport: streak, ripple, refleksi basah di tanah plaza.
5. **Round carving** untuk pohon, pot, menara kuil Graha — siluet tidak kotak.

### Batasan penting
- **Karakter JANGAN di-sprite-stack.** Hero kita paper-doll 8 arah semi-chibi dengan rambut/baju/senjata modular dan palette-swap. Sprite stacking akan menghancurkan modularitas itu. Stacking untuk props/bangunan, bukan orang.
- **Sheet kita sekarang tidak bisa langsung di-carve.** Carving butuh top/side/front/back orthographic satu baris; sheet hero kita 45° turnaround 4×2. Untuk prop, harus generate 4-view sheet baru per prop dengan palet dan outline yang sama dengan hero (burgundy-brown, 3-stop).
- Kualitas hasil tergantung konsistensi 4 view — kalau top view tidak cocok dengan side view, voxel hasil carve akan bolong/kotak. Perlu QC visual per prop, sama seperti sheet karakter.
- Script Python dari repo luar belum diinstal/dijalankan di sini — instal skill adalah langkah terpisah yang butuh persetujuan Arjuna.

### Usulan uji kecil
Satu prop dulu sebagai bukti: pohon atau rumah kecil town. Generate 4-view sheet pixel dengan palet hero, carve jadi slices, render turntable + export 16 arah, lalu taruh di samping hero di Character Creation Preview / contoh tileset. Kalau siluet dan paletnya nyatu, baru batch props town/field.

---

## 3. Kesimpulan untuk Navagraha
- **RPG-JS:** pelajari arsitektur dan event API-nya, jangan migrasi engine. Battle 3×3 dan Phaser/Colyseus kita tetap.
- **Sprite-stacking:** kandidat kuat untuk props dunia pixel baru, dengan syarat 4-view sheet dibuat khusus dan karakter tetap paper-doll.
- Keduanya nyambung ke referensi Witchbrook: dunia pixel yang hidup — hujan, cahaya malam, town yang terasa 3D — tanpa meninggalkan gaya karakter Arjuna.
- Walk/run tetap pause menunggu sheet contoh Arjuna; dua repo ini tidak mengubah keputusan itu.

## Langkah berikut yang menunggu pilihan Arjuna
A. Instal skill sprite-stacking + buat 1 prop contoh (pohon/rumah) sebagai bukti.
B. Prototype RPG-JS terpisah untuk banding event/Tiled/character-select.
C. Ambil pola RPG-JS saja (event script, map room, prediksi) ke Phaser/Colyseus kita.
D. Simpan sebagai referensi saja dulu, lanjut sheet walk/run.

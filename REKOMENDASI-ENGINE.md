# Legend of Navagraha — Rekomendasi peningkatan engine dari RPG-JS + sprite-stacking
**Analisa 2026-12-14. Rekomendasi saja — belum ada kode yang diubah. Keputusan Arjuna sebelumnya: kedua repo disimpan sebagai referensi; dokumen ini adalah tindak lanjut analisanya.**

## Keadaan engine kita sekarang (terverifikasi dari repo, head cb1c430)
- **Battle Fase 0:** `prototype/battle-engine.mjs` mesin murni state+move→state, formasi 3×3, row protection, pola single/row/column/cross/splash, AP/inisiatif maks 5 aktor, main mati = party musnah, 22 uji otomatis. **Ini sudah bagus — jangan diganti.**
- **Dunia Fase 1:** Phaser 3 client, gerak **4 arah** WASD/panah/sentuh, kamera zoom 1,5×, portal town↔field, lantai + props dengan collider di pangkal dan depth 2.5D, monster koin berkeliaran, EXP/level tersimpan **lokal**, panel Formasi & Karakter.
- **Server Fase 1:** Colyseus satu room `world` untuk town+field sekaligus, schema Player hanya `x, y, map, name`, pesan `move` menerima posisi absolut x/y lalu dijepit ke batas peta, maks 64 client. Belum ada: validasi kecepatan, arah/animasi, penampilan karakter, collision server, event NPC, inventory, ekonomi server.
- **Karakter baru:** pixel art 8 arah, paper-doll mannequin, palette-swap 3-stop, FBO baking (skill webgl-character-generator). Walk/run menunggu sheet contoh Arjuna.

Celah terbesar engine kita bukan battle — tapi **sinkronisasi dunia, event/konten, dan pipeline aset dunia**. Di situlah dua repo itu relevan.

---

## Tier 1 — Terapkan duluan (dampak besar, risiko kecil, cocok dengan kode sekarang)

### 1. Movement intent + client prediction (dari RPG-JS)
**Masalah sekarang:** client kirim x/y absolut, server hanya clamp. Artinya teleport cheat trivial, gerakan remote player patah-patah, dan tidak ada arah/animasi yang disinkronkan.
**Rekomendasi:** client kirim intent (arah 8 arah + jalan/lari + nomor urut), server yang menggerakkan posisi per tick dengan kecepatan maksimum, client memprediksi gerakan sendiri lalu rekonsiliasi dengan posisi server. Remote player diinterpolasi antar update.
**Kenapa RPG-JS:** model mereka server-authoritative dengan client prediction persis untuk ini, terbukti untuk MMORPG browser.
**Sentuhan kode:** `phase1/server/index.js` (schema + handler move), client Phaser movement. Battle tidak disentuh.

### 2. Schema Player: arah, animasi, penampilan (gabungan RPG-JS character select + paper-doll kita)
Tambahkan ke schema: `dir` 0–7, `anim` idle/walk/run, dan loadout penampilan sebagai ID kecil — gender, gaya rambut, indeks warna rambut, tone kulit, ID outfit, afiliasi Graha.
Client lain membake tekstur paper-doll lokal dari ID itu (FBO baking yang sudah kita punya), bukan menerima gambar. Bandwidth kecil, identitas MMORPG langsung terasa: pemain lain terlihat seperti karakter yang mereka buat di Character Creation.
Sekalian naikkan gerak client dari 4 arah ke **8 arah** agar cocok dengan sheet karakter baru.

### 3. Room per map (dari RPG-JS map rooms)
**Sekarang:** satu room `world`, town dan field dicampur, semua pemain disinkronkan ke semua orang.
**Rekomendasi:** room per map — `town`, `field`, nanti `dungeon-*`, `battle-*`. Portal = pindah room. Hanya pemain semap yang saling melihat. Ini fondasi untuk dungeon, MVP field, dan guild nanti, dan mengurangi beban sinkronisasi sejak awal.

### 4. Event script API di server (dari RPG-JS Merchant)
NPC, merchant, lapak, quest Bab 1, dan Graha ditulis sebagai script server yang terbaca seperti naskah:
`onInit()` pasang graphic, `async onAction(player)` → `await player.showText(...)`, `await player.showChoices(...)`, lalu ubah gold/item di server.
Bedakan event bersama (merchant, lapak) vs skenario per-player (quest cerita). Ini pekerjaan Fase 2 yang paling menentukan — tanpa lapisan ini, konten Bab 1 akan tersebar sebagai logika dialog di client dan sulit diamankan dari cheat ekonomi.

### 5. Tiled tilemap sebagai sumber map (dari RPG-JS tiledmap)
Ganti peta lukisan sekali jadi dengan tilemap Tiled: layer tanah, layer collision, object layer untuk props/portal/spawn/zona encounter. Phaser mendukung Tiled secara native.
Keuntungannya: map bisa diedit visual, collision jelas dan bisa divalidasi server (server baca collision yang sama), dan tileset pixel baru bisa diganti tanpa menggambar ulang seluruh peta.

### 6. Props sprite-stacked, di-bake offline (dari sprite-stacking)
Rumah, lapak, air mancur, pohon, pilar dibuat dari 4 view orthographic (top/side/front/back) → carve voxel → slices → **bake jadi sheet 8/16 arah PNG** untuk Phaser. Bukan rasterizer live di game loop.
Aturan mainnya:
- Karakter **tidak** di-stack — tetap paper-doll.
- Anchor prop disamakan dengan karakter (0.5, 0.85), footprint collision diambil dari top view hasil carve.
- Satu prop dulu sebagai bukti (pohon atau rumah kecil), QC siluet + palet di samping hero, baru batch.
- Mask emissive dari slicer dipakai untuk jendela/lampu menyala malam hari (lihat Tier 2 cuaca).

### 7. Y-sorting terpadu
Formalkan depth = posisi Y pangkal objek, untuk karakter, NPC, props, lapak, monster. Kedua repo memakai prinsip ini (scene Y-sorting sprite-stacking, render-map2d RPG-JS). Sekarang depth props kita manual 2.5D — dengan Y-sort terpadu, pemain berjalan di belakang rumah/pohon dengan benar tanpa kasus khusus per prop.

---

## Tier 2 — Fase 2, setelah Tier 1 stabil

### 8. Cuaca, lighting, day/night (kedua repo + referensi Witchbrook)
Server pegang jam dunia, client render: hujan (streak pixel, ripple di plaza, refleksi basah seperti viewer sprite-stacking), palette-swap ramp malam (bukan overlay blur), jendela emissive menyala. Ini yang membuat town terasa hidup seperti referensi Mossport, dan Graha Surya/Chandra bisa terasa di dunia, bukan cuma di dialog.

### 9. BattleRoom server-authoritative, battle-kit tetap murni
Pertahankan `battle-engine.mjs` apa adanya, bungkus dengan room battle di server: encounter didefinisikan data-driven (troop normal 2–5, miniboss 5–9, boss 9 — pola `startTurnBattle(player, "goblins")` versi kita), server yang memutuskan damage/drop/EXP, client hanya presentasi. Fondasi co-op party dan raid MVP Fase 3–4.

### 10. Modularisasi server (meniru package RPG-JS, bukan memakai package-nya)
Pecah `phase1/server/index.js` yang akan membengkak jadi modul: account, inventory, shop/stall, chat, calendar. Calendar khususnya berguna untuk timer spawn MVP, siklus day/night, dan quest pengabdian Graha. Ekonomi (trade, lapak persisten, mail, crafting) wajib transaksi server + log audit anti-dupe, sesuai aturan keras kita: semua item bisa diperjualbelikan.

### 11. Save/load, akun, i18n, GUI tema pixel
Akun + save server menggantikan EXP lokal. Satu katalog i18n untuk dialog server dan menu client (bahasa Indonesia dulu, Inggris kemudian). GUI mengikuti tema pixel-UI kita, dengan pola layar RPG-JS (title, character select, shop, HUD, mobile controls, gamepad) sebagai pembanding kelengkapan, bukan template visual.

### 12. Testing helpers
Perluas budaya uji kita (22 uji battle) ke: validasi movement anti-teleport, event script merchant/quest, transaksi ekonomi anti-dupe, dan sinkronisasi room per map. RPG-JS punya package testing khusus — polanya yang ditiru.

---

## Tier 3 — Nanti saja / opsional
- Normal-map slices sprite-stacking untuk lighting dinamis, salju menumpuk, prop hancur/terbangun kembali di dungeon.
- Editor penempatan props visual buatan sendiri di Space (inspirasi RPGJS Studio/map-builder), setelah pipeline prop stabil.
- Tactical grid hanya untuk preview penempatan formasi, bukan mode battle baru.

## Yang secara eksplisit TIDAK direkomendasikan
1. **Migrasi ke RPG-JS** — membuang battle 3×3 khas kita dan Phaser/Colyseus Fase 1.
2. **Action battle / tactical battle sebagai mode baru** — mengencerkan identitas turn-based formasi.
3. **Karakter sprite-stacked** — menghancurkan paper-doll modular.
4. **Rasterizer sprite-stacking live di Phaser** — bake offline saja, game loop tetap sprite biasa.
5. **GUI Vue / tema generik RPG-JS** — UI kita pixel-UI senada hero.
6. **EXP/drop/gold diputuskan client** — RPG-JS justru menguatkan keputusan kita: server yang memutuskan.

## Urutan implementasi yang disarankan
1. Movement intent + prediksi + schema arah/animasi/penampilan (Tier 1.1–1.2)
2. Room per map (Tier 1.3)
3. Tiled + Y-sorting terpadu (Tier 1.5 + 1.7)
4. Event script API + 1 NPC merchant contoh (Tier 1.4)
5. Satu prop sprite-stacked sebagai bukti pipeline (Tier 1.6)
6. Baru cuaca/day-night dan BattleRoom server (Tier 2)

Setiap langkah bisa diverifikasi sendiri-sendiri dan tidak menyentuh battle engine. Walk/run tetap menunggu sheet contoh Arjuna — rekomendasi ini tidak mengubah pause itu.

# Referensi Game — Legend of Navagraha (Adventure Turn-Based MMORPG, Proyek Arjuna)

Dokumen referensi utama untuk game yang akan kita bangun. Disusun 2026-11-28 dari definisi Arjuna + riset Atlantica Online, Ragnarok Online Classic, Suikoden Star Leap, dan stack game web modern. Skill operasionalnya: `~/workspace/custom-skills/mmorpg_turnbase_dev/SKILL.md`.

## 1. Definisi game (dari Arjuna, 2026-11-28)

- **Genre:** Adventure Turn-Based MMORPG, berjalan di web browser (WebGL).
- **Grafis:** seperti **Suikoden Star Leap** — karakter ilustrasi cat air 2D bergaya HD-2D di atas lingkungan yang hidup; desain hero yang sudah disetujui (`~/workspace/suikoden-hero/`) adalah jangkar art style-nya.
- **Battle:** seperti **Atlantica Online** — 1 karakter original player (main) + **8 karakter mercenary**, formasi grid, turn-based taktis.
- **Dunia:** **Town & Field** seperti **Ragnarok Classic** — town adalah zona aman sosial/ekonomi, field adalah area luar town untuk membunuh monster demi EXP dan drop item.
- **Ekonomi:** player bisa **trade langsung** dan **membuka lapak (stall/vending)** untuk berjualan; **seluruh item in-game bisa diperjualbelikan antar player** — tidak ada item "bound" untuk ekonomi inti.
- **Konten field:** monster reguler, **boss field (MVP)** dengan spawn timer dan kompetisi antar player, serta **dungeon** dengan **rare drop items**.

## 2. Cerita utama — Legend of Navagraha (disetujui Arjuna, 2026-11-30)

### Premis

- Dunia dijaga **sembilan Graha** — Surya, Chandra, Mangala, Budha, Brihaspati, Shukra, Shani, Rahu, dan Ketu — dewa-bintang penentu musim, pasang surut, dan nasib manusia.
- **Gerhana Besar** mencerai-beraikan cahaya mereka menjadi **pecahan bintang** yang jatuh ke seluruh dunia. Sejak itu monster bermunculan, dungeon merekah di kawah-kawah jatuhnya bintang, dan musim kehilangan keteraturannya.
- Para Graha kini mewujud di dunia sebagai pribadi yang melemah — dan terbelenggu: setiap langkah mereka terbaca oleh Gerhana, sehingga mereka tidak bisa bertindak bebas untuk memulihkan diri mereka sendiri.

### Sang Orang Luar (karakter utama pemain)

- Pemain adalah **orang luar** yang tiba di Kota Awal tepat saat krisis dimulai — satu-satunya manusia yang takdirnya **tidak tertulis di bintang**. Para Graha tidak bisa membaca nasibnya, dan Gerhana tidak bisa memprediksi langkahnya; karena itu hanya dia yang bisa bergerak di luar naskah Gerhana.
- Party bertarung di bawah **panji** sang Orang Luar — inilah alasan cerita di balik aturan battle "karakter utama mati = party musnah" (§3).
- **Leadership adalah reputasinya**: semakin dikenal sang Orang Luar, semakin banyak mercenary bersedia berperang di bawah panjinya — alasan cerita di balik terbukanya slot formasi secara bertahap (§4).
- Jalur senjatanya dipilih pemain (§4); berkah Graha memperkuat gaya bermainnya tetapi **tidak mengunci senjata**.

### Sembilan Graha sebagai NPC utama

- Para Graha adalah **NPC poros cerita — bukan unit pemain, dan tidak pernah masuk roster**. Mereka pemberi quest utama, penguasa domain, dan tokoh drama cerita (termasuk kesetiaan Rahu dan Ketu yang sengaja dibiarkan ambigu).
- Setiap Graha berdomain di satu wilayah: satu kota/kuil, satu field, satu dungeon kawah bintang, dan satu boss field. Setiap babak cerita berpusat pada satu Graha — membangunkan, menyelamatkan, atau meyakinkannya untuk kembali berpihak pada dunia.
- Karena Graha sama untuk semua pemain, **variasi formasi tidak datang dari mereka** — variasi datang dari kolam mercenary (§4), pilihan senjata main, dan pilihan berkah di bawah ini.

### Berguru dan Berkah Graha

- Di akhir Babak 1, pemain **berguru kepada satu Graha** dan menerima **Berkah**-nya: arketipe build permanen berupa aura/pasif khas + jalur skill khas. Berkah naik **3 tingkat** lewat quest pengabdian kepada Graha tersebut — pilihan guru sekaligus menjadi tujuan jangka panjang pemain.

| Graha | Arketipe | Watak berkah |
|---|---|---|
| Surya | Pemimpin | Aura party (pemulihan AP bersama), skill cahaya area |
| Chandra | Penenang | Penyembuhan dan perisai diperkuat, pembersih debuff |
| Mangala | Pembara | Kritikal dan luka berdarah melee; damage naik saat HP rendah |
| Budha | Gesit | Kecepatan dan hindaran; bonus senjata api dan perangkat |
| Brihaspati | Bijak | Sihir dan perolehan EXP diperkuat; skill book lebih efisien |
| Shukra | Anggun | Akurasi dan kritikal jarak jauh |
| Shani | Tak Terhindarkan | Pertahanan dan pantulan damage; artileri diperkuat |
| Rahu | Bayangan | Serangan pembuka berlipat; damage besar dengan pertahanan rapuh |
| Ketu | Pelepas | Debuff dan anti-penyembuhan; mengorbankan HP untuk damage |

### Harmoni Navagraha (multiplayer)

- Party yang berisi pemain-pemain dengan berkah **berbeda-beda** menerima bonus **Harmoni Navagraha** yang menumpuk per berkah unik (maksimal 9). Sistem sengaja memberi hadiah pada keberagaman: murid dari Graha yang berbeda dicari justru karena berkahnya tidak sama.

### Pemetaan lore ke mekanik

- **Boss field (MVP)** adalah binatang buas yang dirasuki pecahan bintang; menaklukkannya memulihkan pecahan itu (§5).
- **Dungeon** adalah kawah jatuhnya pecahan Graha; **rare drop-nya adalah relik bintang** — dan sesuai aturan keras ekonomi kita (§6), relik pun bisa diperjualbelikan antar pemain.
- **Klimaks cerita:** Gerhana Besar berikutnya, ketika kesembilan Graha yang telah utuh kembali bertindak lewat para murid mereka — yaitu para pemain sendiri.

### Struktur babak terhadap roadmap (§9)

- **Babak 1 (Fase 1):** Kota Awal dan Graha pertama; di akhir babak pemain memilih guru.
- **Babak wilayah (Fase 2–3):** satu Graha per wilayah baru; dungeon kawah pertama dibuka di Fase 3.
- **Endgame (Fase 4 dan seterusnya):** konvergensi sembilan domain menuju Gerhana Besar.

## 3. Sistem battle (adaptasi Atlantica Online)

Fakta referensi Atlantica: party maksimal 9 unit (main + 8 mercenary) di grid **3×3** per sisi; musuh memakai aturan grid yang sama; sampai 3 grup per sisi dapat bergabung dalam satu battle.

Aturan inti yang kita adopsi:

- **Formasi 3×3.** Setiap unit menempati satu sel. Posisi menentukan segalanya: peran tank, glass cannon, dan healer muncul secara organik dari penempatan.
- **Main adalah "raja catur".** Jika karakter utama mati, seluruh party musnah (game over) — tidak berlaku untuk monster. Melindungi main adalah poros strategi; kelas pelindung (tipe Monk di Atlantica) memang dirancang untuk itu.
- **Aturan baris (row protection).** Unit di baris belakang tidak bisa diserang melee sebelum baris di depannya dikalahkan (ada pengecualian kelas tertentu). Ranged dan magic bisa menembak dari baris belakang.
- **Pola serangan per kelas:** single target, satu baris (row), satu kolom (column), pola silang (cross — khas Cannon), dan splash area (khas Artilleryman).
- **Giliran berbasis inisiatif/AP.** Per giliran hanya sebagian unit yang eligible bertindak (di Atlantica sampai 5 unit, dipengaruhi kecepatan kelas), dengan **timer giliran ±30 detik** di PvP agar tempo terjaga. Ada **auto-battle** dengan preset skill per unit untuk pertarungan ringan.
- **Stat ringkas:** Atlantica hanya memakai 4 stat dasar (Strength, Vitality, Dexterity, Intelligence) — kedalaman datang dari komposisi skuad, bukan dari angka per karakter. Kita ikuti filosofi ini.
- **Party play:** beberapa grup player dapat join battle yang sama (maks. 3 grup per sisi) — fondasi untuk raid boss field.

## 4. Karakter utama & mercenary (adaptasi Atlantica Online)

- **Main character = kelas berdasarkan senjata** (di Atlantica ada 9 main: Sword, Axe, Spear, Bow, Gun, Cannon, Staff, Instrument, Power Saw). Main membawa cerita dan menjadi tulang punggung formasi.
- **Leadership:** level dan stat Leadership main menentukan berapa mercenary yang bisa dibawa dan seberapa kuat mereka — progresi main membuka slot formasi secara bertahap sampai penuh 9.
- **Mercenary ber-grade D → C → B → A (→ S).** Grade lebih tinggi = lebih kuat dan lebih sulit direkrut. Empat tipe tempur: **Melee** (fisik kuat, HP/defense tinggi, AP lambat), **Ranged** (fisik lemah, AP tinggi), **Magic** (paling rapuh, AP paling tinggi, sihir kuat), **Bombing** (damage area via meriam).
- **Rekrutmen banyak jalur:** hire dari NPC, quest rekrutmen khusus, reward event, dan **membeli dari player lain di market** — mercenary sendiri adalah komoditas ekonomi.
- **Upgrade mercenary:** naik grade memakai material kristal/jewel pada ambang level tertentu (di Atlantica upgrade awal Lv.20 dan Lv.50 memakai kristal, sisanya jewel) — material upgrade ini menjadi item ekonomi bernilai tinggi.
- **Skill dari skill book** yang bisa dibeli/dijual; ruang simpan mercenary (Mercenary Room) menampung cadangan di luar 8 yang aktif.
- **Aturan roster versi kita:** karakter utama adalah Sang Orang Luar (§2) dan **sembilan Graha adalah NPC — tidak dapat direkrut**. Variasi formasi antar pemain datang dari kolam mercenary yang luas, pilihan senjata main, dan pilihan Berkah Graha (§2), bukan dari unit Graha.
- Untuk versi kita: daftar mercenary awal dirancang orisinal mengikuti arketipe di atas (pedang, tombak, pemanah, penembak, tabib/shaman, monk pelindung, viking, artileri, penyihir) dengan nama dan desain sendiri bergaya Star Leap.

## 5. Town, Field, Dungeon (adaptasi Ragnarok Classic)

- **Town** — zona aman: NPC layanan (penyimpanan/storage, teleport, toko consumable, refine/upgrade, rekrutmen), papan quest, dan **area lapak player**. Di RO klasik, ekonomi berputar di tiga hub: titik layanan (Kafra), mail antar karakter, dan lantai free-trade tempat player bertransaksi langsung.
- **Lapak / Vending** — player membuka stall yang tetap berjualan saat ia bermain (varian modern RO: stall adalah "salinan berdiri" dari karakter penjual, beberapa slot item per stall, bisa bertahan berhari-hari dan tetap hidup setelah restart; ada juga **Buying Store** — lapak membeli, dana disisihkan di depan, penjual dibayar seketika). Semua lapak yang terbuka **dapat dicari** lewat direktori market. Kita adopsi model stall persisten + pencarian ini karena jauh lebih ramah untuk game web asinkron.
- **Field** — peta terbuka di luar town, per zona dengan tema, level monster, dan tabel drop sendiri; monster terlihat di peta dan battle dimulai saat kontak (pola Atlantica) — bukan random encounter.
- **Boss field (MVP)** — boss bernama unik spawn di field tertentu dengan **timer respawn**; perebutan antar player/guild adalah konten inti; MVP memberi reward khusus untuk penakluknya. Di RO, hunting MVP adalah aktivitas inti dan drop-nya menggerakkan ekonomi kelas atas.
- **Dungeon** — area bertingkat/terpisah dengan monster lebih keras, boss di ujung, dan **rare drop items** yang tidak ada di field biasa.
- **Rare drop sebagai mesin ekonomi** — pola kartu RO: item langka dengan drop rate sangat rendah (kelas 0,01%) yang bisa dipasang ke equipment memberi efek unik; kartu MVP langka bernilai sangat besar dan membentuk segmen ekonomi sendiri. Kita adopsi pola "drop super-langka yang bisa diperdagangkan" ini sebagai jangkar nilai jangka panjang.
- **Refine/upgrade equipment** — menaikkan stat bertahap dengan risiko; dikombinasikan dengan slot efek (pola kartu) untuk kedalaman gear.
- **Pelajaran anti-bot dari RO:** bot farming adalah masalah historis RO — sejak desain awal, semua drop, trade, dan EXP divalidasi server (authoritative), dan aktivitas ekonomi tercatat.

## 6. Ekonomi player-driven

Aturan keras dari Arjuna: **seluruh item bisa diperjualbelikan antar player.** Konsekuensinya:

- Tiga jalur transaksi: **trade langsung** (tatap muka, jendela konfirmasi dua arah), **lapak persisten** (jual dan beli), dan **mail** untuk mengirim item/uang antar karakter.
- Sumber item (faucet): drop monster/MVP/dungeon, crafting, reward quest. Penampung (sink): biaya refine dan risiko gagalnya, biaya upgrade mercenary, consumable, biaya lapak/teleport. Keseimbangan faucet/sink menentukan inflasi.
- Crafting (pola Atlantica: workload system; pola RO: blacksmith/alchemist) memproduksi senjata, armor, dan consumable untuk main maupun mercenary — profesi crafter adalah peran ekonomi penuh.
- Karena semua item liquid, **harga ditentukan pasar**; direktori lapak yang bisa dicari adalah infrastruktur wajib, bukan fitur tambahan.

## 7. Grafis & motion

- **Art direction:** ilustrasi cat air full-body seperti Suikoden Star Leap; hero yang sudah disetujui adalah referensi desain untuk semua karakter (proporsi, palet, kostum petualang bersyal).
- **Pipeline aset yang sudah terbukti di proyek ini** (detail operasional di skill): konsep ilustrasi → character sheet per motion → potong (floodfill + komponen + pembersih kantong kertas zona bawah) → normalisasi tinggi pose → atlas WebP/PNG → mesin flipbook + **quick-blend** → **verifikasi wajib** dengan rekaman headless (strip fase) sebelum disebut selesai.
- **Jalur skala berikutnya — animasi skeletal:** Spine (standar industri, $79 Essential) atau DragonBones (gratis, open-source): karakter dipecah per bagian dan digerakkan tulang; interpolasi dihitung dari kurva, mulus di frame rate apa pun, dan transisi antar animasi tinggal diatur durasi mix-nya. Satu rig melayani ganti senjata/kostum. Runtime keduanya terintegrasi ke Phaser/PixiJS.
- **Generator aset AI (referensi):** Ludo.ai (641 preset motion, ekspor sheet PNG + JSON TexturePacker), Scenario (konsistensi gaya antar banyak karakter via model terlatih), PixelLab (posing skeleton untuk kontrol per frame), SpriteCook (satu set gerakan utuh + file engine), Retro Diffusion (bayar per pakai, tanpa langganan).

## 8. Stack teknis (keputusan awal)

- **Klien:** Phaser 3 (framework HTML5 2D standar industri, renderer WebGL, scene/tilemap/battle UI) — atlas dan pipeline kita kompatibel langsung. Alternatif ringan: PixiJS bila ingin renderer saja.
- **Server:** Colyseus (Node.js, MIT) — authoritative rooms + sinkronisasi state delta; dirancang untuk game turn-based/MMO. Struktur room: `TownRoom`, `FieldRoom`, `BattleRoom`, `DungeonRoom`. Logika battle ditulis sebagai **fungsi move murni** ala boardgame.io (state + move → state baru) agar bisa diuji tanpa jaringan dan dipakai ulang untuk bot AI.
- **Backend pelengkap (fase lanjut):** Nakama bila butuh akun, chat, leaderboard, guild, turnamen dalam satu paket.
- **Data:** PostgreSQL untuk akun/karakter/item/stall/transaksi; semua mutasi ekonomi lewat transaksi database dan log audit (anti-dupe).
- **Prinsip jaringan:** klien tidak pernah berwenang atas EXP, drop, damage final, atau kepemilikan item — server yang memutuskan; klien hanya mengirim intent.
- **Peta:** editor Tiled untuk town/field/dungeon; data monster/drop/skill dalam JSON versioned.

## 9. Roadmap fase

1. **Fase 0 — Prototipe battle lokal:** satu layar battle 3×3 vs 3×3, main + 8 merc vs grup monster, aturan baris, pola serangan, timer giliran, auto-battle sederhana. Memakai aset hero yang sudah jadi.
2. **Fase 1 — Dunia online minimal:** satu town + satu field, gerak antar pemain terlihat (Colyseus), kontak monster → battle instanced, EXP/drop server-side.
3. **Fase 2 — Ekonomi:** trade langsung, lapak persisten + direktori pencarian, mail, crafting dasar.
4. **Fase 3 — Konten endgame awal:** satu dungeon multi-lantai + satu boss field (MVP) dengan timer dan rare drop kelas 0,01%.
5. **Fase 4 — Sosial:** party battle multi-grup, guild, lalu fitur kepemilikan kota/guild war ala Atlantica bila fondasi sudah kuat.

## 10. Sumber referensi

- Atlantica Online — sistem battle, formasi 3×3, main + 8 mercenary, aturan main mati = party musnah: https://Gamefaqs.gamespot.com/pc/948956-atlantica-online/reviews/136312 dan https://wiki-gateway.eudic.net/wikipedia_en/Atlantica_Online.html
- Atlantica Online — skema taktis, pola serangan baris/kolom/silang, Leadership, crafting & ekonomi pasar: https://vectree.io/pdf/c/atlantica-online
- Atlantica Online — daftar mercenary, grade D–A, empat tipe, upgrade jewel: https://camelot.allakhazam.com/wiki/Category:Mercenary_%28Atlantica%29 dan https://atlantica.fandom.com/wiki/Mercenary_List
- Ragnarok Online — ekonomi tiga hub (layanan, mail, lantai trade), refine & kartu, MVP: https://mmokb.com/games/ragnarok-online/
- Ragnarok Online — kartu 0,01%, MVP spawn timer & kompetisi, ekonomi player-driven: https://mmorpgs.info/games/ragnarok-online/
- Ragnarok — model Vending Stall & Buying Store persisten yang bisa dicari: https://www.poringclubhouse.com/?module=serverinfo
- Stack web — Phaser, Colyseus, Nakama (awesome-web-games): https://github.com/twofactor/awesome-web-games/blob/HEAD/README.md
- Logika turn-based sebagai fungsi move murni (boardgame.io): https://github.com/peelin/boardgame.io
- Animasi skeletal Spine vs DragonBones untuk WebGL: https://www.abratabia.com/game-animation/skeletal-animation.php
- Generator aset AI (Ludo, Scenario, PixelLab, SpriteCook, Retro Diffusion): https://spritelab.dev/guides/best-ai-sprite-animation-generators dan https://www.soonlab.ai/blog/best-ai-game-asset-generators/

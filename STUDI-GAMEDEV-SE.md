# Studi GameDev Stack Exchange — untuk Legend of Navagraha

Dibaca 2026-12-02 atas instruksi Arjuna ("saya beri kamu waktu untuk belajar tentang
game development"). Sumber: gamedev.stackexchange.com — indeks pertanyaan suara
terbanyak + 8 pertanyaan dibaca penuh jawaban terbaiknya. Perspektif 2.5D tidak
diulang di sini (sudah ada `STUDI-PERSPEKTIF-25D.md`); angka di sana konsisten
dengan yang ditemukan di sini: 26,565° = rasio tile 2:1 (dimetrik), 30° pilihan
Diablo-style, 35,264° isometrik sejati.

## 1. Animasi sprite: berbasis waktu, durasi per frame
Sumber: "Do sprite animations usually run at the same framerate as the game itself?"
- FPS animasi ≠ FPS game. Game 60 fps, walk cycle bisa 12 fps — normal.
- Animasi dimajukan oleh WAKTU yang berlalu (elapsed time), bukan hitungan frame
  render. Bila game melambat, frame animasi DILEWATI, bukan diregangkan.
- Setiap frame punya durasi sendiri (array durasi per pose), bukan satu FPS global.
- State machine animasi terpisah dari logika render: render hanya menampilkan
  frame yang diminta state machine saat itu.
→ Penerapan kita: cocok dengan temuan pixel-plugin (timing per frame di metadata
atlas Phaser). Semua animasi Phaser kita memakai `frameRate`/durasi per frame dan
tidak pernah mengikat langkah animasi ke tick render.

## 2. Pixel art yang tajam: kepadatan texel harus cocok dengan layar
Sumber: "Weird effect during rendering pixel art in Unity" (jawaban DMGregory).
- Shimmer/distorsi muncul saat jumlah texel yang dipadatkan ke tinggi layar tidak
  pas 1:1 dengan piksel layar — sebagian texel terlewat tidak merata.
- Pixel-perfect hanya terjadi bila resolusi seni dikalibrasi ke resolusi tampil
  (atau skala bilangan bulat). Di jendela lebih kecil dari kalibrasi, shimmer
  tetap muncul — itu inheren.
- Kompromi bila pixel-perfect dikorbankan: filtering bilinear/trilinear + mipmap,
  hindari detail 1 piksel (hilang saat diskalakan).
→ Penerapan kita: ini penjelasan teknis di balik eksperimen pixel-snap v18 —
zoom kamera 1.5 + Scale FIT menghasilkan pemetaan texel non-bulat; pixel-snap
(slide sub-piksel) adalah mitigasi yang benar arahnya. Sprite pixel baru (105×142)
ditampilkan di game pada tinggi 100 px → rasio non-bulat; perlu keputusan sadar:
tampilkan pada kelipatan bulat dari ukuran native, atau terima filtering.

## 3. Game loop: fixed timestep + akumulator
Sumber: "When should I use a fixed or variable time step?" (270 suara).
- Pisahkan dua hal: laju langkah simulasi TIDAK diikat ke frame rate, tetapi
  delta langkah simulasi harus KONSTAN (hasil deterministik, mudah debug;
  delta variabel membuat constraint kaku "meledak").
- Pola Gaffer/Fiedler: akumulator waktu → beberapa langkah fixed per frame
  render; posisi render diinterpolasi di antara langkah fisika.
- Clamp catch-up (mis. delta maksimum ~0,02–0,03 dtk): stall panjang membuat
  game melambat sesaat, bukan melompat.
→ Penerapan kita: battle engine kita sudah murni & deterministik (bagus untuk
replay/anti-cheat). Untuk world real-time dan tick server nanti: fixed tick +
akumulator, bukan delta variabel mentah.

## 4. Sinkronisasi multiplayer: delta, culling, dirty flag
Sumber: "How often to update a Game Client about the World?"
- Kirim state penuh SEKALI saat join; sesudahnya hanya perubahan (delta).
- Gerakan pemain: 10–20 update/detik (50–100 ms). Jangan kirim balik gerakan
  pemain ke dirinya sendiri. Hanya kirim objek yang terlihat oleh pemain itu.
- Hanya kirim atribut yang berubah dan yang relevan (HP monster hanya ke pemain
  yang menyerangnya). Skala: 20 upd/dtk × 1.000 objek = 20.000 pesan/dtk —
  culling jarak/visibilitas WAJIB.
- Dirty flag per entitas: tandai saat berubah, kirim sekali, bersihkan
  (5.000 entitas, 10 bergerak → ~500× lebih hemat).
- Referensi RuneScape: tick 0,6 dtk, gerak grid 1 tile/tick → state kecil,
  klien memprediksi rute, server memeriksa gerakan mustahil (anti-cheat).
→ Penerapan kita: Colyseus schema patch memang delta-based — selaras. Saat
multiplayer dunia diaktifkan: patch rate dibatasi, area-of-interest per pemain,
dan jangan pernah broadcast seluruh state.

## 5. Formula damage RPG: definisikan stat dulu, gambar kurvanya
Sumber: "RPG Damage Formulas" (126 suara; jawaban teratas 156 suara).
- Mulai dari fungsi pertumbuhan: grafikkan nilai harapan lintas level, pilih
  bentuk kurva (linear/kuadratik/eksponensial/sigmoid) — bentuknya yang penting.
- Tulis MAKNA tiap stat dulu (STR mengalikan damage senjata? rentangnya?),
  baru rumusnya mengikuti. Rumus sederhana & terprediksi = mudah diseimbangkan.
- Variansi sebagai PERSENTASE dari damage dasar, bukan angka tetap.
- Hindari jurang ATK−DEF: ATK 1010 vs DEF 1005 → 5 damage; +5% ATK menjadi
  +900% damage. Rasio ATK/DEF diskalakan gradual. Formula ala FF
  (ATK−DEF)×weapon rusak saat DEF melewati ambang tertentu.
- Verifikasi: simulasikan seluruh game di spreadsheet, uji nilai min & maks.
→ Penerapan kita: battle engine saat ini memakai pengurangan langsung —
saat balancing dikerjakan (belum diminta Arjuna), audit jurang ATK−DEF dan
grafikkan kurva per level dulu sebelum mengubah angka.

## 6. Sprite sheet / atlas: satu tekstur = satu batch
Sumber: "2D graphics — why use spritesheets?"
- N berkas terpisah = N kali baca + N draw call; satu sheet = 1 baca, dan semua
  sprite yang berbagi tekstur di-batch menjadi sedikit draw call. Mengurangi
  tukar-tekstur adalah kemenangan performa utamanya.
- Tekstur disimpan dalam pangkat dua: sprite 16×16 sebagai tekstur sendiri
  32×32 membuang 75% memori. Di dalam sheet 1024², sprite 64×64 hanya 0,39%.
- Mipmap sheet juga menghemat bandwidth saat digambar kecil. Font pun satu
  atlas per font, bukan satu gambar per huruf.
→ Penerapan kita: memvalidasi pendekatan atlas kita (hero atlas, prop satuan
dengan satu tekstur per prop masih wajar untuk town; karakter/monster wajib
atlas). Konsisten dengan koreksi Arjuna: biaya atlas adalah biaya muat satu
kali di balik loading screen.

## 7. Peta tile: array per layer + biaya gerak + A*
Sumber: "Working principle of an RPG map".
- Tiap layer = array 2D [x][y]; nilai sel = biaya gerak tile itu; nilai sangat
  besar = tidak bisa dilewati → tabrakan implisit dari data peta.
- Layer terpisah (lantai, fitur, interaktif) masing-masing dengan biaya gerak
  sendiri; disimpan sebagai JSON.
- Pathfinding: A* (tidak ada bawaan di JS; gunakan implementasi khusus).
→ Penerapan kita: relevan saat NPC/monster perlu bergerak cerdas atau
click-to-move ditambahkan; collider kita saat ini berupa daftar bentuk —
untuk peta tilemap sejati (arah yang sedang dikerjakan di chat utama), model
array-biaya ini yang dipakai.

## 8. Dari daftar pertanyaan teratas (belum dibaca penuh, layak menyusul)
- "How does a client-server model work in an RTS game?" (143) — pola lockstep
  vs server-authoritative; relevan untuk battle multiplayer kita.
- "What should a main game loop do?" (137).
- "How do you prevent inflation in a virtual economy?" (193) — relevan langsung
  untuk ekonomi kita: SEMUA item bisa diperdagangkan + lapak pemain → sink
  gold wajib dirancang sejak awal.
- "How to write AI for a turn-based strategy game?" (140) — untuk AI musuh
  battle kita.
- "Too awesome to use syndrome" (256) — desain konsumsi item: pemain menimbun
  item bagus; atasi dengan ketersediaan/kebutuhan yang jelas.

## Pelajaran metodologis terbesar
Mayoritas kegagalan proyek hobi di daftar teratas bukan soal grafis, melainkan
manajemen lingkup ("How can I effectively manage a hobby game project?", 426
suara) dan polish yang terdefinisi ("What does it mean when a game is
'polished'?", 134). Untuk kita: kunci lingkup per fase, definisikan "selesai"
sebelum membangun, dan satu sampel terverifikasi sebelum produksi penuh —
pola yang sudah kita pakai, kini punya dasar literatur.

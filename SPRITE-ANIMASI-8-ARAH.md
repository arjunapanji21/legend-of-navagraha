# Animasi Sprite 2D — 8 Arah (dari scenario-labs/skills, dipelajari 2026-12-01)

Sumber: repo https://github.com/scenario-labs/skills — skill `scenario-sprite-animation` +
referensi `references/directional-cycles.md` + 3 skrip lokal (`cycle_prompts.py`,
`cycle_frames.py`, `cycle_sheets.py` di `~/workspace/skills-scenario-labs/skills/scenario-sprite-animation/scripts/`).
Metode di bawah ditulis ulang bebas-platform (tanpa Scenario MCP) untuk Legend of Navagraha
(Phaser 3, hero cat air, tampilan 100 px, zoom 1,5×).

## Prinsip inti

1. **8 arah = 5 gambar unik.** Arah unik: S, SE, E, NE, N. SW, NW, W adalah cermin (flip)
   dari SE, NE, E — kerja separuh. **Pengecualian karakter asimetris:** flip menukar sisi
   (pauldron kiri ↔ kanan, tangan pedang pindah). Hero Navagraha ASIMETRIS (pauldron perak
   kiri, vambrace kanan, syal, pedang) → facing cermin harus digambar terpisah, atau terima
   pertukaran sisi sebagai keputusan sadar. Catat tangan dominan per facing secara eksplisit.
2. **Satu karakter, satu kanvas bersama.** Semua siklus (idle/jalan/lari/serang) dari semua
   facing diregister ke SATU ukuran sel dan SATU garis kaki (baseline); pivot di kaki.
   Penyelarasan badan antar-frame adalah langkah pasca-produksi terukur (ukur kotak tubuh
   tiap frame, geser ke baseline yang sama) — BUKAN sesuatu yang bisa diminta lewat prompt.
3. **Gerak dari klip first+last frame, bukan potongan bagian tubuh.** Per facing × siklus:
   satu klip image-to-video yang dijangkar frame pertama dan frame terakhir dari still yang
   sama. Ini jalur yang terbukti di produksi mereka (5 karakter, 40 klip) — dan menjelaskan
   kenapa rig paper-doll potongan sprite kita kacau: setiap bagian digerakkan fase sendiri.
   (Untuk Navagraha: generate video AI terblokir di akun Arjuna; Scenario adalah platform
   terpisah berbayar — keputusan Arjuna. Skrip finishing-nya sendiri bisa memakai klip dari
   sumber mana pun.)

## Angka baku siklus

| Siklus | Frame | FPS | Catatan |
| --- | --- | --- | --- |
| Idle | 4–8 | 4–6 | frame akhir = frame awal (kembali ke pose diam) |
| Walk | 8 | 7–10 | loop penuh |
| Run | 6–8 | 9–12 | loop penuh |
| Attack | 6–10 | 8–12 | dimainkan sekali, tidak loop; proyektil yang lepas dari badan = sprite terpisah |

- Frame terbaca baik mulai ±64 px tinggi; 32–48 px bisa tapi perlu sentuhan akhir.
- GIF: delay terkuantisasi 10 ms → pilih fps pembagi 100 (10/20/25).

## Langkah produksi (per karakter)

1. **Cast file** (JSON): daftar facing, kamera, warna key, siklus, tinggi sprite, palet,
   catatan yang wajib selamat dari gambar ulang (mis. "pauldron di bahu kiri"), motion per siklus.
2. **Stills per facing**: pose sheet (semua facing berdampingan agar identitas konsisten)
   atau turnaround dari gambar master yang sudah ada. Gambar master user adalah acuan —
   facing hasil generate dicek terhadapnya, tidak pernah di-restyle.
3. **First frame** (skrip `cycle_frames.py`): figur di 58% kanvas persegi 960 px, kaki di 82%
   tinggi kanvas (still full-frame kehilangan senjata terangkat di tepi atas klip). Satu nilai
   skala (`--fig`) untuk SEMUA facing; turunkan bila pose menyerang menjulur keluar.
   **Key check**: ukur berapa banyak figur yang akan terhapus oleh tiap warna key
   (magenta/hijau/biru) SEBELUM memilih; warna key tertulis di semua prompt klip.
4. **Klip per facing × siklus** — aturan prompt yang terbukti:
   - Kata "treadmill": "berjalan di tempat, tetap di tengah, tidak berpindah melintasi frame"
     — tanpa ini karakter berjalan keluar frame.
   - Kalimat facing di setiap prompt + negative prompt menyebut sudut yang SALAH untuk
     facing itu (mis. untuk profil samping: negatifkan "front view, three-quarter view").
   - Frame akhir DIPASANG (pin) untuk idle & attack (kembali ke diam) dan untuk S/N;
     DIBIARKAN BEBAS untuk walk/run diagonal & samping (end-frame terpasang membuat model
     memulai-menghentikan langkah di dalam klip → frame berdiri + drift).
   - Run menghadap belakang (NE/NW/N) gampang drift jadi profil samping: yang menahannya =
     kalimat "berlari menjauhi penonton ke arah pojok", menyebut apa yang tetap terlihat dari
     belakang, frame akhir terpasang, durasi lebih panjang (5 dtk vs 3 dtk) — loop diambil
     dari tengah klip.
   - Walk/run lurus S bisa membesar (karakter mendekat ke kamera; satu kasus tumbuh 1,45×):
     prompt S menyatakan karakter tidak pernah mendekat; baca contact sheet tiap klip S.
   - Latar key datar + "tanpa bayangan tanah" (model tetap menambah bayangan; key yang membuangnya).
   - Luncurkan klip bergelombang (beberapa sekali jalan), bukan sekaligus — burst besar
     menghasilkan job gagal.
5. **Finishing** (skrip `cycle_sheets.py`): keying latar, lalu **pencarian loop terukur**:
   skor seam = delta piksel rata-rata melintasi sambungan ÷ baseline gerak jendela itu sendiri.
   < 0,5 bersih; 0,5–0,8 periksa GIF; > 0,8 pada walk/run biasanya langkah melebihi jendela
   pencarian → lebarkan `ranges` sebelum generate ulang (satu kasus 1,08 → 0,29). Idle sering
   ±1,0 karena geraknya kecil — terima setelah dilihat. Peringatan "no motion" = model
   mengembalikan gambar diam → generate ulang. Jangan generate ulang untuk seam lebar
   sebelum mencari jendela di dalam klip: frame 0 sering menyimpang dari frame berikutnya
   (delta 0→1 besar = tandanya), jadi cari pasangan awal-akhir di dalam render model sendiri,
   frame 0 dikecualikan.
   Lalu: potong semua siklus ke kanvas gabungan (union semua frame yang disimpan), perkecil,
   SATU palet untuk semua frame (kuantisasi per-frame = warna berkilau berganti antar-frame).
6. **meta.json untuk engine**: `cell` [w,h], `rows` (urutan baris facing), `fps` per siklus
   (tiap facing loop pada periodenya sendiri), `pivot` [x,y] di kaki.

## Impor Phaser (angka dari meta.json)

- `load.spritesheet` dengan ukuran sel dari meta; frame baris = `row * 8` s.d. `row * 8 + 7`.
- Seni lukis (bukan pixel): filter Bilinear; pixel art: `pixelArt: true` + zoom bilangan bulat.
- Engine mencerminkan di sekitar pusat sel; sheet ini memang terpusat, jadi flip aman secara geometri.

## Jebakan umum (dari skill)

- Frame pertama = terakhir + prompt kosong → hasilnya membeku, bukan loop; gerak harus dinamai.
- Mengandalkan margin/prompt untuk menahan efek yang bergerak: yang melintasi tepi sel hilang;
  proyektil lepas adalah sprite sendiri.
- Urutan frame hasil ekstraksi TIDAK pernah diasumsikan: verifikasi terhadap contact sheet
  dan geraknya; satu frame yang memutus kontinuitas = salah tempat.
- Upscaler foto pada frame pixel merusak tekstur; pakai jalur penajam pixel.
- Tanpa `seed`, satu generate ulang = karakter baru; kandidat dari jumlah sampel, satu sheet
  disetujui sebelum dipotong.

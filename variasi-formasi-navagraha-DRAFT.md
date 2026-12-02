# Variasi Formasi di Legend of Navagraha — DRAF untuk persetujuan Arjuna

**Status:** DRAF — belum ditulis ke `REFERENSI-GAME.md`. Dibuat 2026-11-30 11:39 WIB sebagai jawaban atas pertanyaan Arjuna di chat game (2026-11-30 11:39 WIB): *"jika karakternya hanya 9 seperti itu, saya merasa player akan merasa kurang variasi dan formasi setiap player bisa jadi sama. apa ada solusi?"*

## Masalahnya

Usulan lore sebelumnya memetakan 9 Graha ke 9 anggota party yang tetap (Surya = main, Chandra = Shaman, Mangala = Viking, dst.). Itu bagus untuk game offline ala Suikoden — tapi untuk MMORPG ala Atlantica, kalau semua player memakai 9 orang yang sama, formasinya akan identik dan game cepat membosankan.

## Prinsip perbaikan

**Graha adalah afinitas/faksi, bukan orang.** Satu Graha menaungi banyak "wadah" (vessel) — orang-orang yang tersentuh pecahan bintang Graha itu. Sembilan Graha tetap, tapi jumlah mercenary yang bisa direkrut jauh lebih banyak dari sembilan.

Pemisahan yang menjaga lore tetap utuh:

- **Party cerita (kanon, tetap 9):** sembilan wadah utama — satu per Graha — yang dibangkitkan lewat quest cerita. Mereka adalah tokoh cerita, NPC/quest-giver, dan patokan lore.
- **Party pemain (bebas, bervariasi):** main + 8 mercenary yang dipilih pemain dari seluruh roster. Party pemain TIDAK harus sama dengan party cerita.

Dengan begitu Navagraha tetap menjadi cerita utama, dan tidak ada dua player yang wajib berformasi sama.

## Lapisan variasi (5 lapis, semuanya sudah berpijak pada desain yang ada)

### 1. Kedalaman roster — sumber variasi terbesar

Target peluncuran: **3 mercenary per Graha × 9 Graha = 27 mercenary** yang bisa direkrut (minimum layak: 2 per Graha = 18).

Kombinatoriknya (terverifikasi dengan perhitungan):

| Roster | Pilih 8 dari roster | Kombinasi party |
|---|---|---|
| 18 mercenary | C(18,8) | **43.758** |
| 27 mercenary | C(27,8) | **2.220.075** |
| 36 mercenary (ekspansi) | C(36,8) | **30.260.340** |

Itu baru susunan anggotanya — belum termasuk posisi, build, dan gear. Bahkan roster 18 saja sudah mustahil dua player kebetulan sama.

### 2. Main yang bervariasi

Main tetap wadah Surya dan tetap "raja catur" (main mati = party musnah, sesuai §2 REFERENSI-GAME.md) — tapi **kelas senjata main dipilih pemain** dari 9 kelas yang sudah ada di §3 (Pedang, Kapak, Tombak, Busur, Senapan, Meriam, Tongkat, Instrumen, Gergaji). Surya yang sama bisa menjadi Sword-main yang melindungi dari depan, atau Gun-main yang menembak dari belakang. Cerita tidak berubah; cara bermainnya berubah.

### 3. Posisi 3×3 — formasi yang sama, strategi yang berbeda

Delapan unit yang sama di sel yang berbeda adalah party yang berbeda: aturan baris (§2 — unit belakang terlindung melee sampai baris depan gugur), pola serangan per kelas (satu target / satu baris / satu kolom / silang / splash area), dan penempatan main yang harus dilindungi. Penempatan 8 unit pada 9 sel = 362.880 susunan berurutan. Ini alasan formasi Atlantica 3×3 tetap dipakai.

### 4. Build per unit — grade, skill book, equipment

Sudah ada di §3 REFERENSI-GAME.md dan tinggal dipakai sebagai tuas variasi:

- **Grade D → C → B → A (→ S)** — mercenary yang sama di grade berbeda punya kekuatan dan peran berbeda.
- **Skill book** yang bisa dibeli/dijual — dua Viking yang sama bisa membawa skill berbeda.
- **Equipment + refine + slot efek (pola kartu RO)** — gear membentuk build.
- **Leadership** — slot formasi terbuka bertahap seiring level main; di awal game setiap player terpaksa memilih (slot sedikit = pilihan lebih berarti), bukan langsung memakai formasi "sempurna".

### 5. Resonansi Graha — bonus set yang memaksa trade-off

Bonus sinergi bila beberapa unit berasal dari Graha yang sama, misal 2 / 4 / 6 unit satu Graha:

- Party **se-Graha** (mis. 6 Mangala): bonus serangan besar, tapi rapuh terhadap musuh yang men-counter gaya itu.
- Party **pelangi** (satu-dua dari tiap Graha): fleksibel, tidak ada bonus besar.
- Tidak ada satu komposisi "terbaik" — meta bergeser mengikuti musuh, dungeon, dan harga pasar.

**Rahu & Ketu sebagai wildcard (opsional):** dua Graha bayangan memberi damage/burst besar dengan harga — mis. unitnya kadang menyerang acak, atau menguras HP party. Ini menjaga konflik internal Navagraha (pengkhianat) tetap hidup sebagai mekanik, bukan hanya cerita.

## Tiga contoh party dari lore yang sama

| Party | Komposisi (ilustrasi) | Gaya main |
|---|---|---|
| **Badai Mangala** | Main Pedang + 4 Mangala (Viking, Berserker, Duelist, Penjaga) + 2 Shani + 2 Chandra | Rush melee, hancurkan baris depan musuh sebelum timer habis |
| **Jaring Budha** | Main Senapan + 3 Budha (Gunner, Penembak Jitu, Trapper) + 3 Shukra + 2 Brihaspati | Kontrol jarak jauh, kiting, damage dari belakang baris |
| **Bayangan Rahu** | Main Belati/Pedang + 3 Rahu + 2 Ketu + 3 Chandra | Burst besar, risiko tinggi, butuh healer kuat sebagai penyeimbang |

Ketiganya memakai sistem Graha yang sama — tidak ada yang "salah lore".

## Ekonomi memperkuat variasi

Sudah diputuskan di §3 dan §5 REFERENSI-GAME.md: **mercenary sendiri bisa dibeli/dijual antar player**, dan seluruh item bisa diperjualbelikan. Akibatnya meta tidak beku: mercenary langka, skill book, dan material upgrade grade menjadi komoditas — harga pasar ikut menentukan formasi apa yang populer minggu ini. Boss field dan formasi monster acak v13 (biasa 2–5, mini bos 5–9, bos 9) juga memaksa player menyesuaikan formasi, bukan memakai satu formasi untuk semua konten.

## Yang tetap, yang berubah

**Tetap:** 9 Graha; main = wadah Surya; main mati = party musnah; formasi 3×3; Leadership membuka slot bertahap; semua item bisa diperjualbelikan.

**Berubah (bila disetujui):** §3 REFERENSI-GAME.md direvisi — 9 Graha menjadi 9 afinitas dengan roster mercenary masing-masing, bukan 9 karakter tetap; ditambah satu seksi baru tentang Resonansi Graha dan pemisahan party cerita vs party pemain.

## Keputusan yang diminta dari Arjuna

1. Setuju dengan prinsip **Graha = afinitas, bukan 9 orang tetap**?
2. Target roster peluncuran: **27 mercenary (3 per Graha)** atau mulai dari **18 (2 per Graha)**?
3. Apakah **Resonansi Graha** (bonus set 2/4/6) dan **wildcard Rahu/Ketu** ikut dipakai?

Bila ketiganya disetujui, langkah berikutnya: tulis revisi ini ke `REFERENSI-GAME.md` (§3 + seksi baru), lalu susun daftar roster 27 mercenary sebagai kanon awal.

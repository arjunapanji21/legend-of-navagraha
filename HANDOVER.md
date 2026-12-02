# HANDOVER — Legend of Navagraha

Catatan serah-terima dari Muse (asisten Arjuna) untuk siapa pun yang melanjutkan
proyek ini (rencana Arjuna: Claude Opus). Ditulis 2026-12-02. Bahasa proyek:
Bahasa Indonesia. Pemilik proyek: Arjuna (@arjunaaprakarsa).

## Apa proyek ini
Browser WebGL adventure turn-based MMORPG. Definisi terkunci (Arjuna, 2026-11-28):
grafis seperti Suikoden Star Leap, battle seperti Atlantica Online (1 karakter
utama + 8 mercenary, formasi 3×3), Town & Field seperti Ragnarok Classic (trade
langsung, lapak pemain, boss field, dungeon), SEMUA item bisa diperdagangkan.
Dokumen induk: `REFERENSI-GAME.md` (§2 = cerita utama yang disetujui: sembilan
Graha sebagai NPC pemandu, pemain = Outsider, akhir Bab 1 memilih satu Graha
sebagai guru). Judul: **Legend of Navagraha**.

## Status kode (sudah jalan & terverifikasi)
- `prototype/` — Fase 0 battle: engine murni `battle-engine.mjs` (fungsi murni,
  RNG seeded), 22/22 tes lulus (`test-battle.mjs`), UI `battle-ui.html` →
  `index.html` hasil build `build-demo.mjs`.
- `phase1/` — Fase 1 Town+Field (Phaser 3.60 + Colyseus 0.15):
  - `client/index.html` — klien dunia (sumber; aset dimuat manual via Image(),
    JANGAN pakai Phaser Loader untuk data-URI besar — menggantung).
  - `server/index.js` — server Colyseus room 'world' port 2567.
  - `build-world.mjs` — membangun HTML standalone; build terakhir lokal:
    `world-fase1-standalone-v18.html` (pixel-snap camera experiment, bisa
    dimatikan; lihat di bawah).
  - Aturan keras Phaser di proyek ini: `create()` tidak boleh async tanpa flag
    `ready` + guard di `update()` (loop mati diam-diam); semua `String.replace`
    saat build WAJIB fungsi replacer; sisipan HTML dalam JS harus escape `<`.
- Battle: formasi 3×3/sisi, kematian karakter utama = wipe, proteksi baris
  melee, pola serangan hanya single/row/column/cross/splash, giliran berbasis
  AP/initiative, timer PvP ±30 dtk, grade mercenary D→C→B→A(→S), slot mercenary
  digerbang Leadership. Sembilan Graha adalah NPC cerita, BUKAN unit roster.

## Referensi visual & gerak yang berlaku (PENTING)
- **Referensi definitif grafik + motion: Alabaster Dawn** — video Gaming Rogue
  https://www.youtube.com/watch?v=2gu00wjwVP4 (Arjuna: "here's the graphic and
  motion of the game that i want!"). Ringkasan studi: `STUDI-ALABASTER-DAWN.md`.
  Intinya: sprite lukis resolusi tinggi HALUS (bukan pixel chunky), chibi
  2,5–3 kepala, kamera top-down miring ±45°, gerakan dasar = LARI snappy
  4–6 pose (langkah terbaca, bob kecil, badan condong ke depan), gerakan
  sub-piksel halus sinkron tanah (tanpa sliding), kamera follow halus
  (pixel-snap v18 BUKAN standar), idle nyaris diam, juice di VFX.
- Desain hero terbaru (arah yang dipilih Arjuna 2026-12-02): gaya Ragnarok
  Classic chibi ±2,5 kepala, kamera 45° — jangkar 8 arah di
  `character-redesign/sheet-45-ro/dir-*.png` (560×760, figur 640, kaki y=700).
- Sampel gerak terbaru: `character-redesign/sheet-ro-run/` (lari SE 6 pose:
  contact→absorb→flight ×2, GIF 70 ms versi tanah bergeser) dan
  `character-redesign/sheet-ro-walk2/` (jalan E 6 pose, GIF 80 ms).
- Spek karakter kanonik: rambut hitam runcing berantakan, mata amber, syal merah
  melilit leher SATU kali dan ujungnya menggantung LURUS (dada untuk tampak
  depan, punggung untuk belakang/samping) berakhir di garis sabuk, TANPA efek
  angin; pauldron perak SATU di bahu KIRI karakter; vambrace EMAS di lengan
  KANAN; liontin pecahan bintang kecil di dada; pedang pendek di pinggang kanan.
  Aturan gait: pasangan kontralateral (kaki kanan maju = tangan kiri maju);
  pauldron/vambrace TIDAK bertukar sisi mengikuti ayunan.
- Studi pendukung di root repo: `STUDI-PIXEL-PLUGIN.md` (beat siklus jalan:
  Contact→Recoil→Passing→High Point; timing per frame), `STUDI-GAMEDEV-SE.md`
  (fixed timestep, sinkronisasi delta Colyseus, formula damage — hindari jurang
  ATK−DEF), `STUDI-PERSPEKTIF-25D.md`, `STUDI-VIDEO-KARAKTER-AI.md`, dan
  `character-redesign/SPEC-SHEET-PRODUKSI.md`.

## Yang sudah DITOLAK Arjuna (jangan diulang)
- Sprite pixel-art dan konversi pixel dari gambar lukis ("jelek") — targetnya
  sprite lukis halus resolusi penuh.
- Flipbook watercolor 8 frame per arah dari generate terpisah-pisah: karakter
  "boiling" antar-frame. Metode yang diterima: SATU sheet digenerate dalam
  SATU tarikan (satu tangan) lalu diiris (lihat `sheet-ro-run/slice_walk.py`:
  flood-fill tepi + labeling komponen + belah lembah rekursif + registrasi).
- Rig cutout 2D dan mesh 3D Tripo (motion-nya disetujui, mesh-nya ditolak).
- Edit/patch lokal pada pose — pose harus digenerate ulang dengan prompt
  lengkap bila salah.
- Generate video untuk akun ini tidak tersedia (403 wilayah) — jangan coba
  `generate_video`.

## Tidak ikut ter-push (hanya ada di mesin Muse)
Folder lokal `~/workspace/game-mmorpg-turnbase/` total ±691 MB. Yang sengaja
tidak diunggah: berkas video teaser mentah & render (teaser/), model 3D
(`character-redesign/blender3d/hero-h25.glb`, `hero-rigged.blend`), ratusan
gambar generasi antara di `character-redesign/`, dan build standalone lama.
Semua kode sumber, dokumen, skrip iris/build, dan aset karakter kunci ikut
ter-push. Build standalone terbaru dapat dibuat ulang: `node phase1/build-world.mjs`.

## Cara menjalankan
- Battle: buka `prototype/index.html` (standalone, tanpa server).
- Dunia: `node phase1/build-world.mjs` lalu buka hasil build-nya; multiplayer:
  `node phase1/server/index.js` (port 2567) — klien solo tetap jalan tanpa server.
- Tes battle: `node prototype/test-battle.mjs` (harus 22/22).

## Langkah berikutnya yang masuk akal
1. Nilai sampel lari SE (`sheet-ro-run`) bersama Arjuna; bila disetujui, produksi
   siklus lari 8 arah dengan metode sheet-satu-tarikan yang sama (jangkar dari
   `sheet-45-ro/`), 6 pose per arah, timing ±70 ms.
2. Integrasikan ke `phase1/client/index.html`: ganti atlas hero lama dengan
   frame baru, matikan pixel-snap sebagai default (follow halus), sinkronkan
   laju siklus dengan kecepatan gerak 285 px/dtk.
3. Idle cukup 1 pose + napas 1–2 px (sesuai referensi).

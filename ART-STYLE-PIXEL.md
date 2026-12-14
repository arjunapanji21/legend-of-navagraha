# Legend of Navagraha — Art Style Bible (Pixel Art)
**Status: DRAFT untuk persetujuan Arjuna — 2026-12-12**
**Menggantikan:** art direction lama cat air HD-2D gaya Suikoden Star Leap (README.md + REFERENSI-GAME.md §7)

Repo: https://github.com/arjunapanji21/legend-of-navagraha — head d411cc9, 20 commit
Fase 0 (battle 3×3) dan Fase 1 (Town & Field Phaser + Colyseus) selesai secara teknis — yang dirombak hanya visual, bukan sistem.

Skill acuan: `~/workspace/custom-skills/webgl-character-generator/` (SKILL.md + references/webgl2-paperdoll-pipeline.md)
— diinstal dari `webgl-character-generator.zip` yang dilampirkan Arjuna 2026-12-12.

---

## 1. Keputusan inti

**Dari:** ilustrasi cat air full-body, soft wash, outline lembut.
**Ke:** **hi-bit HD pixel art, semi-chibi 3.5 kepala, kamera 45° top-down 3/4** — gaya Ragnarok Online / Final Fantasy Tactics.

Alasan: karakter yang dilampirkan Arjuna sudah dalam gaya ini, dan dunia harus mengikuti karakter — bukan sebaliknya. Pixel art juga jauh lebih konsisten untuk MMORPG: satu mannequin bisa dipakai ulang untuk semua NPC / mercenary / player via paper-doll, dan tile dunia bisa di-tile tanpa blur.

**Yang TIDAK berubah:** cerita Navagraha (9 Graha, Orang Luar, Gerhana Besar), battle 3×3, Town & Field, ekonomi player-driven. Hanya kulit visualnya.

## 2. Jangkar karakter (sudah disetujui Arjuna via gambar)

Semua gambar 1248×832, grid 4×2, background putih murni — urutan arah sesuai skill:
Atas: S (depan) | SE | E | NE — Bawah: N (belakang) | NW | W | SW

| Gambar | Isi |
|---|---|
| `Ubah_outfit_menjadi_versi_wanita_1e6cb06f.jpg` | **Hero wanita** — rambut merah-oranye ponytail panjang, armor baja perak + biru steel, trim emas, syal krem, sabuk coklat, boots coklat |
| `Create_pixel_art_character_sheet_31913966__1.jpg` | **Hero pria** — rambut merah-oranye spiky, ikat kepala navy, armor yang sama persis (pauldron coklat, breastplate perak, tunik biru, celana beige, boots coklat) |
| `Editing_pixel_art_mannequin_char__828cbed0.jpg` + `Pixel_art_character_grid_layout_a027576c.jpg` | **Mannequin base pria** — botak, kulit abu-abu netral (untuk shader recolor), kaos tanpa lengan abu-abu + celana pendek abu-abu gelap, bertelanjang kaki. Ini template yang TIDAK boleh diubah pose-nya — semua hair / outfit / senjata menempel di atasnya. Versi wanita mengikuti prompt 1B di skill (bahu lebih sempit, rahang lebih lembut, camisole). |

**Ciri pembeda hero yang harus dipertahankan di semua varian:**
- Rambut merah-oranye (bukan pirang / coklat generik) — identitas Orang Luar
- Armor perak-biru + emas — bukan armor abu-abu polos
- Ikat kepala navy (pria) / ponytail panjang (wanita)
- Proporsi semi-chibi 3.5 kepala, kepala besar, mata besar — bukan proporsi realistis

## 3. Standar keras (dari skill — berlaku untuk SEMUA aset)

1. **Kamera:** 45° top-down 3/4, terlihat ubun-ubun kepala + lereng bahu, torso foreshortened, kaki di bidang tanah 3/4. JANGAN eye-level turnaround.
2. **Grid:** strict 4×2 seperti §2. Jangan ubah urutan arah.
3. **Proporsi:** semi-chibi 3.5 kepala, sel 64×64 s/d 128×128 px (gambar referensi Arjuna 1248×832 adalah preview resolusi tinggi — aset game dinormalisasi ke ukuran sel ini), pixel cluster tajam, TIDAK blur.
4. **Outline:** warm dark burgundy-brown / charcoal-brown, bukan hitam murni, bukan outline tipis abu-abu.
5. **Background:** putih murni #FFFFFF saat generate, lalu di-key-out jadi transparan. Tanpa teks, label, atau bayangan lantai di sheet.
6. **Pivot:** titik kontak tanah di tengah antara kedua kaki, anchor ternormalisasi (0.5, 0.85).
7. **Shading:** 3-stop (shadow / mid / highlight) — ini yang memungkinkan palette-swap di shader. Tanpa gradien halus / wash cat air.

## 4. Palet kunci (diambil dari gambar hero)

| Peran | Warna acuan |
|---|---|
| Rambut hero | merah-oranye: shadow #8A3B1E, mid #C75A2A, highlight #E88A4A |
| Armor baja | perak: shadow #6E7A86, mid #A8B4C0, highlight #D6DEE6 |
| Kain / tunik | biru steel: shadow #2F4A5E, mid #4A6B84, highlight #6E93AD |
| Trim emas | shadow #8A6420, mid #C99A3A, highlight #E8C86A |
| Kulit / sabuk | coklat: shadow #4A2A1A, mid #7A4A2B, highlight #A8764A |
| Celana | beige: #B8A67E / #D8C49A |
| Kulit | peach: shadow #D89A7A, mid #F2C9A0, highlight #FFE0C0 |
| Outline | burgundy-brown gelap #3A2222 / #4A2A2A |
| Mannequin netral | abu-abu #4A4A4A → #E5E5E5 (untuk di-swap shader, BUKAN warna final) |

Aturan palet dunia: **pakai ramp yang sama.** Rumput, kayu, batu, atap — semuanya di-shading 3-stop dengan outline yang sama. Jangan bawa palet pastel cat air lama ke tile baru.

## 5. Art style dunia — harus disesuaikan ke karakter

Ini konsekuensi langsung dari keputusan Arjuna: dunia lama (peta lukisan cat air + props) **tidak cocok lagi** dan harus digambar ulang dalam aturan yang sama.

| Elemen dunia | Aturan baru |
|---|---|
| **Tile tanah / plaza / jalan** | Pixel tile 3/4, cluster tajam, 3-stop shading, outline burgundy-brown di tepi tile yang menonjol. Tanpa wash / tekstur kertas. |
| **Rumah, lapak, air mancur, pohon** | Props terpisah seperti sekarang (collider di pangkal, depth 2.5D) — tapi digambar sebagai pixel art dengan sudut 45° yang sama, atap / dinding / daun dalam ramp palet §4. Pohon: kanopi pixel cluster, bukan blob cat air. |
| **Air, api, cahaya** | Pixel animasi frame-by-frame (bukan glow blur). Air: 2–3 frame tile bergantian. |
| **Monster / MVP / dungeon** | Ikuti mannequin + grid 4×2 yang sama bila humanoid; bila beast, tetap 45° 3/4, outline dan shading yang sama, ukuran dibedakan lewat skala sel (bukan lewat gaya lain). |
| **NPC Graha (9 Graha)** | Full-body pixel seperti hero, tapi siluet + palet khas per Graha (Surya emas, Chandra perak-biru, Mangala merah, dst.) — mereka NPC poros, jadi harus langsung dikenali dari jauh di town. |
| **UI** | UI kertas-perunggu Fase 0/1 perlu dievaluasi: panel, font, dan ikon harus jadi pixel-UI yang senada (border pixel, font pixel / sans tegas, tanpa tekstur kertas cat air). Diputuskan terpisah — jangan campur UI lama dengan sprite baru. |
| **Lighting / cuaca** | Jangan pakai overlay blur / vignette lembut. Kalau ada malam / gerhana, pakai palette-swap per tile (ramp gelap) — konsisten dengan shader palette-swap karakter. |

**Tes kecocokan cepat:** letakkan sprite hero di atas tile dunia baru. Kalau hero terlihat "tempelan" (outline / shading / skala beda), tile-nya yang salah — bukan hero-nya.

## 6. Pipeline karakter (dari skill)

1. **Mannequin pria + wanita** dikunci sebagai referensi Img2Img — pose / posisi kepala / grid TIDAK boleh bergeser.
2. **Layer modular (paper-doll):** hair (abu-abu netral → swap warna), top, bottom, headgear, back_gear, weapon — masing-masing sheet 4×2 sendiri.
3. **Ekstraksi:** key-out putih (RGB ≥245 → alpha 0), kurangi piksel mannequin base (script Pillow di `references/webgl2-paperdoll-pipeline.md`), normalisasi ukuran grid + pivot.
4. **Runtime WebGL2:** JANGAN gambar 7 quad per karakter per frame. Bake sekali saat loadout berubah ke satu texture via FBO offscreen (`PaperDollBaker`), `gl.NEAREST`, `blendFuncSeparate`, lalu render 1 quad per karakter.
5. **Z-order per arah:** South (0,1,2,7): back_gear dulu, baru body. North (3,4,5): back_gear setelah headgear — supaya ransel / jubah tidak hilang di belakang torso saat jalan ke utara. West (6): weapon di belakang body.
6. **Palette-swap GLSL:** 3-stop luminance ramp (`u_shadowColor / u_midColor / u_highlightColor`) untuk skin, hair, dan kain yang bisa di-dye.

## 7. Yang harus diganti di repo (dampak)

- `prototype/assets/` — atlas hero cat air → atlas pixel hero pria/wanita + mannequin.
- `phase1/client/` — peta town/field + props cat air → tileset + props pixel; sprite pemain lain (Colyseus) harus pakai baked texture yang sama.
- `ui-design/ui.html` — evaluasi ulang ke pixel-UI (lihat §5).
- `REFERENSI-GAME.md §7` + `README.md` — update art direction dari "cat air Suikoden Star Leap" ke "hi-bit pixel art 45° 3/4" setelah Arjuna menyetujui bible ini. **Belum diubah di repo — menunggu persetujuan.**
- Sistem battle, mesin, server Colyseus, dan format data formasi TIDAK berubah.

## 8. Langkah berikut (usul — belum dikerjakan)

1. Arjuna setujui / koreksi bible ini.
2. Kunci mannequin pria + wanita sebagai referensi tetap.
3. Buat 1 tileset dunia pixel contoh (town plaza + 1 rumah + 1 pohon + jalan) + hero berdiri di atasnya — bukti kecocokan sebelum batch besar.
4. Baru setelah itu: batch NPC Graha, mercenary, monster, lalu ganti aset di repo (via browser, sesuai aturan upload GitHub Arjuna).

---

*Dokumen ini dibuat lokal di `~/workspace/projects/legend-of-navagraha/ART-STYLE-PIXEL.md`, belum di-upload ke GitHub.*

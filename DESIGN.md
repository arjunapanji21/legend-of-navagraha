# Legend of Navagraha — DESIGN

Sumber kebenaran desain untuk agen pengembang (termasuk Muse). Baca file ini sebelum mengubah apa pun. Jika ada konflik dengan dokumen lain, yang berlaku: keputusan terbaru Arjuna (lihat HANDOVER.md) > DESIGN.md > dokumen studi/referensi.

## 1. Visi

Game browser MMORPG turn-based, dibangun dengan klien Canvas 2D (bukan
Phaser — Phaser sudah dilepas dari world sejak migrasi isometric
2026-12-25) dan Colyseus (server).
- Dunia: Town (kota) dan Field (padang) isometric 2.5D, satu map = satu room Colyseus.
- Battle: formasi 3×3, 1 karakter utama + 8 mercenary, aturan di `prototype/battle-engine.mjs`. Battle 3×3 ini tetap dan tidak ikut berubah oleh migrasi isometric.
- Ekonomi: seluruh item bisa diperdagangkan antar pemain (trade, lapak persisten, mail).
- Cerita: pemain adalah "Orang Luar"; sembilan Graha adalah pemandu cerita (lihat REFERENSI-GAME.md).

## 2. Gaya visual (keputusan terbaru)

- Pixel art hi-bit HD, semi-chibi ±3,5 kepala, dunia isometric diamond
  2.5D (tile 128×64, depth = gx+gy, footprint diamond, occlusion reveal,
  siang-malam/cuaca). Bukan lagi top-down 3/4.
- Bahasa genre isometric mengacu Samsara Saga dengan identitas visual
  Navagraha sendiri (altar Graha, lentera, umbul-umbul) — bukan meniru
  aset/palet/UI mereka.
- Anchor sprite karakter (0.5, 0.85) — titik kaki menjadi acuan sorting.
- Outline gelap burgundy-brown; shading 3 tingkat (terang, tengah, gelap).
- Palet hangat, tidak terlalu jenuh. Lantai dibaca sebagai lantai; objek tinggi (rumah, pohon, air mancur) dipisah sebagai props dengan collider di pangkal.
- Watercolor HD-2D lama sudah digantikan. Jangan dipakai lagi kecuali Arjuna memutuskan sebaliknya. (Pengecualian sisa: atlas hero battle v6 di `prototype/assets/` masih watercolor — lihat status.)
- Chibi ±2,7 kepala DITOLAK Arjuna 2026-12-25 dan file-nya dibersihkan
  hari yang sama; karakter aktif kembali ke semi-chibi 3,5 kepala.
  Jangan hidupkan lagi arah chibi itu.
- Acuan: Witchbrook (suasana kota hujan, pixel art), dan Suikoden: Star Leap (acuan tambahan). Daftar lengkap di REFERENCES.md.
- Referensi gambar yang sudah disetujui: lihat ART-STYLE-PIXEL.md (masih draft, belum disetujui final).

## 3. Karakter

- Hero = mannequin semi-chibi 3,5 kepala. Idle 8D + walk 8D (fix3)
  pria & wanita aktif di klien (`character/`); cell 256.
- Percobaan diagonal lama (2026-12-14) ditolak/dihapus dan jangan
  dipakai ulang; sheet 8D yang aktif sekarang adalah hasil pipeline
  berikutnya (idle normalized + walk fix3), bukan hasil lama itu.
- Idle harus animasi frame asli, bukan efek melayang/bob.
- Run sheet belum ada.
- Karakter tetap paper-doll 8 arah (bukan sprite-stacked). Sprite-stacking hanya untuk props dunia.

## 4. Gerak dan dunia

- Server-authoritative. Input berupa intent (arah), bukan posisi absolut. Klien tidak boleh mengirim koordinat (anti-teleport).
- Tick 20 Hz. Jalan 190 px/s, lari 285 px/s (Shift).
- Map isometric: town 36×36 grid, field 40×40 grid, tile diamond
  128×64. Posisi pemain/NPC = koordinat grid float; intent = vektor
  layar. Generator: `phase1/tools/make-iso-maps.mjs`.
- Matematika isometric bersama di `phase1/shared/isometric.js`
  (grid↔screen, arah 8D, footprint diamond + sliding, depth gx+gy,
  occlusion hysteresis). Collision di `phase1/shared/collision.js`,
  logika gerak di `phase1/shared/movement.js` — dipakai klien+server.
- Klien world = Canvas 2D isometric (tile painterly + autotile edge,
  Y-sort gx+gy, occlusion reveal, siang-malam + hujan/fog, god rays,
  interactive grass). Phaser tidak lagi dipakai untuk world.
- Portal: keluar room map asal, masuk room map tujuan, tervalidasi
  server dengan token sekali pakai (`phase1/shared/portal.js`).

## 5. Battle

- Mesin murni di `prototype/battle-engine.mjs`. Jangan diubah tanpa perintah Arjuna (HANDOVER.md).
- Aturan: formasi 3×3, pola serangan single/row/column/cross/splash, AP dan inisiatif (maks 5 aktor per fase), guard, heal, party kalah bila semua mati.
- Formasi musuh bertingkat: normal 2–5, miniboss 5–9, boss 9.
- UI battle: panel aksi kanan atas, timer fase global 30 detik, SFX dan BGM prosedural WebAudio.

## 6. Prinsip UI

- HUD mengikuti `ui-design/ui.html` (7 layar: Judul, HUD Dunia, Battle, Formasi & Karakter, Tas, Lapak, Dialog & Quest).
- Bahasa UI: Indonesia.
- Elemen HUD: pelat pemain kiri atas, minimap lingkaran kanan atas, tombol ikon (formasi F, tas, quest, suara).

## 7. Aturan kerja

- Satu perubahan kecil per langkah. Jalankan tes yang terdampak saja.
- Jangan commit, push, install paket baru, atau mengubah `.env` tanpa konfirmasi Arjuna.
- Jangan ubah prototype battle tanpa perintah eksplisit.
- Setiap perubahan visual dicek di browser oleh Arjuna sebelum dianggap selesai.
- Riwayat git: pesan commit dalam bahasa Inggris, komentar kode boleh bahasa Indonesia mengikuti file yang ada.

## 8. Status (2026-12-25)

- Arah sekarang: world isometric 2.5D Canvas 2D (bukan Phaser),
  karakter mannequin semi-chibi 3,5 kepala idle/walk 8D, battle 3×3
  turn-based tetap. Chibi ±2,7 kepala ditolak + dibersihkan 2026-12-25.
- Teruji (tes murni): isometric 63, movement 55, collision 66,
  events 32, portal 25, battle 22, battle-boot PASS. Event script
  API v1 dialog NPC dan portal tervalidasi server sudah terpasang.
- P0 tahap 1 — merge Mac→VM: SELESAI 2026-12-25. File Mac-only masuk
  ke repo VM (`archive/legacy-verify/` 35 file,
  `prototype/assets/hero-frames-atlas-v6.webp`,
  `phase1/tools/make-props.mjs` + `pixel-lib.mjs`,
  `.claude/skills/navagraha-{assets,dev,logic,motion,qa}/SKILL.md`,
  HANDOVER Mac lama diarsipkan sebagai
  `archive/HANDOVER-mac-2026-12-14.md`); file VM yang lebih baru
  tidak ditimpa. Detail: HANDOVER.md entri merge 2026-12-25.
  Belum di-commit — commit/push menunggu konfirmasi Arjuna.
- P0 berikutnya belum beres: boot server Colyseus + multiplayer
  nyata belum teruji di VM, belum ada akun/persistence server,
  hasil battle masih dipercaya klien, formasi panel belum berlaku
  di standalone battle, performa/mobile belum diukur.
- Aset dirujuk tapi belum ada: klien menunjuk
  `prototype/assets/hero-frames-atlas-v8.webp`,
  `assets/hero-dir-atlas-v3.webp`, `assets/avatar.png` — ketiganya
  tidak ada di Mac maupun VM; yang kembali dari Mac hanya atlas
  watercolor v6. Hero battle masih watercolor, bertentangan arah
  pixel/isometric; perlu keputusan Arjuna.
- Belum: quest/Graha lanjutan di atas event API, run sheet,
  autotile 47-tile penuh, aset final props, dan upgrade colyseus
  ke 0.18 (12 kerentanan npm audit, breaking change).

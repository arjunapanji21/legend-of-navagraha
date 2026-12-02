# Studi: willibrandon/pixel-plugin — Pengetahuan Animasi Frame-by-Frame

Repo: https://github.com/willibrandon/pixel-plugin (di-clone ke `~/workspace/research/pixel-plugin/`, dibaca 2026-12-02).
Isinya: plugin Claude Code + server MCP Aseprite untuk pixel art. Pengetahuan yang bisa dipindah ke produksi kita
ada di `skills/pixel-art-animator/` (SKILL.md, reference.md, examples.md) dan `skills/pixel-art-exporter/`.
Catatan: medianya pixel art + Aseprite — yang kita ambil adalah ILMU ANIMASINYA (struktur beat, timing, prinsip),
bukan gaya pixel-nya (karakter kita tetap ilustrasi watercolor).

## 1. Struktur beat siklus jalan (paling penting)
Siklus 8 frame versi repo (Example 5 "8-Frame Smooth Walk"), timing rata 75 ms:
1. **Contact** — kaki depan menapak, tubuh di titik TERENDAH
2. **Recoil** — tubuh menyerap benturan, sedikit memampat (squash halus)
3. **Passing** — kaki berpapasan, tubuh mulai naik
4. **High point** — tubuh di titik TERTINGGI, kaki hampir rapat vertikal
5. **Contact** sisi sebaliknya
6. **Recoil** sebaliknya
7. **Passing** sebaliknya
8. **High point** sebaliknya → kembali ke 1

Versi 4 frame: Contact → Down → Passing → Up.
Peta ke siklus rig kita (24 frame): f6/f18 = Contact, f9/f21 = Recoil→Passing, f12/f0 = Passing/High.
Bob pinggul 2-ketuk rig kita (turun saat kontak, naik saat passing) SUDAH sesuai teori ini.
**Kegunaan QC: nilai tiap frame dari PERAN BEAT-nya** — mis. frame recoil yang terbaca "angkat lutut" berarti
ketinggian kaki salah untuk beat itu (kasus w5 kita kemarin persis ini).

## 2. Disiplin timing (durasi per frame, bukan FPS global)
- **Walk: timing RATA** 75–100 ms/frame (8 frame → 75 ms; 4 frame → 100 ms). Ritme yang rata = langkah yang berirama.
- **Idle: 400–500 ms**, arah **ping-pong**, geser vertikal halus 1–2 px (napas).
- **Attack: timing VARIABEL** — antisipasi 150 ms → hantaman 30 ms → follow-through 80 ms → pemulihan 120 ms.
- **Jump**: tahan di puncak 200 ms (hang time); **impact**: 30–50 ms.
- **Ease in/out** dicapai lewat durasi variabel (lambat di ujung, cepat di tengah), bukan menambah frame.
- Phaser mendukung durasi per frame dari metadata atlas — timing ini bisa disimpan di data animasi kita,
  bukan satu frameRate untuk semua aksi.

## 3. Panduan jumlah frame (reference.md)
| Aksi | Frame | FPS | Catatan |
|---|---|---|---|
| Idle | 2–4 | 4–6 | halus, looping |
| Walk | 4–8 | 10–12 | rata, berirama |
| Run | 6–12 | 12–15 | |
| Attack | 3–8 | 12–20 | hantaman cepat, pulih lambat |
| Death | 5–10 | 8–12 | TIDAK looping |
| Spell cast | 4–10 | 10–15 | bangun → lepas → pulih |

## 4. Prinsip animasi klasik (versi pixel, tetap berlaku untuk kita)
- **Anticipation**: 1–2 frame ancang-ancang sebelum aksi (membuat aksi terasa kuat).
- **Follow-through**: rambut/pakaian terus bergerak 1–2 frame setelah tubuh berhenti.
  (Untuk kita: ujung rambut & lipatan celana — SYAL tetap terkunci lurus oleh spec desain.)
- **Arcs**: gerak alami mengikuti busur, bukan garis lurus (ayunan lengan, lintasan lompat).
- **Squash & stretch**: deformasi 1–2 px saja untuk dampak (kompresi torso saat contact/recoil).

## 5. Konsistensi antar-frame: "linked cels"
Di Aseprite, bagian yang TIDAK berubah antar-frame (latar, wajah) memakai cel yang sama persis (linked) —
diubah sekali, berubah di semua frame. Ini jawaban frame-by-frame klasik atas masalah "boiling" kita:
bagian yang tidak boleh berubah harus BENAR-BENAR sama, bukan digambar ulang mirip-mirip.
Pola kita (pose dikunci render 3D + desain dikunci gambar referensi) adalah padanan modernnya;
prinsipnya menegaskan kenapa generate-ulang bebas selalu melayang.

## 6. Organisasi & ekspor untuk Phaser
- Animasi diorganisasikan sebagai **tag** bernama: huruf kecil + akhiran arah (`walk_e`, `idle_s`, `attack_se`),
  masing-masing dengan rentang frame + arah putar (forward / ping-pong) + durasi per frame.
- Ekspor Phaser: atlas PNG + JSON (format TexturePacker / JSON hash), `this.load.atlas(...)`,
  `anims.create({ key, frames: generateFrameNames(...), frameRate, repeat: -1 })`.
- Layout sheet: strip horizontal / grid; semua frame satu ukuran — sesuai format atlas RO kita (sel 560×760).

## Yang diubah di produksi kita (sudah diterapkan ke SPEC-SHEET-PRODUKSI.md)
1. QC frame memakai nama beat (Contact/Recoil/Passing/High) — frame dinilai dari peran beat-nya.
2. Walk 8 frame di game disetel ±80 ms/frame (di antara 75 contoh repo & 90 GIF QC kita).
3. Baris Attacking memakai pola timing variabel 150/30/80/120 ms.
4. Baris Death diperbanyak ke 6–8 frame, tidak looping; Hurt terpisah singkat.
5. Idle = 4 frame ping-pong ±450 ms dengan napas vertikal halus.

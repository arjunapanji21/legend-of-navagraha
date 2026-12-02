# Studi Video: "Create 2D Game Characters Using AI" (Chong-U — AI Oriented Dev)

Sumber: https://www.youtube.com/watch?v=ftWQpHyWcVQ (24:36, ditonton penuh 2026-12-01).
Pendamping: SPRITE-ANIMASI-8-ARAH.md (metode Scenario Labs). Keduanya bermuara ke metode yang sama.

## Inti metode (terbukti di produksi kreatornya)

1. **Satu anchor netral per karakter** (menghadap selatan dulu — "gambar terpenting"). Semua arah & animasi lahir dari anchor ini; kesalahan di sini merambat ke mana-mana.
2. **Aturan netral**: anchor TANPA efek dinamis (tanpa bola api menyala, glow, partikel, pose menyerang) — efek yang tertanam di referensi harus dibawa/dijelaskan di semua animasi turunannya dan merusak walk cycle. Senjata/efek hanya muncul di animasi attack.
3. **Arah lain dari anchor** (utara/timur/barat + diagonal kita). Cermin hanya aman untuk karakter SIMETRIS — hero kita asimetris (pauldron kiri, vambrace kanan) → gambar terpisah, sesuai aturan tetap kita.
4. **Idle & attack boleh dari model gambar** (sheet panduan 5×2, frame terakhir ≈ frame pertama untuk loop bersih), karena geraknya kecil dan di tempat.
5. **Walk cycle TIDAK PERNAH dari model gambar** — kata kreatornya: berapa pun prompt-nya, model gambar tidak akan menghasilkan siklus jalan yang benar. Ini persis pengalaman kita dengan sheet 8 pose (boiling + langkah tidak berurutan).

## Teknik walk cycle (langkah 6 video) — yang menentukan

- Alat: **fal.ai → Seedance 2.0 image-to-video**. Masukan: HANYA still anchor netral facing yang diinginkan. **Jangan sertakan gambar panduan/grid apa pun** — panduan membantu langkah gambar diam, tapi MERUSAK langkah video (ikut ter-blend ke hasil).
- Aturan prompt video (ringkasan struktur, bukan salinan): jalan DI TEMPAT; menghadap satu arah sepanjang klip; dilarang berputar/pivot/bergeser posisi; kamera diam, framing tidak berubah; latar tetap datar netral (tidak berubah jadi lantai/ruangan/horizon); bob vertikal halus; langkah kaki bergantian terbaca; ayunan lengan minimal; kain/peralatan bergoyang ringan; kaki selalu terlihat; tanpa serangan, efek, partikel, label, atau gerakan kamera.
- Hasil tipikal: klip 4–5 detik, ±80–121 frame berisi siklus yang sama berulang.
- **Memilih frame**: tentukan SATU siklus utuh (awal = frame pertama siklus; akhir = frame tepat sebelum pose awal berulang), lalu distribusikan merata 8–12 frame di antaranya. Jangan pakai semua frame; buang frame yang nyaris tidak berubah.
- Loop bersih = prompt di tempat (pose awal = pose akhir) + akhir siklus dipilih sebelum pengulangan + normalisasi.

## Gerbang normalisasi (langkah 7 video) — sama dengan pipeline kita

Urutan kreatornya: (1) pulihkan frame (potong per komponen/sel eksak, jangan percaya jarak visual); (2) hapus latar → alfa asli (chroma magenta #FF00FF disarankan; penghapus: Bria RMBG 2.0 via fal / remove.bg); (3) ukur bbox alfa per frame (tinggi tampak + posisi kaki); (4) koreksi tinggi ke tinggi referensi bersama (idle=walk=attack) — jangan akali dengan skala runtime; (5) jangkar: center X stabil + garis kaki stabil, padding seragam; (6) bangun ulang atlas + verifikasi contact sheet & GIF.
→ Pipeline registrasi sheet-v1 kita (tinggi 640, kaki y=700, pivot x=280) sudah menerapkan gerbang ini. Yang berubah hanyalah SUMBER frame: klip video, bukan sheet gambar.

## Platform untuk langkah video (per 2026-12-01)

- **fal.ai**: API-first, bayar per generasi (video = mahal menurut kreatornya; angka pasti tidak disebut di video). Kelebihan untuk kita: bisa Saya operasikan ujung-ke-ujung lewat API key Arjuna + batas anggaran; tanpa langganan.
- **Scenario**: langganan (Starter $15/bln, 1.500 kredit; Pro $45/bln + latih model kustom). Arjuna yang mengoperasikan; metode + skrip finishing-nya sudah kita pelajari.
- Keduanya memakai keluarga model image-to-video yang sama kelasnya (Seedance dsb.).

## Pemetaan ke aset kita

- 8 still `sheet-v1/dir-*.png` = anchor netral siap pakai untuk klip per facing (satu-satunya catatan: cahaya pendant di beberapa facing — versi video akan menurunkannya dari frame anchor; anchor S/E paling bersih).
- Uji termurah: SATU klip dulu (facing E — paling mudah dinilai langkahnya), pilih 8 frame, normalisasi dengan pipeline yang ada, bandingkan GIF-nya dengan walk flipbook sekarang.
- Integrasi game: manifes JSON per animasi (path, ukuran atlas/frame, kolom/baris, jumlah frame, fps) — sejalan dengan rencana cast file kita.

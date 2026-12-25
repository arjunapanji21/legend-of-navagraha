---
name: navagraha-dev
description: Entry point untuk mengembangkan Legend of Navagraha end-to-end (aset, gerak, logika, QA, perbaikan bug, refinement). Pakai skill ini pertama kali untuk setiap tugas di repo ini, lalu ikuti skill spesialis yang ditunjuk.
---

# Navagraha — alur pengembangan end-to-end

## Langkah 0: baca dulu
1. `DESIGN.md` (sumber kebenaran desain dan aturan kerja).
2. `HANDOVER.md` (status terakhir dan keputusan Arjuna).
3. `REFERENCES.md` (acuan visual dan video).
4. Jika tugas menyentuh area tertentu, baca skill spesialisnya:
   - Aset gambar (sprite, tile, prop, UI): `navagraha-assets`
   - Animasi dan arah karakter: `navagraha-motion`
   - Server, shared logic, event/NPC/quest: `navagraha-logic`
   - Tes, playtest, verifikasi browser, perbaikan bug: `navagraha-qa`

## Langkah 1: tentukan lingkup
- Tulis satu kalimat: apa yang berubah, di file mana, dan apa tanda selesainya.
- Jika tugas menyentuh `prototype/battle-engine.mjs`, berhenti dan minta perintah eksplisit Arjuna.
- Jika butuh paket baru, perubahan `.env`, commit, push, atau deploy: minta konfirmasi dulu.

## Langkah 2: kerjakan dalam langkah kecil
- Satu perubahan per langkah. Verifikasi sebelum lanjut.
- Ikuti pola yang sudah ada di repo sebelum membuat pola baru.
- Untuk perubahan kecil, jalankan hanya tes yang terdampak. Jangan jalankan seluruh suite bila tidak perlu.
- Batasi output panjang (`| tail -n 40`).

## Langkah 3: verifikasi
- Tes otomatis yang relevan (lihat `navagraha-qa`).
- Untuk perubahan yang terlihat: muat klien di `http://localhost:8080/phase1/client/index.html` dan cek visualnya. Jika server web belum jalan, minta Arjuna menjalankannya, jangan memaksa.
- Laporkan hasil apa adanya: tes lulus, tes gagal (dengan output), atau langkah yang dilewati.

## Langkah 4: serah terima
- Perbarui `HANDOVER.md` dengan status singkat (apa yang selesai, apa yang tersisa, file yang berubah).
- Perbarui `DESIGN.md` bagian Status bila ada keputusan desain baru.
- Jangan commit kecuali diminta. Pesan commit bahasa Inggris dengan baris `Co-Authored-By` sesuai aturan sesi.

## Batasan keras
- Hanya satu agen aktif dalam satu waktu, kecuali Arjuna meminta lebih.
- Jangan mengubah keputusan yang sudah diambil Arjuna (lihat HANDOVER.md, bagian aturan kerja).
- Jangan menampilkan isi kredensial atau kunci apa pun.
- Jangan menyalakan atau mematikan server yang sedang dipakai tanpa perintah Arjuna.

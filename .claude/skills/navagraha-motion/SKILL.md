---
name: navagraha-motion
description: Animasi dan gerak karakter Navagraha (walk, idle, run, arah 8 sudut, sheet mannequin, gerak pemain). Pakai saat memasang sheet animasi, mengubah logika arah, atau menyentuh gerak pemain di klien maupun server.
---

# Animasi dan gerak

## Status yang sudah disepakati
- Hero = mannequin. Walk cardinal S/E/N/W, 4 frame per arah, cell 256, baseline y=218 (`character/mannequin-hero-walk-4x4.png`, GIF di `character/animation/`).
- Diagonal (SE, SW, NE, NW) DITOLAK dan dihapus 2026-12-14. Jangan membuat ulang diagonal dengan generator yang sama, karena hasilnya selalu berubah jadi profil samping.
- Idle harus animasi frame asli. Tidak boleh efek melayang atau bob.
- Run sheet belum diterima. Jangan membuatnya tanpa perintah Arjuna.
- Sheet belum terpasang ke klien. Klien masih memakai placeholder berwarna.

## Aturan gerak (server-authoritative)
- Klien mengirim intent (arah dan lari atau tidak). Server yang menghitung posisi. Posisi absolut dari klien diabaikan (anti-teleport).
- Tick 20 Hz. Jalan 190 px/s, lari 285 px/s.
- Arah: 0:S 1:SE 2:E 3:NE 4:N 5:NW 6:W 7:SW (urutan di `phase1/shared/movement.js`).
- Gerak diuji di `phase1/shared/test-movement.mjs` (52 tes). Collision di `test-collision.mjs` (44 tes).

## Pemetaan arah ke sheet saat diagonal belum ada
- Pilih arah cardinal terdekat untuk tampilan. Logika gerak tetap memakai 8 arah.
- Jangan mengubah tabel arah di `movement.js` untuk urusan tampilan.
- Keputusan final tentang tampilan diagonal menunggu Arjuna.

## Langkah kerja
1. Baca `DESIGN.md` bagian 3 dan 4.
2. Jika menambah animasi: buat sheet dengan skrip yang bisa diulang (lihat `character/build-mannequin-hero.py`), lalu periksa frame satu per satu.
3. Pasang ke klien dengan tabel animasi yang sama dengan `ANIMS` (idle, walk, run).
4. Jalankan `node phase1/shared/test-movement.mjs` dan `node phase1/shared/test-collision.mjs`.
5. Cek di browser: gerak halus, tidak ada lompatan frame, kamera tetap di tengah atau berhenti di tepi.

## Yang tidak boleh
- Menambah teleport atau koordinat absolut dari klien.
- Mengganti anchor (0.5, 0.85) tanpa keputusan desain.
- Menghapus hasil diagonal yang sudah ditolak tanpa diminta, atau memakainya lagi.

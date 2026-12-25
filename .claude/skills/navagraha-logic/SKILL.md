---
name: navagraha-logic
description: Logika gameplay Navagraha di server Colyseus dan shared logic (room per map, portal, sinkronisasi, NPC, event script, quest, battle hookup, ekonomi). Pakai saat menambah atau mengubah perilaku game di server atau di aturan bersama.
---

# Logika gameplay

## Arsitektur
- Server: `phase1/server/index.js` (Colyseus, port 2567). Room bernama sama dengan map: `town` dan `field`, kapasitas 100 pemain per room.
- Shared (dipakai klien dan server): `phase1/shared/movement.js` dan `phase1/shared/collision.js`. Jangan menduplikasi aturan ini di klien.
- Klien: `phase1/client/index.html` (Phaser 3, satu berkas).
- Battle: mesin murni `prototype/battle-engine.mjs`. Jangan diubah tanpa perintah Arjuna.

## Aturan yang sudah ditetapkan
- Satu map = satu room. Portal = keluar room asal, masuk room tujuan.
- Server authoritative: klien hanya mengirim intent. Pesan lama `move` masih diterima sebagai alias intent.
- Handler `changeMap` dan `portal` di server saat ini masih no-op (kosong). Mengisinya adalah pekerjaan berikutnya, dan harus mengikuti aturan room per map.
- Battle: party kalah bila semua mati. Formasi musuh bertingkat (normal 2–5, miniboss 5–9, boss 9).
- Ekonomi player-driven: semua item bisa diperdagangkan. Lapak persisten dan mail adalah fase berikutnya.

## Target berikutnya (urutan dari HANDOVER.md)
1. Event script API untuk NPC, quest, dan sembilan Graha. Rancang sebagai data (JSON) yang dibaca server, bukan kode per NPC.
2. Handler portal dan pindah map yang lengkap di server.
3. Hubungkan battle ke dunia (verifikasi dulu apakah sudah terhubung; jangan berasumsi).

## Langkah kerja
1. Tulis desain singkat: data apa yang dikirim, siapa yang memutuskan, dan bagaimana diuji.
2. Ubah shared logic dulu bila relevan, lalu server, lalu klien.
3. Tambahkan tes di folder yang sama dengan pola yang ada (`test-*.mjs`).
4. Jalankan tes yang terdampak (lihat `navagraha-qa`).
5. Jika menyentuh sinkronisasi: jalankan `phase1/server/test-sync.mjs` dengan server sudah berjalan.

## Keamanan dan batasan
- Validasi semua pesan dari klien di server. Jangan percaya posisi, nilai item, atau jumlah uang dari klien.
- Jangan menyimpan kredensial di kode atau data map.
- Jangan menambah paket server baru tanpa konfirmasi Arjuna.

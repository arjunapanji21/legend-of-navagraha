---
name: navagraha-qa
description: Tes, playtest, verifikasi browser, dan perbaikan bug untuk Navagraha. Pakai setelah setiap perubahan, saat ada laporan bug, atau sebelum menandai fitur selesai.
---

# QA, playtest, dan perbaikan bug

## Tes yang sudah ada
| Area | Perintah | Jumlah |
|---|---|---|
| Gerak | `node phase1/shared/test-movement.mjs` | 52 |
| Collision | `node phase1/shared/test-collision.mjs` | 44 |
| Battle | `node prototype/test-battle.mjs` | 22 |
| Sinkronisasi (perlu server jalan) | `node phase1/server/test-sync.mjs` | 28 |
| Parser/format map dan orientasi | lihat `phase1/shared/test-collision.mjs` | termasuk |

- Tes sinkronisasi butuh server Colyseus di port 2567. Minta Arjuna menyalakannya bila belum jalan.
- Uji browser resmi: `node phase1/qa-e2e.mjs [url] [detik]` (Chrome lokal, boot klien, battle sehalaman, tanpa error JS). Butuh server web di 8080 dan `npm install` di phase1/server.
- Skrip lama `verify-*`, `probe-*`, `dbg-*`, `playtest`, `cap-*` yang memakai sandbox yang tidak ada sudah dipindah ke `archive/legacy-verify/`. Jangan dihidupkan lagi tanpa diperbaiki.
- Jangan pakai port 8080 atau 2567 untuk uji otomatis yang membuat state; qa-e2e memakai Chrome dengan port debug 9444 dan profil sementara.

## Pilihan minimal per jenis perubahan
- Ubah gerak atau collision: `test-movement` dan `test-collision`.
- Ubah server atau room: `test-sync`.
- Ubah battle: `test-battle`.
- Ubah visual saja: muat klien dan periksa di browser. Tidak perlu semua tes.

## Alur bug
1. Reproduksi. Catat langkah, map, posisi karakter, dan pesan error dari konsol.
2. Cari penyebab dengan membaca kode yang terkait. Jangan menebak tanpa bukti.
3. Buat perbaikan minimal.
4. Tambahkan tes yang gagal sebelum perbaikan dan lulus sesudahnya, bila area itu punya tes.
5. Jalankan tes terdampak. Laporkan hasilnya.
6. Catat di `HANDOVER.md` bila bug itu memengaruhi keputusan.

## Checklist sebelum "selesai"
- [ ] Tes terdampak lulus (tampilkan jumlahnya).
- [ ] Klien dimuat tanpa error di konsol.
- [ ] Karakter bergerak di Town dan Field, dan portal bekerja.
- [ ] Kamera mengikuti karakter: di tengah saat di tengah peta, berhenti di tepi saat dekat tepi.
- [ ] Tidak ada perubahan di luar lingkup tugas.
- [ ] Arjuna sudah memeriksa visual bila ada perubahan visual.

## Yang tidak boleh
- Menyatakan sesuatu lulus tanpa menjalankan tesnya.
- Menjalankan seluruh suite untuk perubahan kecil.
- Menghapus atau melemahkan tes agar lulus.
- Mematikan server yang sedang dipakai Arjuna tanpa perintah.

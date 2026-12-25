# Legend of Navagraha — Handover (2026-12-14)

Status terakhir sebelum dilanjutkan di Claude. Repo: arjunapanji21/legend-of-navagraha, branch main.

## Sudah di main (terverifikasi)
- Battle system 3x3 (prototype/) — bagus, jangan diubah tanpa perintah Arjuna.
- Tier 1 movement + character sync: intent-based server-authoritative, 20Hz, walk 190 / run 285 px/s, 8-dir input, appearance sync, anti-teleport. Head e24fedf.
- Room per map: 1 map open world = 1 room (town/field), portal = room switch, kapasitas 100/map. Head f333206.
- Tiled + Y-sorting: town.json/field.json (tile 32px), shared collision server/client, depth = base Y, placeholder tileset. Head 07ebf67, 34 commits. Tes: movement 52 PASS, collision 44 PASS, sync 28 PASS. Visual Phaser live belum dicek.

## Art direction
- Watercolor HD-2D lama SUPERSEDED. Sekarang hi-bit HD pixel art, semi-chibi 3.5 heads, 45° top-down 3/4, anchor (0.5, 0.85), outline burgundy-brown, 3-stop shading. Detail: ART-STYLE-PIXEL.md (draft, belum diapprove final).
- Aset art lama sudah dihapus dari repo 2026-12-12 (da93dde, dac9e93, cb1c430), recoverable dari history d411cc9.
- Referensi: REFERENCES.md (Witchbrook rainy town), LEARNED-RPGJS-SPRITE-STACKING.md, REKOMENDASI-ENGINE.md. RPG-JS = borrow patterns only, jangan migrasi engine. Sprite-stacking = kandidat props dunia saja, karakter tetap paper-doll.

## Karakter (keputusan terakhir Arjuna)
- Hero = mannequin itu sendiri ("gunakan mannequin sebagai heronya"), bukan hero armor.
- Walk cardinal S/E/N/W x4 frame DISETUJUI bagus: character/mannequin-hero-walk-4x4.png (+ transparent), cell 256, baseline y=218. North diperbaiki: frame1, frame2, mirror frame1, mirror frame2.
- Animasi per arah: character/animation/per-direction/walk-{south,east,north,west}.gif
- Diagonal SE/SW/NE/NW: semua percobaan DITOLAK dan DIHAPUS 2026-12-14 atas perintah Arjuna. Generator gambar selalu mengubah diagonal jadi profil samping; composite lengan diam juga ditolak. Jangan pakai ulang hasil diagonal lama.
- Run sheet belum dikirim Arjuna. Idle harus animasi frame asli, bukan floating/bob.
- Sheet belum dipasang ke client game (client masih placeholder/tint).

## Langkah berikutnya (belum diotorisasi, tunggu Arjuna)
1. Pasang sheet mannequin ke client Town/Field (perlu keputusan tampilan diagonal: fallback cardinal terdekat atau tunggu sheet diagonal baru).
2. Idle/run motion mannequin (run menunggu sheet contoh dari Arjuna).
3. Event script API (NPC/quest/Graha) — rekomendasi Tier 1 berikutnya.
4. Sprite-stacked prop proof (1 prop dulu).
5. Update README/docs repo yang masih menyebut watercolor, setelah art bible diapprove.

## Aturan kerja Arjuna
- Upload bulk ke GitHub selalu via browser, bukan per-file API.
- Jangan post/hapus/ubah publik tanpa konfirmasi.
- Laporkan hambatan segera. Tunjukkan satu prototype, tunggu verdict sebelum batch.
- Pisahkan konteks per proyek.

## Review & bugfix 2026-12-14 (belum di-commit)
- Server: intent bergerak kedaluwarsa jadi idle sesudah 500 ms tanpa pembaruan (dulu karakter berjalan terus selama battle/tab tersembunyi). Tes sync baru (h); test-sync kini bisa jalan tanpa paket npm colyseus.js. Sync 29 PASS di server uji port terpisah. Server 2567 yang sedang jalan perlu di-restart agar perubahan aktif.
- Klien: intent idle tidak dikirim berulang (0 pesan/dtk saat diam, dulu ±15–20), beku + intent idle saat battle/panel/muat map, battle iframe dimulai dengan seed acak + tingkat koin (miniboss), validasi pesan battle, bocor tween monster, race loadMap, double boot, BGM dunia menimpa battle, localStorage tanpa try/catch, host server mengikuti host halaman.
- Rusak/usang (belum diubah): phase1/build-world.mjs (aset lama sudah dihapus), 33 skrip verify/probe/dbg/cap (path /opt/hatch + halaman standalone tidak ada), character/build-mannequin-hero.py dan teaser/*.py (path /home/hatch).

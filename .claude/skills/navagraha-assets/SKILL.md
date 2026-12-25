---
name: navagraha-assets
description: Membuat dan memasang aset visual Navagraha (sprite, tileset, props, UI) dengan pipeline skrip di phase1/tools dan character/. Pakai saat menambah atau mengganti gambar, tile, prop, atau elemen HUD.
---

# Aset visual

## Sumber aturan
- Gaya: `DESIGN.md` bagian 2 dan 3, serta `ART-STYLE-PIXEL.md`.
- Acuan: `REFERENCES.md`.

## Pipeline yang sudah ada
- Tileset: `phase1/tools/make-tileset.mjs` menghasilkan `phase1/client/maps/tileset.png`.
- Map: `phase1/tools/make-maps.mjs` menghasilkan `phase1/client/maps/town.json` dan `field.json`.
- Props: `phase1/tools/make-props.mjs` dan helper `phase1/tools/pixel-lib.mjs` menghasilkan `phase1/client/maps/props/`.
- Mannequin: `character/build-mannequin-hero.py` dan sheet di `character/`.
- Battle UI referensi: `ui-design/cap-*.mjs`.

## Aturan teknis
- Tile 32 px. Props diberi ukuran tampilan lewat data map, bukan dengan mengubah file sumber.
- Pangkal (kaki) prop harus jelas karena dipakai sebagai acuan Y-sorting dan collider.
- Karakter memakai anchor (0.5, 0.85).
- Tidak ada sprite-stacking untuk karakter. Sprite-stacking hanya kandidat untuk props, dan hanya setelah Arjuna menyetujui satu prototipe (lihat `LEARNED-RPGJS-SPRITE-STACKING.md`).
- Setiap aset baru harus punya sumber yang bisa dibuat ulang (skrip atau file sumber), bukan hanya PNG hasil akhir.
- Jangan menghapus aset lama tanpa melihat isinya dulu. Aset lama bisa dipulihkan dari riwayat git.

## Langkah kerja
1. Tentukan daftar aset yang dibutuhkan dan ukurannya.
2. Buat atau ubah skrip generator. Jalankan dan periksa hasilnya dengan melihat gambarnya (Read pada PNG).
3. Pasang ke klien (map JSON atau loader di `phase1/client/index.html`).
4. Muat ulang klien dan periksa visualnya. Minta Arjuna memeriksa sebelum dianggap final.
5. Catat di `HANDOVER.md`: aset apa yang berubah dan statusnya (draft, disetujui, atau ditolak).

## Yang tidak boleh
- Mengganti gaya tanpa keputusan Arjuna.
- Menambahkan paket gambar atau AI generator baru tanpa konfirmasi.
- Menempelkan kunci API atau kredensial ke skrip atau file aset.

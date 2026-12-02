# Studi Perspektif 2.5D — dari GameDev StackExchange #47156

Sumber: https://gamedev.stackexchange.com/questions/47156/what-is-the-view-perspective-angle-of-most-2-5d-isometric-games
(dibaca penuh 2026-12-02 atas arahan Arjuna)

## Angka-angka kunci (halaman itu tidak menyatukan framing-nya; ini rekonsiliasinya)

- **26,565° = atan(0,5)** — sudut garis diagonal tile di layar pada proyeksi **dimetrik 2:1**. Inilah sudut yang benar-benar dipakai kebanyakan game "isometrik" klasik: lebar tile = 2× tingginya, diagonal tersambung rapi tanpa celah.
- **35,264°** — elevasi kamera **isometrik sejati** (ketiga sumbu x/y/z sama panjang, 120° antar-sumbu). Lebih tegak dari yang dipakai kebanyakan game.
- **30°** — elevasi kamera yang disebut jawaban kedua sebagai yang dipakai kebanyakan game isometrik (pasangan dari rasio 2:1).
- **53,13° = atan(4/3)** — jawaban terpilih (accepted), hasil pengukuran grid di screenshot Diablo II (segitiga 3-4-5, diagonal bilangan bulat). Ini framing sudut dari sumbu lain (komplemen ±90°−35,26° ≈ 54,7°), bukan standar tile.
- Diablo II justru diperingatkan sebagai contoh buruk: ia memakai "perspective hack" (tile bawah digambar lebih besar dari tile belakang untuk meniru perspektif di atas tileset ortogonal). Diablo 1 memakai tile 56×42 px (rasio 5:4) — sudut adalah efek samping dari ukuran tile, bukan dipilih bebas.
- Ragnarok Online / Fallout / Age of Empires TIDAK dibahas di halaman itu.

## Implikasi untuk Legend of Navagraha

- Terrain kita saat ini: proyeksi oblik frontal (ala RO, bukan diamond isometrik) dengan squash 0,707 = pitch/elevasi kamera **45°** — **lebih tegak/datar-dari-atas daripada standar klasik 2:1** (squash 0,5, elevasi ±30°).
- Standar klasik yang bisa dipegang: **rasio 2:1** — bila pindah ke sana, terrain dirender ulang dengan squash 0,5 dan SEMUA prop (bangunan, lapak, karakter) digambar pada pitch yang sama (±30°), atap lebih landai terlihatnya.
- Apapun sudut yang dipilih, aturannya tetap: SATU sudut kamera untuk terrain + prop + sprite karakter, dikunci sebagai spek produksi.

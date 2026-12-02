# Studi Referensi: Alabaster Dawn — grafik & motion yang diminta Arjuna

Sumber: video YouTube Gaming Rogue "From Level 1 to UNSTOPPABLE in Alabaster Dawn"
(2:38:56), dikirim Arjuna 2026-12-02 16:40 dengan kata-kata: "here's the graphic
and motion of the game that i want!" — ini referensi DEFINITIF grafik + gerak
untuk Legend of Navagraha. Game-nya action RPG single-player dari tim CrossCode;
yang kita adopsi adalah look & feel-nya, BUKAN sistem combat-nya (game kita tetap
turn-based Atlantica sesuai definisi terkunci).

## Grafik
- **Pixel art resolusi tinggi yang HALUS** dengan shading painterly — BUKAN piksel
  chunky retro. Sprite anti-alias, gradasi lembut, ada glow & fog; dari jarak
  normal terbaca seperti game lukisan. Piksel hanya terlihat saat diperbesar.
- Proporsi **chibi 2,5–3 kepala**; kepala ±1/3 tinggi sprite; rambut besar terang;
  NPC skala sama. Dialog memakai potret anime lukis besar yang kontras dengan
  sprite kecil di dunia.
- Kamera **top-down miring ±45°** (three-quarter): atas kepala/bahu terlihat,
  tanah bidang datar (bukan isometrik sejati), sisi tebing/plateau terbaca.
- Dunia: tilemap berlapis rasa gambar tangan — batu heksagonal retak, jalan tanah
  + rumpun rumput, plateau batu dengan sisi tebing gelap, tanaman/kristal menyala,
  pohon ungu, jalan kota berbatu. Palet berganti per biome (hutan hijau → gua
  merah muda "corrupted" → arena batu kelabu berkabut).
- Palet **jenuh & kontras tinggi**: hijau vivid, pink/magenta panas, ungu, teal,
  emas hangat di atas batu gelap. Outline gelap tapi LEMBUT (bukan hitam keras).
  Bayangan oval lembut di bawah sprite. Efek cuaca/atmosfer: hujan miring, spora
  melayang, kabut tanah, tanaman berdenyut menyala, vignette merah saat kritis.

## Motion (bagian terpenting)
- **Jalan/lari**: kaki MELANGKAH jelas (contoh terjelas 2:00:06 — satu kaki
  terentang ke belakang, satu menekuk ke depan, lengan memompa, badan condong
  ke depan). Siklusnya **pendek dan snappy (±4–6 pose)**, bukan siklus panjang
  yang cair; ada bob vertikal kecil; langkah menutup tanah dengan cepat
  (±2–3 panjang badan per detik — ini kecepatan lari).
- **Gerakan halus sub-piksel** (bukan grid, bukan pixel-snap); **kecepatan kaki
  cocok dengan kecepatan tanah — tidak ada foot-sliding/gliding**.
- **Idle hampir tidak ada**: sprite berdiri tertanam, kaki rapat, paling jauh
  geseran napas sangat halus. Ekspresi adegan dialog dibawa potret besar + teks,
  bukan sprite. → Produksi idle jadi sangat ringan.
- **Kamera follow halus kontinu**, hero di tengah, tanpa pixel-snapping/stutter.
- **Serangan cepat & berlebihan**: busur slash crescent pink/magenta BESAR +
  sparkles + burst putih; petir ungu; dash/backstep = sprite meregang jadi
  streak garis kecepatan putih (slide yang disengaja, hanya untuk dash).
  Damage number melayang (putih = diberikan, merah = diterima), bar HP merah
  di atas kepala musuh.
- Musuh bergerak di dunia yang sama (gerombolan kumbang kecil, golem bos tinggi
  yang terhuyung saat kena hit); NPC berdiri atau berjalan lambat di jalur.

## Konsekuensi untuk Legend of Navagraha
1. Arah mulai-ulang terbaru (chibi ±2,5 kepala + kamera 45°) TEPAT — referensi
   ini memvalidasinya.
2. Konversi pixel chunky (sheet pixel yang ditolak "jelek") memang arah yang
   salah: referensinya adalah sprite lukis resolusi tinggi yang halus. Karakter
   kita tetap watercolor/painted pada resolusi penuh.
3. Resep jalan kita: siklus KOMPAK 4–6 pose yang snappy (bukan 8 frame cair),
   langkah terbaca, bob kecil, badan sedikit condong, dan di sisi engine:
   gerakan sub-piksel halus + stride disinkronkan ke kecepatan gerak
   (285 px/dtk saat ini) supaya tidak ada sliding.
4. Eksperimen pixel-snap v18 BERTOLAK belakang dengan rasa referensi (kamera
   Alabaster Dawn halus penuh) → jangan jadikan standar; follow halus adalah
   targetnya. Pixel-snap tetap tersimpan sebagai opsi yang bisa dimatikan.
5. "Juice" referensi ada di VFX (slash crescent, streak dash, glow, damage
   number), bukan di jumlah frame sprite — battle kita (layar terpisah,
   turn-based) menyerap ini sebagai efek skill, bukan mengubah struktur.
6. Idle cukup 1 pose + napas 1–2 px; hemat produksi besar.

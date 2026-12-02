# Studi Gameplay Dimraeth — video "From Level 1 to UNSTOPPABLE in Dimraeth"

Sumber: https://www.youtube.com/watch?v=b5H59UmJ-aQ&t=52s — channel Rogue (±30,7 rb subscriber),
video 2 jam 17 menit, ditonton & disampel di banyak titik (0:52, 3:03, 10:00, 30:00, 1:00, 1:30, 2:00, 2:15)
atas arahan Arjuna, 2026-12-02. Game: **Dimraeth** (action RPG, build eDev 0.107.x).
Video Dimraeth kedua yang dipelajari (sebelumnya gameplay 2j17m yang sama dari channel Gaming Rogue,
digali untuk keterbacaan bos, buku skill rakitan, dan angka yang terlihat).

## Grafik
- Pixel art **HD modern**: gradasi seperti lukisan, dithering, shading lembut — bukan piksel retro kasar.
  Piksel individu baru terlihat saat sprite diperbesar.
- **Pencahayaan dinamis adalah ciri utamanya**: kolam cahaya hangat/dingin dari api unggun, lentera,
  kristal biru di gua yang gelap, tepi layar jatuh ke vignette hitam. Area lain: senja oranye,
  hutan hijau terang, malam ungu. Glow/bloom di kristal, api, sihir, tebasan; partikel di mana-mana
  (percikan, asap, hujan, daun gugur).

## Karakter
- Chibi **±3 kepala**; sprite KECIL di layar (±50–60 px, ±4–5% tinggi frame), skala konstan sepanjang game.
- Yang terbaca bukan wajah/melainkan **siluet + warna jubah + senjata besar**. Wajah praktis tidak terbaca
  di ukuran main; musuh justru lebih besar dan lebih terbaca daripada hero. Bos bisa memenuhi separuh layar.

## Kamera
- Oblik sudut tinggi 3/4, lantai berlayout diamond ±2:1; objek (pohon, pilar, bangunan) naik vertikal
  tanpa foreshortening. Mengikuti pemain mulus di tengah frame; **zoom tidak pernah berubah** sepanjang 2j17m.

## Motion — temuan terpenting untuk kita
- **Jalan = shuffle cepat dan pendek.** Kaki hanya beberapa piksel; tidak terbaca sebagai bentuk tungkai —
  yang terbaca adalah piksel kaki gelap bergantian di bawah bayangan oval lembut + **bob vertikal badan**.
  Siklusnya pendek (yang bisa dibedakan hanya ±2 pose gunting), bukan walk 4/6 frame yang terartikulasi jelas.
- **Lengan TIDAK berayun secara terbaca.** Lengan senjata tetap memegang pedang/busur; lengan lain tertutup jubah.
- **Idle praktis diam.** Kehidupan saat berdiri datang dari lingkungan: api berkedip, kristal berdenyut,
  partikel jatuh — bukan dari napas karakter.
- Serangan: busur tebasan putih/hijau BESAR yang membawa geraknya; badan hanya menerjang sedikit.
  Angka damage melayang. Dash = semburan asap merah muda-putih + cincin penanda.

## Lingkungan & UI (sekilas)
- Tiga lapisan kedalaman jelas: overhang foreground gelap (kanopi/batu di tepi atas), bidang main di tengah,
  dinding/kegelapan di belakang; kolam cahaya memperkuatnya.
- HUD: slot skill berbentuk diamond (bahasa bentuk yang sama dengan quest tracker & ikon) — identitas visual
  yang konsisten; bar bos besar di tengah atas saat boss fight dengan nama kapital.

## Artinya untuk Legend of Navagraha
1. **Standar motion realistis untuk ukuran sprite kita**: di ukuran tampil final (±100 px), keterbacaan jalan
   datang dari bob badan + pergantian kaki + bayangan — BUKAN dari artikulasi tungkai yang rumit. Siklus
   pendek yang bersih mengalahkan siklus panjang yang meleleh.
2. Ayunan lengan kontralateral yang selama ini kita kejar dengan susah payah **tidak terbaca di referensi ini** —
   jangan mengorbankan konsistensi desain demi detail yang tidak terlihat pemain.
3. Idle boleh hampir diam; yang wajib hidup adalah **lingkungannya** (air mancur, api pandai besi, partikel kota).
4. Konsistensi dengan referensi Alabaster Dawn: sama-sama pixel art HD + kamera oblik 2:1 + sprite chibi kecil.
   Dimraeth menambah satu pelajaran khas: **pencahayaan dinamis** sebagai pembawa suasana.

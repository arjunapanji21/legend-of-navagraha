# SPEC Produksi Sheet Karakter — Legend of Navagraha

Disusun dari referensi yang diberikan Arjuna (2026-12-02) + pola produksi yang disetujui
("pola tencent": pose dikunci render rig 3D, desain dikunci ilustrasi 2D referensi).

## Referensi Arjuna
1. Bagan "MAN WALK CYCLES" — baris per arah pandang (Front, Front 3/4, Side, Back 3/4, Back), 12 kolom frame.
2. Sheet sprite ala Ragnarok Online (Male Ninja, Gravity) — atlas sel seragam, latar transparan, banyak arah + aksi.
3. Sheet karakter RO lengkap — banyak baris arah/aksi dalam satu atlas.
4. Sheet aksi berlabel — baris **Standing / Walking / Attacking / Hurt & Death** per arah.
5. UI "Choose Your Avatar" — layar buat karakter: daftar opsi (Gender, Skin Tone, Hair Style, Hair Color, Eyes) dengan panah kiri/kanan + pratinjau karakter hidup di kanan; panel batu gelap, label serif emas, latar ilustrasi.
6. UI profil karakter — header (nama, level + kelas, lokasi, tombol Add Friend), boneka kertas di tengah, slot perlengkapan mengapit kiri/kanan (helm, bahu, baju, celana, cincin, senjata / kalung, jubah, sarung tangan, sepatu, cincin, perisai), nama item berwarna sesuai rarity (hijau = glowing), tab bawah (Character Stats, Traits & Abilities, Achievements), navigasi bawah (Quests, Adventure, My Party, Arena, Profile).

## Struktur sheet kita
- **8 arah unik** (S, SE, E, NE, N, NW, W, SW) — tanpa mirror; asimetri desain (pauldron kiri, vambrace kanan, pedang pinggul kanan) digambar per arah.
- **Sel seragam 560×760**, figur tinggi 640 px, mahkota y=60, telapak y=700, latar transparan — format atlas ala RO.
- Baris aksi per arah (mengikuti referensi 4 + ilmu timing dari studi pixel-plugin, lihat `~/workspace/game-mmorpg-turnbase/STUDI-PIXEL-PLUGIN.md`):
  - **Walking: 8 frame** (frame siklus rig 0, 3, 6, 9, 12, 15, 18, 21), timing RATA ±80 ms/frame. Beat siklus: Contact → Recoil → Passing → High point ×2 — QC menilai tiap frame dari peran beat-nya (tubuh terendah saat Contact, tertinggi saat High point).
  - **Standing/idle: 4 frame ping-pong** ±450 ms (napas vertikal halus; pose netral = frame idle sheet-v1 yang sudah disetujui).
  - **Attacking: ±6 frame** dengan timing VARIABEL: antisipasi 150 ms → hantaman 30 ms → follow-through 80 ms → pemulihan 120 ms (perlu animasi ayunan di rig — fase berikutnya).
  - **Hurt: 2–3 frame** singkat; **Death: 6–8 frame, TIDAK looping** (perlu animasi tersentak/jatuh di rig — fase berikutnya).
- Urutan produksi: Walking semua arah dulu → idle → attack/hurt/death → atlas gabungan → integrasi game.

## Aturan desain (terkunci)
- Syal melilit leher SATU kali, ujung lurus ke bawah sampai garis sabuk, tidak berkibar.
- Pauldron perak HANYA di bahu kiri; vambrace perak penuh di lengan kanan; pedang di pinggul kanan.
- Liontin pecahan bintang amber KECIL di dada.
- Pasangan gerak kontralateral; penanda warna celana (gelap = kaki jauh) untuk arah samping.
- Metode: pose dari render rig Blender (siklus yang sama untuk semua frame) + restyle 2D dengan referensi desain arah yang bersangkutan; QC per frame sebelum rakit.

## Catatan UI (untuk jalur UI berikutnya)
- Layar buat karakter & profil perlengkapan mengikuti struktur referensi 5–6, diterjemahkan ke bahasa visual kita (kertas hangat + perunggu + serif emas, aksen merah syal) — BUKAN gaya batu gelap/pixel dari referensi; yang diambil strukturnya: opsi panah + pratinjau hidup; slot perlengkapan mengapit boneka kertas; nama item berwarna rarity; tab statistik/sifat/prestasi.

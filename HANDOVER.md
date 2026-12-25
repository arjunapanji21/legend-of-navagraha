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

## Event script API v1 — dialog NPC (2026-12-14, belum di-commit)
Keputusan Arjuna: lanjut development dulu, commit nanti. Dikerjakan di salinan
lokal VM; Mac (Projects/legend-of-navagraha) punya kerja Claude lain yang
belum tersinkron ke sini (props/tileset/maps) — sinkronkan sebelum commit.
- Baru: `phase1/shared/events.js` — data NPC + state machine dialog murni
  (client+server+tes). NPC: Surya (Graha pemandu, town 1112,708, dialog
  bercabang sapa/tugas/battle/graha) dan Pedagang Lapak (town 512,640,
  placeholder). Radius interaksi 96px. Kolom `effects` disiapkan tapi
  divalidasi ketat: belum ada tipe efek yang dikenal (v1 dialog saja,
  tanpa perubahan emas/item).
- Server `phase1/server/index.js`: pesan `interact`/`dialogChoice`/
  `dialogClose` -> `dialog`/`dialogClose`/`dialogError`. State dialog per
  pemain di server; map/jarak/node/pilihan divalidasi (anti lompat node,
  anti bicara dari jauh/map lain). Intent gerak diabaikan server selama
  dialog terbuka.
- Client `phase1/client/index.html`: marker NPC (sprite mannequin bertint +
  label nama, Y-sort baseY), prompt + tombol E / klik NPC, kotak dialog
  Indonesia (nama, teks, tombol pilihan, tutup/Esc), gerak dibeku selama
  dialog. Mode solo memakai state machine shared yang sama secara lokal.
- Tes: `node phase1/shared/test-events.mjs` 31 PASS; test-movement 52 PASS;
  test-collision 44 PASS; handler dialog server diverifikasi 9 PASS dengan
  modul Colyseus di-stub (paket server belum terpasang di VM, tidak install
  paket baru). Test-sync live dan cek visual browser BELUM dijalankan —
  visual menunggu pemeriksaan Arjuna.
- Berikutnya: sinkron Mac<->VM lalu commit (atas konfirmasi Arjuna), NPC
  Graha lain/quest di atas API ini, efek ekonomi server-side bila diotorisasi.

## Portal tervalidasi server + verifikasi battle hookup (2026-12-14, belum di-commit)
- Baru: `phase1/shared/portal.js` — validasi portal murni + token sekali
  pakai. Client kirim `portal {to}` (alias `changeMap` sama); server cek
  posisi otoritatif di rect portal map ini (+margin 24px), tujuan cocok,
  cooldown 1 dtk, tidak sedang dialog -> balas `portalOk {to,entry,token}`
  atau `portalError {error}`. Client baru leave+join room tujuan sesudah
  portalOk, membawa `portalToken` (sekali pakai, 15 dtk); join entry
  'portal' tanpa token sah mendarat di spawn awal map tujuan. Gerak dibeku
  client+server selama menunggu otorisasi/pindah. Solo tidak berubah.
- Battle hookup diverifikasi: encounter koin (elite=miniboss), seed acak +
  tier diteruskan, hasil divalidasi (sumber frame, winner P/E, sekali saja),
  EXP kemenangan 8*musuh+bonus tier, kalah +10 EXP + respawn town (pindah
  room entry spawn), gerak beku selama battle, monster respawn sesudahnya.
  Bug diperbaiki di client: (1) standalone battle tidak mengirim
  'battle-ready' sehingga overlay loading menutupi battle sampai
  timeout/fallback — kini frame onload dianggap siap; (2) bonus EXP tier
  memakai tier koin yang ditabrak, bukan klaim frame (standalone lama tidak
  mengirim tier/foes; foes tetap dibatasi 1..9). Catatan: standalone masih
  mesin lama tanpa dukungan tier/miniboss di dalam battle iframe — tier
  hanya memengaruhi EXP sampai standalone dirakit ulang dari battle-ui.
- Tes: test-portal 22 PASS (dalam/tepi/jauh/map salah/tujuan salah/
  cooldown/token), handler portal server 11 PASS via stub Colyseus,
  test-events 31, test-movement 52, test-collision 44, test-battle 22,
  node --check client inline 3/3 + server OK. Live server/test-sync dan
  cek visual browser BELUM dijalankan (paket server tidak terpasang di VM).
- Berikutnya: sinkron Mac<->VM lalu commit atas konfirmasi Arjuna; rakit
  ulang standalone battle dari battle-ui agar tier/miniboss berlaku di
  iframe; respawn kalah masih dipercaya client (belum ada verifikasi
  server untuk hasil battle).

## Idle motion mannequin (2026-12-15, belum di-commit)
- Arjuna: walking 4D sudah bagus; idle dibuat dari frame berdiri walk
  (index 1 tiap baris) secara terprogram, tanpa regenerasi:
  `character/build-mannequin-idle.py` -> `mannequin-hero-idle-4x4.png` +
  `-transparent.png` (S/E/N/W x4, sel 256) + GIF per arah
  `character/animation/per-direction/idle-{south,east,north,west}.gif`.
- Motion: napas (kepala/bahu/dada naik maks 3px di resolusi sheet,
  mereda ke nol di pinggang; kaki & baseline diam persis — bukan
  floating/bob), dada melebar ~1,2% saat tarik napas penuh, kedip mata
  frame 3 untuk S/E/W (N tanpa mata). Tempo 4 frame / 2,2 dtk loop.
- Client: `ASSETS.idleSheet` dimuat + dipanggang seperti hero sheet
  (tekstur `heroIdle`); animasi `idle-<dir>` memakai 4 frame idle,
  fallback frame berdiri walk bila sheet gagal dimuat. NPC Surya &
  Pedagang ikut `idle-S`. Walk/run/battle tidak diubah.
- Preview single-file diperbarui (idle sheet tertanam): Arjuna membuka
  preview adalah tes visualnya; verdict idle menunggu Arjuna.

## Idle dari sheet kiriman Arjuna + idle wanita (2026-12-15, belum di-commit)
- Arjuna menolak kaki idle hasil redraw ("sangat jelek") dan mengirim
  character idle sheet pria + wanita (turnaround 8 arah). Idle sekarang
  diekstrak PERSIS dari sheet itu (cardinal S/E/N/W, kaki asli menapak,
  tanpa redraw): `character/mannequin-idle-source-{male,female}.jpg` ->
  `mannequin-hero-idle-4x4{,-transparent}.png` +
  `mannequin-hero-idle-female-4x4{,-transparent}.png` + GIF per arah
  `idle-{south,east,north,west}.gif` & `idle-female-*.gif`, via
  `character/build-mannequin-idle.py`. Napas + kedip frame 3 tetap.
- Bug "kaki player belum idle" diperbaiki: `poseFor()` dulu memaksa
  `setTexture('hero')` tiap frame sehingga animasi idle player (tekstur
  heroIdle) membeku di frame walk statis; NPC tidak melewati poseFor
  jadi NPC idle tapi player tidak. Baris itu dihapus.
- Gender: player female = `idle-female-<dir>`, male = `idle-<dir>`;
  NPC default male (data NPC bisa `gender`), remote ikut gender server.
  Walk wanita belum ada sheet-nya (walk masih sheet pria).
- Preview embed kedua idle sheet + tombol "Ganti Gender (Pria/Wanita)"
  di banner (localStorage navagraha-appearance + reload).

## Walk 8D base idle (2026-12-15, belum commit)
Arjuna: idle bagus, walk lama kepala membesar; minta motion 8D gerakan sama
seperti walk 4D tapi base character idle. Ini menggantikan larangan diagonal
lama untuk base baru ini. Sheet: character/mannequin-hero-walk8d{,-female}
-transparent.png (8 baris S/SE/E/NE/N/NW/W/SW x4, sel 256, baseline 216),
script character/build-mannequin-walk8d.py (puppet terprogram sprite idle
persis: segmentasi lengan/kaki, rotasi pivot bahu/pinggul, fase contact-
passing, counter-swing, bob; diagonal dari sprite turnaround asli).
Rasio lebar kepala/tinggi: idle ~0.31, walk 4D lama ~0.35, walk8d ~0.28-0.31.
Client: walk/run 8 arah sheet baru (gender-aware), idle tetap cardinal,
fallback walk 4D lama bila sheet gagal. GIF per arah walk8d-*/walk8d-female-*.
Preview HTML embed kedua sheet. Verdict visual Arjuna pending.

## Walk 8D GENERATED (2026-12-15, uncommitted)
- Puppet walk8d rejected by Arjuna ("sangat jelek sekali... generate character
  sheetnya, bukan memaksa memotong sheet idle"). Replaced with whole
  image-generation strips per direction: character/gen-walk8d/{male,female}-<dir>.png
  (character ref = idle source sheet, motion ref = walk 4D, head stays idle-sized).
- character/build-mannequin-walk8d.py now only slices 4 frames/strip, white-keys,
  normalises (cell 256, baseline 216, height 212) -> mannequin-hero-walk8d{,-female}
  sheets + 16 GIFs. Preview rebuilt 5,270,179 bytes, sheets embedded byte-identical,
  fetch(ASSETS=0, tests movement 52/collision 44/events 31 PASS.
- Known generator weakness: several rows repeat contact pose frame1=frame3
  (legs do not fully alternate): male S/SE/E/W/NW, female S/SE/NE/NW/W.
  Directions/facing all correct incl. diagonals; knees bend naturally.

## Walk 8D ONE-FRAME-PER-GENERATE (2026-12-15, uncommitted)
- Strip version rejected too ("masih jelek juga"). Arjuna's method: generate
  1 frame per call, then combine. Done: male 32 frames generated singly
  (refs-idle/<gender>-<dir>.png crops as character reference), female f1/f2
  per direction generated singly (16) + 4 regenerations (north bald fix,
  SE/SW/NW true 3/4). Total 52 image generations.
- Generator still duplicates contact phase for f3/f4, so alternation frames
  are horizontal mirrors of the opposite-direction generated frame
  (attempts kept *-attempt1.png in character/gen-walk8d-frames/).
- build-mannequin-walk8d.py assembles gen-walk8d-frames/ -> sheets + 16 GIFs.
  Preview rebuilt 5,218,307 bytes, embedded byte-identical, fetch(ASSETS=0,
  node --check OK, tests movement 52/collision 44/events 31 PASS.
- Remaining weakness: some arm swings same-side as front leg, passing poses
  vary, heads slightly rounder than idle in some frames. Arjuna verdict pending.

## Idle saja 8D — motion walking/running DIHAPUS (2026-12-16, uncommitted)
- Arjuna: "motionnya jelek hapus seluruh motion walking/running, kita
  gunakan idle saja dulu dengan 8D". Per-frame generated walk 8D ditolak.
- Idle sekarang 8D: character/mannequin-hero-idle-8d{,-female}-transparent.png
  (8 baris S/SE/E/NE/N/NW/W/SW x4 napas+kedip, sel 256, baseline 216),
  diekstrak persis dari mannequin-idle-source-{male,female}.jpg; kedip hanya
  S/SE/E/SW/W. Script character/build-mannequin-idle.py; GIF idle-*/idle-female-*
  8 arah per gender. Idle 4x4 lama digantikan.
- Client: bergerak (kecepatan walk/run tetap) maupun diam menampilkan idle
  arah hadap 8D, gender-aware; NPC idle-S. Semua referensi sheet/anim
  walk/run dihapus dari client (intent anim 'walk'/'run' tetap sebagai
  protokol kecepatan movement/server). Avatar HUD dari frame S sheet idle.
- Dihapus lokal ke recoverable trash (283 file, trash_id
  20261216-100232-b82aa0a74456417b94e3419ea7754174, expiry 2027-01-15):
  sheet walk 4x4 + walk8d pria/wanita (+putih), idle 4x4 lama, GIF walk/
  walk8d semua, gen-walk8d/, gen-walk8d-frames/, build-mannequin-hero.py,
  build-mannequin-walk8d.py. Sumber idle + refs-idle dipertahankan.
  Walk 4x4 masih ada di GitHub main 4687aac; penghapusan lokal saja,
  TANPA commit — Mac<->VM merge tetap wajib sebelum commit.
- Preview rebuilt 2,852,193 bytes, idle 8D embed byte-identical,
  fetch(ASSETS=0, node --check OK, movement 52/collision 44/events 31 PASS.

## Normalisasi pixel art (2026-12-18, belum commit, verdict pending)
Tool `tools/normalize-pixel.py` + palette terkunci 48 warna
`character/palette-navagraha.json`/`.gpl` dari idle 8D pria+wanita.
Pembuktian di `character/normalized-proof/` (sheet normalisasi grid 2 & 3,
perbandingan asli vs normalisasi, swatch): warna unik 39.040/35.969 -> 48,
grid 2 direkomendasikan (nyaris identik, lebih bersih), grid 3 kehilangan
detail. Client/preview belum diganti. Detail: LEARNED-PIXEL-ART-TUTORIAL.md.

## Walking 8D pipeline terkunci (2026-12-18, belum commit)
Arjuna menyetujui grid 2 + prototype South pria ("Lumayan lah, lanjutkan").
Walking 8D pria+wanita lengkap: satu frame per generate, referensi idle
arah itu ternormalisasi, normalisasi grid 2 + palette 48, flood-fill
keying, sel 256 baseline 216 tinggi 212. Sheet
character/mannequin-hero-walk-8d-transparent.png +
mannequin-hero-walk-female-8d-transparent.png (8x4), frame mentah di
character/walk8d-frames/{male,female}-<arah>/, GIF
character/animation/per-direction/walk-{male,female}-<arah>.gif.
Idle sheet client diganti versi ternormalisasi grid2. Client: diam idle
8D, bergerak walk 8D gender-aware 8fps, run = walk 12fps (belum run
sheet), NPC idle, remote ikut. Preview rebuilt 3.146.623 bytes, 4 sheet
embed byte-identical, fetch(ASSETS=0, node --check client 3/3 preview 8/8,
movement 52/collision 44/events 31/portal 22 PASS. Tanpa commit.

## Perbaikan walking NE/N/SW (2026-12-18, belum commit, verdict pending)
Arjuna: ukuran stabil, arah lain cukup bagus, NE (kanan atas), SW (kiri
bawah), N (atas) perlu perbaikan. Diagnosis: NE F1/F3 kaki depan sama
(alternasi tak terbaca), N lengan statis menggantung + F2/F4 nyaris
identik (wanita F1 berdiri), SW stride/ayunan lemah tak simetris.
24 frame (3 arah x pria/wanita x 4) di-regenerate pipeline terkunci
(satu frame per generate, ref idle arah itu, normalize grid2+palette48+
flood keying, sel 256 baseline 216 tinggi 212; helper baru
tools/walk-frame-assemble.py, terbukti identik dengan cell lama).
Total 49 generate (termasuk regen frame salah fase; label kiri/kanan saja
tidak cukup untuk diagonal — deskripsi proyeksi 2D/oklusi + referensi pose
yang membedakan F1/F3). Frame di character/walk8d-frames/fix2/.
Dipasang ke baris NE/N/SW kedua sheet walk; baris lain terverifikasi
pixel-identik. 6 GIF walk-{male,female}-{northeast,north,southwest}
diperbarui. Preview rebuilt 3.333.035 bytes, 4 sheet embed
byte-identical, fetch(ASSETS=0, node --check client 3/3 preview 8/8,
movement 52/collision 44/events 31/portal 22 PASS. Tanpa commit.
Kelemahan sisa: alternasi diagonal terbaca via oklusi/shading kaki +
ayunan lengan (bukan label anatomis sempurna), stride contact NE/SW
agak energik/lunge, lengan passing diagonal masih moderat.

## Perbaikan walking NE/N/SW putaran 2 / fix3 (2026-12-18, belum commit)
Arjuna menolak fix2: "belum, perbaiki lagi". Diagnosis: NE/SW stride
terlalu besar seperti lunge/lari, badan condong, lengan kaku; N siku
jogging keluar + kaki jinjit. Fix3 meniru energi arah disetujui: NE dari
NW, SW dari SE (cermin gerak), N dari S dilihat belakang — tiap generate
melampirkan ref idle arah itu + cell arah referensi fase yang sama.
24 frame jalan santai: stride sedang, torso tegak, lengan rileks ayun
rendah siku sedikit menekuk, kaki depan flat (belakang toe-off natural
seperti SE/NW disetujui), alternasi terbaca, F2≠F4. Total 27 generate
(3 regen: NE pria F3 lengan menyebar, SW pria F1/F3). Frame di
character/walk8d-frames/fix3/{male,female}-{northeast,north,southwest}/,
ref idle di fix3-refs/. QC strip berdampingan NW/SE/S: energi setara.
Dipasang baris NE/N/SW kedua sheet, baris lain pixel-identik, 6 GIF
diperbarui. Preview rebuilt 3.235.555 bytes, 4 sheet embed
byte-identical, fetch(ASSETS=0, node --check client 3/3 preview 8/8,
movement 52/collision 44/events 31/portal 22 PASS. Tanpa commit.
Kelemahan sisa: ayunan lengan N dan diagonal kini sangat minim (rileks
tapi ritme ayun subtil, mirip S), stride contact F1/F3 sedikit asimetris,
siluet F1/F3 diagonal mirip dibedakan oklusi/shading+lengan, kepala NE
wanita terasa sedikit besar. Verdict Arjuna pending.

## Migrasi isometric ke engine (2026-12-25, belum di-commit)
Arjuna menyetujui arah isometric prototype (referensi bahasa genre Samsara
Saga, identitas sendiri) dan memerintahkan lanjut migrasi. Battle 3x3 tidak
disentuh. Mac<->VM belum merge — jangan commit dari satu sisi.
- Baru `phase1/shared/isometric.js`: grid<->screen (tile 128x64), arah 8D
  dari vektor layar, footprint diamond collision + sliding, depth gx+gy,
  occlusion hysteresis (buka >=40%, tutup <25%). Dipakai client+server.
- Posisi pemain/NPC = koordinat GRID float (Player x=gx,y=gy); intent tetap
  vektor layar {seq,dx,dy,run}; kecepatan 190/285 px layar dipertahankan.
- Map town 36x36 + field 40x40 format isometric (generator
  `phase1/tools/make-iso-maps.mjs`): ground kind 1-6, props 12 kind
  (house/stall/altar/lamp/banner iso + tree/fountain/pillar/crate/sign/
  fence/rock), portal/spawn/encounter koordinat grid. Spawn town (18,20),
  keluar field (3,20), keluar town (32,18). NPC Surya (20.5,17.5),
  Pedagang (14,21), radius dialog 3 grid.
- Client canvas 2D isometric (Phaser dilepas dari world): tile painterly +
  autotile edge, Y-sort gx+gy, occlusion reveal, walk/idle 8D gender,
  nameplate/HP, siang-malam + hujan/fog, dialog E, portal token, encounter
  koin->battle, remote interpolation, prediction+reconciliation grid.
- Server authoritative memakai shared iso; portal margin 0.75 grid.
- Preview single-file dibangun ulang embed tanpa fetch.
- Tes PASS: isometric 63, movement 55, collision 66, events 32, portal 25,
  battle 22. Boot server penuh belum teruji di VM (colyseus belum terinstal);
  boot visual final di webview Arjuna.
- Belum: sheet chibi 2.5-3 kepala, god rays, interactive grass, autotile
  47-tile penuh.

## Battle gagal dimuat diperbaiki + god rays/grass (2026-12-25, belum commit)
- Akar masalah: placeholder `__BATTLE_STYLE__/__BATTLE_DOM__/__BATTLE_SCRIPT__`
  di client tidak pernah diisi `preview/build-preview.py`, sehingga
  openBattle() jatuh ke iframe srcdoc 746KB yang tidak dimuat WebView HP.
- Perbaikan: builder mengekstrak battle standalone dan menanamnya sehalaman
  (CSS di-scope `#battle-host`, script dibungkus `__bootEmbeddedBattle`,
  auto-start dimatikan, result/return postMessage ke window sendiri,
  overlay disembunyikan tiap start). `battleHtml: null`, tanpa iframe/fetch.
  Retry fallback kini memulai ulang mode sehalaman; flag booted hanya
  diset setelah boot sukses.
- Bukti: `preview/test-battle-boot.mjs` (Node vm + DOM stub) — boot 9v9,
  satu giliran (fase pemain->musuh->pemain ronde 2), auto sampai selesai,
  `battle-result` terkirim. PASS.
- Fitur: god rays siang dari pohon/altar/air mancur/umbul-umbul, arah +
  kekuatan mengikuti slider waktu, debu cahaya, mati saat hujan/malam;
  interactive grass deterministik (goyang angin, menekuk + tertekan saat
  hero/NPC lewat); tile painterly bercak warna + tekstur props
  (house/stall/tree/fountain/altar/banner/pillar) lebih padat.
- Tes PASS: isometric 63, movement 55, collision 66, events 32, portal 25,
  battle 22, battle-boot PASS. Screenshot QC replica PIL
  `preview/navagraha-qc-{battle,godrays-grass}.png` (Chromium sandbox VM
  memblokir file:// dan localhost). Boot visual final di webview Arjuna.
- Belum: sheet chibi 2.5-3 kepala, autotile 47-tile penuh.

## Batch chibi 8D terpasang (2026-12-25, belum commit)
- Arjuna ACC sample chibi South, batch lengkap: idle 8D + walk 8D pria &
  wanita (74 frame final; South pria idle/walk + wanita idle dari
  chibi-prototype-south). Pipeline terkunci: satu frame per generate,
  referensi chibi South + idle arah lama, normalize grid 2 + palette 48 +
  flood keying, cell 256 baseline 216 tinggi 212, proporsi ±2,7 kepala.
  Total generate batch 91 (87 kelompok A-D + 4 regen walk wanita South
  karena v1 terlalu ramping/tinggi vs idle).
- Sheet baru terpisah (sheet lama tidak ditimpa):
  character/mannequin-hero-chibi-{idle,walk}[-female]-8d-transparent.png
  (1024x2048, 8 baris S/SE/E/NE/N/NW/W/SW x 4). Idle 4 frame breathing
  badan atas -2px, kaki tetap. Rakit: tools/build-chibi-8d.py.
  Frame mentah/normalized/cell: character/chibi-8d-frames/<gender>-<arah>/.
  GIF: animation/per-direction/chibi-{walk,idle}-{male,female}-<arah>.gif
  (16 walk + 16 idle). Contact sheet character/chibi-8d-contact-sheet.png.
- Terpasang sebagai karakter aktif client + preview (hero, NPC Surya &
  Pedagang, remote): ASSETS di phase1/client/index.html dan
  preview/build-preview.py menunjuk sheet chibi; preview dibangun ulang
  2.523.634 bytes, 4 sheet embedded byte-identical, tanpa fetch,
  battleHtml null (battle sehalaman tetap).
- Tes PASS: isometric 63, movement 55, collision 66, events 32, portal 25,
  battle 22, battle-boot PASS.
- Screenshot plaza preview/navagraha-qc-chibi-plaza.png adalah replica PIL
  (Chromium sandbox VM memblokir localhost/file://); boot visual final di
  webview Arjuna.
- Kelemahan: proporsi antar-arah belum 100% seragam (sebagian ±3 kepala,
  kaki lebih panjang: male W/NW, female NE/N idle kepala lebih besar dari
  walk-nya, male SE idle kepala lebih besar); alternasi paling lemah
  female NE F1/F3 dan male SW F3; stride E/W paling lebar; ayunan lengan
  diagonal/belakang subtil; F2/F4 passing mirip di beberapa arah.
- Belum: autotile 47-tile penuh, run sheet, merge Mac<->VM sebelum commit.

## Karakter dikembalikan ke desain lama (2026-12-25, belum commit)
- Arjuna menolak chibi 2,7 kepala yang baru terpasang dan memerintahkan
  desain karakter sebelumnya. Karakter aktif hero/NPC/remote dikembalikan
  ke mannequin semi-chibi 3,5 kepala: idle 8D normalized grid 2
  (byte-identical dengan normalized-proof grid2) + walk 8D fix3,
  pria & wanita, di phase1/client/index.html dan preview/build-preview.py.
- File chibi TIDAK dihapus (tidak diperintah), hanya tidak dipakai:
  sheet/frame/GIF/contact sheet chibi tetap di character/. Tidak ada
  referensi sheet chibi aktif di client, builder, atau preview.
- Preview dibangun ulang 2.215.950 bytes; 4 sheet lama embedded
  byte-identical, fetch(ASSETS)=0, battle sehalaman tetap.
  Screenshot plaza karakter lama:
  preview/navagraha-qc-karakter-lama-plaza.png (replica PIL).
- Tes PASS: isometric 63, movement 55, collision 66, events 32,
  portal 25, battle 22, battle-boot PASS.

## File chibi dibersihkan (2026-12-25, belum commit)
- Atas perintah Arjuna ("bersihkan file chibinya. kita fokus develop
  character yang ada sekarang"): 341 file chibi (19.615.468 bytes)
  dipindah ke recoverable trash, trash_id
  20261225-112919-f64791f2c15743928f73304b5a1e2439, expiry
  2027-01-24T11:29:19Z. Isi: chibi-prototype-south/, chibi-8d-frames/,
  chibi-8d-refs/, 4 sheet mannequin-hero-chibi-*, 32 GIF chibi-*,
  chibi-8d-contact-sheet.png, tools/build-chibi-8d.py,
  preview/navagraha-qc-chibi-plaza.png.
- Terverifikasi: 0 file bernama chibi tersisa di proyek, 0 referensi
  aktif chibi di client/builder/preview. Karakter aktif tetap mannequin
  semi-chibi 3,5 kepala (idle normalized grid 2 + walk fix3);
  fokus development karakter = desain ini.
- Preview utuh 2.215.950 bytes. Tes PASS: isometric 63, movement 55,
  collision 66, events 32, portal 25, battle 22, battle-boot PASS.

## Merge Mac→VM / P0 tahap 1 (2026-12-25, belum commit)
- File Mac-only diambil satu per satu via files.upload dari
  /Users/arjuna/Projects/legend-of-navagraha ke repo VM path sama,
  total 44 file, ukuran terverifikasi sama dengan listing Mac:
  archive/legacy-verify/* (35 file, termasuk phase1_test-img.html
  559.199 B), prototype/assets/hero-frames-atlas-v6.webp (531.790 B),
  phase1/tools/make-props.mjs (16.750 B) + pixel-lib.mjs (7.109 B),
  .claude/skills/navagraha-{assets,dev,logic,motion,qa}/SKILL.md
  (tiap folder hanya berisi SKILL.md itu), dan HANDOVER Mac lama.
- Konflik HANDOVER: versi Mac 3.863 B (2026-12-14) beda dari VM yang
  jauh lebih baru; VM TIDAK ditimpa. Salinan Mac disimpan sebagai
  archive/HANDOVER-mac-2026-12-14.md — entri "Review & bugfix
  2026-12-14" di dalamnya tidak ada di HANDOVER VM, jadi arsip itu
  satu-satunya salinan entri tersebut.
- Tidak diambil: .claude/settings.local.json (70 B, setelan lokal
  Mac, di luar inventaris merge).
- Konflik belum diputuskan: phase1/tools/make-maps.mjs dan
  make-tileset.mjs ada di kedua sisi tapi beda ukuran — Mac
  11.067 B / 14.081 B (mtime 2026-12-14T17:22Z) vs VM 8.136 B /
  5.371 B (versi tracked bersih). Bukan Mac-only, jadi tidak
  ditimpa/diambil; perlu keputusan versi mana yang kanon sebelum
  commit. DESIGN.md Mac 4.798 B dan REFERENCES.md Mac 2.481 B juga
  kalah baru dari VM, tidak diambil.
- Aset dirujuk klien tapi tidak ada di Mac maupun VM:
  prototype/assets/hero-frames-atlas-v8.webp,
  assets/hero-dir-atlas-v3.webp, assets/avatar.png. Yang kembali
  hanya atlas watercolor v6; kode client/server/battle tidak
  disentuh dalam merge ini.
- DESIGN.md + README.md VM diperbarui ke arah sekarang: isometric
  2.5D, semi-chibi 3,5 kepala (chibi ditolak/dibersihkan
  2026-12-25), battle 3x3 tetap, Canvas 2D bukan Phaser, status
  P0 tahap 1 (merge ini) selesai.
- Belum commit/push — menunggu konfirmasi Arjuna. P0 berikutnya:
  boot server Colyseus + multiplayer nyata, akun/persistence,
  validasi hasil battle di server, formasi standalone, aset
  battle, performa/mobile.

## Tahap 2: persistence + battle server (2026-12-25)
- Karakter persisten server (`phase1/server/store.js`): berkas JSON
  `phase1/server/data/characters.json` (gitignore, `NAV_DATA_FILE` menimpa),
  tulis atomik tmp+fsync+rename. Nama pilihan pemain (unik, akhiran bila
  bentrok), EXP/emas/level turunan, map+posisi+arah, penampilan, formasi.
  Token sesi 32 byte diterbitkan sekali, server hanya simpan hash SHA-256;
  client simpan token di localStorage. BUKAN akun penuh: tanpa
  password/email/pemulihan — token bocor/hilang = karakter hilang/diambil.
- Join token sah memuat karakter (klaim nama/EXP client diabaikan), posisi
  tersimpan dipulihkan di map yang sama, portal sah ke titik keluar.
  Simpan saat leave/battle/formasi/rename + posisi berkala 10 dtk.
  Solo preview tetap localStorage, nama bisa diganti (klik nama di plate),
  emas ikut tersimpan.
- Battle server-authoritative (`phase1/server/battle.js`): encounter
  dibuat server (seed kripto, tier dari zona posisi otoritatif, klaim
  tier/seed client diabaikan), client kirim niat aksi, server menjalankan
  `prototype/battle-engine.mjs` yang sama + AI fase musuh, balas snapshot.
  Hadiah server: menang EXP 8×foes+bonus tier, emas 5×foes+bonus; kalah/
  menyerah/disconnect EXP 10 + bangun di town. Timer fase 35 dtk -> auto.
  Klaim hasil client diabaikan eksplisit. Formasi tersimpan karakter
  dipakai; nama utama = nama karakter. Standalone battle dapat mode
  remote (`__startBattleRemote`/`__applyRemoteBattle`); solo tidak berubah.
- Tes baru `phase1/server/test-persistence-battle.mjs` 22 PASS (karakter
  baru, curang ditolak, portal karakter sama, encounter zona, aksi ilegal
  ditolak, auto sampai hasil server, join ulang EXP sama, token salah =
  karakter baru, token mentah tidak di berkas). Semua tes lama PASS:
  isometric 63, movement 55, collision 66, events 32, portal 25, battle
  22, formation 8, multiplayer 16, battle-boot PASS. Preview dibangun
  ulang 2.225.499 bytes.
- Belum: akun sungguhan/pemulihan, quest Bab 1, ekonomi (toko/lapak/trade),
  push GitHub (commit lokal saja tahap ini).

## Tahap 3: Quest Bab 1 (2026-12-25)
- 9 Graha jadi NPC pemandu di town (`phase1/shared/events.js` posisi/
  ikon/warna/gender + `phase1/shared/quest.js` lore/Berkah/dialog):
  Surya timur air mancur, Chandra barat air mancur, Brihaspati dekat
  altar, Mangala/Budha/Shukra/Shani/Rahu/Ketu tersebar plaza/kota;
  posisi terverifikasi tidak terblokir collision dan tidak di
  spawn/portal. Nameplate berwarna + ikon Graha; penanda `!`/`?`
  mengikuti tahap quest.
- Rantai Bab 1 (`quest.js`, logika murni bersama solo+server):
  terima tugas Surya -> menang 3 battle field -> lapor Surya
  (+100 EXP +150 emas sekali) -> temui Chandra -> pilih 1 dari
  9 Graha sebagai guru (tetap) -> Berkah awal (Surya ATK+6,
  Chandra HP+60, Mangala ATK+10, Budha AP+4, Brihaspati DEF+8,
  Shukra HP+40, Shani DEF+12, Rahu ATK+8, Ketu AP+6) berlaku ke
  karakter utama di battle server. Panel quest + tracker HUD hidup
  menunjukkan tujuan/progres/Berkah; panel Formasi menampilkan
  Berkah guru (pajangan Berkah Surya lama diganti data asli).
- State persisten: server di karakter (`store.js` quest, disanitasi
  saat load), solo di localStorage. Dialog Graha dipetakan server/
  solo dari tahap tersimpan — client hanya kirim indeks pilihan;
  lompat tahap, double-accept, double-claim reward, ganti guru, dan
  klaim `questAction` client semua ditolak/diabaikan. Progres menang
  hanya dari battle server (online) / battle solo selesai (preview).
- Tes baru: `phase1/shared/test-quest.mjs` 39 PASS (rantai penuh +
  curang + posisi), `phase1/server/test-quest.mjs` 25 PASS (rantai
  penuh lewat server asli: 3 menang field, reward sekali, Chandra,
  guru Mangala, Berkah ATK 72 di battle, join ulang persisten).
  `test-multiplayer` diperbarui ke dialog quest (17 PASS). Semua tes
  lama PASS: isometric 63, movement 55, collision 74, events 32,
  portal 25, battle 22, formation 8, persistence-battle 22,
  battle-boot PASS. Preview dibangun ulang 2.249.056 bytes;
  screenshot plaza 9 Graha replica PIL (Chromium sandbox memblokir
  localhost/file://, boot visual final di webview Arjuna).
- Belum: ekonomi (toko/lapak/trade/item), Bab 2, push GitHub
  (commit lokal saja tahap ini).

## Tahap 4 — Ekonomi dasar (25 Des 2026, commit lokal)
- `phase1/shared/economy.js` logika murni bersama solo+server: katalog
  9 item (ramuan kecil/besar, material kulit/bijih/kristal, pedang
  kayu/besi ATK+8/+18, rompi/zirah DEF+6/+14), harga toko tetap
  (sell<buy), tas/equip/HP persisten (server store + solo localStorage),
  transaksi validasi-dulu-baru-ubah (emas/item tidak pernah negatif,
  penolakan tidak mengubah state).
- Drop battle server per tier (RNG kripto; normal peluang
  kulit/ramuan/bijih, miniboss bijih terjamin, boss kristal+ramuan
  besar+bijih) masuk tas; solo tabel sama. HP karakter utama persisten:
  battle mulai dari HP tersimpan, menang = HP tersisa, kalah = pulih
  penuh di town; ramuan di luar battle memulihkan (tidak terbuang saat
  HP penuh). Equip memberi bonus ATK/DEF battle server+solo; panel
  Formasi stat/perlengkapan kini data asli, bukan pajangan.
- Toko NPC Pedagang Lapak (klik/E membuka panel Toko; validasi jarak
  server), panel Tas/Toko/Lapak hidup di client. Lapak pemain town:
  escrow item keluar tas saat pasang (maks 5), papan listing terlihat
  semua pemain town, beli atomik (listing dihapus dulu, double-buy =
  stall-gone), emas penjual masuk walau offline, batal mengembalikan
  item, listing persisten di store. Solo lapak nonaktif jujur di panel.
- Bug lama diperbaiki: `PLAYER_NAME` tidak terdefinisi membuat render
  dunia melempar tiap frame (sejak Tahap 2) -> `save.name`.
- Tes: shared/test-economy 24 PASS, server/test-economy 21 PASS
  (2 client: beli/jual/ramuan/equip/lapak/double-buy/curang/jarak/
  drop battle/HP+ATK equip di battle/persistence). Semua tes lama
  PASS: isometric 63, movement 55, collision 74, events 32, portal 25,
  quest shared 39 + server 25, battle 22, formation 8, multiplayer 17,
  persistence-battle 22, battle-boot PASS. Preview 2.274.395 bytes;
  screenshot panel tas/toko asli via CDP setDocumentContent
  (preview/navagraha-qc-{tas,toko}.png).
- Belum: trade langsung antar pemain, crafting, Bab 2, push GitHub.

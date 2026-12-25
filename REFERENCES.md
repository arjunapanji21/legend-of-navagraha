# Legend of Navagraha — References

## Video references

### 1. Witchbrook — "Just a rainy day in Mossport"
- **URL:** https://youtube.com/shorts/YdcTUQic0k8?si=D9kK_EEKxhGv-eeM
- **Title:** Just a rainy day in Mossport ☔ #pixelart #witchbrook #lifesim
- **Source:** Witchbrook (https://www.witchbrook.com/) — "Coming January 28th"
- **Saved:** 2026-12-12, by Arjuna
- **Why saved:** Pixel-art life-sim world reference — rainy town atmosphere in Mossport. Use as visual reference for Navagraha world mood / town atmosphere in the new pixel-art style (not a character or mechanic reference unless Arjuna says otherwise).
- **Notes:** Fetched 2026-12-12 — page text only gave title/description/keywords (witchbrook, pixel art, lifesim); the video visuals themselves were not transcribed. Re-watch the Short itself when using it as a visual reference.

### 1b. Suikoden: Star Leap — Official Battle Trailer
- **URL:** https://youtu.be/XvB8zMQdrmc?si=RQjcbCTT4_6wjJ3d
- **Title:** Suikoden: Star Leap - Official Battle Trailer
- **Saved:** 2026-12-14, by Arjuna
- **Why saved:** Acuan gaya battle dan karakter (HD-2D, cat air) dari arah artistik lama. Status ke depan belum diputuskan: gaya utama saat ini pixel art (lihat HANDOVER.md), jadi video ini hanya dipakai sebagai acuan tambahan sampai Arjuna menentukan.
- **Notes:** Fetch hanya mengembalikan judul; visual video belum ditranskrip. Tonton langsung saat dipakai.

### 1c. Can It Code? — "Can Nano Banana 3 Make REAL Pixel Art for Games?"
- **URL:** https://youtu.be/cr_1P_t2SoI
- **Title:** Can Nano Banana 3 Make REAL Pixel Art for Games? (channel Can It Code?, 10:23, upload 2026-12-13)
- **Saved:** 2026-12-16, by Arjuna — "Learn from this video to be able to generate character sheets and motions, sprites, tilesets, etc."
- **Learned summary:** `LEARNED-PIXEL-ART-TUTORIAL.md` in the project folder (full caption transcript + storyboard frames studied 2026-12-16).
- **Use for Navagraha:** adopt the discipline, not the style — locked palette extracted from Arjuna's idle sheet + pixel-grid recovery (median per grid cell, quantize to palette) applied to every generated frame, style-reference-first generation, per-frame QC, 47-tile autotiling for terrain. Do NOT adopt its 16-color tiny-character look; idle hi-bit base stays. No new motion until Arjuna approves the normalization prototype.

### 1d. Runecraft Studios — "How the grass in my pixel art RPG moves out of the way"
- **URL:** https://youtube.com/shorts/oUzg9owRNxI
- **Title:** How the grass in my pixel art RPG moves out of the way (channel Runecraft Studios, 1:15, upload 2026-11-15)
- **Saved:** 2026-12-17, by Arjuna — "learn from this video"
- **Learned summary:** `LEARNED-PIXEL-ART-TUTORIAL.md` (full caption transcript studied 2026-12-17). NOSTRA grass = one mesh per map, >37,000 quads, one quad per tuft, placed by script reading ground green with map number as seed, sorted into top-to-bottom bands for culling/Y-order; vertex shader sways with the same wind as trees, up to 8 characters push it aside leaving a spring-settling trail; pixel shader shifts each tuft row by whole art pixels so pixel art stays sharp; tufts in front of a character press to under half height and the mesh is cut at the feet.
- **Use for Navagraha:** world-layer candidate after motion/tileset — deterministic tuft scatter on grass tiles (seed = map name), shared wind, whole-pixel sway; Phaser version as one mesh/RenderTexture or light sprite tufts. Reinforces whole-pixel discipline at runtime.

### 1e. Runecraft Studios — "How the god rays in my 2D RPG work"
- **URL:** https://youtube.com/shorts/NQ4rZnVXSE8
- **Title:** How the god rays in my 2D RPG work (channel Runecraft Studios, 1:13, upload 2026-12-15)
- **Saved:** 2026-12-17, by Arjuna
- **Learned summary:** `LEARNED-PIXEL-ART-TUTORIAL.md` (full caption transcript + frames studied 2026-12-17). Top-down god rays without a visible sun: every object writes its height into an occluder map; each air point ray-marches 32 steps back toward the sun and loses light where an object is taller than the ray; same sun as shadows so rays rotate with time of day; gaps leave soft light pools; drifting noise clouds open wide shafts; dust only where a ray beats the haze, big soft near-eye disks drift fastest.
- **Use for Navagraha:** atmosphere phase later — needs a height field per prop (props already have base colliders); pair with the Witchbrook mood reference. Heaviest of the three techniques; do last.

### 1f. Runecraft Studios — "How my RPG shows your hero behind an object"
- **URL:** https://youtube.com/shorts/28UPHrEsSx8
- **Title:** How my RPG shows your hero behind an object (channel Runecraft Studios, 1:10, upload 2026-12-11)
- **Saved:** 2026-12-17, by Arjuna
- **Learned summary:** `LEARNED-PIXEL-ART-TUTORIAL.md` (full caption transcript studied 2026-12-17). Occlusion reveal instead of fading/dithering the whole tree or drawing a silhouette: hero body is a small grid of points tested against solid tree pixels each frame; at >=40% covered a soft round hole is cut, closing only below 25% (hysteresis, no edge flicker); tree stays 12% visible inside the hole; short open delay; stays closed in cutscenes and under bridges.
- **Use for Navagraha:** cheapest and most directly applicable of the three — our Y-sort (depth=baseY) hides the player fully behind houses/trees; add local hole/fade on tall props with the same 40/25 hysteresis and ~12% residual. Candidate world-polish feature before grass/god rays.

## Repo references (learned 2026-12-14)

### 2. RSamaium/RPG-JS (v5)
- **URL:** https://github.com/RSamaium/RPG-JS.git — branch v5, head 467cbb3, MIT, TypeScript RPG/MMORPG framework, one codebase standalone/MMORPG.
- **Learned summary:** `LEARNED-RPGJS-SPRITE-STACKING.md` in this folder.
- **Use for Navagraha:** borrow patterns only (event script API, map rooms + client prediction, Tiled maps, weather/lighting) — do NOT migrate engine; keep custom 3x3 battle + Phaser/Colyseus.

### 3. danielwh2/sprite-stacking
- **URL:** https://github.com/danielwh2/sprite-stacking.git — main, head 4293ace, MIT, agent skill: 4 pixel-art views → carved voxel slices → fake-3D rotatable sprites, 16-direction export, rain/lighting viewer.
- **Learned summary:** `LEARNED-RPGJS-SPRITE-STACKING.md` in this folder.
- **Use for Navagraha:** candidate pipeline for world props (houses, stalls, trees, fountain) in the new pixel style; characters stay paper-doll 8-direction, never sprite-stacked. Skill not yet installed — awaiting Arjuna's choice.

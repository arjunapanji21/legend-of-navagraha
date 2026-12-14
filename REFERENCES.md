# Legend of Navagraha — References

## Video references

### 1. Witchbrook — "Just a rainy day in Mossport"
- **URL:** https://youtube.com/shorts/YdcTUQic0k8?si=D9kK_EEKxhGv-eeM
- **Title:** Just a rainy day in Mossport ☔ #pixelart #witchbrook #lifesim
- **Source:** Witchbrook (https://www.witchbrook.com/) — "Coming January 28th"
- **Saved:** 2026-12-12, by Arjuna
- **Why saved:** Pixel-art life-sim world reference — rainy town atmosphere in Mossport. Use as visual reference for Navagraha world mood / town atmosphere in the new pixel-art style (not a character or mechanic reference unless Arjuna says otherwise).
- **Notes:** Fetched 2026-12-12 — page text only gave title/description/keywords (witchbrook, pixel art, lifesim); the video visuals themselves were not transcribed. Re-watch the Short itself when using it as a visual reference.

## Repo references (learned 2026-12-14)

### 2. RSamaium/RPG-JS (v5)
- **URL:** https://github.com/RSamaium/RPG-JS.git — branch v5, head 467cbb3, MIT, TypeScript RPG/MMORPG framework, one codebase standalone/MMORPG.
- **Learned summary:** `LEARNED-RPGJS-SPRITE-STACKING.md` in this folder.
- **Use for Navagraha:** borrow patterns only (event script API, map rooms + client prediction, Tiled maps, weather/lighting) — do NOT migrate engine; keep custom 3x3 battle + Phaser/Colyseus.

### 3. danielwh2/sprite-stacking
- **URL:** https://github.com/danielwh2/sprite-stacking.git — main, head 4293ace, MIT, agent skill: 4 pixel-art views → carved voxel slices → fake-3D rotatable sprites, 16-direction export, rain/lighting viewer.
- **Learned summary:** `LEARNED-RPGJS-SPRITE-STACKING.md` in this folder.
- **Use for Navagraha:** candidate pipeline for world props (houses, stalls, trees, fountain) in the new pixel style; characters stay paper-doll 8-direction, never sprite-stacked. Skill not yet installed — awaiting Arjuna's choice.

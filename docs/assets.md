[← Game Rules](game-rules.md) · [Back to README](../README.md) · [Testing →](testing.md)

# Assets

Most art is painted procedurally by our own Node scripts; the rest are temporary CC0 / CC BY placeholders.

## Where assets live

| Path | Content |
|------|---------|
| `public/assets/terrain/*.webp` | Terrain and road textures (own, `npm run paint`) |
| `public/assets/nature/painted.{webp,json}` | Trees, bushes, boulders, rocks, stone scatters, stump and log with their shadows (own painted pictures, packed by `scripts/pack-art.mjs`) |
| `public/assets/relief/painted.{webp,json}` | Mountains, peaks, hills, mesas, volcanoes, craters, stalagmites with shadows (own painted pictures) |
| `public/assets/map/painted.{webp,json}` | Mines, resource piles, campfire, visitable objects, dwellings, artifacts on the ground, chest and towns on the map with shadows (own painted pictures) |
| `public/assets/map-objects/map-objects.{webp,json}` | Owner flag pole and cloth, wandering monsters (own, animated, `npm run paint:objects`) |
| `public/assets/ui/painted/` | Panel wood, gilded frames, bronze buttons, cells (own, `npm run paint:ui`) |
| `public/assets/icons/` | Own SVG icons + game-icons.net icons (CC BY 3.0) |
| `public/icons/` | App icons for the installable web app (own, `npm run paint:icon`) |
| `public/manifest.webmanifest` | Web app manifest: name, fullscreen display, colors, icons |
| `public/assets/atlas/medieval@2x.*` | Buildings, units, resource piles — Kenney Medieval RTS (CC0) |
| `public/assets/ui/cursor*.png` | Cursors — Kenney (CC0) |
| `public/assets/sfx/`, `public/assets/music/` | Sounds and music (CC0) |
| `assets-src/` | Sources: Kenney atlas XML and license |

## Painting scripts

| Script | Command | Technique |
|--------|---------|-----------|
| `scripts/paint-terrain.mjs` | `npm run paint [terrain…]` | Noise, lit height map, faceted pebbles; seamless 512 px textures covering 4×4 tiles |
| `scripts/paint-ui.mjs` | `npm run paint:ui` | Lit height maps for wood, frames, buttons; 2× images used via CSS `border-image` |
| `scripts/paint-icons-game.mjs` | `npm run paint:icons` | Hero screen marks (primary skills, specialty kinds, empty paper-doll slots): embossed height fields lit like the 3D figures, in `icons/game`; the other game icons are painted pictures in `icons/painted` |
| `scripts/paint-icon.mjs` | `npm run paint:icon` | App icons: a gilded tower on a shield over stained wood, lit height field with 2×2 supersampling; regular (framed) and maskable (emblem inside the safe zone) |
| `scripts/paint/lib.mjs` | — | Shared noise, color and PNG helpers |
| `scripts/convert-kenney-atlas.mjs` | `npm run atlas` | Kenney XML → Pixi atlas JSON |
| `scripts/pack-town-art.mjs` | `node scripts/pack-town-art.mjs <faction> <dir>` | Packs finished town images (panorama 2000×860, cut-out buildings at atlas scale with their foot anchors, 96 px icons) into the faction's town atlas and prints its `BUILDING_SPRITES` places; used for both factions, whose towns `paint:town` now skips |
| `scripts/pack-art.mjs` | `node scripts/pack-art.mjs <atlas> <dir>… [--only <prefix>,…] [--quality <q>]` | Packs finished pictures (every `<frame>.png` becomes the frame `<frame>`) into an interface atlas at webp quality 70; used for the painted portraits and class emblems (`portraits/portraits`: 192 px portraits, 96 px emblems) and the painted icons (`icons/painted`: 96 px spell, skill, artifact, war machine, map object and town icons, 288 × 144 town list pictures that cover the list slot); a folder with an `anchors.json` gives its frames their foot anchors, `<frame>_shadow` follows `<frame>` (the painted map, nature and relief atlases) |

The terrain script accepts `--preview <dir>` to write previews instead of the final output. All painters need `cwebp`.

## Installable web app

The game can be added to a phone's home screen (Android: browser menu → Install; iPhone: Share → Add to Home Screen) and then starts fullscreen. `public/manifest.webmanifest` and the icons in `public/icons/` make this possible; `index.html` links them together with the Apple meta tags. There is deliberately **no service worker**: offline play is out of scope, every start loads the current build from the server.

## Using sprites in code

Rendering refers to art by semantic names through `src/render/sprites.ts` (e.g. tree, castle, unit names → atlas frames). Variant counts live there too (`TREE_VARIANTS`, `ROCK_VARIANTS`, `RELIEF_VARIANTS`, `TERRAIN_ROCKS`). To swap art, build a new atlas and update only this file. Recommended format for own tiles: 64×64 (128×128 in the @2x atlas), object sprites anchored at the bottom center of the tile.

On the map, the `TerrainLayer` shader blends terrain textures using small data textures (terrain weights, water depth, distance to road) to produce organic borders, beaches, animated water and roads.

## Licensing rules

- Only permissive licenses: CC0 preferred, CC BY with attribution. No GPL or CC BY-SA.
- Every third-party asset is listed in [CREDITS.md](../CREDITS.md) **before** it is committed.
- Never use files from the original HoMM3 (graphics, sound, music, fonts, maps), not even temporarily.

Where to look for more: kenney.nl, opengameart.org (filter by CC0), game-icons.net (CC BY 3.0), freesound.org (CC0), itch.io (check every license).

## See Also

- [Architecture](architecture.md) — the render layer
- [Getting Started](getting-started.md) — npm scripts
- [CREDITS.md](../CREDITS.md) — authors and licenses

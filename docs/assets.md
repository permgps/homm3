[← Game Rules](game-rules.md) · [Back to README](../README.md) · [Testing →](testing.md)

# Assets

The art is our own, apart from some interface icons: part of it is rendered by our Node scripts, part is drawn with an open image model from our own descriptions. Those icons, the sounds, the music and the fonts are third-party; [CREDITS.md](../CREDITS.md) lists them with their licenses.

## Where assets live

| Path | Content |
|------|---------|
| `public/assets/terrain/*.webp` | Terrain textures, seamless 512 px covering 4×4 tiles (own painted pictures); `road.webp` is the procedural cobblestone of the former `scripts/paint-terrain.mjs` (in the history) |
| `public/assets/nature/painted.{webp,json}` | Trees, bushes, boulders, rocks, stone scatters, stump and log with their shadows (own painted pictures, packed by `scripts/pack-art.mjs`) |
| `public/assets/relief/painted.{webp,json}` | Mountains, peaks, hills, mesas, volcanoes, craters, stalagmites with shadows (own painted pictures) |
| `public/assets/map/painted.{webp,json}` | Mines, resource piles, campfire, visitable objects, dwellings, artifacts on the ground, chest and towns on the map with shadows (own painted pictures) |
| `public/assets/creatures/battlefield.{webp,json}` | War machines, projectiles, burning ground and mounted heroes of the battlefield (own, `npm run paint:battlefield`) |
| `public/assets/creatures/<creature>.{webp,json}` | The atlas of each creature: the rendered figure with all its movements, marked frames and stride ([credits](../CREDITS.md)) |
| `public/assets/creatures/map/<creature>.{webp,json}` | Its stance on the map, 8 frames and a shadow at half the size; none for the four summoned spirits |
| `public/assets/map-objects/map-objects.{webp,json}` | Owner flag pole and cloth; the stand-ins of packs, one for each line of creatures, until their stance is loaded (own, animated, `npm run paint:objects`) |
| `public/assets/ui/painted/` | Panel wood, gilded frames, buttons, cells (own painted pictures as nine-slice `border-image` pieces; wood tiles at 128 CSS px) |
| `public/assets/battle/painted.{webp,json}` | Siege walls, gates, towers, rubble and the still spell obstacles with shadows (own painted pictures) |
| `public/assets/icons/*.svg` | Interface button icons: own SVG + game-icons.net (CC BY 3.0) |
| `public/assets/icons/painted.{webp,json}` | Painted icons: spells, skills, artifacts, war machines, map objects, towns, resources, hero screen marks |
| `public/icons/` | App icons for the installable web app (own, `npm run paint:icon`) |
| `public/manifest.webmanifest` | Web app manifest: name, fullscreen display, colors, icons |
| `public/assets/ui/cursor-*.png` | Map and battle cursors, 32 px (own painted pictures; hot spots in `src/app/cursors.ts`) |
| `public/assets/sfx/`, `public/sounds/`, `public/assets/music/` | Sounds (those of the breath and of burning ground in `public/sounds/`) and music (CC0) |

## Painting scripts

| Script | Command | Technique |
|--------|---------|-----------|
| `scripts/paint-icon.mjs` | `npm run paint:icon` | App icons: a gilded tower on a shield over stained wood, lit height field with 2×2 supersampling; regular (framed) and maskable (emblem inside the safe zone) |
| `scripts/paint/lib.mjs` | — | Shared noise, color and PNG helpers |
| `scripts/paint-battlefield.mjs` | `npm run paint:battlefield` | War machines, projectiles, burning ground and mounted heroes as small 3D scenes, both facings |
| `scripts/paint/content.mjs` | — | Lets the scripts import the content tables of the game under plain Node |
| `scripts/pack-creature.mjs` | `node scripts/pack-creature.mjs <id> <frames folder>` | Packs the rendered frames of one creature into its own atlas, with `--map` its stance into the small atlas of the map; `--check <atlas.json>…` checks written ones |
| `scripts/pack-town-art.mjs` | `node scripts/pack-town-art.mjs <faction> <dir>` | Packs finished town images (panorama 2000×860, cut-out buildings at atlas scale with their foot anchors, 96 px icons) into the faction's town atlas and prints its `BUILDING_SPRITES` places; used for both factions, whose towns `paint:town` now skips |
| `scripts/pack-art.mjs` | `node scripts/pack-art.mjs <atlas> <dir>… [--only <prefix>,…] [--quality <q>]` | Packs finished pictures (every `<frame>.png` becomes the frame `<frame>`) into an interface atlas at webp quality 70; used for the painted portraits and class emblems (`portraits/portraits`: 192 px portraits, 96 px emblems) and the painted icons (`icons/painted`: 96 px spell, skill, artifact, war machine, map object, town and resource icons and the hero screen marks, 288 × 144 town list pictures that cover the list slot); a folder with an `anchors.json` gives its frames their foot anchors, `<frame>_shadow` follows `<frame>` (the painted map, nature and relief atlases) |

All painters and packers need `cwebp`, except `scripts/paint-icon.mjs`, which writes PNG files itself.

## Installable web app

The game can be added to a phone's home screen (Android: browser menu → Install; iPhone: Share → Add to Home Screen) and then starts fullscreen. `public/manifest.webmanifest` and the icons in `public/icons/` make this possible; `index.html` links them together with the Apple meta tags. There is deliberately **no service worker**: offline play is out of scope, every start loads the current build from the server.

## Using sprites in code

Rendering refers to art by game ids and semantic names through `src/render/sprites.ts` (creature and war machine animations, map figures and stills, tree, rock and relief kinds, icons and portraits → frames of our painted atlases). Variant counts live there too (`TREE_VARIANTS`, `ROCK_VARIANTS`, `RELIEF_VARIANTS`, `TERRAIN_ROCKS`). To swap art, build a new atlas and update only this file. A frame that is missing at runtime draws as an empty texture and logs one warning per name in development (`src/render/missingTexture.ts`); the tests in `src/render/sprites.test.ts` check every frame against the atlas files.

A creature has an atlas for the battle and one for the map by its files in `public/assets/creatures/` and `public/assets/creatures/map/` and a line in `CREATURE_ATLASES` (`src/render/creatureAtlases.ts`). `creatureFigures` lists the figures it may be drawn with, the best first: the base of its line stands in when its own file cannot be loaded. A battle loads the atlases of its participants and unloads them afterwards (`src/render/figureLoader.ts`); the map does the same with the stances of the packs that stand on it (`src/render/map/stances.ts`). How the marks and the stride of an atlas are played: [visual study](mechanics/visual-study.md#marked-frames-and-the-walk).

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

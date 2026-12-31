# Visual study: animations of creatures, heroes, map objects and towns, portrait and icon framing, and the painting pipeline of stage 9

> Roadmap stage 9 · T-90…T-96 (rows written by the stage-9 closer) · Layout study: the reference game's animations and picture framing studied by function only, from the wiki's text pages; no image stored, no look copied · Research date: 2026-12-08

This study is written before the first stage-9 painter (now `scripts/paint-battlefield.mjs`, and the others) and is committed before them. It records what the reference game animates and how it frames its pictures, by function, then our own decisions: frame counts and sizes, naming, atlases, loading, display sizes, the palette and the size and speed budget. The painters build on the shared modules under `scripts/paint/` (`lib.mjs`, `render3d.mjs`, `shadow.mjs`, `atlas.mjs`, `palette.mjs`), whose header comments document their exports.

## Reference layout (by function)

The wiki has no page that lists animation groups or frame counts; its creature, object and manual pages were read for what is shown and where. Every statement below links the page it comes from. Where the pages opened are silent, that is said, and the decision in **Our design** is our own (see the `Stopped:` lines there).

### Battle creatures

- **Field and placement.** The battlefield is 11 rows of 15 hexes ([combat page](https://heroes.thelazy.net/index.php/Combat)). Each army stands on the back row of its own side, the attacking side and the defending side facing each other across the field; the hex of a stack follows its army slot and the loose or tight formation ([manual page 41](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_41), [combat page](https://heroes.thelazy.net/index.php/Combat)).
- **One or two hexes.** A creature's infobox gives its size in hexes: a foot soldier and a shooter take 1 hex ([1-hex foot creature](https://heroes.thelazy.net/index.php/Pikeman_and_Halberdier), [1-hex shooter](https://heroes.thelazy.net/index.php/Archer_and_Marksman)), a large flier takes 2 ([2-hex flier](https://heroes.thelazy.net/index.php/Griffin_and_Royal_Griffin)). War machines take 2 hexes, except the ammunition cart with 1 ([war machines](https://heroes.thelazy.net/index.php/War_Machine)).
- **What a creature does on screen.** Each creature page lists one sound per action, which names the actions the figure plays: attack, shoot, cast, defend, move, being hurt and death ([1-hex foot creature](https://heroes.thelazy.net/index.php/Pikeman_and_Halberdier), [1-hex shooter](https://heroes.thelazy.net/index.php/Archer_and_Marksman), [2-hex flier](https://heroes.thelazy.net/index.php/Griffin_and_Royal_Griffin)). Shoot is used only by shooters and cast only by casters (the slots are empty for the others). A shooter fires a limited number of shots and cannot fire with an enemy next to it ([manual page 42](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_42), [1-hex shooter](https://heroes.thelazy.net/index.php/Archer_and_Marksman)); fliers pass over obstacles such as walls ([flying](https://heroes.thelazy.net/index.php/Flying)), so their move is a flight rather than a walk. Defending is an action of its own that ends the creature's turn ([combat page](https://heroes.thelazy.net/index.php/Combat)).
- **Not covered by the pages opened:** the standing idle loop, the number of frames of each action, the corpse left on the field after death, the projectile's look and how a figure turns to face the enemy side.

### Adventure map

- **Heroes.** A hero on the map is drawn in five directions (north, north-east, east, south-east, south); the other three are mirror images of south-east, east and north-east ([hero map sprites](https://heroes.thelazy.net/index.php/Adventure_map_hero_sprites)). Heroes carry flags in their kingdom's colour ([hero](https://heroes.thelazy.net/index.php/Hero)).
- **Owned objects.** Mines, lighthouses, shipyards and creature dwellings are flagged by the player who visits them and then work for that player ([objects list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects)).
- **Looping objects.** Mills and wheels are visited weekly for resources ([windmill](https://heroes.thelazy.net/index.php/Windmill), [water wheel](https://heroes.thelazy.net/index.php/Water_Wheel)); the windmill page records a faster variant of its animation that the game does not use, so the mill turns ([windmill](https://heroes.thelazy.net/index.php/Windmill)). Water is one of the terrains, crossed only by boat ([terrain](https://heroes.thelazy.net/index.php/Terrain)); the pages opened do not say whether it moves.
- **Wandering monsters.** A stack stays where it was placed, guards a passage or object, and is fought when a hero steps next to it ([wandering creatures](https://heroes.thelazy.net/index.php/Wandering_creature)); each creature has its own map picture, listed beside its portraits ([1-hex foot creature](https://heroes.thelazy.net/index.php/Pikeman_and_Halberdier), [creature map sprites](https://heroes.thelazy.net/index.php/Adventure_map_creature_sprites)).
- **Not covered by the pages opened:** the number of walk frames, object sizes relative to a tile (the objects list gives no footprints), and which objects loop besides the mill.

### Town

- **Panorama.** The town view shows every building already built; pointing at one outlines and names it, the secondary click tells what it gives, the click opens it ([manual page 50](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_50), [manual page 49](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_49)).
- **Upgrades.** Each creature dwelling has an upgraded version listed next to it with its own cost and growth ([town page](https://heroes.thelazy.net/index.php/Castle)); the pages opened do not say in words that the upgrade replaces the basic building in the view.
- **Construction grid.** The hall shows a grid with one picture per building and a state marker on each: can be built, cannot be built yet, built ([manual page 50](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_50)).
- **Not covered by the pages opened:** looping flags, smoke and water in the panorama.

### Portraits and icons

- **Creatures.** Each creature has a large portrait and a small one besides its map picture and its dwelling picture ([1-hex foot creature](https://heroes.thelazy.net/index.php/Pikeman_and_Halberdier), [2-hex flier](https://heroes.thelazy.net/index.php/Griffin_and_Royal_Griffin)): the large one in recruitment and the creature card, the small one in rows and lists.
- **Heroes.** A tavern offers two heroes at a time ([tavern](https://heroes.thelazy.net/index.php/Tavern)); a hero leads up to seven stacks and a player has up to eight heroes on the map ([hero](https://heroes.thelazy.net/index.php/Hero)).
- **Skills.** A hero holds up to eight secondary skills, each at the level basic, advanced or expert ([secondary skills](https://heroes.thelazy.net/index.php/Secondary_skill)).
- **Artifacts and war machines.** The hero screen has numbered body slots (helmet, cape, necklace, right hand, left hand, torso, two rings, feet, miscellaneous) and lettered slots for the four war machines and the spell book, plus a backpack of 64 ([artifact](https://heroes.thelazy.net/index.php/Artifact), [war machines](https://heroes.thelazy.net/index.php/War_Machine)).
- **Spells.** Spells belong to four schools, air, earth, fire and water ([schools of magic](https://heroes.thelazy.net/index.php/Schools_of_magic)); the book is needed to cast ([spell book](https://heroes.thelazy.net/index.php/Spell_Book)). The pages opened do not describe how the book's pages are laid out.
- **Map objects.** A map object's information shows its picture; the objects list shows one picture per object type ([objects list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects)).

### Sources

Pages opened (28 loads, raw `?action=raw` or rendered):

1. https://heroes.thelazy.net/index.php/Combat?action=raw
2. https://heroes.thelazy.net/index.php/Adventure_Map?action=raw
3. https://heroes.thelazy.net/index.php/Windmill?action=raw
4. https://heroes.thelazy.net/index.php/Wandering_creature?action=raw
5. https://heroes.thelazy.net/index.php/Adventure_map_hero_sprites?action=raw
6. https://heroes.thelazy.net/index.php/Adventure_map_creature_sprites?action=raw
7. https://heroes.thelazy.net/index.php/List_of_adventure_map_objects?action=raw
8. https://heroes.thelazy.net/index.php/Pikeman?action=raw (a redirect)
9. https://heroes.thelazy.net/index.php/Pikeman_and_Halberdier?action=raw
10. https://heroes.thelazy.net/index.php/Pikeman_and_Halberdier
11. https://heroes.thelazy.net/index.php/Griffin_and_Royal_Griffin
12. https://heroes.thelazy.net/index.php/Archer_and_Marksman
13. https://heroes.thelazy.net/index.php/Resurrection
14. https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_49
15. https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_50
16. https://heroes.thelazy.net/index.php/Castle
17. https://heroes.thelazy.net/index.php/Secondary_skill
18. https://heroes.thelazy.net/index.php/Hero
19. https://heroes.thelazy.net/index.php/Artifact
20. https://heroes.thelazy.net/index.php/Spell_Book
21. https://heroes.thelazy.net/index.php/Tavern
22. https://heroes.thelazy.net/index.php/War_Machine
23. https://heroes.thelazy.net/index.php/Schools_of_magic
24. https://heroes.thelazy.net/index.php/Water_Wheel
25. https://heroes.thelazy.net/index.php/Terrain
26. https://heroes.thelazy.net/index.php/Flying
27. https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_41
28. https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_42

Also read as project documents: `PROJECT.md` §9 (source list) and `docs/testing.md` § Mobile verification.

## Our design

Boundary: adopted as fact are the functions only — which things move (creature actions attack, shoot, cast, defend, move or fly, being hurt, death; heroes walking in eight directions; owner flags; turning mills), the battlefield of 11 × 15 hexes with 1- and 2-hex figures, the eight map directions, and where portraits and icons are used and in which relative sizes (a large and a small creature portrait, skills with their level, artifact and war-machine slots, spells by school); the reference game's frame counts would be adopted as fact too, but no page opened gives them (stopped below). Expression is not copied: every look, shape, pose, colour and frame drawing is ours, painted by our scripts or generated from our own descriptions with an open image model (`CREDITS.md`).

Stopped: frame counts of the reference game — no page opened gives them; our counts below are `our value`.

Stopped: the corpse, the projectile, the idle loop and the turn towards the enemy — not described on the pages opened (the spell page that raises the dead says nothing of corpses); our choices below are `our value`.

Stopped: looping water, smoke and town flags — not described on the pages opened; our choices below are `our value`.

Stopped: object size relative to a tile — the objects list opened gives no footprints, and sourcing them would take one page per object, more than the two pages left of the page budget of about 30 (28 opened, see Sources); our frame sizes per footprint below are `our value`.

Stopped: looping objects besides the mill — of the pages opened only the windmill's records an animation, and checking the other objects would take one page each, more than the two pages left of the page budget of about 30 (28 opened, see Sources); which of our objects loop (`turn` below) is `our value`.

Stopped: upgraded buildings replacing their predecessors in the town view — the town page lists each upgraded dwelling with its cost and growth but does not say how the panorama shows it; our rule is `our value`: a later level of a chain (hall, fort, guild, an upgraded dwelling) stands on its predecessor's spot and replaces it on the screen.

### Scale (from the existing art)

- Map: one tile is 64 world px (`TILE` in `src/render/sprites.ts`) = 128 output px in an atlas of `scale: "2"`; the nature atlas's trees use 256 output px frames with the foot at (190, 452) internal px.
- Battle: hex radius 32 field px, so a hex is about 55 field px wide and a 2-hex creature about 110.
- Town: the panorama is `TOWN_VIEW` 1000 × 430 view units.

### Frame counts (`our value`, 4–8 per animation)

| Animation | Who | Frames | Loop |
|---|---|---|---|
| `idle` | every battle creature and war machine | 6 | yes |
| `move` | walkers (a fly cycle for fliers) | 8 | yes, while moving |
| `attack` | every creature | 6 | no |
| `shoot` | shooters | 6 | no; a projectile frame `<id>_missile` (one frame, turned by the renderer) |
| `hit` | every creature | 4 | no |
| `defend` | every creature | 4 | no; holds the last frame while defending |
| `death` | every creature | 6 | no; the last frame stays on the field as the body of the stack ([below](#the-bodies-of-the-fallen)); a war machine fades out |
| `cast` | casters | 6 | no |
| `walk` | heroes on the map, per direction | 8 | yes, while moving |
| `flag` | owner flags of heroes, mines, dwellings, lighthouses, shipyards | 4 | yes; painted neutral and tinted with `PLAYER_COLORS` |
| `turn` | mills, wheels and other looping map objects | 6 | yes |
| `water` | shore and water details of map objects | 4 | yes |
| `flag`, `smoke`, `water` | town panorama details | 4, 6, 4 | yes |

The table holds for war machines and what is painted by our scripts. Every creature has an atlas of its own (`CREATURE_ATLASES`, rendered from a 3D scene and packed by `scripts/pack-creature.mjs`) with more frames: `idle` 8, `move` 10, `attack` 10, `shoot`, `breath` and `cast` 10 (who has them), `hit` 5, `defend` 4, `death` 10. The two directions are rendered separately.

A standing hero shows frame 0 of its `walk` in its last direction. A wandering stack stands on its tile with the `idle` loop of its creature, facing left towards the usual approach, from an atlas for the map alone: the same rendered frames at half the size.

### Frame sizes before trimming (`our value`, output px at `scale: "2"`)

| Picture | Frame (square) | Foot / anchor | Display |
|---|---|---|---|
| 1-hex battle creature | 192 | bottom centre of its hex, (0.5, 0.82) | ≈ 1.6 hexes wide incl. room for the lunge and the shadow |
| 2-hex battle creature or machine | 256 | centre of its two hexes, (0.5, 0.82) | ≈ 2.3 hexes |
| hero on the map | 256 | tile foot, like the trees (190/512, 452/512) | 2 tiles high |
| map object, 1 tile | 256 | tile foot, as the trees | |
| map object, w × h tiles | `ceil((w + 1.6) · 128 / 64) · 64` | centre of the footprint, as the relief | |
| town building | up to 512 | bottom centre at its `TOWN_VIEW` position | |
| portrait (creature, hero) | 192 | none (no anchor, no shadow) | see display sizes |
| icon (skill, spell, artifact, resource, building, map object) | 96 | none | see display sizes |

Figures drawn on the map or the battlefield (creatures, heroes, map objects, panorama buildings) use the three-quarter view and the world-pixel density of the nature atlas; portraits and icons are framed head-on, have no shadow and are not trimmed to a foot.

### Facings, shadows and light

- Every battle creature and every hero direction is painted from the same 3D model in each facing it needs — the right-facing (default) and the left-facing (`_l`) set for battle figures, all eight directions for heroes — never mirrored, so the light stays at the top left in every frame (`render3d.mjs` `L`).
- One `_shadow` frame per figure that stands on the map or the battlefield, baked by `shadow.mjs` `castShadow` towards the bottom right; the renderer draws it under the figure at 45 % (as the trees). Left-facing figures have their own `<id>_shadow_l`. Portraits and icons have none.
- Rendering: every frame is a `render3d.mjs` scene shaded at `SS = 2` and downsampled by `atlas.mjs` `downsample`; wrap-around diffuse, self-shadow and depth AO with the nature painter's parameters (`SHADE_DEFAULTS`); no outlines, no dithering.

### Palette

`scripts/paint/palette.mjs`: `MATERIALS` (the ramps of the existing painters by key; new painters append entries such as skin, cloth, metal, never change the existing ones), `FACTION_COLORS` (order 0xd8b04a, forest 0x4f8f3a; accents on banners, robes and roofs), `SCHOOL_COLORS` (air 0x58c8f2, earth 0xb8862c, fire 0xf0461c, water 0x2f6fe0; spell icons, book tabs and spell effects). `src/render/sprites.ts` repeats `FACTION_COLORS` and `SCHOOL_COLORS` with a comment naming the palette entry. All `our value`.

### Atlases (`our value`)

| Painter | Atlas (`public/assets/<dir>/<name>.{webp,json}`) | Contents |
|---|---|---|
| `pack-creature.mjs` (rendered figures) | `creatures/<creature>` | a creature in battle: every movement in both facings, two shadows |
| `pack-creature.mjs --map` | `creatures/map/<creature>` | its stance on the map: 8 frames facing left and a shadow at `scale: "1"` |
| `paint-battlefield.mjs` | `creatures/battlefield` | war machines, projectiles, burning ground, mounted heroes |
| `pack-art.mjs` (painted pictures) | `portraits/portraits` | creature and hero portraits, hero class emblems |
| `pack-art.mjs` (painted pictures) | `icons/painted` | spell, skill, artifact, war-machine, map-object, town and resource icons, hero screen marks (primary skills, specialties, empty paper-doll slots), town list pictures |
| `pack-art.mjs` (painted pictures, `anchors.json`) | `map/painted`, `nature/painted`, `relief/painted` | mines, resource piles, campfire, visitable objects, dwellings, map artifacts, chest, towns; trees, rocks, stump, log; mountains and other relief — each with its `_shadow` frame |
| `pack-art.mjs` (painted pictures, `anchors.json`) | `battle/painted` | siege walls, gates, towers, rubble, still spell obstacles with shadows |
| `paint-town.mjs` | `town/town` | panorama buildings per faction with their loops, building icons for the grid |
| `paint-heroes.mjs` | `heroes/heroes` | mounted heroes in eight directions, hero flags |
| `paint-map-objects.mjs` | `map-objects/map-objects` | owner flag pole and cloth loop, a stand-in for each line of creatures |

Pages: `atlas.mjs` `writeAtlas` keeps each page at most 2048 × 4096; when the frames need more, page 0 stays `<name>.{webp,json}` and lists the others (`<name>-1.json`, …) in `meta.related_multi_packs`, which PixiJS 8 loads with the first page. The frames of one animation, a figure's `_shadow` frames and all frames with the same `group` (the figure's id) stay on one page, and a page's `animations` lists only animations it holds. `src/render/assets.test.ts` keeps every page within 4096 px a side and allows no new non-webp raster file.

### Naming (`our value`)

- An animation is `<id>_<action>` (`<id>` = the content id: creature, war machine, hero class or map-object type), its frames `<animation>_<k>` counted from 0 (`militia_attack_0` … `militia_attack_5`), listed in order in the atlas json's `animations`.
- A figure's cast shadow is `<id>_shadow`; a left-facing variant appends `_l` to the animation or shadow name (`militia_attack_l`, its frames `militia_attack_l_0` …, `militia_shadow_l`).
- Heroes: `<class>_walk_<dir>` with `<dir>` one of `n`, `ne`, `e`, `se`, `s`, `sw`, `w`, `nw`; flags `flag_<k>`; portraits and icons are single frames named by their content id (`portrait_<id>`, `icon_<id>`, skills `icon_<skill>_<level>`).

### Marked frames and the walk

The atlas of a creature says in its `meta` how it is played; the keys are the short names of the animations and hold for both facings. An atlas without these values (the machines) is played as before.

- **`marks`**: the frame of the blow (`attack`) or of the release (`shoot`, `breath`, `cast`), counted from 0. The sound, the damage number and the recoil of the target come at that frame, at any speed of the battle, because the scene watches the frame and no timer. A shot and its sound leave there, and the number, the recoil and the sound of the hit come when it lands. A breath and its sound leave there, and the numbers come when the jet has reached the end of the line (45 % of its time). A spell starts there; what it did is shown at once, for a bolt that jumps between targets when it has come to the last. Without marks the sound comes at the start of the movement, the blow half way through it and the shot leaves at frame 3.
- **`fps`**: frames per second at speed 1; without it 7 for the stance, 14 for the walk, 10 for the death, 12 for the rest.
- **`stride`**: the field pixels a planted foot travels in one cycle of `move`. The frame of the walk follows the ground covered (`distance / stride`), not the clock, so the feet do not slide along the way. The way is slowed for that: one cycle takes 330 ms (*starting*), a whole way at most 1.5 s (*starting*), a hex never less than the 120 ms of a figure without a stride. On a slanting step the legs go at the same pace; since the figure is painted from the side, the foot still slides across.
- **A flight.** The time of a flight grows with the root of the length of its path (`our value`), so that a long flight is seen as long and still does not keep the player waiting: `time of one hex + 400 ms × (√hexes − 1)` (*starting*, `FLIGHT_ROOT_MS`), at most the 1.5 s of a whole way. A lion of the sky takes 0.4 s for one hex, 0.8 s for four and 1.0 s for six, the farthest of a usual turn; a swarm 0.6 s for one and 1.1 s for five. Nothing touches the ground in the air, so the wings beat by the time and not by the distance, one beat in the 330 ms of a cycle of the walk; a flight of one hex is the same by either rule.
- **A step over several hexes on foot** (the way back after a strike, a stack placed before the battle or carried by a spell) takes the time of walking as many hexes, and the frame follows the ground.
- **Which hexes a moving stack is drawn on.** The rules finish an action before it is played, so the state already has the facing of its end. A stack of two hexes walks with the facing it had and turns round, on the same two hexes, when the melee blow comes; the way back after it is drawn with the new facing.
- **Defence.** The order to defend plays `defend`, and its last frame is held until the next turn of the stack begins; after a blow or an answer the figure goes back to that frame. A figure without `defend` stands in its stance.

### The bodies of the fallen

`our value`: the pages opened do not tell how the reference game draws a body.

- **What lies.** A stack that has lost its last creature stays lying in the last frame of its `death`, from the end of that movement to the end of the battle, whatever killed it: on the hexes it stood on, looking as it fell, without its ring, its badge and its place in the queue. The window of the result opens over it. A stack that the volley of the towers has killed before the field is drawn stands until its arrow comes, and falls then.
- **What does not.** A war machine and a figure without a `death` fade out. A copy vanishes and a sacrificed stack leaves (`noCorpse`): no body, since nothing raises them. A figure that had not come before its stack died is laid down when it comes.
- **What it lies on.** Above the ground, the relief and the grid; under every marker, way, ghost, badge, effect and living figure, and under the fire and the other obstacles a spell laid. In a gate or on the rubble of a wall it lies on the stones. A body is drawn a little darker (`BODY_TINT`), so that a glance tells it from a living stack. Its shadow is that of its stance, as during the whole movement.
- **Which lies above.** The nearer row above the farther one; of two on the same row, two on one hex among them, the one that fell later.
- **It is a picture only.** For the rules its hexes are empty: a stack walks over them and stands on them, a pointer and a finger find nothing there but the hex.
- **Rising.** A stack that is raised, by a spell, by a creature or by itself, gets up from its body: the body goes and the figure stands, with the number of the risen. It gets up at the event of the raising (`unitHealed` with risen creatures) and at nothing else, so a stack that rises and falls again within one action is seen to do both. A stack that damage given back has killed in the middle of its own blow still strikes the others around it: it does so lying, and the damage, the recoil of the target, the sound and the line of the log are shown as for any strike.
- **The number while an action is played.** After each blow the badge says how many are left, not how many the end of the action leaves; a stack that has lost its last creature shows no number.
- **Raised for the battle only.** The rules take such creatures back when the battle ends. On the field nothing changes any more: the stack stands with the number it had until the window of the result closes.
- **A saved battle.** The state keeps a fallen stack with a count of 0, its place and its facing, and the bodies are laid down from it. It does not keep who fell first: after a load the bodies on one row lie in the order of the units.
- **Cost.** A body is two still pictures (the figure and its shadow) of an atlas the battle holds already; it takes no step of the animations.

### The end of a battle

- **The last action is shown whole.** Every blow, death, spell, burn and shot of it has its movement, its number and its line in the log, as in the middle of a battle; then the window of the result opens.
- **Who is no longer there.** With the last action the rules take summoned stacks and copies off the list of the battle, and a beaten hero may leave the map. The field and the log still show and name them: they read the stacks as they stood before the action together with those that came in it, with the counts and places the action has left, and the names of the heroes from the start of the battle. A summoned stack that lives stays standing until the window closes.
- **A fault in the showing of one event** goes to the console. The battle does not wait for it: the next events are shown and the result opens.

### Loading per screen (`our value`)

- Map atlases (`heroes`, `map-objects`, `map/painted`, `nature/painted`, `relief/painted`, terrain) load with the adventure map.
- The stances of the packs load one atlas for each creature that stands on the map, after the map has opened, and are unloaded when its last pack is gone (`src/render/map/stances.ts`). Until then, and when the file cannot be loaded, the pack is shown by the base of its line from `map-objects`. The change keeps the place, the foot and the phase; each creature has a fit of its stand-in to its own stance (`src/render/map/standIns.ts`, made from the atlases by `scripts/stand-ins.mjs`, run anew after a stance is packed; a test compares the two). A figure that stands upright gets the exact height of its stance, and its width is pulled by a quarter at most, so a wide weapon or a staff may still come out at the sides, 19 points at most (the speaker of the forest). A figure that lies along the ground is pulled up to 1.7 times, and the rest is shared between the top and the sides, 13 points at most (the giant boar and the great serpents).
- Battle atlases (`creatures/<creature>`, `creatures/battlefield`, `battle`) load when a battle starts, only those of its participants, and are unloaded after it (`src/render/figureLoader.ts`). The battle screen waits for them before the first round without a limit of time, so it never opens with an empty place.
- A creature summoned in battle: the playback waits for its atlas at most 1 second (*starting*), then something stands in until the figure comes.
- A figure whose file cannot be loaded (after two more tries) is replaced by the first of these that can be loaded: the figure of the base of its line, a plain token (a pawn in the colour of the side). The player is told whose figures are missing.
- Town atlases (`town`) load when a town opens.
- `portraits` and `icons/painted` load when the first screen that shows them mounts (hero screen, town, recruit, tavern, spell book, kingdom overview).
- Nothing of it is imported by the main chunk: atlases are fetched by `Assets.load` at run time.

### Display sizes of portraits and icons (CSS px, `our value`)

| Picture | `desktop` | `compact-landscape` | `portrait` |
|---|---|---|---|
| large portrait (hero screen, creature card, recruit) | 96 | 64 | 80 |
| small portrait (army rows, tavern list) | 56 | 44 | 48 |
| picture in a hero or town list slot (side panel, drawer) — inside the slot's 7 px frame | 40 | 44 | 44 |
| icon (skills, spells, artifacts in slots, resources, map-object info) | 48 | 44 | 44 |
| building icon in the construction grid | 96 × 64 | 72 × 48 | 84 × 56 |

On touch layouts nothing that is a tap target is smaller than 44 × 44 CSS px (`docs/testing.md` § Mobile verification); a picture is shown at most at its painted size (portrait 192 output px = 96 CSS px, icon 96 = 48).

### Budget

- **Bundle.** Baseline at the start of stage 9: commit `d58b01ea607dc78bd09119b440511bff7a3a54e5`, main chunk `dist/assets/index-C88HC4iQ.js`, **1174190 bytes** (`wc -c` after `npm run build`). Limit: at most 10 % growth across stage 9, that is at most 1291609 bytes at the end of the stage (`our value`; checked by the stage-9 closer). Art is fetched as `webp` atlases and never imported into the bundle.
- **Creature atlases of their own** (picture and json together): at most 450 KB for a creature on one hex, 700 KB on two, 60 KB for the small atlas of the map, all together 60 MB, one battle of seven stacks a side 8 MB, a page at most 4096 px a side. `src/render/assets.test.ts` holds them all. Measured: the folder 53.5 MB, of it 2.0 MB for the map; the heaviest battle of fourteen different lines 7.997 MB with the relief and the banner, 3 KB under the limit: a heavier figure has to win its weight back elsewhere.
- **Frame rate.** Phone target: in battle with animations running, average ≥ 30 FPS and the slowest whole 1-second window ≥ 27 frames under ×4 CPU throttling, measured with `__game.fps(durationMs)` (`src/app/debug.ts` `measureFps`) — `our value`.

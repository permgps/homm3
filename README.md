# Realmforge

> A browser turn-based fantasy strategy with classic HoMM3-style mechanics and an original world.

Realmforge (working title) brings the adventure map, heroes, towns, resources, weekly cycle and hex tactical combat of the genre to the browser. The mechanics follow the classic formula; the world, names, texts and art are our own, apart from some interface icons; the sounds, music and fonts are third-party, under free licenses. The interface and all player-facing text are in Russian.

**Status:** a complete single-player game against the computer, from the main menu to victory or defeat, on a computer and on a phone. Multiplayer, a map editor and a third faction are still ahead (see the roadmap in [PROJECT.md](PROJECT.md) §10).

## Quick Start

```bash
npm install
npm run dev        # http://localhost:5173
```

Requires Node.js and npm. Asset painting scripts, except the one for the app icons, additionally need `cwebp`.

## Key Features

- **Procedural adventure map** — seeded maps of three sizes (36, 72 and 108 tiles a side) for 2–4 players with 9 terrains, roads, forests, multi-tile relief, towns, mines, treasure, dwellings and guarded objects.
- **Two factions and their towns** — building trees, weekly growth, recruitment, two variants of some upgrades, market, tavern, mage guild, smith and garrison.
- **Heroes** — four classes, 16 heroes with specialties, skills, titles, artifacts, bonds between heroes, captivity and ransom, errands from the tavern.
- **Movement** — movement points, terrain costs, roads, 8-direction A* pathing, multi-day route preview, monster zones of control.
- **Hex tactical battle** — speed-ordered turns, morale and luck, creature abilities, surround, relief of the field, the hero's banner, veteran stacks, war machines, sieges, retreat and surrender, auto and quick battle.
- **Magic** — 67 spells of four schools, for the battle and for the map.
- **Computer opponents** — one to three of them on five difficulty levels, acting through the same commands as the player; their turns are computed in a Web Worker.
- **Goals and modes** — five challenges with an optional time limit, a score and medals; a trial mode of regions instead of a walked map.
- **Saves** — five slots and an autosave, also in the middle of a battle.
- **Original painted art** — land, towns, creatures, portraits and the interface are made for this game, partly by our own procedural scripts, partly with an open image model; some interface icons come from game-icons.net (see [CREDITS.md](CREDITS.md)).
- **Deterministic core** — the same seed always produces the same game, ready for replays and multiplayer.
- **Playable on phones** — landscape and portrait layouts, touch gestures (tap, long-press, drag, pinch), tap-to-aim battles, fullscreen and an installable web app.

## Example

```bash
npm run dev
# in the browser console (dev build only):
__game.newGame(42)     # regenerate the map with seed 42
__game.revealAll()     # lift the fog of war
```

Click a tile to plan a route, click it again to move; walk into a guard to start a battle.

## Tech Stack

TypeScript 5.9 · Vite 8 · React 19 · PixiJS 8 · Zustand 5 · Vitest

---

## Documentation

| Guide | Description |
|-------|-------------|
| [Getting Started](docs/getting-started.md) | Install, scripts, debugging |
| [Controls](docs/controls.md) | Mouse, hotkeys, battle controls, settings |
| [Architecture](docs/architecture.md) | Layers, data flow, module map |
| [Game Rules](docs/game-rules.md) | How to add a rule: command, event, config, test |
| [Assets](docs/assets.md) | Procedural art pipeline, atlases, licensing |
| [Testing](docs/testing.md) | Vitest specs and browser verification |

Further reading: [PROJECT.md](PROJECT.md) (full design document, in Russian) · [CREDITS.md](CREDITS.md) (asset authors and licenses).

## Legal

Mechanics and balance numbers follow Heroes of Might and Magic III (game rules are not protected by copyright); no original game files, art, texts, proper names or code are used, and factions and creatures are our own (see [PROJECT.md](PROJECT.md) §2). Third-party assets (sounds, music, fonts and some interface icons) are under CC0, CC BY or the SIL Open Font License and listed in [CREDITS.md](CREDITS.md).

## License

No license has been chosen for the project code yet.

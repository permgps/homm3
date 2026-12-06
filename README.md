# Realmforge

> A browser turn-based fantasy strategy with classic HoMM3-style mechanics and an original world.

Realmforge (working title) brings the adventure map, heroes, towns, resources, weekly cycle and hex tactical combat of the genre to the browser. The mechanics follow the classic formula; the world, art, sound, names and texts are our own. The interface and all player-facing text are in Russian.

**Status:** playable prototype of the adventure map and basic hex combat (see the roadmap in [PROJECT.md](PROJECT.md) §10).

## Quick Start

```bash
npm install
npm run dev        # http://localhost:5173
```

Requires Node.js and npm. Asset painting scripts additionally need `cwebp`.

## Key Features

- **Procedural adventure map** — seeded 72×72 map with 9 terrains, roads, forests, multi-tile relief, towns, mines, treasure and guarded objects.
- **Heroes and movement** — movement points, terrain costs, roads, 8-direction A* pathing, multi-day route preview, monster zones of control.
- **Hex tactical battle** — speed-ordered turns, wait/defend, ranged units, retaliation, obstacles, AI, auto and quick battle.
- **Economy and calendar** — mine and town capture, daily income, weekly neutral growth, hero experience and levels.
- **Original painted art** — terrain, trees, rocks, mountains and UI textures are rendered by our own procedural scripts.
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

Mechanics and balance numbers follow Heroes of Might and Magic III (game rules are not protected by copyright); no original game files, art, texts, proper names or code are used, and factions and creatures are our own (see [PROJECT.md](PROJECT.md) §2). Third-party assets are CC0 or CC BY and listed in [CREDITS.md](CREDITS.md).

## License

No license has been chosen for the project code yet.

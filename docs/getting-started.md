[Back to README](../README.md) · [Controls →](controls.md)

# Getting Started

## Prerequisites

| Tool | Needed for |
|------|-----------|
| Node.js + npm | Dev server, build, tests |
| `cwebp` (libwebp) | Only for painting and packing art (see [Assets](assets.md)) |
| A WebGL- or WebGPU-capable browser | Running the game |

## Install and run

```bash
npm install
npm run dev        # http://localhost:5173
```

The game opens on the main menu. «Новая игра» (New game) leads to the setup: the mode, the map size, the players, the difficulty, the goal and the seed; «Начать» (Start) begins the game. «Продолжить» (Continue) appears once there is an autosave.

## npm scripts

| Command | What it does |
|---------|--------------|
| `npm run dev` | Vite dev server with hot reload |
| `npm test` | Run every Vitest spec once |
| `npm run test:watch` | Vitest in watch mode |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | Type-check + production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run smoke` | Computer players play small maps against each other for 84 days per seed |
| `npm run check:mechanics` | Check the index of the mechanics briefs |
| `npm run sim -- battles` | Balance bench; `games` and `lands` are its other modes (see [Architecture](architecture.md)) |

Details on the painting scripts: [Assets](assets.md).

## Verify it works

```bash
npm run typecheck
npm test
```

Both end without an error; the tests take a minute or two. Then open the dev server and start a new game: on a computer you should see the map, the right-hand panel with the minimap, and the resource bar at the bottom. On a phone the minimap is behind the «Панель» (Panel) button.

## Debugging (dev build only)

The controller is exposed as `window.__game`:

| Call | Effect |
|------|--------|
| `__game.newGame(42)` | New game on the map of seed 42 against two computer players at the density of the last game (same seed and density → same map) |
| `__game.revealAll()` | Reveal the whole map |
| `__game.grant({ gold: 5000 })` | Add resources to the current player |
| `__game.skipDays(7)` | End up to seven turns, with the computer players' turns in between; stops when something waits for you |
| `__game.state` | Inspect the current `GameState` |

The other helpers are listed in [PROJECT.md](../PROJECT.md) §6. Fog of war is on; with `FOG_OF_WAR = false` in `src/game/config.ts` every new or loaded game starts with the whole map explored.

## Saves and settings

- Games are saved in the browser's IndexedDB (database `realmforge`): five slots, and an autosave at the start of each of your days. You can also save in the middle of a battle, on your own move.
- Player settings are stored separately in `localStorage` (key `realmforge.settings.v1`) and survive new games.
- The best results of won games are kept there too (key `realmforge.records.v1`).

## See Also

- [Controls](controls.md) — how to play
- [Architecture](architecture.md) — where the code lives
- [Testing](testing.md) — tests and browser checks

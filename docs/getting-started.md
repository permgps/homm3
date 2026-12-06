[Back to README](../README.md) · [Controls →](controls.md)

# Getting Started

## Prerequisites

| Tool | Needed for |
|------|-----------|
| Node.js + npm | Dev server, build, tests |
| `cwebp` (libwebp) | Only for re-painting assets (`npm run paint*`) |
| A WebGL- or WebGPU-capable browser | Running the game |

## Install and run

```bash
npm install
npm run dev        # http://localhost:5173
```

A new game with a random seed starts immediately.

## npm scripts

| Command | What it does |
|---------|--------------|
| `npm run dev` | Vite dev server with hot reload |
| `npm test` | Run Vitest once (logic tests) |
| `npm run test:watch` | Vitest in watch mode |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run build` | Type-check + production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run atlas` | Rebuild the Kenney atlas JSON from its XML |
| `npm run paint` | Re-paint terrain textures (`public/assets/terrain`) |
| `npm run paint:nature` | Re-render trees/rocks and relief atlases; one group: `npm run paint:nature -- relief` |
| `npm run paint:ui` | Re-paint UI textures (`public/assets/ui/painted`) |

Details on the painting scripts: [Assets](assets.md).

## Verify it works

```bash
npm test
# Test Files  3 passed (3)
#      Tests  40 passed (40)
```

Then open the dev server: you should see the map, the right-hand panel with the minimap, and the resource bar at the bottom.

## Debugging (dev build only)

The controller is exposed as `window.__game`:

| Call | Effect |
|------|--------|
| `__game.newGame(42)` | New map from seed 42 (same seed → same map) |
| `__game.revealAll()` | Reveal the whole map |
| `__game.state` | Inspect the current `GameState` |

Fog of war is disabled during development: `FOG_OF_WAR = false` in `src/game/config.ts`.

## Saves and settings

- Quick save / load: one slot in `localStorage` (key `realmforge.quicksave.v1`).
- Player settings are stored separately (key `realmforge.settings.v1`) and survive new games.

## See Also

- [Controls](controls.md) — how to play the prototype
- [Architecture](architecture.md) — where the code lives
- [Testing](testing.md) — tests and browser checks

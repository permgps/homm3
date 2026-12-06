[← Architecture](architecture.md) · [Back to README](../README.md) · [Assets →](assets.md)

# Game Rules

How mechanics are implemented and how to add a new one.

## Rules are commands

A rule is a function in a core module (`src/game/adventure/`, `src/game/battle/`, …) that:

1. takes `GameState` or `World` (and ids/arguments),
2. mutates the state deterministically,
3. returns the module's events describing what happened.

The shell never calls these functions directly. Each rule has a `Command` variant, and `dispatch` in `src/game/commands.ts` validates the command, calls the rule and refreshes derived caches:

```typescript
export type Command =
  | { type: "planRoute"; heroId: number; target: Point }
  | { type: "moveStep"; heroId: number }
  | { type: "resolveChest"; heroId: number; objectId: number; choice: "gold" | "exp" }
  | { type: "battleAction"; action: BattleAction }
  | { type: "endTurn" }
  // …

const result = dispatch(world, { type: "moveStep", heroId });
// { ok: true, events: [{ type: "heroMoved", … }, { type: "pickup", … }] }
// or { ok: false, reason: "noMp" } — nothing changed
```

Each module owns its event union (`AdventureEvent`, `BattleEvent`); `GameEvent` is their union, and event `type` names are unique across modules. Normal refusals are values (`"noPath" | "noMp" | "invalid" | "battleState" | "illegal"`); `throw` is reserved for broken invariants (`No hero ${id}`).

## Adding a rule: checklist

| Step | Where |
|------|-------|
| 1. Research how the classic game does it; write a mechanic brief | Sources in `PROJECT.md` §9 |
| 2. Add balance numbers / definitions | `src/game/config.ts`, `src/game/content/` |
| 3. Extend state types if needed (JSON only); bump `SAVE_VERSION` and add a migration + test | `src/game/core/types.ts`, `src/game/save.ts` |
| 4. Write the rule and its events in the right module (or a new module) | `src/game/<module>/` |
| 5. Add the `Command` variant and its validated `dispatch` case | `src/game/commands.ts` |
| 6. Tests: normal case, caps, rounding, edge cases, refusal, same seed → same result | `src/game/<module>/*.test.ts`, `src/game/commands.test.ts` |
| 7. Text for the player | `src/i18n/ru.ts` |
| 8. Present the events (the compiler asks for a handler for every new event) | `src/app/presenters/<module>.ts`, `src/app/battle/session.ts` |
| 9. Show it: sprites, panels | `src/render/sprites.ts`, `src/ui/*` |
| 10. Check it in the browser | [Testing](testing.md) |

## Constraints

- No `Math.random()`, `Date.now()` or browser APIs in `src/game`; use `createRng(seed)` or an RNG state stored in `GameState`.
- No magic numbers in rules: numbers go to `config.ts`, definition tables to `content/`.
- No class instances, functions, `Map`/`Set` or caches in `GameState`.
- No player-facing text in rules: the core speaks in ids; Russian strings live in `src/i18n/ru.ts`. Identifiers and comments in English.

## Copyright boundary

Mechanics may follow HoMM3; content must be original. Never add names of factions, heroes, creatures, artifacts, spells or places from the original, its texts, maps, faction line-ups or data tables, and never port code from decompilations or VCMI config. Full rules: [PROJECT.md](../PROJECT.md) §2.

## Current numbers (prototype balance)

| Parameter | Value |
|-----------|-------|
| Straight step | Cost of the terrain being left: 100 / 125 / 150 / 175 |
| Diagonal | ×√2, floored (100 → 141) |
| Road (both tiles) | 50 (diagonal 70) |
| Damage | count × (min…max) × 1.05^(attack − defense), multiplier clamped to 0.3…3 |
| Shooter | ×0.5 in melee and beyond 10 hexes |
| Defend | +30% defense (rounded up) until the unit's next turn |
| Neutral growth | +10% per week |

The source of truth is `src/game/config.ts` and `src/game/content/`; the full table is in [PROJECT.md](../PROJECT.md) §7.

## See Also

- [Architecture](architecture.md) — layers and data flow
- [Testing](testing.md) — test patterns for rules

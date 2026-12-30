[← Assets](assets.md) · [Back to README](../README.md)

# Testing

## Logic tests (Vitest)

```bash
npm test             # run once
npm run test:watch   # watch mode
npm run typecheck    # strict TypeScript check
```

Configuration (`vite.config.ts`): files `src/**/*.test.ts` and `src/**/*.test.tsx`, `node` environment. The core has no browser dependencies, so tests run without a DOM.

| Spec | Covers |
|------|--------|
| `src/architecture.test.ts` | Layer and module dependency rules, core purity (no browser APIs, no `Math.random`), no player-facing text outside `src/i18n` |
| `src/game/adventure/adventure.test.ts` | Map generation (determinism, relief, terrains, towns), step costs and pathing, hero selection, visiting objects, mines and income, guards and zones of control, chests, weekly neutral growth, battle results on the map |
| `src/game/battle/battle.test.ts` | Hex geometry, stack splitting, determinism and serializability, deployment and turn order, movement, melee and retaliation, shooter rules, damage vs defense, AI legality |
| `src/game/commands.test.ts` | `dispatch`: refusals change nothing, caches stay fresh, a whole battle as commands, replay of a command log |
| `src/game/mapgen/density.test.ts` | The five levels of how much is met on a map: counts by size and level, what stays the same for a seed (towns, mines, roads, heroes), recorded maps of «rare», every map sound: reached objects, free roads, a way out of the town without a battle |
| `src/app/session/density.test.ts` | The density of the last game started or loaded is the one the next begins with |
| `src/ui/session/NewGameScreen.test.tsx` | The setup of a new game: chosen heroes, density of the map; the regions mode has no density |
| `src/game/save.test.ts` | Save round-trip, migration from version 1, broken and future saves |
| `src/app/settings.test.ts` | Settings parsing and fallback to defaults (incl. haptics) |
| `src/app/layout.test.ts` | Layout picked from the viewport (desktop / compact-landscape / portrait), thresholds, input mode |
| `src/render/gestures.test.ts` | Gesture recognizer: tap, slop, long-press, pan, pinch, two-finger pan, cancel, mouse buttons |
| `src/app/battle/aim.test.ts` | The aim of a strike (`aim.ts`): every transition by mouse and by touch, the choice of the place and the type; on a set of generated fields the strike made is the one shown, place and stacks hit |
| `src/render/battle/battleAim.test.ts` | Where the marks of an aimed strike stand: the sign of the type, the arrow |
| `src/app/battle/aimFrame.test.ts` | How near a small field comes to an aimed strike, and the view it moves: zoom, pan, the way back |
| `src/game/battle/lineBreath.test.ts` | The breath along a line: directions, length, obstacles, whom it hits, damage, immunities, the use it spends |
| `src/game/battle/ai.breath.test.ts` | The computer and the breath: what it is worth, the choice against a blow, standing off one line |
| `src/app/battle/breath.test.ts` | Aiming a breath by mouse and by touch, the forecast, the log and the card |
| `src/game/battle/aiFormation.test.ts`, `src/game/battle/aiTactics.test.ts`, `src/game/battle/aiWatch.test.ts` | The tactics of the auto-battle: the best formation around the shooters, when the guard holds, strikes and ends for good, a tactic chosen anew, the hunt for shooters |
| `src/game/tactics.commands.test.ts` | The tactic of a quick battle and of a quick attack on a region; an unknown one is refused |
| `src/render/battleBadge.test.ts` | The badge of a stack on the field: the least size of its number, both plates or the low one by the scale, the stage as ticks |
| `src/i18n/battleLog.test.ts` | The lines of the battle log for every creature and war machine: the verb agrees with «отряд» or «машина» |
| `src/ui/Ranges.test.ts` | A range of numbers in a text is one piece that no line breaks |
| `src/render/figureLoader.test.ts` | Loading and unloading of the atlases of figures, their order of stand-ins |
| `src/render/battle/battleFigure.test.ts` | Sound and damage at the marked frame at any speed, the held defence, the walk by the ground, a figure that does not come |
| `src/render/battle/creatureFigures.test.ts` | Every creature has a figure, a portrait and a stance of its own |
| `src/render/map/stances.test.ts` | The packs of the map: only the stances in use are loaded, the stand-in, its change without a jump, the unloading |
| `src/render/sprites.test.ts`, `src/render/assets.test.ts` | Every name of the display table is in its atlas; sizes of files, of a battle and of all figures |
| `src/game/battle/steps.test.ts`, `src/game/battle/zones.test.ts`, `src/game/battle/ai.zones.test.ts` | How far a stack goes by its speed, what stops it, and how the computer walks and covers its shooters |
| `src/game/battle/strikes.test.ts` | The queries of a strike (kinds, places, forecast) against the rules and the real strikes, on generated fields; the way of a move |
| `src/app/battle/zoneView.test.ts`, `src/render/battle/battleZones.test.ts` | The marks of zones, of a way and of an enemy's reach, by pointer and by touch |
| `src/render/battle/aimLabels.test.ts` | The damage written over several stacks: labels that would cover each other are stacked |
| `src/game/content/stages.test.ts`, `src/game/core/army.test.ts` | The stages, directions and lines of creatures; levels, their limits, merging and splitting |
| `src/game/town/advance.test.ts`, `src/game/town/replenish.test.ts`, `src/game/town/dwellingUpgrades.test.ts` | Advancement and replenishment of a stack, the three upgrades of a dwelling |
| `src/game/hero/authority.test.ts`, `src/game/hero/authorityForecast.test.ts`, `src/game/authorityGuard.test.ts`, `src/game/authorityPlaces.test.ts` | The weight of advanced stacks against the Authority of a hero, what a move would leave, every place where a stack comes to a hero |
| `src/app/town/advanceModel.test.ts`, `src/ui/town/stackCard.test.ts` | The advancement window: numbers, prices and refusals in words, a part of a stack |
| `src/app/town/buildRows.test.ts` | The rows of the building screen and the state of every building |
| `src/app/lineTree.test.ts`, `src/app/stackLevels.test.ts`, `src/ui/hero/stackCard.test.ts` | The tree of a line, the words of levels and stages, the traits on a stack's card |
| `src/game/ai/growth.test.ts`, `src/game/ai/sally.test.ts`, `src/game/lands.growth.test.ts` | The computer gathers experience, advances and replenishes stacks, on the map and in the regions; when a hero leaves a threatened town for a sure victory |
| `src/game/mapgen/mineGuards.test.ts`, `src/game/adventure/weeklyPacks.test.ts`, `src/game/monsters.test.ts` | Guards of mines, new stacks every week and their limits |
| `src/app/presenters/newWeek.test.ts`, `src/app/presenters/joinAuthority.test.ts` | The window of a new week, the cards of a pack and of a guarded mine, the offer of a pack that joins only in part |
| `src/game/save.samples.test.ts` | Recorded saves of versions 10 and 11 are loaded and played on |
| `src/app/battle/touch.test.ts` | Battle tap-to-preview / tap-to-confirm of moves, casts, the tent, the catapult and the placement of stacks: the same hex acts, everything else previews |

If `architecture.test.ts` fails, fix the import or move the text to `src/i18n`; change the test only together with `docs/architecture.md`.

## Test patterns

- **Small hand-made worlds.** Build a tiny flat map (e.g. 10×10 grass) with only the objects the test needs, then call commands and assert state and events.
- **Fixed seeds.** `generateGame({ seed: 42 })` twice must produce identical state; a different seed must produce a different map.
- **Assert events, not just state.** Commands return `GameEvent[]`; check that the right events are emitted, and that refused commands return a reason and leave the state untouched.
- **Replay.** Same seed + same `Command[]` through `dispatch` must give byte-identical state.
- **Cover the edges.** For each rule: normal case, caps/limits, rounding points, edge cases, determinism.

```typescript
it("generates the same map for the same seed", () => {
  const a = generateGame({ seed: 42 });
  const b = generateGame({ seed: 42 });
  expect(JSON.stringify(a)).toEqual(JSON.stringify(b));
});
```

## Browser verification

UI and rendering changes must be checked in a real browser, not only with tests:

1. `npm run dev`
2. Open http://localhost:5173 and reproduce the change (use `__game.newGame(seed)` and `__game.revealAll()` for a repeatable setup).
3. Take a screenshot and check the console for errors.
4. Repeat on mobile (next section).

For automated checks use Playwright: desktop Chromium, and the iPhone 15 device profile (touch) in portrait and landscape. Other sizes: resize the viewport.

## Mobile verification

**A change that touches UI, rendering, input or player-facing text is not done until it has been checked on desktop and on a phone, in portrait and in landscape, with touch.** Every action must be reachable by touch — without hover and without a keyboard.

### Viewport matrix

| Viewport | Layout | Input | How |
|----------|--------|-------|-----|
| 1440×900 | `desktop` | mouse | Playwright desktop / normal browser window |
| 1024×768 | `desktop` | touch (tablet) | DevTools device "iPad", or Playwright iPhone 15 + resize |
| 393×852 (iPhone 15 portrait, 393×659 in Playwright) | `portrait` | touch | Playwright iPhone 15 |
| 360×640 | `portrait` | touch | Playwright iPhone 15 + resize |
| 852×393 (iPhone 15 landscape, 734×343 in Playwright) | `compact-landscape` | touch | Playwright iPhone 15 landscape |
| 640×360 | `compact-landscape` | touch | Playwright iPhone 15 landscape + resize |
| 800×450 | `compact-landscape` | mouse | a small desktop window |

`__game.layout` and `__game.inputMode` show what the game detected (`src/app/layout.ts`).

### Emulating touch

- **Chrome DevTools:** toggle the device toolbar (Ctrl/Cmd+Shift+M), pick a phone, rotate with the rotate button. Long-press = hold the mouse button; pinch = Shift + drag.
- **Playwright:** a context with `isMobile: true, hasTouch: true` (the `--device` servers do this). Taps: `locator.tap()` / `page.touchscreen.tap(x, y)`. Long-press, drag and pinch: send CDP `Input.dispatchTouchEvent` (`touchStart` → `touchMove`… → `touchEnd`, two touch points for a pinch).
- **A real phone:** `npm run dev -- --host` and open the printed network address on a phone in the same Wi-Fi.

### Checklist

- No horizontal page scroll (`document.documentElement.scrollWidth === innerWidth`); nothing hidden under notches or the home indicator (safe areas).
- Every tap target is at least 44×44 CSS px.
- Every action works without hover and without a keyboard: map (tap = select/plan/go, long-press = info, drag, pinch), drawer, kingdom, settings (save, load, new map), end turn, battle (tap to aim, tap again to act, long-press = stack card, wait/defend/auto/log).
- No information only in `title` tooltips.
- While a strike or a breath is aimed, the target, the shown place, every marker and the line lie under no window (the forecast, the status line of two lines, the row «Чем бить», the hint to turn the phone), and a tap on any marker moves the figure: aim at the lowest and the highest rows and at a large stack, on 360×640 too.
- Dialogs fit the screen and scroll inside.
- Desktop look and hotkeys are unchanged.
- The console is clean.
- Screenshots of desktop and of each mobile layout were looked at.

## Before committing

```bash
npm run typecheck
npm test
npm run build
```

## See Also

- [Game Rules](game-rules.md) — what every new rule must test
- [Getting Started](getting-started.md) — scripts and debug helpers

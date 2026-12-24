import { ADVENTURE_EVENT_TYPES, type AdventureEvent } from "./adventure";
import { BATTLE_EVENT_TYPES, type BattleEvent } from "./battle";
import { HERO_EVENT_TYPES, type HeroEvent } from "./hero";
import { LANDS_EVENT_TYPES, type LandsEvent } from "./lands";
import { MAGIC_EVENT_TYPES, type MagicEvent } from "./magic";
import { SESSION_EVENT_TYPES, type SessionEvent } from "./session";
import { TOWN_EVENT_TYPES, type TownEvent } from "./town";

/**
 * Everything a command can report. Each module owns its event union and its
 * `<MODULE>_EVENT_TYPES` registry; the shell dispatches on `type`, which is
 * unique across modules.
 */
export type GameEvent = AdventureEvent | BattleEvent | HeroEvent | TownEvent | MagicEvent | SessionEvent | LandsEvent;
export type GameEventType = GameEvent["type"];

/** One entry per module event registry; `module` is the folder under src/game/ that owns it. */
export const EVENT_REGISTRIES: readonly { module: string; types: Record<string, true> }[] = [
  { module: "adventure", types: ADVENTURE_EVENT_TYPES },
  { module: "battle", types: BATTLE_EVENT_TYPES },
  { module: "hero", types: HERO_EVENT_TYPES },
  { module: "town", types: TOWN_EVENT_TYPES },
  { module: "magic", types: MAGIC_EVENT_TYPES },
  { module: "session", types: SESSION_EVENT_TYPES },
  { module: "lands", types: LANDS_EVENT_TYPES },
];

/** Every GameEvent type, assembled from the module registries. */
export const GAME_EVENT_TYPES = {
  ...ADVENTURE_EVENT_TYPES,
  ...BATTLE_EVENT_TYPES,
  ...HERO_EVENT_TYPES,
  ...TOWN_EVENT_TYPES,
  ...MAGIC_EVENT_TYPES,
  ...SESSION_EVENT_TYPES,
  ...LANDS_EVENT_TYPES,
} satisfies Record<
  GameEvent["type"],
  true
>;

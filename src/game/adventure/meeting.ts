// Two heroes of one player meet on the map: the moving hero stays on its tile,
// Scholar teaches spells both ways, and the shell opens the exchange screen.
// The exchange itself uses the army and artifact commands of hero/.
// docs/mechanics/hero-meeting.md#what-we-adopt
import type { CommandOutcome, GameState } from "../core";
import { HERO_MEETING_DISTANCE, MEETING_MOVEMENT_COST } from "../config";
import { scholarExchange, type MagicEvent } from "../magic";
import { isGarrisonHero } from "../town";
import type { AdventureEvent } from "./events";
import { findHero } from "./heroes";

/**
 * Whether hero `heroId` may meet hero `otherId`: two different heroes of one
 * owner, neither leading a garrison, on adjacent tiles (8 neighbours). Pure.
 */
export function canMeet(state: GameState, heroId: number, otherId: number): boolean {
  const a = findHero(state, heroId);
  const b = findHero(state, otherId);
  if (!a || !b || a === b || a.owner !== b.owner) return false;
  if (isGarrisonHero(state, a.id) || isGarrisonHero(state, b.id)) return false;
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) === HERO_MEETING_DISTANCE;
}

/**
 * Hero `heroId` meets the own hero `otherId` standing next to it (the last step
 * of a route onto the other hero's tile): nobody moves, the route ends, the
 * meeting costs MEETING_MOVEMENT_COST (possible with no points left), and
 * Scholar's exchange runs at once. Refused with "rule" (state unchanged) unless
 * canMeet. Emits heroesMet, then the forwarded spellsLearned. Mutates.
 */
export function meetHeroes(state: GameState, heroId: number, otherId: number): CommandOutcome<AdventureEvent | MagicEvent> {
  if (!canMeet(state, heroId, otherId)) return { ok: false, reason: "rule" };
  const hero = findHero(state, heroId)!;
  hero.mp = Math.max(0, hero.mp - MEETING_MOVEMENT_COST);
  hero.path = [];
  const events: (AdventureEvent | MagicEvent)[] = [{ type: "heroesMet", heroId, otherId }];
  events.push(...scholarExchange(state, heroId, otherId));
  return { ok: true, events };
}

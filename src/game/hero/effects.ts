// Timed hero effects (object visits, adventure spells) and the pending-decision query. docs/mechanics/bonus-system.md#durations
import type { BonusSource, BonusSpec, GameState } from "../core";
import type { HeroEvent } from "./events";
import { heroById } from "./lookup";
import { hasLevelChoice } from "./ranks";

/**
 * Adds a timed bonus to the hero (on the map or away on a task): an effect with the same source, type and
 * subtype is replaced (the same spell twice keeps one). The only writer of
 * hero.effects besides bonus.expire. Mutates.
 */
export function addEffect(state: GameState, heroId: number, bonus: BonusSpec, source: BonusSource): HeroEvent[] {
  const hero = state.absences.find((a) => a.hero.id === heroId)?.hero ?? heroById(state, heroId);
  hero.effects = hero.effects.filter(
    (e) => !(e.source.kind === source.kind && e.source.id === source.id && e.type === bonus.type && e.subtype === bonus.subtype),
  );
  hero.effects.push({ ...bonus, source: { ...source } });
  return [{ type: "heroEffectAdded", heroId, bonusType: bonus.type, duration: bonus.duration }];
}

/** Whether the hero waits for a decision: a pending level-up, a title or a pending visit choice (PD-1, PD-3, PD-4). Pure. */
export function hasPendingChoice(state: GameState, heroId: number): boolean {
  const hero = state.heroes.find((h) => h.id === heroId);
  return !!hero && (hasLevelChoice(hero) || (hero.pendingVisit ?? null) !== null);
}

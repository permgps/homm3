// Timed hero effects (object visits, adventure spells). docs/mechanics/bonus-system.md#durations
import type { BonusSource, BonusSpec, GameState } from "../core";
import type { HeroEvent } from "./events";
import { heroById } from "./lookup";

/**
 * Adds a timed bonus to the hero: an effect with the same source, type and
 * subtype is replaced (the same spell twice keeps one). The only writer of
 * hero.effects besides bonus.expire. Mutates.
 */
export function addEffect(state: GameState, heroId: number, bonus: BonusSpec, source: BonusSource): HeroEvent[] {
  const hero = heroById(state, heroId);
  hero.effects = hero.effects.filter(
    (e) => !(e.source.kind === source.kind && e.source.id === source.id && e.type === bonus.type && e.subtype === bonus.subtype),
  );
  hero.effects.push({ ...bonus, source: { ...source } });
  return [{ type: "heroEffectAdded", heroId, bonusType: bonus.type, duration: bonus.duration }];
}

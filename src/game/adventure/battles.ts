// Bridge between the adventure map and the battle module: starting a fight
// with a neutral stack and applying its result to the map.
import type { BattleState, GameState } from "../core";
import { autoResolve, battleResult, createBattle } from "../battle";
import { expire } from "../bonus";
import { addExperience, applyNecromancy, type HeroEvent } from "../hero";
import type { AdventureEvent } from "./events";
import { getHero } from "./heroes";
import { getObject, leaveTowns, removeObject } from "./objects";

/** A wandering stack's stored reaction ends when a battle with it starts. */
function clearReaction(state: GameState, monsterId: number): void {
  const monster = getObject(state, monsterId);
  if (monster?.kind === "monster") monster.pendingReaction = null;
}

/** Starts a tactical battle; it lives in state.battle until finished. */
export function startBattle(state: GameState, heroId: number, monsterId: number): AdventureEvent[] {
  clearReaction(state, monsterId);
  state.battle = createBattle(state, heroId, monsterId);
  return [{ type: "battleStarted", heroId, monsterId }];
}

/**
 * Applies a finished battle to the adventure map: survivors return to the
 * hero's army; the beaten side leaves the map (a defeated hero is removed,
 * a beaten neutral stack disappears, a surviving one keeps its survivors).
 * After a victory the hero raises the dead (before the battle's experience,
 * so the skill level held at the start counts), then gains the experience.
 */
export function finishBattle(state: GameState, b: BattleState): (AdventureEvent | HeroEvent)[] {
  const hero = getHero(state, b.heroId);
  const monster = getObject(state, b.monsterId);
  const result = battleResult(b);
  state.battle = null;
  // Effects that last until the next battle, or to the end of this one, are over.
  expire(hero.effects, "nextBattle");
  expire(hero.effects, "battleEnd");

  for (const u of b.units) if (u.side === 0) hero.army[u.slot].count = u.count;
  hero.army = hero.army.filter((s) => s.count > 0);

  const finished: AdventureEvent = { type: "battleFinished", heroId: hero.id, heroName: hero.name, monsterId: b.monsterId, result };

  if (result.winner === 0) {
    removeObject(state, b.monsterId);
    const creature = monster?.kind === "monster" ? monster.creature : "";
    const count = b.units.filter((u) => u.side === 1).reduce((s, u) => s + u.initialCount, 0);
    const killed = b.units.filter((u) => u.side === 1).map((u) => ({ creature: u.creature, count: u.initialCount - u.count }));
    return [
      finished,
      { type: "battleWon", heroId: hero.id, creature, count, exp: result.exp },
      { type: "objectsChanged" },
      ...applyNecromancy(state, hero.id, killed),
      ...addExperience(state, hero.id, result.exp),
    ];
  }

  if (monster?.kind === "monster") monster.count = b.units.filter((u) => u.side === 1).reduce((s, u) => s + u.count, 0);
  state.heroes = state.heroes.filter((h) => h.id !== hero.id);
  leaveTowns(state, hero.id);
  return [finished, { type: "heroDefeated", heroId: hero.id, name: hero.name }, { type: "objectsChanged" }];
}

/** Fights the whole battle with the AI on both sides ("quick battle"). */
export function quickBattle(state: GameState, heroId: number, monsterId: number): (AdventureEvent | HeroEvent)[] {
  clearReaction(state, monsterId);
  const battle = createBattle(state, heroId, monsterId);
  autoResolve(state, battle);
  return finishBattle(state, battle);
}

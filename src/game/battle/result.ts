import type { BattleState, Side } from "../core";
import { EXP_FOR_DEFEATED_HERO, EXP_PER_KILLED_HP } from "../config";
import { creatureBonuses, total } from "../bonus";

export interface BattleResult {
  winner: Side;
  /** Creatures lost per side, by creature id. */
  losses: [Record<string, number>, Record<string, number>];
  /** Experience the winning side's hero gains (0 when the winner has no hero). */
  exp: number;
  /** The player of each side (null: a wandering stack or a neutral town), to tell a player's victory from its defeat. */
  owners: [number | null, number | null];
}

/**
 * The outcome of a finished battle. The winner's hero earns experience per hit
 * point of every enemy creature killed, counting the creature's own hit points
 * only (bonuses from artifacts do not count; war machines and copies count
 * nothing), plus EXP_FOR_DEFEATED_HERO when the losing side had a hero that
 * neither retreated nor surrendered. docs/mechanics/core-numbers.md#battle-experience-formula,
 * docs/mechanics/battle-heroes.md#what-we-adopt
 */
export function battleResult(b: BattleState): BattleResult {
  const losses: [Record<string, number>, Record<string, number>] = [{}, {}];
  for (const u of b.units) {
    const lost = u.initialCount - u.count;
    if (lost > 0) losses[u.side][u.creature] = (losses[u.side][u.creature] ?? 0) + lost;
  }
  const winner: Side = b.winner ?? 1;
  const loser = b.sides[1 - winner];
  let exp = 0;
  if (b.sides[winner].heroId !== null) {
    exp = b.units
      .filter((u) => u.side !== winner && u.machine === null && u.cloneOf === undefined)
      .reduce((s, u) => s + (u.initialCount - u.count) * total(creatureBonuses(u.creature), "hp") * EXP_PER_KILLED_HP, 0);
    if (loser.heroId !== null && loser.exit === null) exp += EXP_FOR_DEFEATED_HERO;
  }
  return { winner, losses, exp, owners: [b.sides[0].owner, b.sides[1].owner] };
}

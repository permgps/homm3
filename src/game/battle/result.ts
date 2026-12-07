import type { BattleState, Side } from "../core";
import { EXP_PER_KILLED_HP } from "../config";
import { creatureBonuses, total } from "../bonus";

export interface BattleResult {
  winner: Side;
  /** Creatures lost per side, by creature id. */
  losses: [Record<string, number>, Record<string, number>];
  exp: number;
}

export function battleResult(b: BattleState): BattleResult {
  const losses: [Record<string, number>, Record<string, number>] = [{}, {}];
  for (const u of b.units) {
    const lost = u.initialCount - u.count;
    if (lost > 0) losses[u.side][u.creature] = (losses[u.side][u.creature] ?? 0) + lost;
  }
  // The winner earns experience per hit point of every enemy creature killed,
  // counting the creature's own hit points only (bonuses from artifacts do not
  // count; docs/mechanics/core-numbers.md#battle-experience-formula).
  const exp =
    b.winner === 0
      ? b.units
          .filter((u) => u.side === 1)
          .reduce((s, u) => s + (u.initialCount - u.count) * total(creatureBonuses(u.creature), "hp") * EXP_PER_KILLED_HP, 0)
      : 0;
  return { winner: b.winner ?? 1, losses, exp };
}

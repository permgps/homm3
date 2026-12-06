import type { BattleState, Side } from "../core";
import { CREATURES } from "../content";
import { EXP_PER_POWER } from "../config";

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
  const exp =
    b.winner === 0
      ? b.units.filter((u) => u.side === 1).reduce((s, u) => s + u.initialCount * CREATURES[u.creature].power * EXP_PER_POWER, 0)
      : 0;
  return { winner: b.winner ?? 1, losses, exp };
}

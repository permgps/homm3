// Leaving a battle before it is decided: retreat (the hero escapes, the army is
// lost) and surrender (the hero pays and keeps the army). The battle only
// records the exit in sides[side].exit and ends; adventure/battles.ts
// finishBattle sends the hero to its player's tavern.
// docs/mechanics/retreat-surrender.md#what-we-adopt
import type { BattleState, GameState, Side } from "../core";
import { CREATURES } from "../content";
import { heroBonuses, total } from "../bonus";
import { SURRENDER_COST_PERCENT, SURRENDER_REDUCTION_MAX_PERCENT } from "../config";
import type { BattleEvent } from "./events";
import { ownerSide } from "./spells";

/** Why a side may not leave now. */
export type ExitRefusal = "noHero" | "neutralEnemy" | "gold" | "notNow";

/**
 * The surrender price of the side: SURRENDER_COST_PERCENT of the gold cost of
 * its living creature stacks (count × CreatureDef.cost.gold; a wounded top
 * creature counts whole; summoned stacks, copies and war machines count
 * nothing), lowered by its hero's surrenderCostPercent total (Diplomacy −20,
 * −40, −60; held at −SURRENDER_REDUCTION_MAX_PERCENT), rounded down once at
 * the end. Pure. docs/mechanics/retreat-surrender.md#formula
 */
export function surrenderCost(state: GameState, b: BattleState, side: Side): number {
  let sum = 0;
  for (const u of b.units) {
    if (u.count <= 0 || ownerSide(u) !== side || u.summoned || u.cloneOf !== undefined || u.machine !== null) continue;
    sum += (CREATURES[u.creature]?.cost.gold ?? 0) * u.count;
  }
  const heroId = b.sides[side].heroId;
  const percent = heroId === null ? 0 : Math.max(-SURRENDER_REDUCTION_MAX_PERCENT, total(heroBonuses(state, heroId), "surrenderCostPercent"));
  return Math.floor((sum * SURRENDER_COST_PERCENT * (100 + percent)) / 10000);
}

/**
 * Whether the side may leave the battle now by `kind`, the one place the exit
 * rules live (isLegal of retreat and surrender calls it). Checked in this
 * order, the first failing reason returned: `noHero` — the side has no hero;
 * `neutralEnemy` (surrender only) — the other side is neutral (no owner) or has
 * no hero to pay; `gold` (surrender only) — the side's player holds less gold
 * than surrenderCost; `notNow` — the battle is over or in its tactics phase,
 * the active unit is not the side's, or the side defends a town (a town's
 * defenders never leave). `ok` carries the price (0 for a retreat). Pure.
 * docs/mechanics/retreat-surrender.md#formula
 */
export function exitCheck(
  state: GameState,
  b: BattleState,
  side: Side,
  kind: "retreat" | "surrender",
): { ok: true; cost: number } | { ok: false; reason: ExitRefusal } {
  const own = b.sides[side];
  const other = b.sides[side === 0 ? 1 : 0];
  if (!own || own.heroId === null) return { ok: false, reason: "noHero" };
  let cost = 0;
  if (kind === "surrender") {
    if (other.owner === null || other.heroId === null) return { ok: false, reason: "neutralEnemy" };
    cost = surrenderCost(state, b, side);
    const gold = state.players.find((p) => p.id === own.owner)?.resources.gold ?? 0;
    if (gold < cost) return { ok: false, reason: "gold" };
  }
  const active = b.units.find((u) => u.id === b.activeId);
  if (b.winner !== null || b.phase !== "fight" || !active || ownerSide(active) !== side) return { ok: false, reason: "notNow" };
  if (side === 1 && own.townId !== null) return { ok: false, reason: "notNow" };
  return { ok: true, cost };
}

/**
 * The active unit's side leaves (the caller checked exitCheck): the exit, with
 * a surrender's price, is recorded in sides[side].exit and the other side wins;
 * finishBattle (adventure) charges the price and sends the hero to its
 * player's tavern. Emits heroRetreated or heroSurrendered; the caller ends the
 * battle (battleEnded).
 */
export function leaveBattle(state: GameState, b: BattleState, side: Side, kind: "retreat" | "surrender"): BattleEvent[] {
  const own = b.sides[side];
  const heroId = own.heroId!;
  if (kind === "retreat") {
    own.exit = { kind: "retreat" };
    return [{ type: "heroRetreated", side, heroId }];
  }
  const cost = surrenderCost(state, b, side);
  own.exit = { kind: "surrender", cost };
  return [{ type: "heroSurrendered", side, heroId, cost }];
}

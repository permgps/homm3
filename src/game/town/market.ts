// The marketplace: trade rates by the number of the player's marketplaces and
// the `trade` command. docs/mechanics/marketplace.md#formula
import type { CommandOutcome, GameState, ResourceId, TownObject } from "../core";
import { RESOURCE_IDS } from "../content";
import { MARKET_MAX_COUNT, MARKET_RATES, type MarketPairClass } from "../config";
import { activeBuildings, buildingDef, getTown } from "./buildings";
import type { TownEvent } from "./events";

/** The trading class of a resource. */
function classOf(r: ResourceId): "gold" | "common" | "rare" {
  if (r === "gold") return "gold";
  return r === "wood" || r === "ore" ? "common" : "rare";
}

/** The pair class of a trade from `give` to `take` (two different resources). */
function pairClass(give: ResourceId, take: ResourceId): MarketPairClass {
  const from = classOf(give);
  const to = classOf(take);
  if (from === "gold") return to === "common" ? "goldToCommon" : "goldToRare";
  if (to === "gold") return from === "common" ? "commonToGold" : "rareToGold";
  if (from === "common") return to === "common" ? "commonToCommon" : "commonToRare";
  return to === "common" ? "rareToCommon" : "rareToRare";
}

/**
 * The rate of one lot: giving `give` units of the first resource gets `take`
 * units of the second, with `marketCount` marketplaces (a count above
 * MARKET_MAX_COUNT trades at that row; below 1 at the row of 1 — the trade
 * itself needs a marketplace). Pure.
 */
export function marketRate(give: ResourceId, take: ResourceId, marketCount: number): { give: number; take: number } {
  const row = MARKET_RATES[Math.min(MARKET_MAX_COUNT, Math.max(1, Math.floor(marketCount)))];
  return { ...row[pairClass(give, take)] };
}

/** Whether the town has an active building with a marketplace effect. */
function hasMarketplace(state: GameState, town: TownObject): boolean {
  return activeBuildings(state, town.id).some((id) => buildingDef(town, id)?.effects.some((e) => e.kind === "marketplace"));
}

/** The player's towns with an active marketplace. Pure. */
export function marketCount(state: GameState, playerId: number): number {
  return state.objects.filter((o): o is TownObject => o.kind === "town" && o.owner === playerId && hasMarketplace(state, o)).length;
}

const isResource = (r: unknown): r is ResourceId => typeof r === "string" && (RESOURCE_IDS as readonly string[]).includes(r);

/**
 * Trades `amount` whole lots at the town's marketplace for its owner, at the
 * rate of the owner's marketplace count. Refused: "invalid" for an unknown
 * town or resource, the same resource on both sides or an amount that is not
 * a positive integer; "rule" when the town has no active marketplace;
 * "resources" when the owner cannot pay. Emits resourcesTraded. Mutates after
 * validating.
 */
export function trade(state: GameState, cmd: { townId: number; give: ResourceId; take: ResourceId; amount: number }): CommandOutcome<TownEvent> {
  const town = getTown(state, cmd.townId);
  if (!town || town.owner === null || !isResource(cmd.give) || !isResource(cmd.take)) return { ok: false, reason: "invalid" };
  if (cmd.give === cmd.take || !Number.isInteger(cmd.amount) || cmd.amount < 1) return { ok: false, reason: "invalid" };
  if (!hasMarketplace(state, town)) return { ok: false, reason: "rule" };
  const owner = state.players[town.owner];
  const rate = marketRate(cmd.give, cmd.take, marketCount(state, town.owner));
  const gave = cmd.amount * rate.give;
  const got = cmd.amount * rate.take;
  if (owner.resources[cmd.give] < gave) return { ok: false, reason: "resources" };
  owner.resources[cmd.give] -= gave;
  owner.resources[cmd.take] += got;
  return { ok: true, events: [{ type: "resourcesTraded", playerId: owner.id, give: cmd.give, take: cmd.take, gave, got }] };
}

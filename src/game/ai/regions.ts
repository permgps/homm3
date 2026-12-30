// What a computer player of the regions mode knows of the regions, and how strong it finds them: everything comes from
// regionView, the same facts a human in its seat is shown. One other file of the computer player looks at regions that are
// not its own: humanDwellingTier (./upgrades) reads the owner and the buildings of the towns in AiContext.visible, which in
// this mode are the regions of aiKnownRegions, so it too knows no more than the view shows. Pure.
// docs/mechanics/war-of-lands.md#the-computer-player
import { newStack, type GameState, type Hero, type TownObject } from "../core";
import { RESOURCE_IDS } from "../content";
import { AI_ATTACK_RATIO, GOLD_VALUES } from "../config";
import { armyStrength } from "../hero";
import { regionMoveRefusal, regionView, type RegionView } from "../lands";
import { visitingPlaceTaken } from "../town";
import type { AiContext } from "./goals";
import { aiEntryThinsOut } from "./stacks";

type Known = NonNullable<RegionView["known"]>;

/** Ids of the regions the player knows more of than name and shape: its own and their neighbours. */
export function aiKnownRegions(state: GameState, playerId: number): number[] {
  return (state.lands?.regions ?? []).map((r) => r.townId).filter((id) => regionView(state, playerId, id).known !== null);
}

/** The player's view of the region; one is made per decision. */
function sight(ctx: AiContext, regionId: number): RegionView {
  const key = `region:${regionId}`;
  if (!ctx.cache.has(key)) ctx.cache.set(key, regionView(ctx.state, ctx.playerId, regionId));
  return ctx.cache.get(key) as RegionView;
}

export const aiNeighbours = (ctx: AiContext, regionId: number): number[] => sight(ctx, regionId).neighbours;

/** An army as the view shows it, rated without a hero. */
const shownStrength = (ctx: AiContext, army: Known["heroes"][number]["army"]): number => armyStrength(ctx.state, army.map((s) => newStack(s.creature, s.count, s.exp, s.path)), null);

/** The strength of the region's garrison and of the armies of its heroes, `leaving` left out; without the walls and the heroes' own skills. */
function defence(ctx: AiContext, known: Known, leaving?: number): number {
  return armyStrength(ctx.state, known.garrison, null) + known.heroes.reduce((sum, h) => sum + (h.heroId === leaving ? 0 : shownStrength(ctx, h.army)), 0);
}

/** The strongest army among the heroes of other players seen beside the region, 0 for none. */
function strongestBeside(ctx: AiContext, regionId: number): number {
  const armies = aiNeighbours(ctx, regionId).flatMap((id) => {
    const near = sight(ctx, id).known;
    return near && near.owner !== null && near.owner !== ctx.playerId ? near.heroes.map((h) => shownStrength(ctx, h.army)) : [];
  });
  return Math.max(0, ...armies);
}

/**
 * Whether the own region is under threat: a hero of another player seen in a neighbouring region is at least
 * AI_ATTACK_RATIO times as strong as the region's defenders; with `leaving`: as they stand once that hero is gone; with
 * `emptied`: without its garrison as well.
 */
export function aiRegionThreatened(ctx: AiContext, regionId: number, leaving?: Hero, emptied = false): boolean {
  const { known } = sight(ctx, regionId);
  if (!known) return false;
  const held = defence(ctx, emptied ? { ...known, garrison: [] } : known, leaving?.id);
  const rival = strongestBeside(ctx, regionId);
  return rival > 0 && rival >= AI_ATTACK_RATIO * held;
}

/**
 * Whether the own region stands without defence once `leaving` is gone: no garrison and no other hero in it, or a hero of
 * another player seen beside it is stronger than what stays.
 */
export function aiRegionLeftOpen(ctx: AiContext, regionId: number, leaving: Hero): boolean {
  const { known } = sight(ctx, regionId);
  if (!known) return false;
  if (known.garrison.length === 0 && known.heroes.every((h) => h.heroId === leaving.id)) return true;
  return strongestBeside(ctx, regionId) > defence(ctx, known, leaving.id);
}

/** Heroes on the map as far as the player knows: its own and those it sees. */
export function aiHeroesInSight(ctx: AiContext): number {
  const own = ctx.state.heroes.filter((h) => h.owner === ctx.playerId).length;
  return own + [...ctx.visible].reduce((sum, id) => sum + (sight(ctx, id).known?.owner === ctx.playerId ? 0 : (sight(ctx, id).known?.heroes.length ?? 0)), 0);
}

/** A region that the hero is strong enough for. */
export interface RegionTarget {
  regionId: number;
  /** The gold value of its income in a turn (GOLD_VALUES). */
  value: number;
  /** Its defenders' strength; 0 for a region nobody defends. */
  strength: number;
  empty: boolean;
}

/** Empty ones first, among them the highest value; then the highest value for the defenders' strength; the smaller id of two alike. */
const better = (a: RegionTarget, b: RegionTarget): number =>
  Number(b.empty) - Number(a.empty) || (a.empty ? b.value - a.value : b.value * a.strength - a.value * b.strength) || a.regionId - b.regionId;

/**
 * The best target of a hero of `strength` among the regions beside `from` that are not the player's own: one nobody
 * defends (its heroes, if any, have no stack) or whose defenders it outweighs AI_ATTACK_RATIO times; null when there is none.
 */
export function aiRegionTarget(ctx: AiContext, strength: number, from: readonly number[]): RegionTarget | null {
  const targets: RegionTarget[] = [];
  for (const regionId of new Set(from.flatMap((id) => aiNeighbours(ctx, id)))) {
    const { known } = sight(ctx, regionId);
    if (!known || known.owner === ctx.playerId) continue;
    // Heroes without a stack are beaten without a battle (lands/attack.ts), but not by a hero that has none itself.
    const empty = known.garrison.length === 0 && known.heroes.every((h) => h.army.length === 0);
    if (strength === 0 && known.heroes.length > 0) continue;
    // A disguised army may show no number at all; the division still needs one.
    const defenders = empty ? 0 : Math.max(1, defence(ctx, known));
    if (strength < AI_ATTACK_RATIO * defenders) continue;
    const value = RESOURCE_IDS.reduce((sum, r) => sum + known.income[r] * GOLD_VALUES.resource[r], 0);
    targets.push({ regionId, value, strength: defenders, empty });
  }
  return targets.sort(better)[0] ?? null;
}

/**
 * Whether the hero may go to the own region on business of its own: the rules allow it, and no stack close to its next stage is
 * thinned out by it. With the gates taken a hero goes inside, where the garrison's stacks join the first of their kind.
 * For a stage or to fetch a garrison it thins out no close stack at all; with `by` "recruits", for its place on the border,
 * none by base creatures: those may be the hired of the region.
 */
export function aiMayGo(ctx: AiContext, hero: Hero, town: TownObject, by: "any" | "recruits" = "any"): boolean {
  if (regionMoveRefusal(ctx.state, hero.id, town.id) !== null) return false;
  return !visitingPlaceTaken(ctx.state, town) || !aiEntryThinsOut(hero.army, town.garrison, hero.level, by === "recruits");
}

/** Whether the region borders one that is not the player's. */
export function aiIsBorder(ctx: AiContext, town: TownObject): boolean {
  return aiNeighbours(ctx, town.id).some((id) => sight(ctx, id).known?.owner !== ctx.playerId);
}

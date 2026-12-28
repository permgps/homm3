// The hero's banner: one stack of a side led by a hero carries it, the side may hand it over until its first action of the
// fight, and it falls for good with its bearer. Whom it reaches and what its fall does to morale is gathered with every
// other bonus (bonus/collect.ts). docs/mechanics/battle-banner.md
import { hexDistance, newStack, occupiedHexes, type BannerState, type BattleState, type BattleUnit, type GameState, type Hex, type Side } from "../core";
import { BANNER_RADIUS } from "../config";
import { armyStrength } from "../hero";
import type { BattleEvent } from "./events";
import { ownerSide } from "./spells";

/** A creature stack the side itself brought and commands now: no war machine, no summoned stack, no copy, not subjugated. */
export function canCarryBanner(side: Side, unit: BattleUnit | undefined): unit is BattleUnit {
  return !!unit && unit.count > 0 && unit.side === side && ownerSide(unit) === side && unit.machine === null && !unit.summoned && unit.cloneOf === undefined;
}

/** The banner a side starts the battle with: its strongest stack by armyStrength carries it, the lower id of equal ones; null without a hero. */
export function firstBanner(state: GameState, b: BattleState, side: Side): BannerState | null {
  const { heroId } = b.sides[side];
  if (heroId === null) return null;
  const [first] = b.units
    .filter((u) => canCarryBanner(side, u))
    .map((u) => ({ id: u.id, strength: armyStrength(state, [newStack(u.creature, u.count, u.exp, u.path)], heroId) }))
    .sort((p, q) => q.strength - p.strength || p.id - q.id);
  return first ? { unitId: first.id, fallen: false, passable: true } : null;
}

/** The stack that carries the side's banner, or null when there is none or it has fallen. */
export function bannerBearer(b: BattleState, side: Side): BattleUnit | null {
  const banner = b.sides[side].banner;
  return banner && !banner.fallen ? (b.units.find((u) => u.id === banner.unitId) ?? null) : null;
}

/** May the side hand its banner over to the stack now? Whose turn it is the caller has checked. */
export function canPassBanner(b: BattleState, side: Side, unitId: number): boolean {
  const banner = b.sides[side].banner;
  return !!banner && !banner.fallen && banner.passable && banner.unitId !== unitId && canCarryBanner(side, b.units.find((u) => u.id === unitId));
}

/** Hands the banner over (the caller checked canPassBanner). */
export function passBanner(b: BattleState, side: Side, unitId: number): BattleEvent[] {
  b.sides[side].banner!.unitId = unitId;
  return [{ type: "bannerPassed", side, unitId }];
}

/** The side chose an action of the fight: its banner stays where it is from now on. */
export function settleBanner(b: BattleState, side: Side): void {
  const banner = b.sides[side].banner;
  if (banner) banner.passable = false;
}

/** The banner of the unit, whatever side it fights for now, has fallen with it. */
function dropBanner(b: BattleState, unitId: number): Side | null {
  for (const side of [0, 1] as const) {
    const banner = b.sides[side].banner;
    if (!banner || banner.fallen || banner.unitId !== unitId) continue;
    banner.fallen = true;
    banner.passable = false;
    return side;
  }
  return null;
}

/** What is told when the count of a unit reached 0, by whatever cause: its death, and the fall of the banner it carried. Every rule that kills calls this. */
export function unitFell(b: BattleState, unit: BattleUnit): BattleEvent[] {
  const died: BattleEvent = { type: "unitDied", unitId: unit.id };
  const side = dropBanner(b, unit.id);
  return side === null ? [died] : [died, { type: "bannerFallen", side, unitId: unit.id }];
}

/** The battle as it is once the unit's banner has fallen, for an estimate of the blows after its death; the battle itself when it carries none. */
export function withoutBannerOf(b: BattleState, unitId: number): BattleState {
  if (!b.sides.some((s) => s.banner && !s.banner.fallen && s.banner.unitId === unitId)) return b;
  const sides = structuredClone(b.sides);
  const after = { ...b, sides };
  dropBanner(after, unitId);
  return after;
}

/** The battle with no banner on either side, for the damage a strike would do without them; the battle itself when there is none. */
export function withoutBanners(b: BattleState): BattleState {
  if (b.sides.every((s) => s.banner === null)) return b;
  const [attacker, defender] = b.sides;
  return { ...b, sides: [{ ...attacker, banner: null }, { ...defender, banner: null }] };
}

/** The field hexes where a stack of the side has the bonus of its banner (one of its hexes there is enough); none while the bearer does not give it. */
export function bannerHexes(b: BattleState, side: Side): Hex[] {
  const bearer = bannerBearer(b, side);
  if (!bearer || bearer.count <= 0 || bearer.side !== side) return [];
  const from = occupiedHexes(bearer);
  return Array.from({ length: b.width * b.height }, (_, i) => ({ x: i % b.width, y: Math.floor(i / b.width) })).filter((h) => from.some((p) => hexDistance(p, h) <= BANNER_RADIUS));
}

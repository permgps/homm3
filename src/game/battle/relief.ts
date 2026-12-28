// Relief of the battlefield: patches of passable hexes that change a shot, a melee strike or the price of a step.
// The kinds and their effects are the table BATTLE_RELIEF; this file reads an entry's fields only.
// docs/mechanics/battle-relief.md
import type { BattleState, BattleUnit, Hex } from "../core";
import { BATTLE_RELIEF, BATTLE_RELIEF_KINDS, FACTIONS, hasAbility, stackDef, type BattleReliefDef } from "../content";
import {
  BATTLE_OBSTACLE_MARGIN,
  BATTLE_RELIEF_PATCHES_MAX,
  BATTLE_RELIEF_PATCHES_MIN,
  BATTLE_RELIEF_PATCH_MAX,
  BATTLE_RELIEF_PATCH_MIN,
  BATTLE_RELIEF_UNFAIR_MAX,
} from "../config";
import { hexIndex, hexNeighbors } from "./hex";
import { random } from "./rng";

/** The kind of relief on the hex (a BATTLE_RELIEF key), or null on plain ground. */
export function reliefAt(b: BattleState, hex: Hex): string | null {
  return b.relief.find((r) => r.x === hex.x && r.y === hex.y)?.kind ?? null;
}

const effectOf = (b: BattleState, hex: Hex): BattleReliefDef | undefined => {
  const kind = reliefAt(b, hex);
  return kind === null ? undefined : BATTLE_RELIEF[kind];
};

/** The relief factors of a strike from one hex at a stack on another: the kind and its percent, those of 0 % left out. */
export function reliefPercents(b: BattleState, from: Hex, to: Hex, ranged: boolean): { id: string; percent: number }[] {
  const own = ranged ? (effectOf(b, from)?.shotFromPercent ?? 0) : 0;
  const theirs = (ranged ? effectOf(b, to)?.shotAtPercent : effectOf(b, to)?.meleeAtPercent) ?? 0;
  const out: { id: string; percent: number }[] = [];
  if (own !== 0) out.push({ id: reliefAt(b, from)!, percent: own });
  if (theirs !== 0) out.push({ id: reliefAt(b, to)!, percent: theirs });
  return out;
}

/** What the unit pays to enter each kind of relief, as a function of the hex its head enters (plain ground: 1). */
export function enterCosts(b: BattleState, unit: BattleUnit): (head: Hex) => number {
  const def = stackDef(unit.creature, unit.path);
  if (b.relief.length === 0 || !def || hasAbility(def, "flying")) return () => 1;
  const home = FACTIONS[def.faction]?.nativeTerrain;
  const costs = new Map<number, number>();
  for (const r of b.relief) {
    const relief = BATTLE_RELIEF[r.kind];
    if (relief && relief.enterCost !== 1 && (home === undefined || relief.nativeTerrain !== home)) costs.set(hexIndex(b, r.x, r.y), relief.enterCost);
  }
  return (head) => costs.get(hexIndex(b, head.x, head.y)) ?? 1;
}

/** Hard ground: a kind that costs a stranger more than a plain hex. */
export function isHardGround(b: BattleState, hex: Hex): boolean {
  return (effectOf(b, hex)?.enterCost ?? 1) > 1;
}

/** The standing of plain ground for a shooter; a melee stack's is one number shorter. */
export const PLAIN: readonly number[] = [0, 0, 0];

/**
 * How good a hex is to stand on, for a choice between hexes that are equal otherwise: compared from the first number
 * on, the greater is better. A shooter looks for a hex that strengthens its shots, then for one that shelters it from
 * shots; a melee stack for one that shelters it from blows; hard ground is worse than plain for both.
 * docs/mechanics/battle-ai.md#relief
 */
export function standing(b: BattleState, hex: Hex, shooter: boolean): number[] {
  const relief = effectOf(b, hex);
  if (!relief) return shooter ? [...PLAIN] : PLAIN.slice(1);
  const ease = 1 - relief.enterCost;
  return shooter ? [relief.shotFromPercent, -relief.shotAtPercent, ease] : [-relief.meleeAtPercent, ease];
}

/** Above 0 when the first standing is the better one, 0 when they are equal. */
export function compareStanding(p: readonly number[], q: readonly number[]): number {
  const i = p.findIndex((v, k) => v !== q[k]);
  return i < 0 ? 0 : p[i] - q[i];
}

/** A whole random number from min to max, from the battle's own numbers. */
const between = (b: BattleState, min: number, max: number): number => min + Math.floor(random(b) * (max - min + 1));

/**
 * Layouts tried before a field is left with none. About one layout in ten is fair and has room (measured on fields
 * with the most obstacles; the longest search of 15 000 took about a hundred), so the number only keeps the loop finite.
 */
const LAYOUT_TRIES = 1000;

/**
 * Lays the relief of a field battle, drawn from the battle's own random numbers: 2–3 patches of 2–4 joined hexes of
 * the kinds of the terrain, apart from each other, inside the obstacles' margin, on no hex of `taken` (obstacles and
 * stacks), and fair to both halves. Nothing is drawn on a terrain without kinds. Relief is passable and the few
 * obstacles cannot close the field, so a way between the sides always stays. docs/mechanics/battle-relief.md#formula
 */
export function placeRelief(b: BattleState, taken: ReadonlySet<number>): void {
  const kinds = BATTLE_RELIEF_KINDS[b.terrain];
  if (kinds.length === 0) return;
  const patches = between(b, BATTLE_RELIEF_PATCHES_MIN, BATTLE_RELIEF_PATCHES_MAX);
  for (let tries = 0; tries < LAYOUT_TRIES; tries++) {
    const layout = drawLayout(b, taken, kinds, patches);
    if (layout && isFair(b, layout)) {
      b.relief = layout;
      return;
    }
  }
}

/** One random layout of the patches, or null when a patch found no room. */
function drawLayout(b: BattleState, taken: ReadonlySet<number>, kinds: readonly string[], patches: number): BattleState["relief"] | null {
  const free = new Set<number>();
  for (let y = 0; y < b.height; y++)
    for (let x = BATTLE_OBSTACLE_MARGIN; x < b.width - BATTLE_OBSTACLE_MARGIN; x++) if (!taken.has(hexIndex(b, x, y))) free.add(hexIndex(b, x, y));
  const at = (i: number): Hex => ({ x: i % b.width, y: Math.floor(i / b.width) });
  const around = (i: number): number[] => hexNeighbors(b, at(i)).map((h) => hexIndex(b, h.x, h.y));
  const pick = (from: number[]): number => from[between(b, 0, from.length - 1)];
  const relief: BattleState["relief"] = [];
  for (let n = 0; n < patches; n++) {
    const kind = kinds[between(b, 0, kinds.length - 1)];
    const size = between(b, BATTLE_RELIEF_PATCH_MIN, BATTLE_RELIEF_PATCH_MAX);
    if (free.size === 0) return null;
    const patch = [pick([...free])];
    while (patch.length < size) {
      const next = [...new Set(patch.flatMap(around))].filter((i) => free.has(i) && !patch.includes(i));
      if (next.length === 0) return null;
      patch.push(pick(next));
    }
    // Neither the patch nor a hex beside it is free for the next ones.
    for (const i of patch) for (const h of [i, ...around(i)]) free.delete(h);
    relief.push(...patch.map((i) => ({ ...at(i), kind })));
  }
  return relief;
}

/** Of no kind has one half more than BATTLE_RELIEF_UNFAIR_MAX hexes over the other; the middle column is in neither half. */
function isFair(b: BattleState, relief: BattleState["relief"]): boolean {
  const middle = (b.width - 1) / 2;
  const lead = new Map<string, number>();
  for (const h of relief) lead.set(h.kind, (lead.get(h.kind) ?? 0) + Math.sign(h.x - middle));
  return [...lead.values()].every((d) => Math.abs(d) <= BATTLE_RELIEF_UNFAIR_MAX);
}

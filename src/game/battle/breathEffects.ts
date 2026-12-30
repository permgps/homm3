// What a breath along a line leaves behind: acid and cold on the stacks it hurt, fire on the ground; and what a turn
// that begins or ends does with them. docs/mechanics/line-breath.md#what-we-change-and-why
import type { BattleState, BattleUnit, Bonus, BonusSource, GameState } from "../core";
import { BREATH_ELEMENTS, abilityParam, stackDef, CREATURES, type AbilityId } from "../content";
import { expire } from "../bonus";
import {
  BREATH_ACID_DEFENSE,
  BREATH_ACID_ROUNDS,
  BREATH_FIRE_PERCENT,
  BREATH_FIRE_ROUNDS,
  BREATH_ICE_SPEED_PERCENT,
  SPELL_VULNERABILITY_PERCENT,
} from "../config";
import { onUnitDied } from "./abilities";
import { unitFell } from "./banner";
import { EPSILON, loseHealth } from "./damage";
import type { BattleEvent } from "./events";
import { hexIndex, occupiedHexes } from "./hex";
import { onUnitDamaged, onUnitKilled } from "./spells";

const FIRE_KIND = "breathFire";

/** The harmful bonus on each stack that lives through a breath that leaves one; null for a breath that burns the ground. */
function harm(element: string): Omit<Bonus, "source"> | null {
  switch (BREATH_ELEMENTS[element]?.leaves) {
    case "defense":
      return { type: "defense", value: -BREATH_ACID_DEFENSE, mode: "add", duration: { kind: "rounds", rounds: BREATH_ACID_ROUNDS } };
    case "speed":
      return { type: "speed", value: -BREATH_ICE_SPEED_PERCENT, mode: "percent", duration: { kind: "untilOwnTurnEnd" } };
    default:
      return null;
  }
}

function listed(unit: BattleUnit, id: AbilityId, key: string): string[] {
  const def = stackDef(unit.creature, unit.path);
  const v = def ? abilityParam(def, id, key) : undefined;
  return Array.isArray(v) ? (v as string[]) : [];
}

/** Whether an ability of the creature names the school or a spell of the element: then neither the breath nor its fire touches it. */
export function immuneToElement(unit: BattleUnit, element: string): boolean {
  const def = BREATH_ELEMENTS[element];
  if (!def) return false;
  return (def.school !== null && listed(unit, "spellImmunity", "schools").includes(def.school)) || listed(unit, "spellImmunity", "spells").some((s) => def.spells.includes(s));
}

/** The factor of a creature vulnerable to a spell of the element; 1 for every other. */
export function elementFactor(unit: BattleUnit, element: string): number {
  const def = BREATH_ELEMENTS[element];
  if (!def || !listed(unit, "elementVulnerability", "spells").some((s) => def.spells.includes(s))) return 1;
  const percent = abilityParam(stackDef(unit.creature, unit.path)!, "elementVulnerability", "percent");
  return 1 + (typeof percent === "number" ? percent : SPELL_VULNERABILITY_PERCENT) / 100;
}

/** Damage of a breath or its fire on a stack, told by `tell` with the creatures it killed; a death goes through the hooks of every death. */
export function wound(state: GameState, b: BattleState, unit: BattleUnit, damage: number, tell: (killed: number) => BattleEvent, events: BattleEvent[]): void {
  if (unit.cloneOf !== undefined) {
    // A copy vanishes at the first damage (./spells).
    events.push(tell(unit.count));
    onUnitDamaged(b, unit, events);
    return;
  }
  events.push(tell(loseHealth(state, b, unit, damage)));
  if (unit.count === 0) events.push(...unitFell(b, unit), ...onUnitDied(state, b, unit), ...onUnitKilled(b, unit));
}

/** The harmful bonus of the element on a stack that lived through the breath; a second one renews it. */
export function leaveEffect(unit: BattleUnit, element: string, events: BattleEvent[]): void {
  const bonus = harm(element);
  if (!bonus) return;
  const source: BonusSource = { kind: "breath", id: element };
  unit.effects = unit.effects.filter((e) => e.source.kind !== source.kind || e.source.id !== source.id);
  unit.effects.push({ ...bonus, source });
  events.push({ type: "breathEffect", unitId: unit.id, element });
}

/** Sets every hex of the line on fire, when the element burns; the breather's own older fire on such a hex gives way. */
export function kindle(b: BattleState, breather: BattleUnit, element: string, line: readonly number[], events: BattleEvent[]): void {
  if (BREATH_ELEMENTS[element]?.leaves !== "fire") return;
  const { minDamage, maxDamage } = CREATURES[breather.creature];
  const damage = Math.max(1, Math.floor((((breather.count * (minDamage + maxDamage)) / 2) * BREATH_FIRE_PERCENT) / 100 + EPSILON));
  b.spellObstacles = b.spellObstacles.filter((o) => o.obstacle !== FIRE_KIND || o.unitId !== breather.id || !line.includes(o.hex));
  for (const hex of line) {
    b.spellObstacles.push({ hex, obstacle: FIRE_KIND, side: breather.side, roundsLeft: BREATH_FIRE_ROUNDS, element, unitId: breather.id, damage, revealed: true });
    events.push({ type: "hexObstacleCreated", hex, obstacle: FIRE_KIND, side: breather.side });
  }
}

/** What ground burning on one of the hexes takes from the stack: the strongest of the fires, by what it does to this stack; null: none hurts it. */
export function burnAt(b: BattleState, unit: BattleUnit, hexes: readonly number[]): { element: string; damage: number } | null {
  let worst: { element: string; damage: number } | null = null;
  for (const o of b.spellObstacles) {
    if (o.obstacle !== FIRE_KIND || o.element === undefined || !hexes.includes(o.hex) || immuneToElement(unit, o.element)) continue;
    const damage = Math.floor(o.damage * elementFactor(unit, o.element) + EPSILON);
    if (!worst || damage > worst.damage) worst = { element: o.element, damage };
  }
  return worst;
}

/** The stack enters the hexes on its move, or ends its turn on them: burning ground hurts it once in a turn. */
export function burn(state: GameState, b: BattleState, unit: BattleUnit, hexes: readonly number[], events: BattleEvent[]): void {
  const fire = unit.count > 0 && !unit.burnt ? burnAt(b, unit, hexes) : null;
  if (!fire) return;
  unit.burnt = true;
  wound(state, b, unit, fire.damage, (killed) => ({ type: "burned", unitId: unit.id, ...fire, killed }), events);
}

/** The next turn of a breather begins: its fire goes out. */
export function turnBegins(b: BattleState, unit: BattleUnit, events: BattleEvent[]): void {
  const out = b.spellObstacles.filter((o) => o.obstacle === FIRE_KIND && o.unitId === unit.id);
  if (out.length === 0) return;
  b.spellObstacles = b.spellObstacles.filter((o) => !out.includes(o));
  for (const o of out) events.push({ type: "hexObstacleRemoved", hex: o.hex, obstacle: o.obstacle, side: o.side });
}

/**
 * The turn of the stack is over, after its last action or because it was lost: what lasted until then leaves it, and
 * burning ground under it hurts it. nextTurn calls this in its one place where a turn ends.
 */
export function turnEnds(state: GameState, b: BattleState, unit: BattleUnit, events: BattleEvent[]): void {
  for (const e of expire(unit.effects, "ownTurnEnd")) if (e.source.kind === "breath" && unit.count > 0) events.push({ type: "breathEffectEnded", unitId: unit.id, element: e.source.id });
  burn(state, b, unit, occupiedHexes(unit).map((h) => hexIndex(b, h.x, h.y)), events);
  delete unit.burnt;
}

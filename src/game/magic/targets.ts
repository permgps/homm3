// Spell targets: the hexes a cast may name, the units it reaches, immunity and
// the chance to resist. docs/mechanics/battle-spells.md#formula (Targets and
// mass casts, Chain, Immunity, Resistance)
import type { BattleState, BattleUnit, GameState, Hex, School, Side } from "../core";
import { CREATURES, abilityParam, hasAbility, spellDef, spellSide, type SpellDef, type SpellTargetFilter } from "../content";
import { MAGIC_RESISTANCE_MAX_PERCENT } from "../config";
import { total, unitBonuses } from "../bonus";
import type { CasterRef, HexGeometry } from "./types";

type Level = 0 | 1 | 2 | 3;

/** The side the caster fights on: a hero's battle side, or a creature's unit side. */
function casterSide(battle: BattleState, caster: CasterRef): Side {
  if (caster.kind === "hero") return caster.side;
  const unit = battle.units.find((u) => u.id === caster.unitId);
  if (!unit) throw new Error(`No caster unit ${caster.unitId}`);
  return unit.side;
}

/** Whether the unit passes the spell's unit filter. */
function passesFilter(unit: BattleUnit, filter: SpellTargetFilter | undefined): boolean {
  if (!filter) return true;
  const def = CREATURES[unit.creature];
  if (!def) return false;
  const undead = hasAbility(def, "undead");
  switch (filter) {
    case "ranged":
      return hasAbility(def, "shooter");
    case "undead":
      return undead;
    case "notUndead":
      return !undead;
    case "living":
      return !undead && !hasAbility(def, "nonLiving");
  }
}

/** Whether the spell raises fallen creatures at this level (its targets may have lost creatures or be dead). */
function raises(def: SpellDef, level: Level): boolean {
  return def.effects[level].some((e) => e.kind === "resurrect");
}

/** The units a spell may take at a school level by side, life, filter and immunity. */
function eligible(battle: BattleState, caster: CasterRef, spell: string, def: SpellDef, level: Level): BattleUnit[] {
  const side = spellSide(def, level);
  if (side === "none") return [];
  const own = casterSide(battle, caster);
  const raising = raises(def, level);
  return battle.units.filter(
    (u) =>
      (raising ? (u.count < u.initialCount || u.count === 0) && (u.count > 0 || !u.noCorpse) : u.count > 0) &&
      (side === "any" || (side === "ally") === (u.side === own)) &&
      passesFilter(u, def.target.filter) &&
      !isImmune(u, spell),
  );
}

/** Whether a field hex is free of units, natural obstacles and spell obstacles. */
function freeHex(battle: BattleState, geometry: HexGeometry, h: Hex): boolean {
  const i = h.y * battle.width + h.x;
  if (battle.obstacles.includes(i) || battle.spellObstacles.some((o) => o.hex === i)) return false;
  return !battle.units.some((u) => u.count > 0 && geometry.occupiedHexes(u).some((o) => o.x === h.x && o.y === h.y));
}

/** Every hex of the field, row by row. */
function fieldHexes(battle: BattleState): Hex[] {
  const out: Hex[] = [];
  for (let y = 0; y < battle.height; y++) for (let x = 0; x < battle.width; x++) out.push({ x, y });
  return out;
}

/**
 * The hexes a cast of `spell` at `schoolLevel` may name: the hexes of every
 * eligible unit for a one-unit spell; any field hex for a radius area; a hex
 * from which the obstacle line (its `hexes` down the column, our value) fits
 * on free hexes for "hex"; a hex holding an obstacle for "obstacle"; an empty
 * list when the spell takes no target ("all", "field", adventure areas). Pure.
 */
export function validTargets(battle: BattleState, geometry: HexGeometry, caster: CasterRef, spell: string, schoolLevel: Level): Hex[] {
  const def = spellDef(spell);
  if (!def) return [];
  const area = def.target.area[schoolLevel];
  if (typeof area === "object") return fieldHexes(battle);
  switch (area) {
    case "single":
      return eligible(battle, caster, spell, def, schoolLevel).flatMap((u) => geometry.occupiedHexes(u));
    case "hex": {
      const line = def.effects[schoolLevel].find((e) => e.kind === "hexObstacle");
      const length = line?.kind === "hexObstacle" ? line.hexes : 1;
      return fieldHexes(battle).filter(
        (h) => h.y + length <= battle.height && Array.from({ length }, (_, i) => ({ x: h.x, y: h.y + i })).every((p) => freeHex(battle, geometry, p)),
      );
    }
    case "obstacle": {
      // The obstacles the level's removal takes: natural ones, and spell obstacles of its kinds that the
      // caster's side can see (its own, or revealed). docs/mechanics/battle-spells-water.md#tests
      const kinds = def.effects[schoolLevel].flatMap((e) => ("kinds" in e ? e.kinds : [])) as string[];
      const own = casterSide(battle, caster);
      const hexes = new Set<number>(kinds.includes("natural") ? battle.obstacles : []);
      for (const o of battle.spellObstacles) if (kinds.includes(o.obstacle) && (o.side === own || o.revealed)) hexes.add(o.hex);
      return [...hexes].sort((a, b) => a - b).map((i) => ({ x: i % battle.width, y: Math.floor(i / battle.width) }));
    }
    default:
      return [];
  }
}

/** The chain: from the first unit, the nearest unit not yet hit, either side, `jumps` times (ties: the lower unit id, our value). */
function chained(battle: BattleState, geometry: HexGeometry, spell: string, first: BattleUnit, jumps: number): BattleUnit[] {
  const hit = [first];
  const pool = battle.units.filter((u) => u.count > 0 && u.id !== first.id && !isImmune(u, spell));
  const gap = (a: BattleUnit, b: BattleUnit) =>
    Math.min(...geometry.occupiedHexes(a).flatMap((p) => geometry.occupiedHexes(b).map((q) => geometry.distance(p, q))));
  while (hit.length <= jumps && pool.length > 0) {
    const last = hit[hit.length - 1];
    let best = 0;
    for (let i = 1; i < pool.length; i++) {
      const d = gap(last, pool[i]) - gap(last, pool[best]);
      if (d < 0 || (d === 0 && pool[i].id < pool[best].id)) best = i;
    }
    hit.push(pool.splice(best, 1)[0]);
  }
  return hit;
}

/**
 * The units a cast at `target` reaches: the eligible unit on the target hex
 * (through its occupied hexes) for a one-unit spell, extended by a `chain`
 * effect in its jump order; every eligible unit for "all"; every unit not
 * immune and passing the filter, of either side, with a hex in the radius
 * area (a ring leaves out the centre) — a two-hex unit once. Pure.
 */
export function affectedUnits(
  battle: BattleState,
  geometry: HexGeometry,
  caster: CasterRef,
  spell: string,
  target: Hex | null,
  schoolLevel: Level,
): BattleUnit[] {
  const def = spellDef(spell);
  if (!def) return [];
  const area = def.target.area[schoolLevel];
  if (typeof area === "object") {
    if (!target) return [];
    const hexes = geometry.hexesInRadius(target, area.radius).filter((h) => !(area.excludeCenter && h.x === target.x && h.y === target.y));
    return battle.units.filter(
      (u) =>
        u.count > 0 &&
        passesFilter(u, def.target.filter) &&
        !isImmune(u, spell) &&
        geometry.occupiedHexes(u).some((o) => hexes.some((h) => h.x === o.x && h.y === o.y)),
    );
  }
  if (area === "all") return eligible(battle, caster, spell, def, schoolLevel);
  if (area !== "single" || !target) return [];
  const unit = eligible(battle, caster, spell, def, schoolLevel).find((u) =>
    geometry.occupiedHexes(u).some((h) => h.x === target.x && h.y === target.y),
  );
  if (!unit) return [];
  const chain = def.effects[schoolLevel].find((e) => e.kind === "chain");
  return chain?.kind === "chain" ? chained(battle, geometry, spell, unit, chain.jumps) : [unit];
}

/**
 * Whether the unit ignores the spell: a timed `immunity` effect naming the
 * spell or one of its schools; unless the spell pierces immunity, the
 * creature's `spellImmunity` (`maxLevel`, `schools`, `spells`), a timed
 * `spellLevelImmunity` effect of at least the spell's level, and for a mind
 * spell `mindImmunity` or `undead` (a spell with `mindAffectsUndead` still
 * takes undead units). Pure.
 */
export function isImmune(unit: BattleUnit, spell: string): boolean {
  const def = spellDef(spell);
  if (!def) return false;
  const schools: readonly string[] = def.schools;
  if (unit.effects.some((b) => b.type === "immunity" && b.subtype !== undefined && (b.subtype === spell || schools.includes(b.subtype)))) return true;
  if (def.piercesImmunity) return false;
  const levelImmunity = Math.max(0, ...unit.effects.filter((b) => b.type === "spellLevelImmunity").map((b) => b.value));
  if (def.level <= levelImmunity) return true;
  const creature = CREATURES[unit.creature];
  if (!creature) return false;
  if (hasAbility(creature, "spellImmunity")) {
    const maxLevel = abilityParam(creature, "spellImmunity", "maxLevel") as number | undefined;
    const bySchool = (abilityParam(creature, "spellImmunity", "schools") as School[] | undefined) ?? [];
    const bySpell = (abilityParam(creature, "spellImmunity", "spells") as string[] | undefined) ?? [];
    if ((maxLevel !== undefined && def.level <= maxLevel) || bySchool.some((s) => schools.includes(s)) || bySpell.includes(spell)) return true;
  }
  if (def.mind) {
    const undead = hasAbility(creature, "undead");
    if (undead) return !def.mindAffectsUndead;
    if (hasAbility(creature, "mindImmunity")) return true;
  }
  return false;
}

/**
 * The magic resistance an adjacency aura gives the unit: the largest
 * magicResistanceAura percent among the living units of its side standing next
 * to it (the carrier itself gets none; several carriers count once).
 * docs/mechanics/creature-abilities.md#coverage (magicResistanceAura)
 */
function auraResistance(battle: BattleState, unit: BattleUnit): number {
  let best = 0;
  const mine = occupied(unit);
  for (const carrier of battle.units) {
    if (carrier.id === unit.id || carrier.count <= 0 || carrier.side !== unit.side) continue;
    const def = CREATURES[carrier.creature];
    if (!def || !hasAbility(def, "magicResistanceAura")) continue;
    const percent = abilityParam(def, "magicResistanceAura", "percent");
    if (typeof percent === "number" && percent > best && occupied(carrier).some((p) => mine.some((q) => touches(p, q)))) best = percent;
  }
  return best;
}

/** The hexes a unit stands on (its head, and the tail behind it for a two-hex unit). */
function occupied(unit: BattleUnit): Hex[] {
  if (unit.size !== 2) return [{ x: unit.x, y: unit.y }];
  return [{ x: unit.x, y: unit.y }, { x: unit.facing === 1 ? unit.x - 1 : unit.x + 1, y: unit.y }];
}

/** Whether two hexes are neighbours on the offset-row grid (odd rows shifted right). */
function touches(a: Hex, b: Hex): boolean {
  if (a.y === b.y) return Math.abs(a.x - b.x) === 1;
  if (Math.abs(a.y - b.y) !== 1) return false;
  const shift = a.y % 2 === 1 ? 0 : -1;
  return b.x === a.x + shift || b.x === a.x + shift + 1;
}

/**
 * The chance in [0, 1] that the unit shrugs off the spell: its magicResistance
 * total (abilities, the hero's skill, artifacts — unitBonuses) plus the
 * adjacency aura of its neighbours, held within 0 … MAGIC_RESISTANCE_MAX_PERCENT;
 * 0 for a spell that is not hostile (neither "damage" nor "negative"). The
 * own-side rule is the caster's (battle/spells.ts). Pure.
 */
export function resistChance(state: GameState, battle: BattleState, unit: BattleUnit, spell: string): number {
  const def = spellDef(spell);
  if (!def || !(def.tags.includes("damage") || def.tags.includes("negative"))) return 0;
  const percent = total(unitBonuses(state, battle, unit.id), "magicResistance") + auraResistance(battle, unit);
  return Math.min(MAGIC_RESISTANCE_MAX_PERCENT, Math.max(0, percent)) / 100;
}

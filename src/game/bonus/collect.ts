// Collecting bonuses: the flat lists that totals are computed from, gathered
// on demand from the JSON state (nothing derived is stored).
// docs/mechanics/bonus-system.md#propagation
import type { BattleState, Bonus, BonusLimiter, BonusType, GameState, Hero, TerrainId, Tier } from "../core";
import { total } from "./total";
import { CREATURES, FACTIONS, HEROES, SKILLS, artifactDef, isSkillId } from "../content";
import {
  NATIVE_TERRAIN_BONUS,
  SPECIALTY_CREATURE_PERCENT_PER_STEP,
  SPECIALTY_CREATURE_SPEED,
  SPECIALTY_SKILL_PERCENT_PER_LEVEL,
  SPECIALTY_WAR_MACHINE_LEVEL_STEP,
  SPECIALTY_WAR_MACHINE_PERCENT_PER_STEP,
} from "../config";


const PERMANENT = { kind: "permanent" } as const;

/**
 * Bonus types that act on a battle unit. unitBonuses keeps only these; every
 * other type is hero-wide and is read by its consumer from heroBonuses. A task
 * that adds a type acting on a unit adds it here.
 */
const UNIT_BONUS_TYPES: ReadonlySet<BonusType> = new Set<BonusType>([
  "attack",
  "defense",
  "speed",
  "hp",
  "morale",
  "luck",
  "magicResistance",
  "meleeDamagePercent",
  "rangedDamagePercent",
  "damageReductionPercent",
  "immunity",
]);

/**
 * A creature's own attack, defense, speed and hit points as base bonuses.
 * The only place outside content that reads these four stats.
 */
export function creatureBonuses(creature: string): Bonus[] {
  const def = CREATURES[creature];
  if (!def) return [];
  const source = { kind: "creature", id: creature } as const;
  const base = (type: BonusType, value: number): Bonus => ({ type, value, mode: "base", source, duration: PERMANENT });
  return [base("attack", def.attack), base("defense", def.defense), base("speed", def.speed), base("hp", def.hp)];
}

/** The upgraded form of a faction creature: the creature of the same faction and tier with `upgraded` set. Neutrals and upgraded creatures have none. */
function upgradeOf(creature: string): string | null {
  const def = CREATURES[creature];
  if (!def || def.upgraded || def.faction === "neutral") return null;
  return Object.keys(CREATURES).find((id) => CREATURES[id].upgraded && CREATURES[id].faction === def.faction && CREATURES[id].tier === def.tier) ?? null;
}

/** `percent` percent of `value`, rounded up. Integer arithmetic until the final division. */
const percentUp = (value: number, percent: number, steps: number): number => Math.ceil((value * percent * steps) / 100);

/**
 * The hero's specialty as bonuses at its current level, all permanent with
 * source { kind: "specialty", id: hero.defId }. creature: +speed and a
 * percentage of attack and defense (rounded up) per completed step of tier-many
 * levels, for the creature and its upgrade; resource: gold or resource per
 * day; skill: each bonus of the skill at the hero's level raised by 5 % per hero
 * level (none while the hero lacks the skill); speed: all own creatures;
 * warMachine: percent of the machine's attack and defense per step of levels;
 * spell: no bonus (the magic module reads the spell kind, stage 4). Pure.
 * docs/mechanics/specialties.md#formula
 */
export function specialtyBonuses(_state: GameState, hero: Hero): Bonus[] {
  const spec = HEROES[hero.defId]?.specialty;
  if (!spec) return [];
  const source = { kind: "specialty", id: hero.defId } as const;
  const level = hero.level;
  const make = (b: Omit<Bonus, "source" | "duration">): Bonus => ({ ...b, source, duration: PERMANENT });
  switch (spec.kind) {
    case "creature": {
      const def = CREATURES[spec.creature];
      if (!def) return [];
      const steps = Math.floor(level / def.tier);
      const out: Bonus[] = [];
      for (const id of [spec.creature, upgradeOf(spec.creature)]) {
        if (id === null) continue;
        const base = creatureBonuses(id);
        const limiter: BonusLimiter = { side: "own", creature: [id] };
        const attack = percentUp(total(base, "attack"), SPECIALTY_CREATURE_PERCENT_PER_STEP, steps);
        const defense = percentUp(total(base, "defense"), SPECIALTY_CREATURE_PERCENT_PER_STEP, steps);
        if (attack > 0) out.push(make({ type: "attack", value: attack, mode: "add", limiter }));
        if (defense > 0) out.push(make({ type: "defense", value: defense, mode: "add", limiter }));
        out.push(make({ type: "speed", value: SPECIALTY_CREATURE_SPEED, mode: "add", limiter }));
      }
      return out;
    }
    case "resource":
      return [
        spec.resource === "gold"
          ? make({ type: "goldPerDay", value: spec.perDay, mode: "add" })
          : make({ type: "resourcePerDay", subtype: spec.resource, value: spec.perDay, mode: "add" }),
      ];
    case "skill": {
      const owned = hero.skills.find((s) => s.id === spec.skill);
      if (!owned) return [];
      const rows = SKILLS[spec.skill].levels[owned.level - 1]?.bonuses ?? [];
      return rows.map((row) =>
        make({
          type: row.type,
          subtype: row.subtype,
          value: (row.value * SPECIALTY_SKILL_PERCENT_PER_LEVEL * level) / 100,
          mode: "add",
          limiter: row.limiter,
        }),
      );
    }
    case "speed":
      return [make({ type: "speed", value: spec.value, mode: "add", limiter: { side: "own" } })];
    case "warMachine": {
      const steps = Math.floor(level / SPECIALTY_WAR_MACHINE_LEVEL_STEP);
      if (steps === 0) return [];
      const value = SPECIALTY_WAR_MACHINE_PERCENT_PER_STEP * steps;
      const limiter: BonusLimiter = { side: "own" };
      return (["attack", "defense"] as const).map((type) => make({ type, subtype: spec.machine, value, mode: "percent", limiter }));
    }
    case "spell":
      return [];
  }
}

/**
 * Every bonus of a hero: its primary skills (attack and defense limited to its
 * own side, so they reach its army), its secondary skills at the level held,
 * its equipped artifacts, its specialty and its timed effects. Pure; an unknown hero has none.
 */
export function heroBonuses(state: GameState, heroId: number): Bonus[] {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero) return [];
  const source = { kind: "hero", id: String(heroId) } as const;
  const { attack, defense, power, knowledge } = hero.primary;
  const out: Bonus[] = [
    { type: "attack", value: attack, mode: "add", source, duration: PERMANENT, limiter: { side: "own" } },
    { type: "defense", value: defense, mode: "add", source, duration: PERMANENT, limiter: { side: "own" } },
    { type: "spellPower", value: power, mode: "add", source, duration: PERMANENT },
    { type: "knowledge", value: knowledge, mode: "add", source, duration: PERMANENT },
  ];
  for (const skill of hero.skills) {
    if (!isSkillId(skill.id)) continue;
    const level = SKILLS[skill.id].levels[skill.level - 1];
    for (const spec of level?.bonuses ?? []) out.push({ ...spec, source: { kind: "skill", id: skill.id }, duration: PERMANENT });
  }
  // Equipped artifacts only; an assembled combination adds its own bonuses to those of its parts.
  for (const id of Object.values(hero.artifacts.equipped)) {
    const def = artifactDef(id);
    if (!def) continue;
    for (const spec of def.bonuses) out.push({ ...spec, source: { kind: "artifact", id }, duration: PERMANENT });
    for (const part of def.parts ?? []) {
      for (const spec of artifactDef(part)?.bonuses ?? []) out.push({ ...spec, source: { kind: "artifact", id: part }, duration: PERMANENT });
    }
  }
  out.push(...specialtyBonuses(state, hero));
  out.push(...hero.effects);
  return out;
}

/** Does the limiter admit a unit with these traits? The side is decided at collection, not here. */
function admitsUnit(
  limiter: BonusLimiter | undefined,
  unit: { tier: Tier; creature: string; faction: string; terrain: TerrainId; ranged: boolean },
): boolean {
  if (!limiter) return true;
  if (limiter.tier && !limiter.tier.includes(unit.tier)) return false;
  if (limiter.creature && !limiter.creature.includes(unit.creature)) return false;
  if (limiter.faction && !limiter.faction.includes(unit.faction)) return false;
  if (limiter.terrain && !limiter.terrain.includes(unit.terrain)) return false;
  if (limiter.ranged !== undefined && limiter.ranged !== unit.ranged) return false;
  return true;
}

/**
 * The bonuses that act on one battle unit: its creature's base stats, its own
 * side's hero bonuses (no side limiter or "own"), the other side's hero bonuses
 * limited to "enemy", its timed effects and the native-terrain bonus, kept only
 * when their limiter admits the unit and their type acts on a unit. Pure.
 */
export function unitBonuses(state: GameState, battle: BattleState, unitId: number): Bonus[] {
  const unit = battle.units.find((u) => u.id === unitId);
  if (!unit) return [];
  const def = CREATURES[unit.creature];
  const out: Bonus[] = creatureBonuses(unit.creature);

  // Stage 1: side 0 is led by battle.heroId; side 1 (a neutral stack) has no hero.
  const heroOf = (side: number): number | null => (side === 0 && battle.heroId >= 0 ? battle.heroId : null);
  const own = heroOf(unit.side);
  const enemy = heroOf(1 - unit.side);
  if (own !== null) out.push(...heroBonuses(state, own).filter((b) => b.limiter?.side !== "enemy"));
  if (enemy !== null) out.push(...heroBonuses(state, enemy).filter((b) => b.limiter?.side === "enemy"));

  out.push(...unit.effects);

  if (def && Object.prototype.hasOwnProperty.call(FACTIONS, def.faction) && FACTIONS[def.faction].nativeTerrain === battle.terrain) {
    const source = { kind: "terrain", id: battle.terrain } as const;
    for (const type of ["attack", "defense", "speed"] as const) {
      out.push({ type, value: NATIVE_TERRAIN_BONUS[type], mode: "add", source, duration: PERMANENT });
    }
  }

  if (!def) return out.filter((b) => UNIT_BONUS_TYPES.has(b.type));
  const traits = { tier: def.tier, creature: unit.creature, faction: def.faction, terrain: battle.terrain, ranged: def.shots > 0 };
  return out.filter((b) => UNIT_BONUS_TYPES.has(b.type) && admitsUnit(b.limiter, traits));
}

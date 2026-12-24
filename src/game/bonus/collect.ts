// Collecting bonuses: the flat lists that totals are computed from, gathered
// on demand from the JSON state (nothing derived is stored).
// docs/mechanics/bonus-system.md#propagation
import { unitDistance, veteranRank, type BattleState, type BattleUnit, type Bonus, type BonusLimiter, type BonusSpec, type BonusType, type GameState, type Hero, type TerrainId, type Tier } from "../core";
import { total } from "./total";
import {
  ABILITIES,
  ABILITY_IDS,
  CREATURES,
  FACTIONS,
  HEROES,
  SKILLS,
  TOWN_BUILDINGS,
  WAR_MACHINES,
  abilityParam,
  artifactDef,
  hasAbility,
  isSkillId,
  isWarMachineId,
  rankTitle,
  type AbilityId,
  type BonusTemplate,
  type CreatureDef,
  type ParamRef,
} from "../content";
import {
  BANNER_ATTACK,
  BANNER_DEFENSE,
  BANNER_FALL_MORALE,
  BANNER_RADIUS,
  NATIVE_TERRAIN_BONUS,
  SPECIALTY_CREATURE_PERCENT_PER_STEP,
  SPECIALTY_CREATURE_SPEED,
  SPECIALTY_SKILL_PERCENT_PER_LEVEL,
  SPECIALTY_WAR_MACHINE_LEVEL_STEP,
  SPECIALTY_WAR_MACHINE_PERCENT_PER_STEP,
  VETERAN_BONUSES,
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
  "moraleMinimum",
  // Spell effects on a unit (docs/mechanics/battle-spells.md#bonus-types-proposed-by-the-spell-briefs).
  "meleeAttack",
  "rangedAttack",
  "spellSchoolProtectionPercent",
  "strikeDamageReductionPercent",
  "retaliationsPerRound",
  "spellReflectChance",
  "meleeDamageReflectPercent",
  "damageRoll",
  "defenseToAttackPercent",
  "attackAgainstClass",
  "spellLevelImmunity",
]);

// ---------------------------------------------------------------------------
// Creature abilities as bonuses (docs/mechanics/creature-abilities.md#bonuses-modifier-and-adventure-rows)

/** The abilities that reach the rules as bonus rows: every modifier and adventure id of the library. */
const BONUS_ABILITY_IDS: readonly AbilityId[] = ABILITY_IDS.filter((id) => ABILITIES[id].effect !== "battle");

/** Who a template reaches once its parameter scope is read: a unit scope, the hero of the carrier's side or of the other side. */
type Reach = "self" | "ownSide" | "enemySide" | "ownHero" | "enemyHero";

function reachOf(def: CreatureDef, id: AbilityId, scope: BonusTemplate["scope"]): Reach | null {
  if (typeof scope === "string") return scope === "hero" ? "ownHero" : scope;
  const side = abilityParam(def, id, scope.param);
  if (side !== "own" && side !== "enemy") return null;
  if (scope.hero) return side === "own" ? "ownHero" : "enemyHero";
  return side === "own" ? "ownSide" : "enemySide";
}

/** A template's bonus for one carrier creature, its numbers read from the creature's parameters; null when a parameter is missing. */
function bonusOf(def: CreatureDef, creature: string, id: AbilityId, template: BonusTemplate): Bonus | null {
  const read = (v: number | ParamRef): number | null => {
    if (typeof v === "number") return v;
    const p = abilityParam(def, id, v.param);
    return typeof p === "number" ? p * (v.factor ?? 1) : null;
  };
  const value = read(template.spec.value);
  if (value === null) return null;
  let subtype: string | undefined;
  if (typeof template.spec.subtype === "string") subtype = template.spec.subtype;
  else if (template.spec.subtype) {
    const p = abilityParam(def, id, template.spec.subtype.param);
    if (typeof p !== "string") return null;
    subtype = p;
  }
  const spec: BonusSpec = { ...template.spec, value, subtype };
  if (subtype === undefined) delete spec.subtype;
  // One source per ability and creature kind: several stacks of one creature count once (same-source rule). An aura with
  // a radius is one source whoever carries it.
  return { ...spec, source: { kind: "ability", id: spec.limiter?.radius ? id : `${id}:${creature}` } };
}

/** Every bonus the abilities of one creature give, with who receives it (a radius is not applied here). */
function abilityBonuses(creature: string): { reach: Reach; bonus: Bonus }[] {
  const def = CREATURES[creature];
  if (!def) return [];
  const out: { reach: Reach; bonus: Bonus }[] = [];
  for (const id of BONUS_ABILITY_IDS) {
    if (!hasAbility(def, id)) continue;
    for (const template of ABILITIES[id].bonuses ?? []) {
      const reach = reachOf(def, id, template.scope);
      const bonus = bonusOf(def, creature, id, template);
      if (reach && bonus) out.push({ reach, bonus });
    }
  }
  return out;
}

/**
 * Does a bonus that comes from the unit `source` reach `unit` by its radius: the hexes between their nearest hexes, and
 * the source itself only when the radius says so? A bonus without a radius reaches everywhere.
 * docs/mechanics/bonus-system.md#radius
 */
function inRadius(limiter: BonusLimiter | undefined, source: BattleUnit, unit: BattleUnit): boolean {
  const radius = limiter?.radius;
  if (!radius) return true;
  return source.id === unit.id ? radius.self : unitDistance(source, unit) <= radius.hexes;
}

/**
 * The bonuses the creature abilities of every living unit on the field give the unit (auras of both sides, the unit's
 * own modifiers). Of the auras with a radius that give the same thing only the greatest counts.
 */
function battleAbilityBonuses(battle: BattleState, unit: BattleUnit): Bonus[] {
  const { id: unitId, side } = unit;
  const out: Bonus[] = [];
  for (const carrier of battle.units) {
    if (carrier.count <= 0) continue;
    for (const { reach, bonus } of abilityBonuses(carrier.creature)) {
      const gets =
        (reach === "self" && carrier.id === unitId) ||
        (reach === "ownSide" && carrier.side === side) ||
        (reach === "enemySide" && carrier.side !== side);
      if (!gets || !inRadius(bonus.limiter, carrier, unit)) continue;
      const same = bonus.limiter?.radius ? out.findIndex((x) => x.source.id === bonus.source.id && x.type === bonus.type && x.subtype === bonus.subtype) : -1;
      if (same < 0) out.push(bonus);
      else if (bonus.value > out[same].value) out[same] = bonus;
    }
  }
  return out;
}

/** What a banner gives the stacks around its bearer. */
const BANNER_BONUSES: readonly Bonus[] = (["attack", "defense"] as const).map((type) => ({
  type,
  value: type === "attack" ? BANNER_ATTACK : BANNER_DEFENSE,
  mode: "add",
  source: { kind: "banner", id: "carried" },
  duration: { kind: "untilEndOfBattle" },
  limiter: { side: "own", radius: { hexes: BANNER_RADIUS, self: true } },
}));

/** The change of morale by a fallen banner: one's own or the enemy's; two sources, so both count when both have fallen. */
const fallMorale = (whose: "own" | "enemy"): Bonus => ({
  type: "morale",
  value: BANNER_FALL_MORALE[whose],
  mode: "add",
  source: { kind: "banner", id: `${whose}Fallen` },
  duration: { kind: "untilEndOfBattle" },
});

/**
 * What the banners give a creature stack: attack and defense within the radius of the bearer of the side it fights for,
 * unless that bearer fights for the enemy now, and the morale of every banner that has fallen. War machines get nothing.
 * docs/mechanics/battle-banner.md#formula
 */
function bannerBonuses(battle: BattleState, unit: BattleUnit): Bonus[] {
  if (unit.machine !== null) return [];
  const out: Bonus[] = [];
  const own = battle.sides[unit.side].banner;
  if (own?.fallen) out.push(fallMorale("own"));
  else if (own) {
    const bearer = battle.units.find((u) => u.id === own.unitId);
    if (bearer && bearer.count > 0 && bearer.side === unit.side) out.push(...BANNER_BONUSES.filter((b) => inRadius(b.limiter, bearer, unit)));
  }
  if (battle.sides[1 - unit.side].banner?.fallen) out.push(fallMorale("enemy"));
  return out;
}

/**
 * A creature's own attack, defense, speed and hit points as base bonuses (a
 * war machine's from WAR_MACHINES[id].creatureStats, its unit's `creature`
 * being the machine id). The only place outside content that reads these four stats.
 */
export function creatureBonuses(creature: string): Bonus[] {
  const def = isWarMachineId(creature) ? WAR_MACHINES[creature].creatureStats : CREATURES[creature];
  if (!def) return [];
  const source = { kind: "creature", id: creature } as const;
  const base = (type: BonusType, value: number): Bonus => ({ type, value, mode: "base", source, duration: PERMANENT });
  return [base("attack", def.attack), base("defense", def.defense), base("speed", def.speed), base("hp", def.hp)];
}

/** What the veteran rank of a stack with experience `exp` gives to it, with the rank ("1" to "3") as the source; none for recruits. docs/mechanics/stack-experience.md#formula */
export function veteranBonuses(exp: number | undefined): Bonus[] {
  const rank = veteranRank(exp);
  if (rank === 0) return [];
  const source = { kind: "veteran", id: String(rank) } as const;
  return (["attack", "defense", "morale", "speed"] as const).flatMap((type) => {
    const value = VETERAN_BONUSES[rank - 1][type];
    return value ? [{ type, value, mode: "add" as const, source, duration: PERMANENT }] : [];
  });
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
 * warMachine: a percentage of the machine's attack and defense (rounded up)
 * per step of levels, added to that machine's unit;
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
      // ceil(stat × percent × steps / 100) of the machine's own attack and defense, for that machine only
      // (subtype = the machine: hero-wide totals leave it out, the machine's unit counts it).
      const steps = Math.floor(level / SPECIALTY_WAR_MACHINE_LEVEL_STEP);
      if (steps === 0 || !isWarMachineId(spec.machine)) return [];
      const stats = WAR_MACHINES[spec.machine].creatureStats;
      const limiter: BonusLimiter = { side: "own", creature: [spec.machine] };
      return (["attack", "defense"] as const)
        .map((type) => ({ type, value: percentUp(stats[type], SPECIALTY_WAR_MACHINE_PERCENT_PER_STEP, steps) }))
        .filter((x) => x.value > 0)
        .map(({ type, value }) => make({ type, subtype: spec.machine, value, mode: "add", limiter }));
    }
    case "spell":
      return [];
  }
}

/**
 * The heroBonus effects of the active buildings (built and not replaced) of
 * every town of the player, each with its building as the source
 * (docs/mechanics/bonus-system.md#propagation).
 */
function ownerBuildingBonuses(state: GameState, playerId: number): Bonus[] {
  const out: Bonus[] = [];
  for (const town of state.objects) {
    if (town.kind !== "town" || town.owner !== playerId) continue;
    const tree = TOWN_BUILDINGS[town.faction] ?? {};
    const replaced = new Set(town.built.map((id) => tree[id]?.replaces));
    for (const id of town.built) {
      if (replaced.has(id)) continue;
      for (const effect of tree[id]?.effects ?? []) {
        if (effect.kind === "heroBonus") out.push({ ...effect.bonus, source: { kind: "building", id } });
      }
    }
  }
  return out;
}

/**
 * A hero that is not on the map now: held, away on a task, or saved in the pool. Its characteristics can still be
 * looked at (docs/mechanics/captivity.md#edge-cases).
 */
function heroOffMap(state: GameState, heroId: number): Hero | undefined {
  return (
    state.captives.find((c) => c.hero.id === heroId)?.hero ??
    state.absences.find((a) => a.hero.id === heroId)?.hero ??
    state.heroPool.find((e) => e.saved?.id === heroId)?.saved
  );
}

/**
 * Every bonus of a hero, on the map or off it: its primary skills (attack and defense limited to its
 * own side, so they reach its army), its secondary skills at the level held,
 * its equipped artifacts, its specialty, its timed effects and the hero-wide
 * abilities of the creatures in its army, and the
 * owner-wide bonuses of the buildings in its owner's towns. Pure; an unknown hero has none.
 */
export function heroBonuses(state: GameState, heroId: number): Bonus[] {
  const hero = state.heroes.find((h) => h.id === heroId) ?? heroOffMap(state, heroId);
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
  for (const id of hero.ranks) {
    for (const spec of rankTitle(id)?.bonuses ?? []) out.push({ ...spec, source: { kind: "rank", id } });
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
  // Buildings of the owner's towns that strengthen every hero of that player.
  out.push(...ownerBuildingBonuses(state, hero.owner));
  // Hero-wide abilities of the creatures in its army (the enemy-hero form needs an enemy army: stage 5).
  for (const creature of new Set(hero.army.filter((s) => s.count > 0).map((s) => s.creature))) {
    for (const { reach, bonus } of abilityBonuses(creature)) if (reach === "ownHero") out.push(bonus);
  }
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
 * The bonuses that act on one battle unit: its creature's base stats, its veteran rank's, its own
 * side's hero bonuses (no side limiter or "own"), the other side's hero bonuses
 * limited to "enemy", the side-wide `battle.sides[side].bonuses` likewise, its timed effects, the modifier abilities of the units on
 * the field that reach it (its own, its side's auras, the other side's auras), what the banners give it
 * and the native-terrain bonus, kept only when their limiter admits the unit and
 * their type acts on a unit. Pure.
 */
export function unitBonuses(state: GameState, battle: BattleState, unitId: number): Bonus[] {
  const unit = battle.units.find((u) => u.id === unitId);
  if (!unit) return [];
  const def = CREATURES[unit.creature];
  const out: Bonus[] = [...creatureBonuses(unit.creature), ...veteranBonuses(unit.exp)];

  // Each side's hero reaches its own units; a bonus limited to "enemy" reaches the other side's units.
  const own = battle.sides[unit.side].heroId;
  const enemy = battle.sides[1 - unit.side].heroId;
  if (own !== null) out.push(...heroBonuses(state, own).filter((b) => b.limiter?.side !== "enemy"));
  if (enemy !== null) out.push(...heroBonuses(state, enemy).filter((b) => b.limiter?.side === "enemy"));
  // The side-wide bonuses of the unit's side for the whole battle (a town's defence buildings); the limiter filter below applies.
  out.push(...battle.sides[unit.side].bonuses.filter((b) => b.limiter?.side !== "enemy"));
  out.push(...battle.sides[1 - unit.side].bonuses.filter((b) => b.limiter?.side === "enemy"));

  out.push(...unit.effects);
  out.push(...battleAbilityBonuses(battle, unit));
  out.push(...bannerBonuses(battle, unit));

  if (def && Object.prototype.hasOwnProperty.call(FACTIONS, def.faction) && FACTIONS[def.faction].nativeTerrain === battle.terrain) {
    const source = { kind: "terrain", id: battle.terrain } as const;
    for (const type of ["attack", "defense", "speed"] as const) {
      out.push({ type, value: NATIVE_TERRAIN_BONUS[type], mode: "add", source, duration: PERMANENT });
    }
  }

  // A war machine: no tier, faction or terrain of its own — a limiter naming one leaves it out.
  if (unit.machine !== null) {
    const machine = unit.machine;
    // A bonus kept for this machine (subtype = its id, a war-machine specialty) acts on it as a plain bonus.
    return out.map((b) => (b.subtype === machine ? { ...b, subtype: undefined } : b)).filter(
      (b) =>
        UNIT_BONUS_TYPES.has(b.type) &&
        !b.limiter?.tier &&
        !b.limiter?.faction &&
        !b.limiter?.terrain &&
        (!b.limiter?.creature || b.limiter.creature.includes(unit.machine!)) &&
        (b.limiter?.ranged === undefined || b.limiter.ranged === (unit.machine === "ballista")),
    );
  }
  if (!def) return out.filter((b) => UNIT_BONUS_TYPES.has(b.type));
  const traits = { tier: def.tier, creature: unit.creature, faction: def.faction, terrain: battle.terrain, ranged: def.shots > 0 };
  return out.filter((b) => UNIT_BONUS_TYPES.has(b.type) && admitsUnit(b.limiter, traits));
}

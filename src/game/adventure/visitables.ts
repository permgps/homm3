// Visiting the visitable map objects: the visit rule, the effects and the
// choices that wait as Hero.pendingVisit. The code reads visit rules and effect
// kinds from MAP_OBJECTS and never names an object type, so a new object is
// added as data. docs/mechanics/map-objects.md#formula
import { inBounds, newStack, rollState, tileIndex, type CommandOutcome, type GameState, type Hero, type Resources, type VisitableObject } from "../core";
import {
  CREATURES,
  FACTIONS,
  HEROES,
  RESOURCE_IDS,
  SKILLS,
  SPELLS,
  isSkillId,
  mapObjectDef,
  spellDef,
  type MapObjectDef,
  type MapObjectEffect,
} from "../content";
import { DAYS_PER_WEEK, HERO_ARMY_STACK_COUNTS, LEVEL_EXP, MAX_HEROES_PER_PLAYER, MAX_SECONDARY_SKILLS, SPELL_SHRINE_LEVELS, WITCH_HUT_EXCLUDED_SKILLS } from "../config";
import { CELL_FREE, buildOccupancy, reveal } from "../world";
import {
  addEffect,
  addExperience,
  addPrimary,
  createHero,
  heroMovementPoints,
  learnSkill,
  maxMana,
  restoreMana,
  scoutingRadius,
  type HeroEvent,
} from "../hero";
import { hasSpellBook, learnSpell, learnableSpellLevel, type MagicEvent } from "../magic";
import { heroesOnMap } from "../town";
import type { AdventureEvent } from "./events";
import { findHero } from "./heroes";
import { calendar } from "./turn";

type VisitEvent = AdventureEvent | HeroEvent | MagicEvent;

/** The week index of a day (0 for the game's first week), as `visitedWeek` stores it. */
function weekOf(day: number): number {
  return Math.floor(day / DAYS_PER_WEEK);
}

function visitableById(state: GameState, objectId: number): VisitableObject | undefined {
  const obj = state.objects.find((o) => o.id === objectId);
  return obj?.kind === "visitable" ? obj : undefined;
}

/** Whether the object's visit rule turns this hero away now (the rule only; a visit may still give nothing). */
function ruleForbids(state: GameState, hero: Hero, obj: VisitableObject, def: MapObjectDef): boolean {
  switch (def.visitRule) {
    case "oncePerHero":
      return obj.visitedBy.includes(hero.id);
    case "oncePerPlayer":
      return obj.visitedBy.includes(hero.owner);
    case "oncePerWeek":
      return obj.visitedWeek === weekOf(state.day);
    case "always":
      // A bonus of this object type does not stack: while the hero holds it, the visit gives nothing.
      return def.effects.some((e) => e.kind === "bonus") && hero.effects.some((e) => e.source.kind === "object" && e.source.id === obj.type);
    case "single":
      return false;
  }
}

/**
 * Whether the hero has used the object under its visit rule: once per hero —
 * this hero used it; once per player — the hero's player did; once per week —
 * someone took this week's yield; always — the hero holds the bonus it gives;
 * single — never (it is gone once used). False for an unknown object or hero. Pure.
 */
export function hasVisited(state: GameState, objectId: number, heroId: number): boolean {
  const obj = visitableById(state, objectId);
  const hero = findHero(state, heroId);
  const def = obj ? mapObjectDef(obj.type) : undefined;
  return !!obj && !!hero && !!def && ruleForbids(state, hero, obj, def);
}

/** The fee a level-up effect asks at this object: the fee option its `level` picks (nothing when absent). */
function feeOf(effect: Extract<MapObjectEffect, { kind: "levelUp" }>, obj: VisitableObject): Partial<Resources> {
  return effect.fee[(obj.level ?? 1) - 1] ?? {};
}

function canPay(state: GameState, playerId: number, fee: Partial<Resources>): boolean {
  const res = state.players[playerId].resources;
  return RESOURCE_IDS.every((r) => res[r] >= (fee[r] ?? 0));
}

const hasFee = (fee: Partial<Resources>): boolean => RESOURCE_IDS.some((r) => (fee[r] ?? 0) > 0);

/** The skills a witch hut may teach this hero: not excluded, not known yet; none without a free skill slot. */
function hutSkillsFor(hero: Hero): string[] {
  if (hero.skills.length >= MAX_SECONDARY_SKILLS) return [];
  return Object.keys(SKILLS).filter((id) => !WITCH_HUT_EXCLUDED_SKILLS.includes(id) && !hero.skills.some((s) => s.id === id));
}

/** One of `items` drawn with equal chance from the game RNG (undefined for none). Mutates the RNG state. */
function draw<T>(state: GameState, items: readonly T[]): T | undefined {
  if (items.length === 0) return undefined;
  return items[Math.min(items.length - 1, Math.floor(rollState(state) * items.length))];
}

/**
 * Data an object draws at its first visit when the map did not fix it, stored on the object so a
 * repeat visit sees the same (docs/mechanics/map-objects.md#what-we-adopt): a skill among those this
 * hero can learn; a spell shrine's level and a spell of that level. Mutates.
 */
function rollMissingData(state: GameState, hero: Hero, obj: VisitableObject, def: MapObjectDef): void {
  for (const effect of def.effects) {
    if (effect.kind === "learnSkill" && obj.skill === undefined) {
      const skill = draw(state, hutSkillsFor(hero));
      if (skill !== undefined) obj.skill = skill;
    }
    if (effect.kind === "learnSpell" && obj.spell === undefined) {
      if (obj.level === undefined) obj.level = draw(state, SPELL_SHRINE_LEVELS) ?? 1;
      const level = obj.level;
      const spell = draw(
        state,
        Object.keys(SPELLS).filter((id) => spellDef(id)?.level === level && !spellDef(id)?.tags.includes("noGuild")),
      );
      if (spell !== undefined) obj.spell = spell;
    }
  }
}

/** A free passable tile next to (x, y) for a freed hero, nearest first; null when there is none. */
function freeTileNear(state: GameState, x: number, y: number): { x: number; y: number } | null {
  const occ = buildOccupancy(state);
  for (let r = 1; r <= 2; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const px = x + dx;
        const py = y + dy;
        if (!inBounds(state.map, px, py)) continue;
        const i = tileIndex(state.map, px, py);
        if (occ.cell[i] === CELL_FREE && occ.heroAt[i] === -1 && occ.guard[i] === -1) return { x: px, y: py };
      }
    }
  }
  return null;
}

/** The prisoner of the object, when it can be freed: a HEROES id that no hero in play has (on the map, held or away on a task). */
function prisonerOf(state: GameState, obj: VisitableObject): string | null {
  const defId = obj.prisonHero;
  if (defId === undefined || !HEROES[defId]) return null;
  const inPlay = [...state.heroes, ...state.captives.map((c) => c.hero), ...state.absences.map((a) => a.hero)];
  if (inPlay.some((h) => h.defId === defId)) return null;
  return defId;
}

/**
 * Whether a move of the hero onto the object is refused: the object frees a
 * hero and the hero's player already has MAX_HEROES_PER_PLAYER heroes on the
 * map (docs/mechanics/map-objects.md#edge-cases: the prisoner stays). Pure.
 */
export function visitRefused(state: GameState, heroId: number, objectId: number): boolean {
  const obj = visitableById(state, objectId);
  const hero = findHero(state, heroId);
  const def = obj ? mapObjectDef(obj.type) : undefined;
  if (!obj || !hero || !def || !def.effects.some((e) => e.kind === "freeHero")) return false;
  return heroesOnMap(state, hero.owner) >= MAX_HEROES_PER_PLAYER;
}

/**
 * Whether every effect can act for this hero now; false is a visit without
 * effect: only objectVisited, nothing applied, no mark, no pending visit
 * (docs/mechanics/map-objects.md#edge-cases). Pure.
 */
function effectsApply(state: GameState, hero: Hero, obj: VisitableObject, def: MapObjectDef): boolean {
  return def.effects.every((effect) => {
    switch (effect.kind) {
      case "levelUp": {
        // No level above the highest; a paying tree the player cannot pay sends the hero away.
        if (hero.level + 1 >= LEVEL_EXP.length) return false;
        return canPay(state, hero.owner, feeOf(effect, obj));
      }
      case "learnSkill":
        return obj.skill !== undefined && isSkillId(obj.skill) && !hero.skills.some((s) => s.id === obj.skill) && hero.skills.length < MAX_SECONDARY_SKILLS;
      case "learnSpell": {
        const def = obj.spell === undefined ? undefined : spellDef(obj.spell);
        return !!def && hasSpellBook(hero) && def.level <= learnableSpellLevel(state, hero.id) && !hero.spells.includes(obj.spell!);
      }
      case "restoreMana":
        return hero.mana < maxMana(state, hero);
      case "freeHero":
        return prisonerOf(state, obj) !== null && heroesOnMap(state, hero.owner) < MAX_HEROES_PER_PLAYER && freeTileNear(state, obj.x, obj.y) !== null;
      default:
        return true;
    }
  });
}

/** The choice an object waits for before it acts, or null when it acts at once. */
function choiceOf(obj: VisitableObject, def: MapObjectDef): { options: string[]; declinable: boolean } | null {
  for (const effect of def.effects) {
    if (effect.kind === "primaryChoice") return { options: [...effect.options], declinable: false };
    if (effect.kind === "levelUp" && hasFee(feeOf(effect, obj))) return { options: [effect.kind], declinable: true };
    if (effect.kind === "learnSkill" && obj.skill !== undefined) return { options: [obj.skill], declinable: true };
  }
  return null;
}

/** Marks the visit by the object's rule (single: the object is removed). Mutates. */
function markVisit(state: GameState, hero: Hero, obj: VisitableObject, def: MapObjectDef): VisitEvent[] {
  obj.ownerPlayer = hero.owner;
  switch (def.visitRule) {
    case "oncePerHero":
      obj.visitedBy.push(hero.id);
      return [];
    case "oncePerPlayer":
      if (!obj.visitedBy.includes(hero.owner)) obj.visitedBy.push(hero.owner);
      return [];
    case "oncePerWeek":
      obj.visitedWeek = weekOf(state.day);
      return [];
    case "always":
      return [];
    case "single":
      state.objects = state.objects.filter((o) => o.id !== obj.id);
      return [{ type: "objectsChanged" }];
  }
}

/** Frees the object's prisoner next to it, for the visitor's player. Mutates. */
function freePrisoner(state: GameState, visitor: Hero, obj: VisitableObject): VisitEvent[] {
  const defId = prisonerOf(state, obj);
  const at = freeTileNear(state, obj.x, obj.y);
  if (defId === null || at === null) return [];
  // The first stack of a hired hero's default army: the faction's tier-1 basic creature (docs/mechanics/tavern.md).
  const creature = FACTIONS[HEROES[defId].faction]?.creatures[1]?.base;
  const [min, max] = HERO_ARMY_STACK_COUNTS[0];
  const army = creature && CREATURES[creature] ? [newStack(creature, min + Math.floor(rollState(state) * (max - min + 1)))] : [];
  const freed = createHero({ id: state.nextId++, defId, owner: visitor.owner, at, army });
  state.heroPool = state.heroPool.filter((e) => e.defId !== defId);
  for (const player of state.players) player.tavern = player.tavern.map((id) => (id === defId ? null : id));
  state.heroes.push(freed);
  freed.maxMp = heroMovementPoints(state, freed);
  freed.mp = freed.maxMp;
  freed.mana = Math.max(freed.mana, maxMana(state, freed));
  const events: VisitEvent[] = [{ type: "heroFreed", heroId: freed.id, objectId: obj.id }];
  if (reveal(state.map, state.players[visitor.owner], at.x, at.y, scoutingRadius(state, freed.id))) events.push({ type: "fogChanged" });
  // The prisoner's experience comes through the level-up rule: its levels queue as choices.
  if ((obj.prisonExp ?? 0) > 0) events.push(...addExperience(state, freed.id, obj.prisonExp ?? 0));
  return events;
}

/** Applies every effect of the object (`choice`: the option picked for a choice effect). Mutates. */
function applyEffects(state: GameState, hero: Hero, obj: VisitableObject, def: MapObjectDef, choice: number | null): VisitEvent[] {
  const events: VisitEvent[] = [];
  const res = state.players[hero.owner].resources;
  for (const effect of def.effects) {
    switch (effect.kind) {
      case "resources": {
        const resource = effect.pool.length > 1 ? draw(state, effect.pool)! : effect.pool[0];
        const amount =
          effect.firstWeek !== undefined && weekOf(state.day) === 0
            ? effect.firstWeek
            : effect.max > effect.min
              ? effect.min + Math.floor(rollState(state) * (effect.max - effect.min + 1))
              : effect.min;
        res[resource] += amount;
        events.push({ type: "pickup", heroId: hero.id, resource, amount });
        break;
      }
      case "experience":
        events.push(...addExperience(state, hero.id, effect.amount));
        break;
      case "levelUp": {
        const fee = feeOf(effect, obj);
        for (const r of RESOURCE_IDS) res[r] -= fee[r] ?? 0;
        // Exactly the experience the hero lacks for its next level (docs/mechanics/map-objects.md#formula).
        events.push(...addExperience(state, hero.id, Math.max(0, LEVEL_EXP[hero.level + 1] - hero.exp), true));
        break;
      }
      case "primaryChoice": {
        const skill = effect.options[choice ?? -1];
        if (skill) events.push(...addPrimary(state, hero.id, skill, effect.amount));
        break;
      }
      case "primary":
        events.push(...addPrimary(state, hero.id, effect.skill, effect.amount));
        break;
      case "learnSkill":
        if (obj.skill !== undefined && isSkillId(obj.skill)) events.push(...learnSkill(state, hero.id, obj.skill, 1));
        break;
      case "learnSpell":
        if (obj.spell !== undefined) events.push(...learnSpell(state, hero.id, obj.spell));
        break;
      case "restoreMana":
        events.push(...restoreMana(state, hero.id, "full"));
        break;
      case "bonus": {
        const lastDay = calendar(state.day).dayOfWeek === DAYS_PER_WEEK && effect.lastDayOfWeek !== undefined;
        const value = lastDay ? effect.lastDayOfWeek! : effect.bonus.value;
        events.push(...addEffect(state, hero.id, { ...effect.bonus, value }, { kind: "object", id: obj.type }));
        if (effect.addNow && effect.bonus.type === "movementLand") hero.mp += value;
        break;
      }
      case "freeHero":
        events.push(...freePrisoner(state, hero, obj));
        break;
    }
  }
  return events;
}

/**
 * The hero arrives at a visitable object. A visit its rule forbids emits
 * objectAlreadyVisited and changes nothing. Otherwise objectVisited, then: a
 * visit without effect (an effect that cannot act for this hero now) applies
 * nothing and marks nothing; an object that asks a choice sets
 * hero.pendingVisit and emits visitChoiceOffered; any other applies its effects
 * through their owners (their events forwarded) and marks the visit by its
 * rule. Mutates.
 */
export function visitVisitable(state: GameState, hero: Hero, obj: VisitableObject): VisitEvent[] {
  const def = mapObjectDef(obj.type);
  if (!def) return [];
  if (ruleForbids(state, hero, obj, def)) return [{ type: "objectAlreadyVisited", heroId: hero.id, objectId: obj.id }];
  rollMissingData(state, hero, obj, def);
  const events: VisitEvent[] = [{ type: "objectVisited", heroId: hero.id, objectId: obj.id, objectType: obj.type }];
  if (!effectsApply(state, hero, obj, def)) return events;
  const choice = choiceOf(obj, def);
  if (choice) {
    hero.pendingVisit = { objectId: obj.id, options: choice.options.length, declinable: choice.declinable };
    events.push({ type: "visitChoiceOffered", heroId: hero.id, objectId: obj.id, options: choice.options });
    return events;
  }
  events.push(...applyEffects(state, hero, obj, def, null));
  events.push(...markVisit(state, hero, obj, def));
  return events;
}

/**
 * The player's choice at the visitable object the hero's pending visit waits
 * at: an option index in [0, options), or null to decline when the visit is
 * declinable. Refused with "invalid" (state unchanged) unless the hero's
 * pendingVisit names this object, the object is visitable and the choice is
 * allowed; with "resources" (pendingVisit kept) when the fee can no longer be
 * paid. Otherwise applies the chosen option (nothing for a decline), marks the
 * visit by the object's rule (a declined visit is not marked) and clears
 * pendingVisit. Mutates after validating.
 */
export function resolveVisit(state: GameState, heroId: number, objectId: number, choice: number | null): CommandOutcome<VisitEvent> {
  const hero = findHero(state, heroId);
  const pending = hero?.pendingVisit ?? null;
  const obj = visitableById(state, objectId);
  const def = obj ? mapObjectDef(obj.type) : undefined;
  if (!hero || !pending || pending.objectId !== objectId || !obj || !def) return { ok: false, reason: "invalid" };
  if (choice === null) {
    if (!pending.declinable) return { ok: false, reason: "invalid" };
    hero.pendingVisit = null;
    return { ok: true, events: [] };
  }
  if (!Number.isInteger(choice) || choice < 0 || choice >= pending.options) return { ok: false, reason: "invalid" };
  for (const effect of def.effects) {
    if (effect.kind === "levelUp" && !canPay(state, hero.owner, feeOf(effect, obj))) return { ok: false, reason: "resources" };
  }
  hero.pendingVisit = null;
  const events = applyEffects(state, hero, obj, def, choice);
  events.push(...markVisit(state, hero, obj, def));
  return { ok: true, events };
}

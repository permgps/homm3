// Battle AI: one action for the side whose turn it is — neutral stacks,
// computer heroes, a human side under auto-battle or quick battle, and every
// war machine its hero does not control. It only reads the state and returns
// an action (applying it is a command); it never draws from the battle RNG.
// Every threshold and weight comes from docs/mechanics/battle-ai.md (config.ts).
import { newStack, type ArmySlot, type BattleState, type BattleUnit, type GameState, type Hex, type Side } from "../core";
import { CREATURES, WAR_MACHINES, hasAbility, isWarMachineId, spellDef } from "../content";
import { total, unitBonuses } from "../bonus";
import {
  AI_BANNER_VALUE,
  AI_BUFF_VALUE_PERCENT,
  AI_CAST_MIN_VALUE,
  AI_CAST_VALUE_PER_MANA,
  AI_CONTROL_VALUE_PERCENT,
  AI_RETREAT_STRENGTH_PERCENT,
  AI_SPELL_HORIZON_ROUNDS,
  AI_SUMMON_VALUE_PERCENT,
  AI_SURRENDER_MAX_GOLD_PERCENT,
  AI_WOUND_VALUE_PERCENT,
} from "../config";
import { armyStrength } from "../hero";
import { affectedUnits, hasSpellBook, isImmune, manaCost, resistChance, schoolLevel, spellEffectValue, validTargets, type CasterRef } from "../magic";
import { blowsPerAttack, extraMeleeTargets, extraShotTargets, isShooter, retaliates, shotsPerAction } from "./abilities";
import { bannerBearer, canCarryBanner, canPassBanner, withoutBannerOf } from "./banner";
import type { BattleAction, BattleEvent } from "./events";
import { exitCheck } from "./exit";
import { hexDistance, hexGeometry, hexIndex, hexNeighbors, inField, unitCentreX2 } from "./hex";
import { PLAIN, compareStanding, standing } from "./relief";
import { activeUnit, alive, applyAction, attackHexes, canShoot, damageRange, isLegal, killsFor, reachable, tacticsSide } from "./rules";
import { ballistaShots, canHeal, isAutoMachine, missingHp, tentHealMax } from "./machines";
import { autoCatapultTarget, siegeBlocks } from "./siege";
import { castRefusal, ownerSide } from "./spells";
import { standingAt, strikeStance } from "./stance";
import { stepToward } from "./walk";

// ---------------------------------------------------------------------------
// Values (docs/mechanics/battle-ai.md#formula): every score is in AI value

/** The AI value of one creature of the unit: its creature's, or its war machine's. */
function aiValueOf(unit: BattleUnit): number {
  if (unit.machine !== null && isWarMachineId(unit.machine)) return WAR_MACHINES[unit.machine].creatureStats.aiValue;
  return CREATURES[unit.creature]?.aiValue ?? 0;
}

/** The full health of one creature of the unit (its bonus total). */
function hpOf(state: GameState, b: BattleState, unit: BattleUnit): number {
  return Math.max(1, total(unitBonuses(state, b, unit.id), "hp"));
}

const mean = ([lo, hi]: [number, number]): number => (lo + hi) / 2;

/**
 * What `damage` takes from the unit in AI value: each creature killed counts
 * its AI value; damage that kills no further creature counts
 * AI_WOUND_VALUE_PERCENT of the creature fraction it takes.
 */
function damageValue(state: GameState, b: BattleState, unit: BattleUnit, damage: number): number {
  if (damage <= 0 || unit.count <= 0) return 0;
  const hp = hpOf(state, b, unit);
  const av = aiValueOf(unit);
  const killed = killsFor(state, b, unit, damage);
  if (killed >= unit.count) return unit.count * av;
  const left = killed === 0 ? damage : damage - (unit.hp + (killed - 1) * hp);
  return killed * av + (left / hp) * av * (AI_WOUND_VALUE_PERCENT / 100);
}

/** A copy of the unit as `damage` leaves it (fewer creatures, a wounded top creature). */
function afterDamage(state: GameState, b: BattleState, unit: BattleUnit, damage: number): BattleUnit {
  const hp = hpOf(state, b, unit);
  const left = Math.max(0, (unit.count - 1) * hp + unit.hp - damage);
  const count = Math.ceil(left / hp);
  return { ...unit, count, hp: count > 0 ? left - (count - 1) * hp : 0 };
}

/** The whole health the unit has left. */
const healthLeft = (state: GameState, b: BattleState, unit: BattleUnit): number => (unit.count - 1) * hpOf(state, b, unit) + unit.hp;

/**
 * What the blows of one action at the enemy bearer are worth on top of their damage: AI_BANNER_VALUE × the share of its
 * remaining health each takes, the whole value once at the most; 0 for every other unit.
 */
function bannerStake(state: GameState, b: BattleState, attacker: BattleUnit): (unit: BattleUnit, damage: number) => number {
  const bearer = bannerBearer(b, attacker.side === 0 ? 1 : 0);
  if (!bearer || bearer.count <= 0 || bearer.side === attacker.side) return () => 0;
  const health = healthLeft(state, b, bearer);
  let left = health;
  return (unit, damage) => {
    if (unit.id !== bearer.id) return 0;
    const taken = Math.min(left, damage);
    left -= taken;
    return (AI_BANNER_VALUE * taken) / health;
  };
}

/** +1 for a unit of the other side, −1 for one of `side` (own losses count in full). */
const signFor = (unit: BattleUnit, side: Side): number => (ownerSide(unit) === side ? -1 : 1);

/**
 * The melee score of `a` striking `t` from head hex `from`: the value each blow
 * takes from the target, plus the extra targets of breath and attack-all-
 * adjacent (enemies +, own units −), minus what the target's retaliation would
 * take (none against noRetaliation); a double striker's second blow is scored
 * on the target as the first left it, after the retaliation it drew. A blow at the enemy bearer counts for its banner
 * too, and a bearer the blow should kill takes its banner from the blows after it.
 */
export function meleeScore(state: GameState, b: BattleState, a: BattleUnit, t: BattleUnit, from: Hex): number {
  const side = ownerSide(a);
  const approachX2 = unitCentreX2(a);
  // The strike is rated at the hex it is made from, with the run-up that leads there and both stacks turned to each other.
  const charge = hexDistance(a, from);
  let { attacker, target } = strikeStance(a, t, from);
  // Which other stacks a breath or a sweep reaches is judged as the attacker arrives, before anybody turns.
  const arriving = standingAt(a, from);
  const stake = bannerStake(state, b, a);
  let field = b;
  let score = 0;
  let retaliated = false;
  for (let blow = 0; blow < blowsPerAttack(a) && attacker.count > 0 && target.count > 0; blow++) {
    const d = mean(damageRange(state, field, attacker, target, false, false, { charge }));
    score += damageValue(state, field, target, d) + stake(target, d);
    target = afterDamage(state, field, target, d);
    if (target.count === 0) field = withoutBannerOf(field, target.id);
    for (const e of extraMeleeTargets(b, arriving, t, approachX2)) {
      if (e.id === a.id) continue;
      const de = mean(damageRange(state, field, attacker, e, false, false, { charge, secondary: true }));
      score += signFor(e, side) * damageValue(state, field, e, de) + stake(e, de);
      if (afterDamage(state, field, e, de).count === 0) field = withoutBannerOf(field, e.id);
    }
    if (!retaliated && target.count > 0 && retaliates(a, target)) {
      retaliated = true;
      const dr = mean(damageRange(state, field, target, attacker, false, false, { retaliation: true }));
      score -= damageValue(state, field, attacker, dr);
      attacker = afterDamage(state, field, attacker, dr);
    }
  }
  return score;
}

/** The shot score of `a` at `t`: each shot of the action (two for a double shooter, the ballista's by Artillery) on the target as the last left it, plus the area (enemies +, own units −) and the banner of an enemy bearer it hits. */
function shootScore(state: GameState, b: BattleState, a: BattleUnit, t: BattleUnit): number {
  const side = ownerSide(a);
  const shots = a.machine === "ballista" ? ballistaShots(state, b, a) : shotsPerAction(a);
  const stake = bannerStake(state, b, a);
  let field = b;
  let target = t;
  let score = 0;
  for (let n = 0; n < shots && target.count > 0; n++) {
    const d = mean(damageRange(state, field, a, target, true));
    score += damageValue(state, field, target, d) + stake(target, d);
    const struck = target;
    target = afterDamage(state, field, target, d);
    if (target.count === 0) field = withoutBannerOf(field, target.id);
    for (const e of extraShotTargets(b, a, struck)) {
      const de = mean(damageRange(state, field, a, e, true));
      score += signFor(e, side) * damageValue(state, field, e, de) + stake(e, de);
      if (afterDamage(state, field, e, de).count === 0) field = withoutBannerOf(field, e.id);
    }
  }
  return score;
}

/**
 * One scored candidate; ties go to the better hex to stand on (melee strikes only), then to the lower target id, then
 * to the lower hex index (docs/mechanics/battle-ai.md#edge-cases).
 */
interface Scored {
  action: BattleAction;
  score: number;
  targetId: number;
  hex: number;
  /** How good the attack hex is to stand on (relief.ts standing). */
  standing?: number[];
}

function better(x: Scored, best: Scored | null): boolean {
  if (!best) return true;
  if (x.score !== best.score) return x.score > best.score;
  const stand = x.standing && best.standing ? compareStanding(x.standing, best.standing) : 0;
  if (stand !== 0) return stand > 0;
  if (x.targetId !== best.targetId) return x.targetId < best.targetId;
  return x.hex < best.hex;
}

// ---------------------------------------------------------------------------
// Leaving a hopeless battle (docs/mechanics/battle-ai.md#what-we-adopt, step 2)

/** The side's living creature stacks (summoned ones included, war machines not) as an army, with their experience. */
function sideArmy(b: BattleState, side: Side): ArmySlot[] {
  return b.units.filter((u) => u.count > 0 && u.machine === null && ownerSide(u) === side).map((u) => newStack(u.creature, u.count, u.exp));
}

/** The x of the town wall in row y (a segment, the gate or a fixed wall piece), or null without a wall there. */
function wallX(b: BattleState, y: number): number | null {
  const siege = b.siege;
  if (!siege) return null;
  const inRow = (i: number) => Math.floor(i / b.width) === y;
  const hexes = [...siege.walls.flatMap((w) => w.hexes), ...siege.gate.hexes, ...b.obstacles];
  const i = hexes.find(inRow);
  return i === undefined ? null : i % b.width;
}

/** A hex behind the town wall (the defenders' side of its row). */
function insideWalls(b: BattleState, h: Hex): boolean {
  const x = wallX(b, h.y);
  return x !== null && h.x > x;
}

/** A hex of the gate. */
function onGate(b: BattleState, h: Hex): boolean {
  return !!b.siege && b.siege.gate.hexes.includes(hexIndex(b, h.x, h.y));
}

const flies = (u: BattleUnit): boolean => !!CREATURES[u.creature] && hasAbility(CREATURES[u.creature], "flying");

/**
 * The failed siege: the attacker faces a fortified town whose gate stands and
 * no wall segment is down, it has no flyer, no shooter with shots and no
 * catapult, and every defender stands inside the walls.
 */
function failedSiege(b: BattleState, side: Side): boolean {
  const siege = b.siege;
  if (side !== 0 || !siege || siege.gate.hp <= 0 || siege.walls.some((w) => w.hp <= 0)) return false;
  const own = b.units.filter((u) => u.count > 0 && ownerSide(u) === 0);
  if (own.some((u) => u.machine === "catapult" || (u.machine === null && (flies(u) || (isShooter(u) && u.shots > 0))))) return false;
  return b.units.filter((u) => u.count > 0 && ownerSide(u) === 1 && u.machine === null).every((u) => insideWalls(b, u));
}

/**
 * Retreat or surrender for a hopeless side: only a computer player's side
 * with a hero, not a town's defender, whose player owns a town with a tavern;
 * hopeless when its army strength is below AI_RETREAT_STRENGTH_PERCENT of the
 * enemy's (armyStrength, the one estimate) or the siege failed. It surrenders
 * when exitCheck allows and the price is at most AI_SURRENDER_MAX_GOLD_PERCENT
 * of its gold, else retreats when exitCheck allows. Null: it fights on.
 */
function leaveAction(state: GameState, b: BattleState, side: Side): BattleAction | null {
  const own = b.sides[side];
  if (own.heroId === null || own.owner === null || (side === 1 && own.townId !== null)) return null;
  const player = state.players.find((p) => p.id === own.owner);
  if (!player || player.isHuman) return null;
  if (!state.objects.some((o) => o.kind === "town" && o.owner === player.id && o.built.includes("tavern"))) return null;
  const enemy: Side = side === 0 ? 1 : 0;
  const mine = armyStrength(state, sideArmy(b, side), own.heroId);
  const theirs = Math.max(1, armyStrength(state, sideArmy(b, enemy), b.sides[enemy].heroId));
  if (mine * 100 >= theirs * AI_RETREAT_STRENGTH_PERCENT && !failedSiege(b, side)) return null;
  const surrender = exitCheck(state, b, side, "surrender");
  if (surrender.ok && surrender.cost * 100 <= player.resources.gold * AI_SURRENDER_MAX_GOLD_PERCENT) return { type: "surrender" };
  return exitCheck(state, b, side, "retreat").ok ? { type: "retreat" } : null;
}

// ---------------------------------------------------------------------------
// The hero's spell (docs/mechanics/battle-ai.md#formula, spellValue)

/** The spell id behind an effect on a unit (a ray's source id "<spell>:<n>" gives its spell). */
function effectSpell(source: { kind: string; id?: string }): string | null {
  if (source.kind !== "spell" || typeof source.id !== "string") return null;
  const cut = source.id.indexOf(":");
  return cut < 0 ? source.id : source.id.slice(0, cut);
}

/**
 * The expected value of casting `spell` at `target` for `side`: damage by the
 * AI value it kills (each enemy discounted by its resistance, own units in
 * full); a timed bonus by AI_BUFF_VALUE_PERCENT of each affected stack's AI
 * value per round over at most AI_SPELL_HORIZON_ROUNDS rounds (nothing on a
 * stack that already carries it); control by AI_CONTROL_VALUE_PERCENT of the
 * target's AI value; a summon by AI_SUMMON_VALUE_PERCENT of the summoned
 * stack's; a heal or raise by the creatures and hit points restored. Help for
 * the enemy and harm to own units count against it; every other effect is 0.
 */
function spellValue(state: GameState, b: BattleState, caster: CasterRef & { kind: "hero" }, spell: string, level: 0 | 1 | 2 | 3, target: Hex | null): number {
  const def = spellDef(spell);
  if (!def) return 0;
  const side = caster.side;
  const values = spellEffectValue(state, caster, spell, level, b);
  const units = affectedUnits(b, hexGeometry(b), caster, spell, target, level).filter((u) => !isImmune(u, spell));
  const hostile = def.tags.includes("damage") || def.tags.includes("negative");
  let sum = 0;
  def.effects[level].forEach((effect, i) => {
    const v = values[i];
    switch (effect.kind) {
      case "damage": {
        const chain = def.effects[level].find((e) => e.kind === "chain");
        units.forEach((u, index) => {
          const falloff = chain?.kind === "chain" ? ((100 - chain.falloffPercent) / 100) ** index : 1;
          const sign = signFor(u, side);
          const keep = sign > 0 ? 1 - resistChance(state, b, u, spell) : 1;
          sum += sign * keep * damageValue(state, b, u, v.amount * falloff);
        });
        break;
      }
      case "bonus": {
        const rounds = Math.min(v.rounds ?? AI_SPELL_HORIZON_ROUNDS, AI_SPELL_HORIZON_ROUNDS);
        for (const u of units) {
          if (u.machine !== null || u.effects.some((e) => effectSpell(e.source) === spell)) continue;
          // A help spell helps its own side; a hostile one hurts the side it lands on.
          const helps = hostile ? ownerSide(u) !== side : ownerSide(u) === side;
          const keep = ownerSide(u) !== side ? 1 - resistChance(state, b, u, spell) : 1;
          sum += (helps ? 1 : -1) * keep * u.count * aiValueOf(u) * (AI_BUFF_VALUE_PERCENT / 100) * rounds;
        }
        break;
      }
      case "control":
        for (const u of units) {
          if (u.machine !== null) continue;
          const sign = signFor(u, side);
          const keep = sign > 0 ? 1 - resistChance(state, b, u, spell) : 1;
          sum += sign * keep * u.count * aiValueOf(u) * (AI_CONTROL_VALUE_PERCENT / 100);
        }
        break;
      case "summon":
        sum += Math.floor(v.amount) * (CREATURES[effect.creature]?.aiValue ?? 0) * (AI_SUMMON_VALUE_PERCENT / 100);
        break;
      case "heal":
      case "resurrect":
        for (const u of units) {
          if (u.machine !== null) continue;
          const hp = hpOf(state, b, u);
          const lost = effect.kind === "resurrect" ? Math.max(0, u.initialCount - u.count) * hp : 0;
          const restored = Math.min(v.amount, missingHp(state, b, u) + lost);
          sum += -signFor(u, side) * (restored / hp) * aiValueOf(u);
        }
        break;
      default:
        break;
    }
  });
  return sum;
}

/** Hexes worth aiming an area spell at: every living unit's hexes and their neighbours, by index. */
function areaAims(b: BattleState): Hex[] {
  const seen = new Set<number>();
  for (const u of alive(b)) {
    for (const h of [{ x: u.x, y: u.y }, ...hexNeighbors(b, u)]) if (inField(b, h.x, h.y)) seen.add(hexIndex(b, h.x, h.y));
  }
  return [...seen].sort((p, q) => p - q).map((i) => ({ x: i % b.width, y: Math.floor(i / b.width) }));
}

/**
 * The best hero cast of the active unit's side, or null: when its hero has a
 * spell book, has not cast this round and can pay, every known battle spell
 * at every target (an area spell at the hexes of units and their neighbours)
 * is valued; the best whose value is at least max(AI_CAST_MIN_VALUE, mana
 * cost × AI_CAST_VALUE_PER_MANA) and that the rules accept is cast. Ties keep
 * the earlier spell of the hero's list, then the lower hex.
 */
function bestSpell(state: GameState, b: BattleState, side: Side): BattleAction | null {
  const heroId = b.sides[side].heroId;
  const hero = heroId === null ? undefined : state.heroes.find((h) => h.id === heroId);
  if (!hero || !hasSpellBook(hero) || b.sides[side].castThisRound) return null;
  const caster = { kind: "hero" as const, side, heroId: hero.id };
  const geometry = hexGeometry(b);
  const candidates: { action: BattleAction; value: number }[] = [];
  for (const spell of hero.spells) {
    const def = spellDef(spell);
    if (!def || def.kind !== "battle") continue;
    const cost = manaCost(state, hero.id, spell);
    if (hero.mana < cost) continue;
    const level = schoolLevel(state, hero.id, spell);
    const area = def.target.area[level];
    const valid = validTargets(b, geometry, caster, spell, level);
    const aims: (Hex | null)[] = valid.length === 0 ? [null] : typeof area === "object" ? areaAims(b).filter((h) => valid.some((v) => v.x === h.x && v.y === h.y)) : valid;
    const threshold = Math.max(AI_CAST_MIN_VALUE, cost * AI_CAST_VALUE_PER_MANA);
    let best: { action: BattleAction; value: number } | null = null;
    for (const target of aims) {
      const value = spellValue(state, b, caster, spell, level, target);
      if (value >= threshold && (!best || value > best.value)) best = { action: { type: "cast", spell, target }, value };
    }
    if (best) candidates.push(best);
  }
  // The most valuable first (a stable sort keeps the hero's spell order among equals).
  candidates.sort((x, y) => y.value - x.value);
  for (const c of candidates) if (c.action.type === "cast" && castRefusal(state, b, c.action) === null) return c.action;
  return null;
}

// ---------------------------------------------------------------------------
// War machines (docs/mechanics/battle-ai.md#what-we-adopt, step 4)

/**
 * A war machine's turn: the ballista takes the shot with the highest shot
 * score; the first aid tent heals the own creature stack with the highest
 * restorable value — min(mean heal, missing health) / creature health × AI
 * value, ties to the lower id; the catapult takes the automatic aim of
 * siege.md. A machine with nothing to do defends. Always a legal action.
 */
function machineAction(state: GameState, b: BattleState, unit: BattleUnit): BattleAction {
  const side = ownerSide(unit);
  if (unit.machine === "ballista" && canShoot(b, unit)) {
    let best: Scored | null = null;
    for (const e of alive(b).filter((u) => ownerSide(u) !== side)) {
      const c: Scored = { action: { type: "shoot", targetId: e.id }, score: shootScore(state, b, unit, e), targetId: e.id, hex: 0 };
      if (better(c, best)) best = c;
    }
    if (best) return best.action;
  }
  if (unit.machine === "firstAidTent") {
    const heal = (1 + tentHealMax(state, b, unit)) / 2;
    let best: Scored | null = null;
    for (const u of b.units) {
      if (!canHeal(state, b, unit, u)) continue;
      const c: Scored = { action: { type: "heal", targetId: u.id }, score: (Math.min(heal, missingHp(state, b, u)) / hpOf(state, b, u)) * aiValueOf(u), targetId: u.id, hex: 0 };
      if (better(c, best)) best = c;
    }
    if (best && best.score > 0) return best.action;
  }
  if (unit.machine === "catapult") {
    const aim = autoCatapultTarget(state, b, side);
    if (aim !== null) return { type: "catapultShot", segment: aim };
  }
  return { type: "defend" };
}

// ---------------------------------------------------------------------------
// A creature's turn (docs/mechanics/battle-ai.md#what-we-adopt, step 5)

/**
 * Can a walker of the attacking side reach a hex next to any defender at all, walls and fixed pieces in the way (units
 * ignored)? The price of a hex makes such a way longer, never impossible: a stack always makes one step into any relief.
 */
function pathToDefender(b: BattleState, unit: BattleUnit): boolean {
  const goals = new Set<number>();
  for (const d of b.units) {
    if (d.count <= 0 || ownerSide(d) === ownerSide(unit)) continue;
    for (const n of hexNeighbors(b, d)) goals.add(hexIndex(b, n.x, n.y));
  }
  const start = hexIndex(b, unit.x, unit.y);
  const seen = new Set<number>([start]);
  const queue: Hex[] = [{ x: unit.x, y: unit.y }];
  while (queue.length > 0) {
    const h = queue.shift()!;
    if (goals.has(hexIndex(b, h.x, h.y))) return true;
    for (const n of hexNeighbors(b, h)) {
      const i = hexIndex(b, n.x, n.y);
      if (seen.has(i) || b.obstacles.includes(i) || siegeBlocks(b, i, unit)) continue;
      seen.add(i);
      queue.push(n);
    }
  }
  return false;
}

function creatureAction(state: GameState, b: BattleState, unit: BattleUnit): BattleAction {
  const enemies = alive(b).filter((u) => u.side !== unit.side);
  const siegeDefender = !!b.siege && ownerSide(unit) === 1;
  let shot: Scored | null = null;
  let blow: Scored | null = null;

  if (canShoot(b, unit)) {
    for (const e of enemies) {
      const c: Scored = { action: { type: "shoot", targetId: e.id }, score: shootScore(state, b, unit, e), targetId: e.id, hex: 0 };
      if (better(c, shot)) shot = c;
    }
  }
  const reach = reachable(state, b, unit);
  for (const e of enemies) {
    for (const h of attackHexes(state, b, unit, e, reach)) {
      // A defender of a town strikes only from inside its walls or from the gate; it does not walk out.
      if (siegeDefender && !insideWalls(b, h) && !onGate(b, h)) continue;
      const c: Scored = { action: { type: "attack", targetId: e.id, from: h }, score: meleeScore(state, b, unit, e, h), targetId: e.id, hex: hexIndex(b, h.x, h.y), standing: standing(b, strikeStance(unit, e, h).attacker, isShooter(unit)) };
      if (better(c, blow)) blow = c;
    }
  }
  const best = shot && (!blow || better(shot, blow)) ? shot : blow;
  if (best && best.score > 0) return best.action;
  if (siegeDefender) return best ? best.action : { type: "defend" };

  // Waiting: no attack worth making this turn, not waited yet, and an enemy still to act this round.
  const enemyToAct = [...b.queue, ...b.waitQueue].some((id) => enemies.some((e) => e.id === id));
  if (!unit.waited && enemyToAct) return { type: "wait" };
  if (best) return best.action;

  // A siege walker with no way to any defender heads for the gate or a breach, whichever is nearer.
  if (b.siege && ownerSide(unit) === 0 && !flies(unit) && !pathToDefender(b, unit)) {
    const goals = [...b.siege.gate.hexes, ...b.siege.walls.filter((w) => w.hp <= 0).flatMap((w) => w.hexes)].map((i) => ({ x: i % b.width, y: Math.floor(i / b.width) }));
    const goal = goals.reduce<Hex | null>((m, g) => (m === null || hexDistance(unit, g) < hexDistance(unit, m) ? g : m), null);
    const to = goal ? stepToward(state, b, unit, reach, [goal]) : null;
    return to ? { type: "move", to } : { type: "defend" };
  }
  // Everyone else closes the distance to the nearest enemy.
  if (enemies.length === 0) return { type: "defend" };
  const to = stepToward(state, b, unit, reach, enemies);
  return to ? { type: "move", to } : { type: "defend" };
}

// ---------------------------------------------------------------------------
// The banner (docs/mechanics/battle-ai.md#the-banner)

/** How long the unit would stand as the bearer: its whole remaining health × its defense with every bonus, the banner's own included. */
function sturdiness(state: GameState, b: BattleState, unit: BattleUnit): number {
  const sides = structuredClone(b.sides);
  sides[unit.side].banner!.unitId = unit.id;
  const defense = total(unitBonuses(state, { ...b, sides }, unit.id), "defense");
  return healthLeft(state, b, unit) * Math.max(0, defense);
}

/** Handing the banner of the side over to its sturdiest stack that does not shoot (the bearer among equals, then the lower id), or null to keep it. */
function bannerAction(state: GameState, b: BattleState, side: Side): BattleAction | null {
  const bearer = bannerBearer(b, side);
  if (!bearer || !b.sides[side].banner?.passable) return null;
  const [best] = b.units
    .filter((u) => !isShooter(u) && (u.id === bearer.id ? canCarryBanner(side, u) : canPassBanner(b, side, u.id)))
    .map((u) => ({ id: u.id, value: sturdiness(state, b, u) }))
    .sort((p, q) => q.value - p.value || Number(q.id === bearer.id) - Number(p.id === bearer.id) || p.id - q.id);
  return best && best.id !== bearer.id ? { type: "passBanner", unitId: best.id } : null;
}

// ---------------------------------------------------------------------------
// The tactics phase (docs/mechanics/battle-ai.md#relief)

/**
 * The next placement of the tactics phase, or its end: the shooters with shots, the greatest AI value × count first (a
 * tie to the lower id), each on the best free relief of the strip for a shooter, of equal ones on the lowest index; a
 * shooter without a hex better than plain ground stays. One stack a call; a stack in its place is passed over.
 */
function tacticsAction(state: GameState, b: BattleState): BattleAction {
  const side = tacticsSide(b);
  const pass = side === null ? null : bannerAction(state, b, side);
  if (pass) return pass;
  const shooters = alive(b)
    .filter((u) => u.side === side && u.machine === null && isShooter(u) && u.shots > 0)
    .sort((p, q) => q.count * aiValueOf(q) - p.count * aiValueOf(p) || p.id - q.id);
  for (const unit of shooters) {
    const move = (h: Hex): BattleAction => ({ type: "tacticsMove", unitId: unit.id, to: { x: h.x, y: h.y } });
    const [place] = b.relief
      .map((hex) => ({ hex, standing: standing(b, hex, true), index: hexIndex(b, hex.x, hex.y) }))
      .filter((p) => compareStanding(p.standing, PLAIN) > 0 && isLegal(state, b, move(p.hex)))
      .sort((p, q) => compareStanding(q.standing, p.standing) || p.index - q.index);
    if (place && (place.hex.x !== unit.x || place.hex.y !== unit.y)) return move(place.hex);
  }
  return { type: "endTactics" };
}

/**
 * One legal action for the side whose turn it is (docs/mechanics/battle-ai.md#what-we-adopt):
 * the tactics phase hands the banner over, puts shooters on relief and ends; an uncontrolled war machine takes its
 * machine action; otherwise a hopeless computer side leaves, then the side hands its banner
 * over while it still may, then its hero casts the best spell worth its mana (the next call, with the cast of
 * the round spent, chooses the unit's action), then a war machine or creature
 * acts by its scores. Pure: the state, the battle and its RNG are untouched.
 */
export function chooseAction(state: GameState, b: BattleState): BattleAction {
  if (b.phase === "tactics") return tacticsAction(state, b);
  const unit = activeUnit(b);
  if (isAutoMachine(state, b, unit)) return machineAction(state, b, unit);
  const side = unit.side;
  if (ownerSide(unit) === side) {
    const leave = leaveAction(state, b, side);
    if (leave) return leave;
  }
  const pass = bannerAction(state, b, side);
  if (pass) return pass;
  const cast = bestSpell(state, b, side);
  if (cast) return cast;
  if (unit.machine !== null) return machineAction(state, b, unit);
  return creatureAction(state, b, unit);
}

/** Plays the battle to the end with both sides on AI (a tactics phase included). */
export function autoResolve(state: GameState, b: BattleState): BattleEvent[] {
  const events: BattleEvent[] = [];
  for (let guard = 0; b.winner === null && guard < 100_000; guard++) events.push(...applyAction(state, b, chooseAction(state, b)));
  return events;
}

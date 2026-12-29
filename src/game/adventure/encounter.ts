// Encounters with wandering stacks: how a stack reacts to a hero (fight, join,
// join for gold, flee), drawn once per hero and day and kept until resolved,
// the threat a stack poses to a hero, and the commands that resolve a reaction.
// docs/mechanics/neutral-creatures.md
import { rollState, stackFits, type ArmySlot, type CommandOutcome, type GameState, type Hero, type MonsterObject, type NeutralReaction } from "../core";
import { CREATURES, freshStack } from "../content";
import {
  NEUTRAL_DIPLOMACY_BASE,
  NEUTRAL_JOIN_FOR_GOLD_MARGIN,
  NEUTRAL_JOIN_GOLD_SHARE,
  NEUTRAL_MOOD_RANGE,
  NEUTRAL_STRENGTH_BANDS,
  NEUTRAL_STRENGTH_CAP,
  NEUTRAL_STRENGTH_CAP_RATIO,
  NEUTRAL_STRENGTH_FLOOR,
  NEUTRAL_STRENGTH_SLOPE,
  NEUTRAL_SYMPATHY_MOST,
  NEUTRAL_SYMPATHY_MOST_SHARE,
  NEUTRAL_SYMPATHY_SOME,
  THREAT_BANDS,
} from "../config";
import { heroBonuses, total } from "../bonus";
import { armyStrength, leadArmy, mostThatFits, takeStacks } from "../hero";
import { metStack } from "../world";
import type { AdventureEvent } from "./events";
import { findHero } from "./heroes";
import { getObject, removeObject } from "./objects";

/** One possible reaction and its chance; the chances of a prediction sum to 1. */
export type ReactionChance = { reaction: NeutralReaction; chance: number };

const findMonster = (state: GameState, monsterId: number): MonsterObject | undefined => {
  const obj = getObject(state, monsterId);
  return obj?.kind === "monster" ? obj : undefined;
};

/** The line of a creature; one that is unknown is a line of its own. */
const lineOf = (creature: string): string => CREATURES[creature]?.line ?? creature;

/** The wandering stack as an army stack: with the experience its stage is entered with, and its path. */
export const packStack = (monster: MonsterObject): ArmySlot => freshStack(monster.creature, monster.count, monster.path);

/** The reaction as it stands with the hero's army of this moment: an offer names the price of those that may join, and is none when not one may. */
function offered(hero: Hero, monster: MonsterObject, reaction: NeutralReaction): NeutralReaction {
  if (reaction.kind !== "join" && reaction.kind !== "joinForGold") return reaction;
  const count = joiners(hero, monster);
  if (count === 0) return { kind: "fight" };
  return reaction.kind === "join" ? reaction : { kind: "joinForGold", cost: joinPrice(monster, count) };
}

/** The reaction stored for this hero today, if any. */
function storedToday(state: GameState, monster: MonsterObject, heroId: number): NeutralReaction | null {
  const p = monster.pendingReaction;
  const hero = findHero(state, heroId);
  return hero && p && p.heroId === heroId && p.day === state.day ? offered(hero, monster, p.reaction) : null;
}

/** The wandering stack's part that would join the hero now, as an army stack, and how many would leave; null when not one may. Pure. */
export function joiningPart(state: GameState, heroId: number, monsterId: number): { stack: ArmySlot; leave: number } | null {
  const hero = findHero(state, heroId);
  const monster = findMonster(state, monsterId);
  if (!hero || !monster) return null;
  const count = joiners(hero, monster);
  return count > 0 ? { stack: freshStack(monster.creature, count, monster.path), leave: monster.count - count } : null;
}

/** Strength factor from k = hero army strength ÷ stack strength. docs/mechanics/neutral-creatures.md#reaction */
function strengthFactor(k: number): number {
  if (k >= NEUTRAL_STRENGTH_CAP_RATIO) return NEUTRAL_STRENGTH_CAP;
  if (k >= 1) return Math.floor(NEUTRAL_STRENGTH_SLOPE * (k - 1));
  for (const band of NEUTRAL_STRENGTH_BANDS) if (k >= band.minRatio) return band.factor;
  return NEUTRAL_STRENGTH_FLOOR;
}

/** Sympathy factor: creatures of the stack's line, of whatever stage, in the hero's army. */
function sympathy(hero: Hero, creature: string): number {
  const all = hero.army.reduce((s, slot) => s + Math.max(0, slot.count), 0);
  const same = hero.army.filter((slot) => slot.count > 0 && lineOf(slot.creature) === lineOf(creature)).reduce((s, slot) => s + slot.count, 0);
  if (same === 0) return 0;
  return same > all * NEUTRAL_SYMPATHY_MOST_SHARE ? NEUTRAL_SYMPATHY_MOST : NEUTRAL_SYMPATHY_SOME;
}

/** How many creatures of the wandering stack may join the hero: all of them, of an advanced one as many as its Authority allows. */
const joiners = (hero: Hero, monster: MonsterObject): number => mostThatFits(hero.army, packStack(monster), hero.level);

/** Gold the creatures that join ask for. docs/mechanics/neutral-creatures.md#join-price */
function joinPrice(monster: MonsterObject, count: number): number {
  return Math.floor(count * (CREATURES[monster.creature]?.cost.gold ?? 0) * NEUTRAL_JOIN_GOLD_SHARE);
}

/**
 * The reactions the stack may show this hero and their chances. Today's stored
 * reaction for this hero comes back alone with chance 1; otherwise every mood
 * of the stack's disposition is equally likely and decides one reaction.
 * Chances of the same reaction add up; a single outcome has chance 1. Pure.
 */
export function predictNeutralReaction(state: GameState, heroId: number, monsterId: number): ReactionChance[] {
  const monster = findMonster(state, monsterId);
  const hero = findHero(state, heroId);
  if (!monster || !hero) return [{ reaction: { kind: "fight" }, chance: 1 }];
  const stored = storedToday(state, monster, heroId);
  if (stored) return [{ reaction: stored, chance: 1 }];

  const stack = armyStrength(state, [packStack(monster)], null);
  const own = armyStrength(state, hero.army, heroId);
  const k = stack > 0 ? own / stack : Number.POSITIVE_INFINITY;
  const diplomacy = NEUTRAL_DIPLOMACY_BASE + total(heroBonuses(state, heroId), "neutralJoin");
  const sym = sympathy(hero, monster.creature);
  const charisma = strengthFactor(k) + diplomacy + sym;
  const joining = joiners(hero, monster);

  const [low, high] = NEUTRAL_MOOD_RANGE[monster.disposition];
  const moods = high - low + 1;
  const counts = new Map<NeutralReaction["kind"], number>();
  for (let mood = low; mood <= high; mood++) {
    let kind: NeutralReaction["kind"];
    const offers = sym + diplomacy + NEUTRAL_JOIN_FOR_GOLD_MARGIN >= mood;
    // When its Authority lets not one join, there is no offer: the stack fights, as after one that was turned down.
    if (charisma < mood || (offers && joining === 0)) kind = "fight";
    else if (sym + diplomacy >= mood) kind = "join";
    else if (offers) kind = "joinForGold";
    else kind = monster.neverFlees ? "fight" : "flee";
    counts.set(kind, (counts.get(kind) ?? 0) + 1);
  }
  const order: NeutralReaction["kind"][] = ["join", "joinForGold", "flee", "fight"];
  return order
    .filter((kind) => counts.has(kind))
    .map((kind) => ({
      reaction: kind === "joinForGold" ? { kind, cost: joinPrice(monster, joining) } : ({ kind } as NeutralReaction),
      chance: counts.get(kind)! / moods,
    }));
}

/**
 * The stack's reaction to the hero now: today's stored reaction for this hero,
 * or one predicted outcome drawn from the game's RNG (no draw when there is
 * one outcome), stored for this hero and day. Mutates; called only by the
 * hero's step onto or next to the stack.
 */
export function rollNeutralReaction(state: GameState, heroId: number, monsterId: number): NeutralReaction {
  const monster = findMonster(state, monsterId);
  if (!monster) return { kind: "fight" };
  const stored = storedToday(state, monster, heroId);
  if (stored) return stored;
  const outcomes = predictNeutralReaction(state, heroId, monsterId);
  let reaction = outcomes[outcomes.length - 1].reaction;
  if (outcomes.length > 1) {
    const r = rollState(state);
    let acc = 0;
    for (const o of outcomes) {
      acc += o.chance;
      if (r < acc) {
        reaction = o.reaction;
        break;
      }
    }
  }
  monster.pendingReaction = { heroId, day: state.day, reaction };
  return reaction;
}

/**
 * How dangerous the stack is to the hero: the number of THREAT_BANDS
 * thresholds at or below stack strength ÷ hero army strength, 0 (harmless) …
 * THREAT_BANDS.length (deadly). Pure.
 */
export function threatLevel(state: GameState, heroId: number, monsterId: number): number {
  const monster = findMonster(state, monsterId);
  const hero = findHero(state, heroId);
  if (!monster || !hero) return 0;
  const stack = armyStrength(state, [packStack(monster)], null);
  const own = armyStrength(state, hero.army, heroId);
  const ratio = own > 0 ? stack / own : stack > 0 ? Number.POSITIVE_INFINITY : 0;
  return THREAT_BANDS.filter((threshold) => threshold <= ratio).length;
}

// ---------------------------------------------------------------------------
// Commands that resolve a stored reaction

type Resolution = { hero: Hero; monster: MonsterObject; reaction: NeutralReaction };

/**
 * The hero, the stack and today's stored reaction for that hero when the stack
 * stands next to or under the hero, or holds a mine beside it, and the reaction is one of `kinds`.
 */
function resolvable(state: GameState, heroId: number, monsterId: number, kinds: NeutralReaction["kind"][]): Resolution | null {
  const hero = findHero(state, heroId);
  const monster = findMonster(state, monsterId);
  if (!hero || !monster) return null;
  if (!metStack(state, hero, monster)) return null;
  const reaction = storedToday(state, monster, heroId);
  if (!reaction || !kinds.includes(reaction.kind)) return null;
  return { hero, monster, reaction };
}

/**
 * The stack joins the hero's army: free after a `join` offer (`pay: false`),
 * for its price after a `joinForGold` offer (`pay: true`). It merges into a
 * stack of the same creature and path or takes the next free army cell. Of an advanced stack as many join as the hero's
 * Authority allows and the rest leave (`left` of the event); the price is for those that join.
 */
export function acceptJoin(state: GameState, heroId: number, monsterId: number, pay: boolean): CommandOutcome<AdventureEvent> {
  const found = resolvable(state, heroId, monsterId, [pay ? "joinForGold" : "join"]);
  if (!found) return { ok: false, reason: "invalid" };
  const { hero, monster, reaction } = found;
  const cost = reaction.kind === "joinForGold" ? reaction.cost : 0;
  const resources = state.players[hero.owner].resources;
  if (resources.gold < cost) return { ok: false, reason: "resources" };
  if (!stackFits(hero.army, monster)) return { ok: false, reason: "rule" };
  const { taken, army } = takeStacks(hero.army, [packStack(monster)], hero.level);
  const joined = taken[0].count;

  resources.gold -= cost;
  leadArmy(hero, army);
  monster.pendingReaction = null;
  removeObject(state, monster.id);
  return {
    ok: true,
    events: [
      { type: "neutralJoined", heroId, monsterId, creature: monster.creature, count: joined, cost, ...(joined < monster.count && { left: monster.count - joined }) },
      { type: "objectsChanged" },
    ],
  };
}

/** Turns down today's offer to join; the battle comes next (started by its own command). */
export function declineJoin(state: GameState, heroId: number, monsterId: number): CommandOutcome<AdventureEvent> {
  const found = resolvable(state, heroId, monsterId, ["join", "joinForGold"]);
  if (!found) return { ok: false, reason: "invalid" };
  found.monster.pendingReaction = null;
  return { ok: true, events: [] };
}

/** Lets a fleeing stack go: it leaves the map without a battle. */
export function letFlee(state: GameState, heroId: number, monsterId: number): CommandOutcome<AdventureEvent> {
  const found = resolvable(state, heroId, monsterId, ["flee"]);
  if (!found) return { ok: false, reason: "invalid" };
  found.monster.pendingReaction = null;
  removeObject(state, monsterId);
  return { ok: true, events: [{ type: "neutralFled", heroId, monsterId }, { type: "objectsChanged" }] };
}

/**
 * Whether the hero may start a battle with the wandering stack: refused only
 * while the stack holds today's reaction for another hero. Pure.
 */
export function canEngage(state: GameState, heroId: number, monsterId: number): boolean {
  const monster = findMonster(state, monsterId);
  if (!monster) return false;
  const p = monster.pendingReaction;
  return !(p && p.day === state.day && p.heroId !== heroId);
}

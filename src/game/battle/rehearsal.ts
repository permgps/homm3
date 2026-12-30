// A strike tried out on copies of the battle, for its forecast: the rules that make the real strike run as they are, and
// only what each blow deals is given beforehand, so what is foretold and what happens cannot differ.
// docs/mechanics/battle-interface.md#strike-queries
import type { BattleState, BattleUnit, GameState } from "../core";
import { LIFE_DRAIN_PERCENT } from "../config";
import { blowsPerAttack, has, stackHealth } from "./abilities";
import { stat } from "./damage";
import type { BattleEvent } from "./events";
import type { Rehearsal } from "./rng";

/** The least and the greatest damage and losses, summed over the whole action. */
export interface Span {
  min: number;
  max: number;
  killsMin: number;
  killsMax: number;
}

export interface Rehearsed {
  /** The events of the strike for every way of its blows that was tried to its end. */
  outcomes: BattleEvent[][];
  /** What can happen between those ways, by the stack that is hit; the attacker's own is what the answer does to it. */
  between: Map<number, Span>;
}

/** One blow of a trial: whom it hits, as it finds that stack, the health of the one that strikes, its bounds and what it was given. */
interface Roll {
  health: number;
  target: BattleUnit;
  lo: number;
  hi: number;
  given: number;
  /** The least it could deal had the attacker 0, 1, 2… health less, up to one for each of the others hit before. */
  weaker: number[];
}

/** A trial of a double strike whose blows are given by amount. */
interface Trial {
  first: Roll;
  /** The first blow on everyone else it hits. */
  others: Roll[];
  answer: Roll | null;
  /** What the attacker drank before its second blow. */
  healed: number;
  second: Roll | null;
  secondOthers: Roll[];
  /** What the second blow on the target burnt the attacker before it hit the others again. */
  burnt: number;
}

/** What a trial of a double strike is given. */
interface Plan {
  first: number;
  /** The others together: the least, or the greatest that leaves them alive; or what each of them gets, by its id. */
  others: "least" | "most" | Record<number, number>;
  /** The bearer of a banner among them falls, when it can: that changes the numbers of the second blow. */
  bearerFalls: boolean;
  answer: "least" | "most" | number;
  second: "least" | "most";
  /** Health the attacker is taken to have besides at its second blow, or to lack. */
  more: number;
}

const givenTo = (t: Trial): Record<number, number> => Object.fromEntries(t.others.map((r) => [r.target.id, r.given]));

/** How often the search between the ends halves a stretch of the first blow; what is left open then is told by its bound. */
const HALVINGS = 40;

const isBearer = (b: BattleState, unit: BattleUnit): boolean => b.sides.some((s) => s.banner?.unitId === unit.id && !s.banner.fallen);

/**
 * The strike of `unitId` on `targetId`: its events for every way that can bound a sum over the whole action, and what
 * lies beyond them. Tried is each blow at its least and at its greatest, and, since a second blow falls only on a target
 * that stands, the greatest that leaves the target alive and the least that kills it. The blows on the others of one
 * strike go the same way together, a bearer of a banner among them its own.
 */
export function rehearse(state: GameState, b: BattleState, unitId: number, targetId: number, strike: (copy: BattleState) => BattleEvent[]): Rehearsed {
  const outcomes: BattleEvent[][] = [];
  const attackerNow = b.units.find((u) => u.id === unitId)!;
  // Which way every turn of the next trial goes; a turn beyond it goes the first way.
  let script: number[] = [];
  let again = true;
  let most = 1;
  // The fewest and the most creatures of the attacker that an answer found.
  let answered: [least: number, most: number] = [Infinity, 0];
  // By how many creatures the target has grown in each trial besides its losses to blows; less than none: burnt.
  const changes: number[] = [];
  while (again) {
    const turns: number[] = [];
    let others: { rest?: number; bearer?: number } = {};
    let mainBlows = 0;
    const take = (ways: number): number => script[turns.push(ways) - 1] ?? 0;
    const copy = rehearsal(b, (lo, hi, attacker, target) => {
      if (attacker.id !== unitId) {
        others = {};
        answered = [Math.min(answered[0], target.count), Math.max(answered[1], target.count)];
        return [lo, hi][take(2)];
      }
      const health = stackHealth(state, copy, target);
      const inside = (n: number) => Math.min(hi, Math.max(lo, n));
      const ways = [lo, hi, inside(health - 1), inside(health)];
      if (target.id === targetId) {
        others = {};
        mainBlows++;
        const differ = [...new Set(ways)];
        // The last blow has nothing after it that could depend on whom it leaves alive, but for an answer of one that rises again.
        return differ[take(mainBlows < most || has(target, "rebirth") ? differ.length : Math.min(2, differ.length))];
      }
      const who = isBearer(b, target) ? "bearer" : "rest";
      return ways[(others[who] ??= take(mainBlows < most ? 4 : 2))];
    });
    const events = strike(copy);
    outcomes.push(events);
    const [before, after] = [b, copy].map((battle) => battle.units.find((u) => u.id === targetId)!.count);
    const reborn = events.find((e, i) => e.type === "unitHealed" && rises(targetId)(events[i - 1]));
    changes.push(after - before + events.reduce((n, e) => n + (e.type === "strike" && e.targetId === targetId ? e.killed : 0), 0) - (reborn?.type === "unitHealed" ? reborn.resurrected : 0));
    // Whether a second blow follows depends on the first: a strong one leaves few to answer. So how many there can be is
    // asked of the stack, and of a shooter seen in the first trial, which leaves the target the most health.
    if (outcomes.length === 1) most = Math.max(mainBlows, outcomes[0].some((e) => e.type === "strike" && !e.ranged) ? blowsPerAttack(attackerNow) : 1);
    let k = turns.length - 1;
    while (k >= 0 && (script[k] ?? 0) + 1 >= turns[k]) k--;
    again = k >= 0;
    script = Array.from({ length: k + 1 }, (_, i) => (script[i] ?? 0) + (i === k ? 1 : 0));
  }
  return { outcomes, between: between(state, b, attackerNow, targetId, { twice: most > 1, answered, changes, outcomes }, strike) };
}

const rehearsal = (b: BattleState, dealt: Rehearsal["dealt"]): Rehearsal => Object.assign(structuredClone(b), { dealt });

/** Does the unit rise again, drink health from what it struck, or is it burnt by it? A rebirth tells of the health it gives, too. */
const rises = (id: number) => (e: BattleEvent | undefined): boolean => e?.type === "abilityTriggered" && e.ability === "rebirth" && e.unitId === id;
const drinks = (id: number) => (e: BattleEvent, i: number, all: BattleEvent[]): boolean => e.type === "unitHealed" && e.unitId === id && !rises(id)(all[i - 1]);
const burns = (id: number) => (e: BattleEvent): boolean => e.type === "abilityTriggered" && e.ability === "damageReflect" && e.targetId === id;

/**
 * What lies between the ways that were tried. The ends bound everything as long as a stronger first blow only helps the
 * attacker. It does not when the blow burns the attacker or the answer burns the target, and a health that shifts between
 * two blows moves the border of a creature, so that one more or one less falls by the same damage.
 */
function between(state: GameState, b: BattleState, attacker: BattleUnit, targetId: number, { twice, answered, changes, outcomes }: { twice: boolean; answered: [least: number, most: number]; changes: number[]; outcomes: BattleEvent[][] }, strike: (copy: BattleState) => BattleEvent[]): Map<number, Span> {
  const out = new Map<number, Span>();
  const events = outcomes.flat();
  const target = b.units.find((u) => u.id === targetId)!;
  const [burnt, drunk, targetBurnt, targetDrunk] = [events.some(burns(attacker.id)), events.some(drinks(attacker.id)), events.some(burns(targetId)), events.some(drinks(targetId))];
  /** The sums over one trial each. */
  const sums = (id: number, retaliation: boolean): [damage: number, killed: number][] =>
    outcomes.map((list) => list.reduce<[number, number]>(([d, k], e) => (e.type === "strike" && e.targetId === id && e.retaliation === retaliation ? [d + e.damage, k + e.killed] : [d, k]), [0, 0]));
  const spanOf = (list: [number, number][]): Span => {
    const [damage, killed] = [list.map(([d]) => d), list.map(([, k]) => k)];
    return { min: Math.min(...damage), max: Math.max(...damage), killsMin: Math.min(...killed), killsMax: Math.max(...killed) };
  };
  /** The creatures that `damage` takes from the stack as it stands, as if it had no end. */
  const fallen = (unit: BattleUnit, damage: number): number => (damage < unit.hp ? 0 : 1 + Math.floor((damage - unit.hp) / stat(state, b, unit, "hp")));

  const others = new Set(events.flatMap((e) => (e.type === "strike" && !e.retaliation && e.targetId !== targetId ? [e.targetId] : [])));
  const search = (burnt && (twice || others.size > 0)) || (twice && targetBurnt) ? new Search(state, b, attacker, target, twice, strike) : null;
  if (burnt || drunk) {
    const answer = spanOf(sums(attacker.id, true));
    if (burnt && search?.mayBurnDown()) [answer.min, answer.killsMin] = [0, 0];
    const hp = stat(state, b, attacker, "hp");
    // What it drinks and what burns it together may leave one creature more or less than at either end.
    const [least, most] = burnt && drunk ? [answered[0] - 1, answered[1] + 1] : answered;
    if (answer.max > 0) out.set(attacker.id, { ...answer, killsMin: Math.min(answer.killsMin, Math.floor(answer.min / hp), least), killsMax: Math.max(answer.killsMax, Math.min(most, Math.ceil(answer.max / hp))) });
  }
  // One blow each: the ends tell it all, unless a second of the others is hit after the first has burnt the attacker.
  if (!twice && others.size < 2) return out;
  if (twice && (search || targetDrunk)) {
    const own = spanOf(sums(targetId, false));
    const found = { ...own };
    if (search) [own.min, own.max] = search.main(own);
    if (targetDrunk || targetBurnt) {
      // The border of a creature moves with what the answer gives or takes, so one more or one less falls by the same
      // damage; what has risen can fall once more, and what has burnt cannot fall by a blow.
      const burnt = Math.max(0, ...changes.map((n) => -n)) + 1;
      const drink = (Math.max(...sums(attacker.id, true).map(([d]) => d)) * LIFE_DRAIN_PERCENT) / 100;
      const risen = Math.min(target.initialCount - 1, Math.ceil(drink / stat(state, b, target, "hp")));
      const twiceDead = own.killsMin > target.count;
      own.killsMin = twiceDead ? own.killsMin - 1 : Math.max(0, Math.min(own.killsMin, fallen(target, own.min) - 1, target.count - (targetBurnt ? burnt : 0)));
      const reborn = Math.max(0, ...events.map((e, i) => (e.type === "unitHealed" && rises(targetId)(events[i - 1]) ? e.resurrected + 1 : 0)));
      own.killsMax = Math.max(own.killsMax, Math.min(fallen(target, own.max) + 1, target.count + (targetDrunk ? risen : 0) + reborn));
      out.set(targetId, own);
    } else {
      // By the same health more damage never kills fewer.
      if (own.min < found.min) own.killsMin = Math.min(own.killsMin, fallen(target, own.min));
      if (own.max > found.max) own.killsMax = Math.max(own.killsMax, Math.min(target.count, fallen(target, own.max)));
      out.set(targetId, own);
    }
  }
  if (!search) return out;
  for (const id of others) {
    const unit = b.units.find((u) => u.id === id)!;
    const span = spanOf(sums(id, false));
    const again = events.some(rises(id));
    [span.min, span.max] = search.other(id, again, span);
    span.killsMin = Math.min(span.killsMin, fallen(unit, span.min));
    span.killsMax = Math.max(span.killsMax + (again ? 1 : 0), Math.min(unit.count, fallen(unit, span.max)));
    out.set(id, span);
  }
  return out;
}

/**
 * The search for the sums of a double strike between the ends of its first blow. Every sum is the first blow and the
 * second, and the second depends on the health the attacker has left: less by what burns it, which grows with the first
 * blow, and by the answer, which shrinks with it; more by what it drinks. So over a stretch of first blows the second is
 * never better than after a trial that burns as the lower end does and is answered as at the upper one, and never worse
 * than the other way round. A stack that drinks from several others at once is not reckoned with: no creature does.
 * Stretches that may hold more than was found are halved, the most promising first.
 */
class Search {
  private readonly trials = new Map<string, Trial>();
  /** The first blows that leave the target alive, and one that kills it. */
  private readonly from: number;
  private readonly to: number;
  private readonly kill: number;
  private readonly bearers: boolean[];

  constructor(
    private readonly state: GameState,
    private readonly b: BattleState,
    private readonly attacker: BattleUnit,
    private readonly target: BattleUnit,
    private readonly twice: boolean,
    private readonly strike: (copy: BattleState) => BattleEvent[],
  ) {
    const { first, others } = this.trial({ first: 0, others: "least", bearerFalls: false, answer: "least", second: "least", more: 0 });
    const health = stackHealth(state, b, target);
    this.from = first.lo;
    this.to = Math.min(first.hi, health - 1);
    this.kill = Math.min(first.hi, Math.max(first.lo, health));
    this.bearers = others.some((r) => isBearer(b, r.target)) ? [false, true] : [false];
  }

  /**
   * May the first blows burn the attacker down before the answer? The target burns it most by the greatest blow, the
   * others by theirs after the least one, so both together may do what neither end does.
   */
  mayBurnDown(): boolean {
    const plan: Omit<Plan, "first"> = { others: "most", bearerFalls: false, answer: "least", second: "least", more: 0 };
    const [weak, strong] = [this.from, Math.max(this.to, this.kill)].map((first) => this.trial({ ...plan, first }));
    if (weak.others.length === 0 || strong.others.length === 0) return false;
    const byTarget = strong.first.health - strong.others[0].health;
    const left = weak.answer ? stackHealth(this.state, this.b, weak.answer.target) : 0;
    return byTarget + (weak.others[0].health - left) + weak.others.length >= weak.first.health;
  }

  /** The sum of both blows on the target. */
  main(found: Span): [min: number, max: number] {
    if (this.from > this.to) return [found.min, found.max];
    return [
      Math.min(found.min, -this.furthest((a, z) => Math.max(...this.bearers.map((f) => -a - this.worst(a, z, f, (t) => t.second))))),
      Math.max(found.max, this.furthest((a, z) => Math.max(...this.bearers.map((f) => z + this.best(a, z, f, (t) => t.second))))),
    ];
  }

  /** The sum of both blows on another stack that the strike hits besides. */
  other(id: number, reborn: boolean, found: Span): [min: number, max: number] {
    const health = stackHealth(this.state, this.b, this.b.units.find((u) => u.id === id)!);
    const hit = (t: Trial) => t.secondOthers.find((r) => r.target.id === id) ?? null;
    // Its first blow comes after the one on the target, which may have burnt the attacker.
    const first = (a: number, z: number, plan: Omit<Plan, "first">) => [a, z].flatMap((at) => this.trial({ ...plan, first: at }).others.filter((r) => r.target.id === id));
    const up = (a: number, z: number) =>
      Math.max(
        ...this.bearers.map((f) => {
          const hi = Math.max(0, ...first(a, z, { others: "least", bearerFalls: f, answer: "least", second: "least", more: 0 }).map((r) => r.hi));
          return Math.max(hi, (reborn ? hi : Math.min(hi, health - 1)) + this.best(a, z, f, hit));
        }),
      );
    const down = (a: number, z: number) =>
      Math.max(
        ...this.bearers.map((f) => {
          const plan: Omit<Plan, "first"> = { others: "most", bearerFalls: f, answer: "most", second: "most", more: 0 };
          // Those hit before it were left alive: the ones a stronger blow kills burn the attacker by one health more at the most, each.
          const los = [a, z].flatMap((at) => {
            const { others } = this.trial({ ...plan, first: at });
            const k = others.findIndex((r) => r.target.id === id);
            return k < 0 ? [] : [others[k].weaker[this.killable(others.slice(0, k))]];
          });
          const lo = los.length === 0 ? 0 : Math.min(...los);
          return -Math.min(reborn ? Infinity : Math.max(lo, health), lo + (lo < health || reborn ? this.worst(a, z, f, hit) : 0));
        }),
      );
    let [max, min] = [Math.max(found.max, up(this.kill, this.kill)), Math.min(found.min, -down(this.kill, this.kill))];
    if (this.from <= this.to) [max, min] = [Math.max(max, this.furthest(up)), Math.min(min, -this.furthest(down))];
    return [min, max];
  }

  /** The greatest of `bound`, which tells for a stretch what nothing in it exceeds and for a single first blow what it comes to. */
  private furthest(bound: (from: number, to: number) => number): number {
    let best = Math.max(bound(this.from, this.from), bound(this.to, this.to));
    const open: [from: number, to: number, bound: number][] = [];
    const add = (from: number, to: number) => {
      if (to - from > 1) open.push([from, to, bound(from, to)]);
    };
    add(this.from, this.to);
    for (let n = 0; n < HALVINGS && open.length > 0; n++) {
      open.sort((p, q) => q[2] - p[2]);
      const [from, to, most] = open[0];
      if (most <= best) return best;
      open.shift();
      const middle = (from + to) >> 1;
      best = Math.max(best, bound(middle, middle));
      add(from, middle);
      add(middle, to);
    }
    return Math.max(best, ...open.map(([, , most]) => most));
  }

  /** The greatest second blow after a first one from `a` to `z`; 0 without one. */
  private best(a: number, z: number, bearerFalls: boolean, blow: (t: Trial) => Roll | null): number {
    const [plan, late] = this.opposite(z, a, bearerFalls, "least");
    const t = this.trial(plan);
    const more = Math.max(0, late.healed - t.healed) + (this.onOthers(t, blow) ? Math.max(0, t.burnt - this.trial({ ...this.opposite(a, z, bearerFalls, "most")[0], second: "least" }).burnt) : 0);
    const r = blow(more > 0 ? this.trial({ ...plan, more }) : t);
    // It may have fallen in the trial and not with what it drinks elsewhere in the stretch.
    return r ? r.hi : more > 0 && this.twice ? t.first.hi : 0;
  }

  /** The least second blow after a first one from `a` to `z`; 0 when there may be none. */
  private worst(a: number, z: number, bearerFalls: boolean, blow: (t: Trial) => Roll | null): number {
    const [plan, early] = this.opposite(a, z, bearerFalls, "most");
    const t = this.trial(plan);
    // The others that a stronger blow would kill burn it by one health more at the most, each.
    const kills = this.killable(t.others);
    const less = Math.max(0, t.healed - early.healed) + (this.onOthers(t, blow) ? Math.max(0, this.trial({ ...this.opposite(z, a, bearerFalls, "least")[0], second: "most" }).burnt - t.burnt) : 0) + kills;
    return blow(less > 0 ? this.trial({ ...plan, more: -less }) : t)?.lo ?? 0;
  }

  /** How many of the stacks a blow at its greatest kills. */
  private killable(rolls: Roll[]): number {
    return rolls.filter((r) => r.hi >= stackHealth(this.state, this.b, r.target)).length;
  }

  /** Is the blow asked for one on the others? The second blow on the target comes before it, and burns the attacker once more. */
  private onOthers(t: Trial, blow: (t: Trial) => Roll | null): boolean {
    return t.secondOthers.length > 0 && blow(t) !== t.second;
  }

  /** A first blow of `burns` whose others and answer do what they do, `way`, after one of `answers`; and the trial of the latter. */
  private opposite(answers: number, burns: number, bearerFalls: boolean, way: "least" | "most"): [Plan, Trial] {
    const plan: Plan = { first: answers, others: way, bearerFalls, answer: way, second: way, more: 0 };
    const trial = this.trial(plan);
    return [answers === burns ? plan : { ...plan, first: burns, others: givenTo(trial), answer: trial.answer?.given ?? (way === "least" ? 1 : Number.MAX_SAFE_INTEGER) }, trial];
  }

  private trial(plan: Plan): Trial {
    const key = JSON.stringify(plan);
    const known = this.trials.get(key);
    if (known) return known;
    const { state, b, attacker, target } = this;
    const rolls: { roll: Roll; own: boolean; main: boolean }[] = [];
    const events: BattleEvent[] = [];
    let blows = 0;
    const copy = rehearsal(b, (lo, hi, by, on, of) => {
      const own = by.id === attacker.id;
      const main = own && on.id === target.id;
      if (main) blows++;
      const second = blows > 1;
      if (own && second && plan.more !== 0) {
        const count = Math.ceil((stackHealth(state, copy, by) + plan.more) / stat(state, copy, by, "hp"));
        // With nothing left it does not strike.
        [lo, hi] = count > 0 ? of(Math.min(by.initialCount, count)) : [0, 0];
      }
      const amount = (): number => {
        if (!own) return plan.answer === "least" ? lo : plan.answer === "most" ? hi : plan.answer;
        if (main) return second ? (plan.second === "least" ? lo : hi) : Math.min(hi, Math.max(lo, plan.first));
        if (typeof plan.others === "object" && !second) return plan.others[on.id] ?? lo;
        if (isBearer(b, on) && plan.bearerFalls) return hi;
        return second || plan.others === "least" ? lo : Math.max(lo, Math.min(hi, stackHealth(state, copy, on) - 1));
      };
      const given = amount();
      const [health, hp] = [stackHealth(state, copy, by), stat(state, copy, by, "hp")];
      const before = own && !main && !second ? rolls.filter((r) => r.own && !r.main).length : 0;
      const weaker = Array.from({ length: before + 1 }, (_, less) => (less === 0 ? lo : less >= health ? 0 : of(Math.ceil((health - less) / hp))[0]));
      rolls.push({ roll: { target: { ...on }, health, lo, hi, given, weaker }, own, main });
      return given;
    });
    events.push(...this.strike(copy));
    const at = rolls.map((r, i) => ({ ...r, i }));
    const mains = at.filter((r) => r.main);
    const others = at.filter((r) => r.own && !r.main);
    const end = mains[1]?.i ?? Infinity;
    // The strikes of the events are the rolls in their order: what was drunk before the second blow stands before its strike.
    let struck = -1;
    let healed = 0;
    for (const e of events) {
      if (e.type === "strike") struck++;
      if (struck >= end) break;
      if (e.type === "unitHealed" && e.unitId === attacker.id) healed += e.hp;
    }
    const [second, after] = [mains[1]?.roll ?? null, others.filter((r) => r.i > end).map((r) => r.roll)];
    const t: Trial = {
      first: mains[0].roll,
      others: others.filter((r) => r.i < end).map((r) => r.roll),
      answer: at.find((r) => !r.own)?.roll ?? null,
      healed,
      second,
      secondOthers: after,
      burnt: second && after.length > 0 ? second.health - after[0].health : 0,
    };
    this.trials.set(key, t);
    return t;
  }
}

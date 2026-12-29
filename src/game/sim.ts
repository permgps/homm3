// The balance bench: whole battles and whole games of the computer player against itself, counted into a
// report. Pure like the rest of the core: no console, no clock, every draw comes from the seed in the options.
// The command line is scripts/sim.mjs (`npm run sim`); index.ts does not export this file, so the shell cannot use it.
import {
  PLAYER_COLOR_IDS,
  createRng,
  expOfLevel,
  hashSeed,
  newStack,
  pick,
  randInt,
  replaceStack,
  shuffle,
  type ArmySlot,
  type BattleState,
  type GameState,
  type Hero,
  type Resources,
  type TerrainId,
  type Tier,
  type Side,
  BATTLE_TACTICS,
  type BattleTactic,
  type TownObject,
} from "./core";
import { ARTIFACTS, CREATURES, DEFAULT_CHALLENGE, DIRECTIONS, FACTIONS, HEROES, HERO_CLASSES, RESOURCE_IDS, STAGES, TERRAIN, TERRAIN_IDS, TOWN_BUILDINGS, emptyResources, type ArtifactDef, type DirectionId, type FactionId } from "./content";
import { AI_MAX_COMMANDS_PER_TURN, DAYS_PER_WEEK, GOLD_VALUES, LEVEL_INCREASES, MAX_BATTLE_ROUNDS, RANK_LEVELS, WEEKS_PER_MONTH } from "./config";
import { armyStrength, createHero, pendingRank } from "./hero";
import { autoResolve, battleResult, createBattle, type BattleEvent } from "./battle";
import { aiIncome, battleSetup, calendar, kingdomIncome } from "./adventure";
import { bestRank } from "./ai";
import { newGame } from "./session";
import { newLandsGame } from "./lands";
import {
  ARMY_KINDS,
  armiesBattle,
  benchArmy,
  closeRanks,
  countNeutralBattles,
  countPlayerDay,
  damageCounts,
  duelArmies,
  EARLY_STAGE_DAY,
  countAdvances,
  countGrowth,
  duellistName,
  firstAdvanceMedian,
  neutralBattlesPerWeek,
  newGrowthOfGame,
  noDamage,
  noGrowthCounts,
  noNeutralCounts,
  parseDuellist,
  stageSides,
  stageStack,
  countTactic,
  noTactics,
  tacticArmies,
  TACTIC_MEETINGS,
  type ArmyKind,
  type DamageCounts,
  type DuelStacks,
  type GrowthCounts,
  type NeutralCounts,
  type StageArmies,
  type TacticsTally,
} from "./bench";
import { createWorld } from "./world";
import { aiStep } from "./commands";
import type { GameEvent } from "./events";
import type { ErrandGain } from "./town";

// ---------------------------------------------------------------------------
// Reports: `tally` holds plain counts, which add up whatever the split of a run; `figures` is computed from it

/** How often each whole number occurred, keyed by the number. */
export type Histogram = Record<number, number>;

/** The two kinds of bench battle. */
export type BattleKind = "field" | "siege";

export interface BattleTally {
  /** Battles won by each faction, or by each direction when they meet (BattlesReport.direction). */
  wins: Record<string, number>;
  /** Battles by the round in which they ended. */
  rounds: Histogram;
  /** Sides that began with a banner, those among them whose banner fell, and those whose bearer was the first to die (bannerCounts). */
  banners: BannerCounts;
  /** The damage of the shots and of all strikes (damageCounts). */
  damage: DamageCounts;
}

export interface BannerCounts {
  sides: number;
  fallen: number;
  bearerFirst: number;
}

/** Percents are 0…100; null where there was no battle to count. */
export interface BattleFigures {
  battles: number;
  winPercent: Record<string, number | null>;
  medianRounds: number | null;
  /** The 90th percentile: the fewest rounds within which at least 90 % of the battles ended. */
  p90Rounds: number | null;
  /** Battles longer than LONG_BATTLE_ROUNDS rounds. */
  longPercent: number | null;
  /** Battles the round cap ended (MAX_BATTLE_ROUNDS). */
  capped: number;
  /** The shots' part of the damage of all strikes. */
  shotDamagePercent: number | null;
  /** Of the sides that began with a banner: whose bearer died before any other of the creature stacks the side began with. */
  bearerFirstPercent: number | null;
  /** Of the same sides: whose banner fell at all. */
  bannerFallenPercent: number | null;
}

export interface BattlesReport {
  mode: "battles";
  n: number;
  seed: number;
  levels: boolean;
  /** Who leads the armies when it is not the usual pair (benchHeroes). */
  heroes?: BenchHeroes;
  /** The stage of the creatures when it was asked for, and the direction of the side that is counted first (bench/stages.ts). */
  stage?: number;
  direction?: DirectionId;
  tally: Record<BattleKind, BattleTally>;
  figures: Record<BattleKind | "total", BattleFigures>;
}

export interface ArmiesTally {
  /** Battles won by each kind of army. */
  wins: Record<ArmyKind, number>;
  rounds: Histogram;
}

export interface ArmiesReport {
  mode: "armies";
  n: number;
  seed: number;
  tally: ArmiesTally;
  figures: { winPercent: Record<ArmyKind, number | null>; medianRounds: number | null; capped: number };
}

export interface TacticsReport {
  mode: "tactics";
  n: number;
  seed: number;
  tally: TacticsTally;
}

/** The two sides of a duel. */
export type DuelSide = "a" | "b";

export interface DuelsReport {
  mode: "duels";
  n: number;
  seed: number;
  /** Who meets, as the command line names them (parseDuellist), and how many stacks a side has. */
  a: string;
  b: string;
  stacks: DuelStacks;
  tally: { wins: Record<DuelSide, number>; rounds: Histogram };
  figures: { winPercent: Record<DuelSide, number | null>; medianRounds: number | null; capped: number };
}

export interface GamesTally {
  games: number;
  /** Games that had no winner yet when the day began, by day. */
  withoutWinner: Histogram;
  /** By day: the levels of the best hero of every player still in a game that reached the day (a player without a hero is left out). */
  bestLevels: Record<number, Histogram>;
  /** Heroes that lost a battle to the end; those that retreated or surrendered are counted apart. */
  defeats: number;
  retreats: number;
  surrenders: number;
  /** Games with a battle between two heroes and with a winner, and those among them won by the winner of the first such battle. */
  firstBattleGames: number;
  firstBattleWinnerWon: number;
  /** Battles with what stands on the map (bench/neutrals.ts); a report recorded before the figure has none. */
  neutrals?: NeutralCounts;
  /** How fast stacks grow (bench/growth.ts); a report recorded before the figures has none. */
  growth?: GrowthCounts;
}

/** Percents are 0…100; null where there was nothing to count. */
export interface GamesFigures {
  withoutWinnerPercent: Record<number, number | null>;
  bestLevel: Record<number, { median: number | null; max: number | null }>;
  defeatsPerGame: number | null;
  retreatsPerGame: number | null;
  surrendersPerGame: number | null;
  firstBattleWinnerWonPercent: number | null;
  /** The errands' part of all income in gold value (INCOME_COUNTERS). */
  errandIncomePercent: number | null;
  /** Battles with wandering stacks and guards of mines per player and week, days NEUTRAL_BATTLE_DAYS. */
  neutralBattlesPerWeek?: number | null;
  /** The median day of the winner's first advancement; null when most winners never advanced a stack. */
  firstAdvanceMedian?: number | null;
  /** Games whose winner has stage II at the end, of those with a winner. */
  winnerStagePercent?: number | null;
  /** Games with stage III before day EARLY_STAGE_DAY. */
  earlyStagePercent?: number | null;
}

export interface GamesReport {
  mode: "games";
  n: number;
  seed: number;
  /** The day at which a game without a winner stops. */
  days: number;
  tally: GamesTally;
  /** Named counts of single mechanics, summed over the games (filled in countEvents). */
  counters: Record<string, number>;
  figures: GamesFigures;
}

export interface LandsTally {
  games: number;
  /** Games won within the limit of turns by each faction; the other games were stopped undecided. */
  wins: Record<FactionId, number>;
  /** Won games by the number of the turn in which they were won. */
  victoryTurns: Histogram;
  /** Turns begun and battles fought, over all games; an empty region taken is no battle. */
  turns: number;
  battles: number;
}

/** Percents are 0…100; null where there was nothing to count. */
export interface LandsFigures {
  wonPercent: number | null;
  medianVictoryTurn: number | null;
  lastVictoryTurn: number | null;
  turnsPerGame: number | null;
  battlesPerGame: number | null;
}

export interface LandsReport {
  mode: "lands";
  n: number;
  seed: number;
  tally: LandsTally;
  figures: LandsFigures;
}

// ---------------------------------------------------------------------------
// The bench's own numbers

/** The budget of one side's army, in AI value. */
const BUDGET_MIN = 3000;
const BUDGET_MAX = 30000;
/** Tiers drawn for a battle; each gets an equal share of the budget. */
const DRAWN_TIERS = 5;
/** Every primary skill of both heroes. */
const PRIMARY_SKILL = 2;
/** A battle longer than this many rounds counts as long. */
const LONG_BATTLE_ROUNDS = 12;
/** The days on which games are looked at: the first days of the second, third and fourth month. */
const REPORT_DAYS = [1, 2, 3].map((month) => month * WEEKS_PER_MONTH * DAYS_PER_WEEK);

/** Kinds of draws, so that an army and the dice of its battle never share a seed. */
const DRAW_ARMIES = 1;
const DRAW_DICE = 2;
const DRAW_ARMIES_DICE = 3;
const DRAW_DUELS_DICE = 4;
const DRAW_TACTICS_DICE = 5;
/** Where the armies of one faction meet: ground that is home to neither faction. */
const ARMIES_TERRAIN: TerrainId = "sand";

/** The two factions that meet, in table order. */
const benchFactions = (): FactionId[] => Object.keys(FACTIONS).slice(0, 2);

const TIERS: readonly Tier[] = [1, 2, 3, 4, 5, 6, 7];

const copyOf = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

// ---------------------------------------------------------------------------
// Counting

function add(into: Record<string, number>, key: string | number, by = 1): void {
  into[key] = (into[key] ?? 0) + by;
}

/** Adds counts of one shape, nested by name; a name only `from` has appears in `into`. */
function addCounts<T extends object>(into: T, from: T): T {
  const sums = into as Record<string, unknown>;
  for (const [key, value] of Object.entries(from)) {
    if (typeof value === "number") add(into as Record<string, number>, key, value);
    else addCounts((sums[key] ??= {}) as object, value as object);
  }
  return into;
}

/** The counts of a histogram as [number, times] in rising order. */
const rising = (h: Histogram): [number, number][] => Object.entries(h).map(([k, times]) => [Number(k), times] as [number, number]).sort((a, b) => a[0] - b[0]);

const sizeOf = (h: Histogram): number => Object.values(h).reduce((sum, times) => sum + times, 0);

/** The number at place `rank` (from 1) when all occurrences stand in rising order. */
function atRank(h: Histogram, rank: number): number {
  let seen = 0;
  for (const [value, times] of rising(h)) {
    seen += times;
    if (seen >= rank) return value;
  }
  throw new Error(`no value at rank ${rank}`);
}

/** The middle number, the mean of the two middle ones for an even count; null for an empty histogram. */
function median(h: Histogram): number | null {
  const n = sizeOf(h);
  return n === 0 ? null : (atRank(h, Math.floor((n + 1) / 2)) + atRank(h, Math.ceil((n + 1) / 2))) / 2;
}

/** The smallest number that at least `percent` % of the occurrences do not exceed; null for an empty histogram. */
function percentile(h: Histogram, percent: number): number | null {
  const n = sizeOf(h);
  return n === 0 ? null : atRank(h, Math.max(1, Math.ceil((n * percent) / 100)));
}

const percentOf = (part: number, whole: number): number | null => (whole === 0 ? null : (part * 100) / whole);
const perOne = (sum: number, count: number): number | null => (count === 0 ? null : sum / count);

/** The part of a run the options name: the whole run when they name none. */
function range(options: { n: number; from?: number; to?: number }): { from: number; to: number } {
  const { n, from = 0, to = n } = options;
  if (!(Number.isInteger(n) && Number.isInteger(from) && Number.isInteger(to) && 0 <= from && from <= to && to <= n)) {
    throw new Error(`bench: no part ${from}…${to} in a run of ${n}`);
  }
  return { from, to };
}

// ---------------------------------------------------------------------------
// Battles

/** One drawn battle: where it is fought and with what, the attacker's side first. */
export interface BenchBattle {
  kind: BattleKind;
  /** The town's walls in a siege (1–3); 0 in the field. */
  fortLevel: 0 | 1 | 2 | 3;
  terrain: TerrainId;
  /** The AI value each army is filled up to. */
  budget: number;
  tiers: Tier[];
  sides: { faction: FactionId; army: ArmySlot[]; direction?: DirectionId }[];
}

/** The pairs of heroes besides the usual one: "might" puts a hero of the might class at the head of each side. */
export type BenchHeroes = "might";

/**
 * The hero definitions that lead the two factions, chosen by data: the faction's resource specialist, or its first hero
 * of the might class with a skill specialty. Neither specialty does anything in a battle: the bench's heroes have no
 * skill, and a skill specialty needs its skill.
 */
export function benchHeroes(heroes?: BenchHeroes): string[] {
  return benchFactions().map((faction) => {
    const defId = Object.keys(HEROES).find((id) => {
      const { faction: of, classId, specialty } = HEROES[id];
      return of === faction && (heroes === "might" ? HERO_CLASSES[classId].kind === "might" && specialty.kind === "skill" : specialty.kind === "resource");
    });
    if (defId === undefined) throw new Error(`bench: faction ${faction} has no hero to lead it`);
    return defId;
  });
}

/** What every bench battle starts from: a state without towns, one hero and one town template per player. */
interface Bench {
  state: GameState;
  towns: TownObject[];
}

/**
 * The bench's state: a new game's, so that it always has every field the rules read, cut down to two tiles, two
 * computer players and a hero of each. The heroes are equal: the same primary skills, no secondary skill, no
 * artifact, no spell book, and a specialty that does nothing in a battle (benchHeroes). Nobody owns a
 * town, so nobody has a tavern to retreat to: every battle is fought to the end.
 */
function createBench(pair?: BenchHeroes): Bench {
  const factions = benchFactions();
  const game = newGame({
    size: "S",
    players: factions.map((faction, i) => ({ color: PLAYER_COLOR_IDS[i], faction, isHuman: false })),
    difficulty: 1,
    seed: 1,
    cheats: false,
  });
  const heroes = benchHeroes(pair).map((defId, i): Hero => {
    const hero = createHero({ id: i + 1, defId, owner: game.players[i].id, at: { x: i, y: 0 }, army: [] });
    hero.primary = { attack: PRIMARY_SKILL, defense: PRIMARY_SKILL, power: PRIMARY_SKILL, knowledge: PRIMARY_SKILL };
    hero.skills = [];
    hero.spells = [];
    hero.artifacts = { equipped: {}, locked: [], backpack: [] };
    return hero;
  });
  const towns = game.players.map((p) => {
    const town = game.objects.find((o): o is TownObject => o.kind === "town" && o.owner === p.id);
    if (!town) throw new Error(`bench: player ${p.id} has no town to copy`);
    return town;
  });
  const players = game.players.map((p) => ({ ...p, explored: [1, 1] }));
  return { state: { ...game, map: { width: 2, height: 1, tiles: [] }, objects: [], heroes, players }, towns };
}

/** Lets the weaker army grow by single creatures of its cheapest stack while each one brings the two strengths nearer. */
function evenOut(bench: Bench, armies: ArmySlot[][]): void {
  const strength = (i: number) => armyStrength(bench.state, armies[i], bench.state.heroes[i].id);
  const weaker = strength(0) < strength(1) ? 0 : 1;
  const goal = strength(1 - weaker);
  const cheapest = armies[weaker].reduce((min, s) => (CREATURES[s.creature].cost.gold < CREATURES[min.creature].cost.gold ? s : min));
  let gap = goal - strength(weaker);
  while (gap > 0) {
    cheapest.count += 1;
    const next = goal - strength(weaker);
    if (Math.abs(next) >= gap) {
      cheapest.count -= 1;
      return;
    }
    gap = next;
  }
}

/**
 * Battle `index` of the bench run with this seed. Battles go in pairs of one draw, the second with the sides
 * swapped; pairs in the field and pairs of sieges take turns, the sieges with fort levels 1, 2, 3 in turn. The
 * pair's draw: a passable terrain, one budget and five of the seven tiers, the same for both sides. Each side
 * gets of the basic creature of every drawn tier the number nearest to a fifth of the budget, at least one; then
 * the weaker army (armyStrength) is evened out. With `of` the stacks are of that stage, each with the path the pair
 * gives its side (bench/stages.ts); the draws stay the same.
 */
export function drawBattle(seed: number, index: number, bench: Bench = createBench(), of?: StageArmies): BenchBattle {
  const pair = Math.floor(index / 2);
  const siege = pair % 2 === 1;
  const rng = createRng(hashSeed(seed, DRAW_ARMIES, pair));
  const terrain = pick(rng, TERRAIN_IDS.filter((id) => TERRAIN[id].passable));
  const budget = randInt(rng, BUDGET_MIN, BUDGET_MAX);
  const tiers = shuffle(rng, [...TIERS]).slice(0, DRAWN_TIERS).sort((a, b) => a - b);
  const drawn = of ? stageSides(Math.floor(pair / 2), benchFactions(), of) : benchFactions().map((faction) => ({ faction, way: 0 }));
  const armies = drawn.map(({ faction, way }) =>
    tiers.map((tier): ArmySlot => {
      if (of) return stageStack(faction, tier, of.stage, way, budget / DRAWN_TIERS);
      const creature = FACTIONS[faction].creatures[tier].base;
      return newStack(creature, Math.max(1, Math.round(budget / DRAWN_TIERS / CREATURES[creature].aiValue)));
    }),
  );
  evenOut(bench, armies);
  const sides = drawn.map(({ faction }, i) => ({ faction, army: armies[i], ...(of?.direction && { direction: i === 0 ? of.direction : DIRECTIONS.find((d) => d !== of.direction)! }) }));
  return {
    kind: siege ? "siege" : "field",
    fortLevel: siege ? (((((pair - 1) / 2) % 3) + 1) as 1 | 2 | 3) : 0,
    terrain,
    budget,
    tiers,
    sides: index % 2 === 0 ? sides : sides.reverse(),
  };
}

/** The buildings of the faction's tree that make walls up to `fortLevel`; the besieged town has nothing else. */
function wallsOf(faction: FactionId, fortLevel: number): string[] {
  const tree = TOWN_BUILDINGS[faction];
  return Object.keys(tree).filter((id) => tree[id].effects.some((e) => e.kind === "walls" && e.level <= fortLevel));
}

/**
 * Lifts the hero to the last of RANK_LEVELS and gives it, level by level, the title the computer player would pick
 * for it in this state; its primary skills stay, and the level brings nothing else. Mutates.
 */
export function entitle(state: GameState, hero: Hero): void {
  hero.level = Math.max(...RANK_LEVELS);
  hero.levelUps = [];
  hero.ranks = [];
  for (let rank = pendingRank(hero); rank; rank = pendingRank(hero)) hero.ranks.push(bestRank(state, hero, rank.titles));
}

/** What a stack of a stage may be found at: the level the stage is entered with, those of the increases on its way, and its limit. */
export function seasonLevels(stage: number): number[] {
  const { level: from, levelLimit: to } = STAGES[stage];
  return [...new Set([from, ...LEVEL_INCREASES.map((x) => x.level).filter((level) => level > from && level < to), to])];
}

/**
 * Gives the stacks of the armies the levels of seasonLevels in turn, the same for the same place on every side: the
 * least experience of the level. The next pair of battles takes the turn up where this one left it. Mutates the armies.
 */
export function season(armies: readonly ArmySlot[][], index: number): void {
  const pair = Math.floor(index / 2);
  for (const army of armies) {
    army.forEach(({ creature, count, path }, i) => {
      const levels = seasonLevels(CREATURES[creature].stage);
      replaceStack(army, i, newStack(creature, count, expOfLevel(levels[(pair * army.length + i) % levels.length]), path));
    });
  }
}

/**
 * What became of the banners of one battle: `begun` is the battle before its first action, `events` everything that
 * happened from then on. Only the creature stacks a side began with are looked at: no war machine, no summoned stack,
 * no copy. docs/mechanics/battle-banner.md#bench
 */
export function bannerCounts(begun: BattleState, events: readonly BattleEvent[]): BannerCounts {
  const counts: BannerCounts = { sides: 0, fallen: 0, bearerFirst: 0 };
  ([0, 1] as const).forEach((side) => {
    if (!begun.sides[side].banner) return;
    counts.sides += 1;
    const own = new Set(begun.units.filter((u) => u.side === side && u.machine === null && !u.summoned && u.cloneOf === undefined).map((u) => u.id));
    const fall = events.find((e) => e.type === "bannerFallen" && e.side === side);
    if (fall?.type !== "bannerFallen") return;
    counts.fallen += 1;
    const first = events.find((e) => e.type === "unitDied" && own.has(e.unitId));
    if (first?.type === "unitDied" && first.unitId === fall.unitId) counts.bearerFirst += 1;
  });
  return counts;
}

/** The tactic of each side, for the runs that compare the tactics of auto-battle; every other run has none. */
type Tactics = Partial<Record<Side, BattleTactic>>;

/** Fights battle `index` to its end, the computer on both sides, with the heroes' titles and the stacks' levels on demand; the winner's faction (its direction when these meet), the rounds it took, what became of the banners and who did the damage. */
function fight(bench: Bench, seed: number, index: number, levels: boolean, of?: StageArmies, tactics?: Tactics): { kind: BattleKind; winner: string; rounds: number; banners: BannerCounts; damage: DamageCounts; begun: BattleState; battle: BattleState } {
  // The numbers of creatures are drawn and evened out before the levels: they are the same with levels and without.
  const draw = drawBattle(seed, index, bench, of);
  if (levels) season(draw.sides.map((s) => s.army), index);
  const [attacker, defender] = draw.sides.map(({ faction, army }, x) => {
    const hero = bench.state.heroes[benchFactions().indexOf(faction)];
    // Two armies of one faction are led by the same hero twice, each for a player of its own.
    const own = of?.direction ? { id: x + 1, owner: bench.state.players[x].id } : {};
    return { ...copyOf(hero), ...own, x, y: 0, army };
  });
  const state: GameState = {
    ...bench.state,
    seed: hashSeed(seed, DRAW_DICE, index),
    map: { width: 2, height: 1, tiles: [0, 1].map(() => ({ terrain: draw.terrain, road: null, variant: 0 })) },
    heroes: [attacker, defender],
  };
  if (levels) for (const hero of state.heroes) entitle(state, hero);
  let target: Parameters<typeof battleSetup>[2] = { kind: "hero", id: defender.id };
  if (draw.kind === "siege") {
    // The defending hero stands in its town alone: the town adds its walls and towers, no garrison and no bonus.
    const { faction } = draw.sides[1];
    const template = bench.towns[benchFactions().indexOf(faction)];
    const town: TownObject = {
      ...copyOf(template),
      owner: defender.owner,
      x: defender.x,
      y: defender.y,
      built: wallsOf(faction, draw.fortLevel),
      garrison: [],
      garrisonHeroId: null,
      visitingHeroId: defender.id,
    };
    state.objects = [town];
    target = { kind: "town", id: town.id };
  }
  const battle = createBattle(state, battleSetup(state, attacker.id, target));
  const begun = copyOf(battle);
  const events = autoResolve(state, battle, tactics);
  if (battle.winner === null) throw new Error(`bench: battle ${index} of seed ${seed} did not end`);
  const won = draw.sides[battleResult(battle).winner];
  return { kind: draw.kind, winner: won.direction ?? won.faction, rounds: battle.round, banners: bannerCounts(begun, events), damage: damageCounts(begun, events), begun, battle };
}

const noBanners = (): BannerCounts => ({ sides: 0, fallen: 0, bearerFirst: 0 });

const emptyBattleTally = (sides: readonly string[]): BattleTally => ({ wins: Object.fromEntries(sides.map((f) => [f, 0])), rounds: {}, banners: noBanners(), damage: noDamage() });

/** The battles that lasted to the round cap. */
const cappedOf = (rounds: Histogram): number => rounds[MAX_BATTLE_ROUNDS] ?? 0;

/** The figures of a tally; one counted before there were banners, or before the damage was counted, has none of them. */
function battleFigures({ wins, rounds, banners = noBanners(), damage = noDamage() }: Omit<BattleTally, "banners" | "damage"> & Partial<BattleTally>): BattleFigures {
  const battles = sizeOf(rounds);
  const long = rising(rounds).reduce((sum, [round, times]) => sum + (round > LONG_BATTLE_ROUNDS ? times : 0), 0);
  return {
    battles,
    winPercent: Object.fromEntries(Object.entries(wins).map(([faction, won]) => [faction, percentOf(won, battles)])),
    medianRounds: median(rounds),
    p90Rounds: percentile(rounds, 90),
    longPercent: percentOf(long, battles),
    capped: cappedOf(rounds),
    shotDamagePercent: percentOf(damage.shots, damage.all),
    bearerFirstPercent: percentOf(banners.bearerFirst, banners.sides),
    bannerFallenPercent: percentOf(banners.fallen, banners.sides),
  };
}

function battlesReport(head: Pick<BattlesReport, "n" | "seed" | "levels" | "heroes" | "stage" | "direction">, tally: BattlesReport["tally"]): BattlesReport {
  const total = addCounts(copyOf(tally.field), tally.siege);
  const { n, seed, levels, heroes, stage, direction } = head;
  return { mode: "battles", n, seed, levels, ...(heroes && { heroes }), ...(stage !== undefined && { stage }), ...(direction && { direction }), tally, figures: { field: battleFigures(tally.field), siege: battleFigures(tally.siege), total: battleFigures(total) } };
}

/**
 * Fights battles `from`…`to` − 1 (all by default) of a run of `n` battles without graphics, the computer on
 * both sides (drawBattle says how they are drawn), and counts them. `levels` gives both heroes their titles
 * (entitle, docs/mechanics/rank-titles.md#formula) and the stacks levels (season,
 * docs/mechanics/creature-growth-paths.md#what-we-change-and-why), which such a battle has no time to earn. `heroes` puts
 * another pair of heroes at the head of the same armies (benchHeroes). `stage` makes the armies of creatures of that stage,
 * `direction` makes both of one faction, one side gone that way and the other the other way (drawBattle).
 */
export function simBattles(options: { n: number; seed: number; levels: boolean; heroes?: BenchHeroes; stage?: number; direction?: DirectionId; from?: number; to?: number }): BattlesReport {
  const { from, to } = range(options);
  const { stage, direction } = options;
  if (direction && !stage) throw new Error("bench: a direction needs a stage from 1 on");
  const of = stage === undefined ? undefined : { stage, direction };
  const bench = createBench(options.heroes);
  const sides = direction ? DIRECTIONS : benchFactions();
  const tally = { field: emptyBattleTally(sides), siege: emptyBattleTally(sides) };
  for (let index = from; index < to; index++) {
    const { kind, winner, rounds, banners, damage } = fight(bench, options.seed, index, options.levels, of);
    add(tally[kind].wins, winner);
    add(tally[kind].rounds, rounds);
    addCounts(tally[kind].banners, banners);
    addCounts(tally[kind].damage, damage);
  }
  return battlesReport(options, tally);
}

// ---------------------------------------------------------------------------
// Armies

/** Fights battle `index` of the armies run on an empty field: no obstacle and no relief, the bench's equal heroes on both sides. */
function fightArmies(bench: Bench, seed: number, index: number): { winner: ArmyKind; rounds: number } {
  const { kinds, faction, stage } = armiesBattle(index, benchFactions());
  const hero = bench.state.heroes[benchFactions().indexOf(faction)];
  const { winner, rounds } = meet(bench, hero, hashSeed(seed, DRAW_ARMIES_DICE, index), kinds.map((kind) => benchArmy(kind, faction, stage)));
  return { winner: kinds[winner], rounds };
}

/** Two armies led by the same hero twice on an empty field, the attacker's first; `ready` may still place the stacks. */
function meet(bench: Bench, hero: Hero, seed: number, armies: ArmySlot[][], ready?: (battle: BattleState) => void, tactics?: Tactics): { winner: Side; rounds: number; begun: BattleState; battle: BattleState } {
  const [attacker, defender] = armies.map((army, x): Hero => ({ ...copyOf(hero), id: x + 1, owner: bench.state.players[x].id, x, y: 0, army }));
  const state: GameState = {
    ...bench.state,
    seed,
    map: { width: 2, height: 1, tiles: [0, 1].map(() => ({ terrain: ARMIES_TERRAIN, road: null, variant: 0 })) },
    heroes: [attacker, defender],
  };
  const battle = createBattle(state, battleSetup(state, attacker.id, { kind: "hero", id: defender.id }));
  battle.obstacles = [];
  battle.relief = [];
  ready?.(battle);
  const begun = copyOf(battle);
  autoResolve(state, battle, tactics);
  if (battle.winner === null) throw new Error(`bench: a battle of dice ${seed} did not end`);
  return { winner: battleResult(battle).winner, rounds: battle.round, begun, battle };
}

function armiesReport({ n, seed }: Pick<ArmiesReport, "n" | "seed">, tally: ArmiesTally): ArmiesReport {
  const { wins, rounds } = tally;
  const winPercent = Object.fromEntries(ARMY_KINDS.map((kind) => [kind, percentOf(wins[kind], sizeOf(rounds))])) as Record<ArmyKind, number | null>;
  return { mode: "armies", n, seed, tally, figures: { winPercent, medianRounds: median(rounds), capped: cappedOf(rounds) } };
}

/**
 * Fights battles `from`…`to` − 1 (all by default) of a run of `n` battles between an army of melee stacks and one with
 * half of its strength in shooters (src/game/bench/armies.ts), the computer on both sides.
 */
export function simArmies(options: { n: number; seed: number; from?: number; to?: number }): ArmiesReport {
  const { from, to } = range(options);
  const bench = createBench();
  const tally: ArmiesTally = { wins: { meleeOnly: 0, halfShooters: 0 }, rounds: {} };
  for (let index = from; index < to; index++) {
    const { winner, rounds } = fightArmies(bench, options.seed, index);
    add(tally.wins, winner);
    add(tally.rounds, rounds);
  }
  return armiesReport(options, tally);
}

// ---------------------------------------------------------------------------
// Duels

function duelsReport({ n, seed, a, b, stacks }: Pick<DuelsReport, "n" | "seed" | "a" | "b" | "stacks">, tally: DuelsReport["tally"]): DuelsReport {
  const { wins, rounds } = tally;
  const winPercent = { a: percentOf(wins.a, sizeOf(rounds)), b: percentOf(wins.b, sizeOf(rounds)) };
  return { mode: "duels", n, seed, a, b, stacks, tally, figures: { winPercent, medianRounds: median(rounds), capped: cappedOf(rounds) } };
}

/**
 * Fights battles `from`…`to` − 1 (all by default) of a run of `n` duels between two stacks of equal value, or three
 * stacks a side standing side by side (src/game/bench/duels.ts); side a attacks in every other battle.
 */
export function simDuels(options: { n: number; seed: number; a: string; b: string; stacks?: DuelStacks; from?: number; to?: number }): DuelsReport {
  const { from, to } = range(options);
  const { seed, stacks = 1 } = options;
  const [a, b] = [options.a, options.b].map(parseDuellist);
  const armies = duelArmies(a, b, stacks);
  const bench = createBench();
  const tally: DuelsReport["tally"] = { wins: { a: 0, b: 0 }, rounds: {} };
  for (let index = from; index < to; index++) {
    const sides: DuelSide[] = index % 2 === 0 ? ["a", "b"] : ["b", "a"];
    const { winner, rounds } = meet(bench, bench.state.heroes[0], hashSeed(seed, DRAW_DUELS_DICE, index), copyOf(index % 2 === 0 ? armies : [...armies].reverse()), closeRanks);
    add(tally.wins, sides[winner]);
    add(tally.rounds, rounds);
  }
  return duelsReport({ n: options.n, seed, a: duellistName(a), b: duellistName(b), stacks }, tally);
}

// ---------------------------------------------------------------------------
// Tactics of auto-battle

const tacticsReport = ({ n, seed }: Pick<TacticsReport, "n" | "seed">, tally: TacticsTally): TacticsReport => ({ mode: "tactics", n, seed, tally });

/**
 * Fights battles `from`…`to` − 1 (all by default) of a run of `n`, each once with every tactic of auto-battle on the same
 * side and the computer player on the other (src/game/bench/tactics.ts). The meetings take turns; the side with the
 * tactic attacks in every other battle of a meeting.
 */
export function simTactics(options: { n: number; seed: number; from?: number; to?: number }): TacticsReport {
  const { from, to } = range(options);
  const { seed } = options;
  const bench = createBench();
  const tally = noTactics();
  for (let index = from; index < to; index++) {
    const meeting = TACTIC_MEETINGS[index % TACTIC_MEETINGS.length];
    const at = Math.floor(index / TACTIC_MEETINGS.length);
    for (const tactic of BATTLE_TACTICS) {
      let side: Side = Math.floor(at / 2) % 2 === 0 ? 0 : 1;
      if (meeting === "field" || meeting === "siegeAttack" || meeting === "siegeDefence") {
        // Of every four drawn battles the first two are in the field, the others sieges.
        if (meeting !== "field") side = meeting === "siegeAttack" ? 0 : 1;
        const { begun, battle } = fight(bench, seed, Math.floor(at / 2) * 4 + (at % 2) + (meeting === "field" ? 0 : 2), false, undefined, { [side]: tactic });
        countTactic(tally[meeting][tactic], begun, battle, side);
        continue;
      }
      const armies = tacticArmies(meeting, at, benchFactions());
      const hero = bench.state.heroes[at % 2];
      const { begun, battle } = meet(bench, hero, hashSeed(seed, DRAW_TACTICS_DICE, index), side === 0 ? armies : armies.reverse(), undefined, { [side]: tactic });
      countTactic(tally[meeting][tactic], begun, battle, side);
    }
  }
  return tacticsReport(options, tally);
}

// ---------------------------------------------------------------------------
// Games

/** What a run of games adds up, and what one game still has to remember. */
interface GameCount {
  tally: GamesTally;
  counters: Record<string, number>;
  /** The winner (a player id) of this game's first battle between two heroes. */
  firstBattleWinner: number | null;
}

const emptyGamesTally = (days: number): GamesTally => ({
  games: 0,
  withoutWinner: Object.fromEntries([...REPORT_DAYS.filter((d) => d < days), days].map((d) => [d, 0])),
  bestLevels: Object.fromEntries(REPORT_DAYS.filter((d) => d <= days).map((d) => [d, {}])),
  defeats: 0,
  retreats: 0,
  surrenders: 0,
  firstBattleGames: 0,
  firstBattleWinnerWon: 0,
  neutrals: noNeutralCounts(),
  growth: noGrowthCounts(),
});

/** The counters of captivity, in every report even when nothing of the kind happened. */
const CAPTIVITY_COUNTERS = ["captures", "ransoms", "services", "releases", "escapes"] as const;

/**
 * What an event adds to the counters of captivity: a hero taken in a battle (not one that passes to another
 * holder with a town), a ransom, a service, a release by command (not a freedom that a town or an elimination
 * brought), an escape; null for anything else.
 */
export function captivityCounter(e: GameEvent): (typeof CAPTIVITY_COUNTERS)[number] | null {
  switch (e.type) {
    case "heroCaptured":
      return e.cause === "battle" ? "captures" : null;
    case "heroRansomed":
      return "ransoms";
    case "captiveJoined":
      return "services";
    case "captiveReleased":
      return e.cause === "released" ? "releases" : null;
    case "captiveEscaped":
      return "escapes";
    default:
      return null;
  }
}

/** The titles that heroes chose, in every report as well. */
const RANKS_COUNTER = "titles chosen";

/** The stacks that a battle's gain took to an increase of their level, by the level of the increase, a regained one included; in every report as well. */
const increaseCounter = (level: number): string => `level${level}`;
const INCREASE_COUNTERS = LEVEL_INCREASES.map((x) => increaseCounter(x.level));

/** The counters of INCREASE_COUNTERS an event adds one to each: a jump over an increase counts the last one reached only. */
export function increaseCounters(e: GameEvent): string[] {
  if (e.type !== "stacksLeveled") return [];
  return e.stacks.flatMap(({ before, gained }) => LEVEL_INCREASES.filter((x) => before < x.level && x.level <= gained).slice(-1).map((x) => increaseCounter(x.level)));
}

/** The counters of errands, and the income of the players by where it came from, in gold value; in every report as well. */
const ERRAND_COUNTERS = { sent: "errands sent", succeeded: "errands succeeded" } as const;
const INCOME_COUNTERS = { towns: "income from towns", mines: "income from mines", objects: "income from map objects", errands: "income from errands" } as const;

const resourcesValue = (r: Partial<Resources>): number => RESOURCE_IDS.reduce((sum, id) => sum + (r[id] ?? 0) * GOLD_VALUES.resource[id], 0);
const creaturesValue = (creature: string, count: number): number => count * resourcesValue(CREATURES[creature].cost);
const artifactValue = (id: string): number => GOLD_VALUES.artifact[(ARTIFACTS as Record<string, ArtifactDef>)[id].class];

/** What one thing brought from an errand is worth in gold; experience has no price. */
function gainValue(g: ErrandGain): number {
  switch (g.kind) {
    case "experience":
      return 0;
    case "gold":
      return g.amount;
    case "resource":
      return resourcesValue({ [g.resource]: g.amount });
    case "creatures":
      return creaturesValue(g.creature, g.count);
    case "artifact":
      return artifactValue(g.artifact);
    case "primary":
      return g.amount * GOLD_VALUES.primarySkill;
    case "hero":
      return GOLD_VALUES.hero;
  }
}

/** What a hero got from a map object with this event, in gold; creatures less what was paid for them. A point of a primary skill at a day start is an errand's. */
function objectValue(e: GameEvent, dayStart: boolean): number {
  switch (e.type) {
    case "pickup":
      return resourcesValue({ [e.resource]: e.amount });
    case "campfire":
      return e.gold + resourcesValue({ [e.resource]: e.amount });
    case "goldGained":
      return e.amount;
    case "artifactFound":
      return artifactValue(e.artifact);
    case "neutralJoined":
      return creaturesValue(e.creature, e.count) - e.cost;
    case "dwellingRecruited":
      return creaturesValue(e.creature, e.count) - resourcesValue(e.cost);
    case "primaryChanged":
      return dayStart ? 0 : e.amount * GOLD_VALUES.primarySkill;
    case "heroFreed":
      return GOLD_VALUES.hero;
    default:
      return 0;
  }
}

/**
 * What the events of one command add to the counters of errands and of income, `state` being the state after it. Income
 * is what the players receive from towns, mines, map objects and errands, valued by GOLD_VALUES; what heroes and their
 * armies earn each day, ransoms, trade, spoils of battle and starting resources are left out
 * (docs/mechanics/errands.md#formula). Towns and mines pay a computer player by its difficulty.
 */
export function errandCounts(events: readonly GameEvent[], state: GameState): Record<string, number> {
  const out: Record<string, number> = {};
  const dayStart = events.some((e) => e.type === "newDay");
  for (const e of events) {
    if (e.type === "heroSentOnErrand") add(out, ERRAND_COUNTERS.sent);
    if (e.type === "heroReturned") {
      if (e.outcome === "success") add(out, ERRAND_COUNTERS.succeeded);
      add(out, INCOME_COUNTERS.errands, e.reward.reduce((sum, g) => sum + gainValue(g), 0));
    }
    const found = objectValue(e, dayStart);
    if (found > 0) add(out, INCOME_COUNTERS.objects, found);
  }
  if (!dayStart) return out;
  for (const player of state.players) {
    const { towns, silos, mines } = kingdomIncome(state, player.id);
    const paid = (r: Resources) => resourcesValue(player.isHuman ? r : aiIncome(r, state.session.difficulty, calendar(state.day).dayOfWeek));
    const both = emptyResources();
    for (const r of RESOURCE_IDS) both[r] = towns[r] + silos[r];
    add(out, INCOME_COUNTERS.towns, paid(both));
    add(out, INCOME_COUNTERS.mines, paid(mines));
  }
  return out;
}

/** The errands' share of all income counted, in percent. */
function errandIncomePercent(counters: Record<string, number>): number | null {
  const all = Object.values(INCOME_COUNTERS).reduce((sum, name) => sum + (counters[name] ?? 0), 0);
  return percentOf(counters[INCOME_COUNTERS.errands] ?? 0, all);
}

/**
 * Counts the events of one command. A mechanic that wants a figure of its own in the report adds it here:
 * `add(count.counters, "name")`. `goldBefore` is every player's gold before the command, by player id.
 */
function countEvents(count: GameCount, events: readonly GameEvent[], state: GameState, goldBefore: readonly number[]): void {
  const { tally } = count;
  const defeated = events.filter((e) => e.type === "heroDefeated").length;
  tally.defeats += defeated;
  addCounts(count.counters, errandCounts(events, state));
  for (const e of events) {
    const captivity = captivityCounter(e);
    if (captivity) add(count.counters, captivity);
    if (e.type === "rankChosen") add(count.counters, RANKS_COUNTER);
    for (const name of increaseCounters(e)) add(count.counters, name);
    if (e.type !== "battleFinished") continue;
    const { winner, owners } = e.result;
    // The attacker is always a hero; a defending one has a name.
    const twoHeroes = e.defenderName !== null;
    if (twoHeroes) count.firstBattleWinner ??= owners[winner];
    // A beaten hero that was not defeated left the battle. Two computer players fight inside one command, whose
    // events do not tell how: a surrender costs its player gold, a retreat does not.
    const loser = owners[1 - winner];
    if (defeated > 0 || loser === null || (winner === 0 && !twoHeroes)) continue;
    if (state.players[loser].resources.gold < goldBefore[loser]) tally.surrenders += 1;
    else tally.retreats += 1;
  }
}

/** The levels of the best hero of every player still in the game; a player without a hero has none. */
function countBestLevels(state: GameState, into: Histogram): void {
  for (const player of state.players) {
    const levels = state.heroes.filter((h) => h.owner === player.id).map((h) => h.level);
    if (!player.eliminated && levels.length > 0) add(into, Math.max(...levels));
  }
}

/** Plays game `index` from its first day until it has a winner or day `days` begins, and counts it. */
function play(total: Omit<GameCount, "firstBattleWinner">, seed: number, index: number, days: number): void {
  const factions = benchFactions();
  if (index % 2 === 1) factions.reverse();
  const world = createWorld(
    newGame({
      size: "S",
      // No heroDefId: the generator draws the starting heroes from the seed.
      players: factions.map((faction, i) => ({ color: PLAYER_COLOR_IDS[i], faction, isHuman: false })),
      difficulty: 1,
      seed: hashSeed(seed, index),
      cheats: false,
    }),
  );
  const { state } = world;
  const { tally } = total;
  const count: GameCount = { ...total, firstBattleWinner: null };
  /** The day on which the game got its winner. */
  let wonOn: number | null = null;
  let commands = 0;
  const growth = newGrowthOfGame();
  while (state.session.phase === "playing" && state.day < days) {
    const { day, currentPlayer } = state;
    const gold = state.players.map((p) => p.resources.gold);
    const step = aiStep(world, currentPlayer);
    if (!step?.result.ok) throw new Error(`bench: game ${index} of seed ${seed} stopped on day ${day}: ${JSON.stringify(step)}`);
    countEvents(count, step.result.events, state, gold);
    countNeutralBattles(tally.neutrals!, step.result.events, day);
    countAdvances(tally.growth!, growth, step.result.events, currentPlayer, day);
    if (state.day !== day) countPlayerDay(tally.neutrals!, state);
    commands = step.stop === "endTurn" ? 0 : commands + 1;
    if (commands > AI_MAX_COMMANDS_PER_TURN) throw new Error(`bench: game ${index} of seed ${seed}: the turn of player ${currentPlayer} on day ${day} does not end`);
    if (step.stop === "gameOver") {
      if (state.session.winner !== null) wonOn = day;
    } else if (state.day !== day && tally.bestLevels[state.day]) countBestLevels(state, tally.bestLevels[state.day]);
  }
  tally.games += 1;
  countGrowth(tally.growth!, growth, state);
  for (const day of Object.keys(tally.withoutWinner)) if (wonOn === null || wonOn >= Number(day)) add(tally.withoutWinner, day);
  if (count.firstBattleWinner !== null && wonOn !== null) {
    tally.firstBattleGames += 1;
    if (state.session.winner === count.firstBattleWinner) tally.firstBattleWinnerWon += 1;
  }
}

function gamesReport(head: Pick<GamesReport, "n" | "seed" | "days">, tally: GamesTally, counters: Record<string, number>): GamesReport {
  const { n, seed, days } = head;
  const { games, growth = noGrowthCounts() } = tally;
  return {
    mode: "games",
    n,
    seed,
    days,
    tally,
    // By name, so that the report does not depend on which game counted first.
    counters: Object.fromEntries(Object.entries(counters).sort(([a], [b]) => (a < b ? -1 : 1))),
    figures: {
      withoutWinnerPercent: Object.fromEntries(Object.entries(tally.withoutWinner).map(([day, open]) => [day, percentOf(open, games)])),
      bestLevel: Object.fromEntries(Object.entries(tally.bestLevels).map(([day, levels]) => [day, { median: median(levels), max: percentile(levels, 100) }])),
      defeatsPerGame: perOne(tally.defeats, games),
      retreatsPerGame: perOne(tally.retreats, games),
      surrendersPerGame: perOne(tally.surrenders, games),
      firstBattleWinnerWonPercent: percentOf(tally.firstBattleWinnerWon, tally.firstBattleGames),
      errandIncomePercent: errandIncomePercent(counters),
      neutralBattlesPerWeek: neutralBattlesPerWeek(tally.neutrals ?? noNeutralCounts()),
      firstAdvanceMedian: firstAdvanceMedian(growth),
      winnerStagePercent: percentOf(growth.winnerStage, growth.won),
      earlyStagePercent: percentOf(growth.early, games),
    },
  };
}

/**
 * Plays games `from`…`to` − 1 (all by default) of a run of `n` games: size S, two computer players of the two
 * factions whose seats change every second game, normal difficulty, cheats off, until a winner or day `days`.
 */
export function simGames(options: { n: number; seed: number; days: number; from?: number; to?: number }): GamesReport {
  const { from, to } = range(options);
  const counters: Record<string, number> = Object.fromEntries([...CAPTIVITY_COUNTERS, RANKS_COUNTER, ...INCREASE_COUNTERS, ...Object.values(ERRAND_COUNTERS), ...Object.values(INCOME_COUNTERS)].map((name) => [name, 0]));
  const total = { tally: emptyGamesTally(options.days), counters };
  for (let index = from; index < to; index++) play(total, options.seed, index, options.days);
  return gamesReport(options, total.tally, total.counters);
}

// ---------------------------------------------------------------------------
// Games of the regions mode

/** A game of regions without a winner stops after this turn and counts as not won: fixed by the user. */
const LANDS_LIMIT_TURNS = 40;

const emptyLandsTally = (): LandsTally => ({ games: 0, wins: Object.fromEntries(benchFactions().map((f) => [f, 0])), victoryTurns: {}, turns: 0, battles: 0 });

/** Plays game `index` until it has a winner or turn LANDS_LIMIT_TURNS is over, and counts it. */
function playLands(tally: LandsTally, seed: number, index: number): void {
  const factions = benchFactions();
  if (index % 2 === 1) factions.reverse();
  const seat = (i: 0 | 1) => ({ color: PLAYER_COLOR_IDS[i], faction: factions[i], isHuman: false });
  const world = createWorld(newLandsGame({ players: [seat(0), seat(1)], difficulty: 1, goal: DEFAULT_CHALLENGE, seed: hashSeed(seed, index), cheats: false }));
  const { state } = world;
  const lands = state.lands!;
  let commands = 0;
  tally.games += 1;
  tally.turns += 1;
  while (state.session.phase === "playing") {
    const { currentPlayer } = state;
    // A command that ends the turn also begins the next one: a victory belongs to the turn in which it was given.
    const { turn } = lands;
    const step = aiStep(world, currentPlayer);
    if (!step?.result.ok) throw new Error(`bench: game ${index} of seed ${seed} stopped in turn ${turn}: ${JSON.stringify(step)}`);
    tally.battles += step.result.events.filter((e) => e.type === "battleFinished").length;
    commands = step.stop === "endTurn" ? 0 : commands + 1;
    if (commands > AI_MAX_COMMANDS_PER_TURN) throw new Error(`bench: game ${index} of seed ${seed}: turn ${turn} of player ${currentPlayer} does not end`);
    if (step.stop === "gameOver") {
      const { winner } = state.session;
      if (winner === null) return;
      add(tally.wins, state.players[winner].faction);
      add(tally.victoryTurns, turn);
    } else if (lands.turn !== turn) {
      if (turn >= LANDS_LIMIT_TURNS) return;
      tally.turns += 1;
    }
  }
}

function landsReport({ n, seed }: Pick<LandsReport, "n" | "seed">, tally: LandsTally): LandsReport {
  const { games, victoryTurns, turns, battles } = tally;
  return {
    mode: "lands",
    n,
    seed,
    tally,
    figures: {
      wonPercent: percentOf(sizeOf(victoryTurns), games),
      medianVictoryTurn: median(victoryTurns),
      lastVictoryTurn: percentile(victoryTurns, 100),
      turnsPerGame: perOne(turns, games),
      battlesPerGame: perOne(battles, games),
    },
  };
}

/**
 * Plays games `from`…`to` − 1 (all by default) of a run of `n` games of the regions mode: two computer players of the
 * two factions whose seats change every second game, the goal of all regions, normal difficulty, cheats off, until a
 * winner or the end of turn LANDS_LIMIT_TURNS.
 */
export function simLands(options: { n: number; seed: number; from?: number; to?: number }): LandsReport {
  const { from, to } = range(options);
  const tally = emptyLandsTally();
  for (let index = from; index < to; index++) playLands(tally, options.seed, index);
  return landsReport(options, tally);
}

// ---------------------------------------------------------------------------
// Merging and printing

type Report = BattlesReport | ArmiesReport | TacticsReport | DuelsReport | GamesReport | LandsReport;

/** What identifies a run; the first line of its printed report. */
function headLine(report: Report): string {
  const { mode, n, seed } = report;
  if (mode === "games") return `${mode}: n ${n}, seed ${seed}, days ${report.days}`;
  if (mode === "lands") return `${mode}: n ${n}, seed ${seed}, turns ${LANDS_LIMIT_TURNS}`;
  if (mode === "armies" || mode === "tactics") return `${mode}: n ${n}, seed ${seed}`;
  if (mode === "duels") return `${mode}: n ${n}, seed ${seed}, a ${report.a}, b ${report.b}, stacks a side ${report.stacks}`;
  const { heroes, stage, direction } = report;
  return `${mode}: n ${n}, seed ${seed}, levels ${report.levels ? "on" : "off"}${heroes ? `, heroes ${heroes}` : ""}${stage === undefined ? "" : `, stage ${stage}`}${direction ? `, direction ${direction}` : ""}`;
}

/** One report of the parts of a run: the same whatever the split and the order of the parts. Throws for parts of different runs. */
export function mergeReports<R extends Report>(parts: readonly R[]): R {
  if (parts.length === 0) throw new Error("mergeReports: no parts");
  if (new Set(parts.map(headLine)).size > 1) throw new Error("mergeReports: parts of different runs");
  const merged: Report = copyOf(parts[0]);
  for (const part of parts.slice(1)) {
    addCounts<object>(merged.tally, part.tally);
    if (merged.mode === "games" && part.mode === "games") addCounts(merged.counters, part.counters);
  }
  if (merged.mode === "lands") return landsReport(merged, merged.tally) as R;
  if (merged.mode === "armies") return armiesReport(merged, merged.tally) as R;
  if (merged.mode === "tactics") return tacticsReport(merged, merged.tally) as R;
  if (merged.mode === "duels") return duelsReport(merged, merged.tally) as R;
  return (merged.mode === "battles" ? battlesReport(merged, merged.tally) : gamesReport(merged, merged.tally, merged.counters)) as R;
}

/** One figure of the printed report; `digits` null prints the number as it is (rounds, levels, counts). */
interface Row {
  label: string;
  value: number | null;
  digits: number | null;
  unit: "%" | "";
}

const plain = (label: string, value: number | null): Row => ({ label, value, digits: null, unit: "" });
const share = (label: string, value: number | null): Row => ({ label, value, digits: 2, unit: "%" });
const mean = (label: string, value: number | null): Row => ({ label, value, digits: 2, unit: "" });

function rowsOf(report: Report): Row[] {
  if (report.mode === "battles") {
    return (["field", "siege", "total"] as const).flatMap((kind) => {
      const f = report.figures[kind];
      return [
        plain(`${kind}: battles`, f.battles),
        ...Object.entries(f.winPercent).map(([faction, percent]) => share(`${kind}: ${faction} wins`, percent)),
        plain(`${kind}: median of rounds`, f.medianRounds),
        plain(`${kind}: 90th percentile of rounds`, f.p90Rounds),
        share(`${kind}: longer than ${LONG_BATTLE_ROUNDS} rounds`, f.longPercent),
        plain(`${kind}: ended by the round cap`, f.capped),
        share(`${kind}: damage done by shots`, f.shotDamagePercent),
        share(`${kind}: bearer of the banner dies first`, f.bearerFirstPercent),
        share(`${kind}: banner falls`, f.bannerFallenPercent),
      ];
    });
  }
  if (report.mode === "armies") {
    const { tally, figures } = report;
    return [
      plain("battles", sizeOf(tally.rounds)),
      share("melee only wins", figures.winPercent.meleeOnly),
      share("half shooters wins", figures.winPercent.halfShooters),
      plain("median of rounds", figures.medianRounds),
      plain("ended by the round cap", figures.capped),
    ];
  }
  if (report.mode === "tactics") {
    return TACTIC_MEETINGS.flatMap((meeting) =>
      BATTLE_TACTICS.flatMap((tactic) => {
        const c = report.tally[meeting][tactic];
        const name = `${meeting}, ${tactic}`;
        return [
          plain(`${name}: battles`, c.battles),
          share(`${name}: wins`, percentOf(c.wins, c.battles)),
          share(`${name}: own losses, of the army's value`, percentOf(c.lost, c.army)),
          share(`${name}: won without a loss`, percentOf(c.unhurt, c.battles)),
          mean(`${name}: rounds`, c.battles > 0 ? c.rounds / c.battles : null),
          plain(`${name}: ended by the round cap`, c.capped),
        ];
      }),
    );
  }
  if (report.mode === "duels") {
    const { tally, figures } = report;
    return [
      plain("battles", sizeOf(tally.rounds)),
      share(`a wins (${report.a})`, figures.winPercent.a),
      share(`b wins (${report.b})`, figures.winPercent.b),
      plain("median of rounds", figures.medianRounds),
      plain("ended by the round cap", figures.capped),
    ];
  }
  if (report.mode === "lands") {
    const { tally, figures } = report;
    return [
      plain("games", tally.games),
      plain(`won within ${LANDS_LIMIT_TURNS} turns: games`, sizeOf(tally.victoryTurns)),
      share(`won within ${LANDS_LIMIT_TURNS} turns: share`, figures.wonPercent),
      ...Object.entries(tally.wins).map(([faction, won]) => plain(`won by ${faction}: games`, won)),
      plain("turn of victory: median", figures.medianVictoryTurn),
      plain("turn of victory: last", figures.lastVictoryTurn),
      mean("turns per game", figures.turnsPerGame),
      mean("battles per game", figures.battlesPerGame),
    ];
  }
  const { tally, figures } = report;
  return [
    plain("games", tally.games),
    ...Object.entries(tally.withoutWinner).flatMap(([day, open]) => [
      plain(`without a winner by day ${day}: games`, open),
      share(`without a winner by day ${day}: share`, figures.withoutWinnerPercent[Number(day)]),
    ]),
    ...Object.entries(figures.bestLevel).flatMap(([day, level]) => [
      plain(`best hero on day ${day}: median level`, level.median),
      plain(`best hero on day ${day}: highest level`, level.max),
    ]),
    mean("hero defeats per game", figures.defeatsPerGame),
    mean("hero retreats per game", figures.retreatsPerGame),
    mean("hero surrenders per game", figures.surrendersPerGame),
    plain("first battle of two heroes: games with a winner", tally.firstBattleGames),
    share("first battle of two heroes: its winner won the game", figures.firstBattleWinnerWonPercent),
    share("errand income: share of all income", figures.errandIncomePercent),
    mean("battles with neutrals per player and week", figures.neutralBattlesPerWeek ?? null),
    plain("first advancement of the winner: median day", figures.firstAdvanceMedian ?? null),
    share("winner has stage II by the end", figures.winnerStagePercent ?? null),
    share(`stage III before day ${EARLY_STAGE_DAY}`, figures.earlyStagePercent ?? null),
    ...Object.entries(report.counters).map(([name, sum]) => plain(`counter: ${name}`, sum)),
  ];
}

const inDigits = (value: number, digits: number | null): string => (digits === null ? String(value) : value.toFixed(digits));

/** The cells beside a label: the figure and, with a baseline, the baseline's figure and the difference ("-": nothing to show). */
function cellsOf({ value, digits, unit }: Row, baseline: Row | undefined, compared: boolean): string[] {
  const shown = (v: number | null | undefined) => (v === null || v === undefined ? "-" : `${inDigits(v, digits)}${unit}`);
  if (!compared) return [shown(value)];
  const before = baseline?.value ?? null;
  if (value === null || before === null) return [shown(value), shown(before), "-"];
  const difference = Number((value - before).toFixed(digits ?? 2));
  return [shown(value), shown(before), `${difference > 0 ? "+" : ""}${inDigits(difference, digits)}`];
}

/**
 * The printed text of a report, one figure per line; with a baseline of the same mode two more columns: its
 * figure and the difference (of percents: in points). A baseline of another number, seed or last day is
 * printed all the same, with a warning; one of another mode is refused. Battles led by another pair of heroes than
 * the usual one, or between armies of a stage, are compared with no baseline, and the text says so.
 */
export function formatReport(report: Report, given?: Report): string {
  if (given && given.mode !== report.mode) throw new Error(`formatReport: a baseline of mode ${given.mode} for a report of mode ${report.mode}`);
  const other = report.mode !== "battles" ? null : report.heroes !== undefined ? "the usual heroes" : report.stage !== undefined ? "base creatures" : null;
  const baseline = other ? undefined : given;
  const before = new Map((baseline ? rowsOf(baseline) : []).map((row) => [row.label, row]));
  const rows = rowsOf(report).map((row) => ({ label: row.label, cells: cellsOf(row, before.get(row.label), baseline !== undefined) }));
  const lines = [headLine(report)];
  if (given && other) lines.push(`no baseline: it was measured with ${other}`);
  if (baseline) {
    lines.push(`baseline ${headLine(baseline)}`);
    const days = (r: Report) => (r.mode === "games" ? r.days : 0);
    if (baseline.n !== report.n || baseline.seed !== report.seed || days(baseline) !== days(report)) {
      lines.push("warning: another number, seed or last day than the baseline's; the figures are not comparable");
    }
    rows.unshift({ label: "", cells: ["value", "baseline", "difference"] });
  }
  const width = Math.max(...rows.map((r) => r.label.length)) + 2;
  return [...lines, "", ...rows.map((r) => r.label.padEnd(width) + r.cells.map((c) => c.padStart(10)).join("  "))].join("\n");
}

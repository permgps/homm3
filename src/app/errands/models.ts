// What the screens show about errands: the board of a town's tavern, the heroes away and what they brought back.
// Pure views of the state: every chance and refusal is the core's answer; the words are picked here.
import {
  DAYS_PER_WEEK,
  ERRAND_OFFERS,
  HERO_DEF_NAMES,
  errandChance,
  errandDef,
  errandRefusal,
  errandStep,
  fitsErrand,
  garrisonHero,
  hasTavern,
  hireRefusal,
  landsRefusal,
  visitingHero,
  visitingPlaceTaken,
  heroesOnMap,
  MAX_HEROES_PER_PLAYER,
  type Absence,
  type ErrandDifficulty,
  type ErrandGain,
  type ErrandReward,
  type GameState,
  type Hero,
  type HeroDefId,
  type Rejection,
  type SkillId,
  type TownObject,
} from "../../game";
import { creatureName, errandText, t } from "../../i18n";
import { phaseReason } from "../lands/shell";

const townById = (state: GameState, id: number): TownObject | undefined => {
  const obj = state.objects.find((o) => o.id === id);
  return obj?.kind === "town" ? obj : undefined;
};

export const defName = (defId: string): string => HERO_DEF_NAMES[defId as HeroDefId] ?? defId;

// ---------------------------------------------------------------------------
// The board

/** What a list of rewards brings, by kind: no amounts but the one of a characteristic. */
export function rewardWords(rewards: readonly ErrandReward[]): string {
  const w = t.errands.board.words;
  const words: string[] = [];
  const single = new Set<string>();
  for (const reward of rewards) {
    switch (reward.kind) {
      case "gold":
        words.push(w.gold);
        break;
      case "resource":
        if (reward.pool.length === 1) single.add(reward.pool[0]);
        else if (reward.pool.every((r) => r === "wood" || r === "ore")) words.push(w.either(reward.pool.map((r) => t.resources[r].toLowerCase())));
        else words.push(w.rareOne);
        break;
      case "creatures":
        words.push(w.creatures);
        break;
      case "artifact":
        words.push(w.artifact);
        break;
      case "primary":
        words.push(w.primary(reward.options.map((o) => w.primaryTo[o])));
        break;
      case "hero":
        words.push(w.hero);
        break;
    }
  }
  if (single.size > 0) words.push(w.rareAll);
  return words.join(", ");
}

/** A hero standing in the town, as a card of the board offers to send it. */
export interface ErrandHeroChoice {
  heroId: number;
  name: string;
  inGarrison: boolean;
  /** Percent, from the core. */
  chance: number;
  fits: boolean;
  refusal: Rejection | null;
  reason: string | null;
}

export interface ErrandCard {
  /** The place on the board, the command's `slot`. */
  slot: number;
  title: string;
  description: string;
  days: number;
  difficulty: ErrandDifficulty;
  /** The reward of the errand, or of this step of a chain. */
  reward: string;
  /** A step of a chain: which one, and what the chain adds at its end. */
  chain: { line: string; result: string } | null;
  fits: string;
  heroes: ErrandHeroChoice[];
}

export interface ErrandBoard {
  cards: ErrandCard[];
  /** When new errands come, while a place of the board is empty. */
  emptyNote: string | null;
  /** Why nobody can be sent from here: no hero stands in the town. */
  noHeroes: string | null;
}

function refusalText(refusal: Rejection | null): string | null {
  const x = t.errands.board.refusal;
  switch (refusal) {
    case null:
      return null;
    case "wounded":
      return x.wounded;
    case "heroLimit":
      return x.heroLimit;
    case "pendingChoice":
      return x.pendingChoice;
    case "wrongPhase":
      return t.lands.reasons.gatheringOnly;
    default:
      return x.other;
  }
}

/** The garrison hero and the visiting hero of the town. */
const heroesInTown = (state: GameState, town: TownObject): { hero: Hero; inGarrison: boolean }[] =>
  [
    { hero: garrisonHero(state, town), inGarrison: true },
    { hero: visitingHero(state, town), inGarrison: false },
  ].filter((x): x is { hero: Hero; inGarrison: boolean } => x.hero !== undefined);

function chainOf(errandId: string, step: number | null): { card: ErrandCard["chain"]; stepRewards: ErrandReward[] } {
  const def = errandDef(errandId)!;
  const task = errandStep(errandId, step)!;
  if (step === null) return { card: null, stepRewards: task.reward };
  // Every step pays its gold; the last one adds the chain's result after it.
  const [, ...result] = def.steps[def.steps.length - 1].reward;
  const names = (t.errands.entries as Record<string, { steps: { name: string }[] }>)[errandId]?.steps;
  return {
    card: { line: t.errands.board.chainStep(step + 1, def.steps.length, names?.[step]?.name ?? ""), result: rewardWords(result) },
    stepRewards: task.reward.slice(0, task.reward.length - (step + 1 === def.steps.length ? result.length : 0)),
  };
}

export function errandBoard(state: GameState, playerId: number, townId: number): ErrandBoard {
  const x = t.errands.board;
  const town = townById(state, townId);
  const player = state.players.find((p) => p.id === playerId);
  if (!town || !player) return { cards: [], emptyNote: null, noHeroes: null };
  const inTown = heroesInTown(state, town);
  const cards: ErrandCard[] = [];
  player.errands.forEach((offer, slot) => {
    const task = offer && errandStep(offer.errand, offer.step);
    if (!offer || !task) return;
    const def = errandDef(offer.errand)!;
    const text = errandText(offer.errand, offer.step);
    const entry = (t.errands.entries as Record<string, { name: string }>)[offer.errand];
    const chain = chainOf(offer.errand, offer.step);
    const fits = [
      ...def.fits.classes.map((c) => t.heroClasses[c as keyof typeof t.heroClasses] ?? c),
      ...(def.fits.skills.length > 0 ? [x.fitsSkills(def.fits.skills.map((s) => t.skills[s as SkillId]?.name ?? s))] : []),
    ];
    cards.push({
      slot,
      title: entry?.name ?? offer.errand,
      description: text?.description ?? "",
      days: task.days,
      difficulty: task.difficulty,
      reward: `${rewardWords(chain.stepRewards)}, ${x.words.experience}`,
      chain: chain.card,
      fits: fits.join(", "),
      heroes: inTown.map(({ hero, inGarrison }) => {
        const refusal = landsRefusal(state, "sendOnErrand") ?? errandRefusal(state, playerId, { type: "sendOnErrand", heroId: hero.id, townId, slot });
        return {
          heroId: hero.id,
          name: hero.name,
          inGarrison,
          chance: errandChance(hero, offer.errand, offer.step),
          fits: fitsErrand(hero, offer.errand),
          refusal,
          reason: refusalText(refusal),
        };
      }),
    });
  });
  const days = DAYS_PER_WEEK - (state.day % DAYS_PER_WEEK);
  const empty = ERRAND_OFFERS - cards.length;
  return {
    cards,
    emptyNote: empty === 0 ? null : cards.length === 0 ? x.empty(days) : x.freePlaces(days),
    noHeroes: inTown.length === 0 ? x.noHeroes : null,
  };
}

/** The confirmation before a hero leaves, or null when the card or the hero is gone. */
export function sendConfirm(state: GameState, playerId: number, townId: number, heroId: number, slot: number): { title: string; text: string } | null {
  const x = t.errands.board;
  const card = errandBoard(state, playerId, townId).cards.find((c) => c.slot === slot);
  const choice = card?.heroes.find((h) => h.heroId === heroId);
  const offer = state.players.find((p) => p.id === playerId)?.errands[slot];
  const town = townById(state, townId);
  if (!card || !choice || !offer || !town) return null;
  const title = errandText(offer.errand, offer.step)?.title ?? card.title;
  const text = x.confirm(choice.name, title, card.days, choice.chance);
  return { title: x.confirmTitle, text: choice.inGarrison && town.garrison.length === 0 ? `${text}\n${x.confirmGarrison(town.name)}` : text };
}

// ---------------------------------------------------------------------------
// The tavern's hire

/**
 * Why the hero of the tavern place cannot be hired, in words, or null when the core accepts the hire. Whether it can
 * is the core's answer; the words say which of its conditions fails.
 */
export function hireReason(state: GameState, town: TownObject, slot: 0 | 1): string | null {
  const refused = phaseReason(state, "hireHero");
  if (refused) return refused;
  const refusal = hireRefusal(state, town.id, slot);
  if (refusal === null) return null;
  const x = t.town.tavern;
  if (refusal === "resources") return x.blockedGold;
  const player = state.players[town.owner ?? 0];
  if (!hasTavern(state, town.id)) return x.blockedNoTavern;
  if (player.tavern[slot] === null) return x.blockedEmpty;
  if (visitingPlaceTaken(state, town)) return x.blockedPlace;
  if (heroesOnMap(state, player.id) >= MAX_HEROES_PER_PLAYER) return x.blockedHeroes;
  return x.blockedEmpty;
}

// ---------------------------------------------------------------------------
// The heroes away

export interface AbsentHero {
  heroId: number;
  defId: string;
  name: string;
  level: number;
  classId: string;
  errand: string;
  /** The day of return has come: the hero waits for room at the gates. */
  waiting: boolean;
  /** «ещё 3 дня» or «ждёт у ворот». */
  status: string;
  /** The same for the narrow slot of the hero list. */
  short: string;
}

function absentOf(state: GameState, a: Absence): AbsentHero {
  const x = t.errands.absent;
  const left = a.returnDay - state.day;
  const waiting = left <= 0;
  return {
    heroId: a.hero.id,
    defId: a.hero.defId,
    name: a.hero.name,
    level: a.hero.level,
    classId: a.hero.classId,
    errand: errandText(a.errand, a.step)?.title ?? a.errand,
    waiting,
    status: waiting ? x.waiting : x.left(left),
    short: waiting ? x.waiting : x.short(left),
  };
}

export const absentHeroes = (state: GameState, playerId: number): AbsentHero[] =>
  state.absences.filter((a) => a.owner === playerId).map((a) => absentOf(state, a));

/** What the hero screen draws for `heroId`: a hero on the map, or one away, read-only. */
export function heroScreenView(state: GameState, heroId: number): { game: GameState; hero: Hero; away: AbsentHero | null } | null {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (hero) return { game: state, hero, away: null };
  const absence = state.absences.find((a) => a.hero.id === heroId && a.owner === state.currentPlayer);
  if (!absence) return null;
  // The core reads a hero's army morale only of a hero it finds on the map: the screen reads a view with it there.
  return { game: { ...state, heroes: [...state.heroes, absence.hero] }, hero: absence.hero, away: absentOf(state, absence) };
}

// ---------------------------------------------------------------------------
// What was brought back

function gainText(g: ErrandGain): string {
  const { gain } = t.errands;
  switch (g.kind) {
    case "experience":
      return gain.experience(g.amount);
    case "gold":
      return gain.gold(g.amount);
    case "resource":
      return gain.resource(t.resources[g.resource], g.amount);
    case "creatures":
      return (g.to === "army" ? gain.army : gain.garrison)(creatureName(g.creature), g.count);
    case "artifact":
      return gain.artifact((t.artifacts as Record<string, { name: string }>)[g.artifact]?.name ?? g.artifact);
    case "primary":
      return gain.primary(t.primary[g.skill], g.amount);
    case "hero":
      return gain.hero(defName(g.heroDefId));
  }
}

/** The list of what was really received, gold in one figure; null when nothing was. */
export function gainsText(reward: readonly ErrandGain[]): string | null {
  if (reward.length === 0) return null;
  const gold = reward.reduce((sum, g) => (g.kind === "gold" ? sum + g.amount : sum), 0);
  let told = false;
  const merged = reward.flatMap((g): ErrandGain[] => {
    if (g.kind !== "gold") return [g];
    if (told) return [];
    told = true;
    return [{ kind: "gold", amount: gold }];
  });
  return t.errands.gains(merged.map(gainText));
}

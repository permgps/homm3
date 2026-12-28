// What the screens show about captives: the heroes the player holds, its own heroes held by others and the line of
// a battle's result. Pure views of the state: every price and refusal is the core's answer; the words of a refusal
// are picked here.
import {
  HERO_HIRE_COST,
  captiveRefusal,
  hasTavern,
  landsRefusal,
  ransomPrice,
  type Captive,
  type GameEvent,
  type GameState,
  type Rejection,
  type TownObject,
} from "../../game";
import { t } from "../../i18n";

/** One button about a captive: whether it may be pressed, and why not in words. */
export interface CaptiveAction {
  refusal: Rejection | null;
  reason: string | null;
}

interface CaptiveCard {
  heroId: number;
  defId: string;
  name: string;
  level: number;
  classId: string;
  /** The day of captivity: 1 on the day of the capture. */
  day: number;
  /** The town the hero is kept in. */
  townName: string;
}

/** A hero the player holds. */
export interface HeldCaptive extends CaptiveCard {
  recruit: CaptiveAction & { cost: number };
  ransomAllowed: boolean;
}

/** A hero of the player held by another player. */
export interface LostHero extends CaptiveCard {
  holderId: number;
  holder: string;
  price: number;
  /** The town the ransomed hero comes to, when the ransom is accepted there. */
  ransom: CaptiveAction & { townId: number | null; townName: string | null };
}

const townById = (state: GameState, id: number): TownObject | undefined => {
  const obj = state.objects.find((o) => o.id === id);
  return obj?.kind === "town" ? obj : undefined;
};

/** A player's colour name. */
export const playerName = (state: GameState, playerId: number): string => {
  const player = state.players.find((p) => p.id === playerId);
  return player ? t.playerColors[player.color] : "";
};

function card(state: GameState, c: Captive): CaptiveCard {
  return {
    heroId: c.hero.id,
    defId: c.hero.defId,
    name: c.hero.name,
    level: c.hero.level,
    classId: c.hero.classId,
    day: state.day - c.capturedDay + 1,
    townName: townById(state, c.townId)?.name ?? "",
  };
}

/** The core's refusal in words; `town` is the one the hero would step out in. */
function reasonText(state: GameState, c: Captive, refusal: Rejection | null, town: string): string | null {
  const x = t.captivity.refusal;
  switch (refusal) {
    case null:
      return null;
    case "wrongPhase":
      return t.lands.reasons.gatheringOnly;
    case "tooEarly":
      return x.tooEarly(c.serviceDay - state.day);
    case "placeTaken":
      return x.placeTaken(town);
    case "heroLimit":
      return x.heroLimit;
    case "resources":
      return x.resources;
    case "ransomForbidden":
      return x.ransomForbidden;
    case "rule":
      return x.noTavern;
    default:
      return x.other;
  }
}

export function heldCaptives(state: GameState, playerId: number): HeldCaptive[] {
  return state.captives
    .filter((c) => c.holder === playerId)
    .map((c) => {
      const base = card(state, c);
      const refusal = landsRefusal(state, "recruitCaptive") ?? captiveRefusal(state, playerId, { type: "recruitCaptive", heroId: c.hero.id });
      return { ...base, recruit: { cost: HERO_HIRE_COST, refusal, reason: reasonText(state, c, refusal, base.townName) }, ransomAllowed: c.ransomAllowed };
    });
}

/**
 * The town a ransom without a town of its own would bring the hero to: the first own town by id in which the core
 * accepts it; else the first with a tavern, whose refusal is the reason; else none.
 */
function ransomTown(state: GameState, playerId: number, heroId: number): { town: TownObject | null; refusal: Rejection | null } {
  const towns = state.objects.filter((o): o is TownObject => o.kind === "town" && o.owner === playerId).sort((a, b) => a.id - b.id);
  const ask = (town: TownObject) => landsRefusal(state, "ransomHero") ?? captiveRefusal(state, playerId, { type: "ransomHero", heroId, townId: town.id });
  const open = towns.find((town) => ask(town) === null);
  if (open) return { town: open, refusal: null };
  const tavern = towns.find((town) => hasTavern(state, town.id));
  return tavern ? { town: tavern, refusal: ask(tavern) } : { town: null, refusal: "rule" };
}

/** The player's heroes held by others. `townId`: the town whose tavern asks; absent, the town is chosen. */
export function lostHeroes(state: GameState, playerId: number, townId?: number): LostHero[] {
  return state.captives
    .filter((c) => c.hero.owner === playerId)
    .map((c) => {
      const chosen =
        townId === undefined
          ? ransomTown(state, playerId, c.hero.id)
          : { town: townById(state, townId) ?? null, refusal: landsRefusal(state, "ransomHero") ?? captiveRefusal(state, playerId, { type: "ransomHero", heroId: c.hero.id, townId }) };
      const name = chosen.town?.name ?? "";
      const reason = chosen.town === null ? t.captivity.refusal.noTavernTown : reasonText(state, c, chosen.refusal, name);
      return {
        ...card(state, c),
        holderId: c.holder,
        holder: playerName(state, c.holder),
        price: ransomPrice(state, c),
        ransom: { refusal: chosen.refusal, reason, townId: chosen.town?.id ?? null, townName: chosen.town?.name ?? null },
      };
    });
}

/** What a finished battle's result window adds about the beaten hero. */
export interface BattleNote {
  /** A line added under the result; empty when there is none. */
  line: string;
  /** The human's own hero lives on: the window does not speak of its death. */
  ourHeroLives: boolean;
  /** The human's stacks with a new level and those ready for their next stage, under the result; none when absent. */
  leveled?: string;
  /** The human's hero left the battle itself: how, and the price of a surrender. */
  left?: { how: "retreat" } | { how: "surrender"; cost: number };
}

/**
 * The note of the battle among `events` (the events of the command that finished it) for player `me`: who is held
 * and where, or that the hero got away when the winning player has no town. Null for a battle that beat no hero,
 * or one won by no player.
 */
export function battleNote(state: GameState, events: readonly GameEvent[], me: number): BattleNote | null {
  const result = events.find((e) => e.type === "battleFinished")?.result;
  for (const e of events) {
    // Only the player's own hero leaving: a computer's exit changes nothing in what the window says of a victory.
    if ((e.type === "heroRetreated" || e.type === "heroSurrendered") && result?.owners[e.side] === me) {
      return { line: "", ourHeroLives: true, left: e.type === "heroRetreated" ? { how: "retreat" } : { how: "surrender", cost: e.cost } };
    }
    if (e.type !== "heroDefeated" || e.winnerPlayerId === null || (e.owner !== me && e.winnerPlayerId !== me)) continue;
    const ours = e.owner === me;
    const taken = events.find((x): x is Extract<GameEvent, { type: "heroCaptured" }> => x.type === "heroCaptured" && x.heroId === e.heroId && x.cause === "battle");
    if (!taken) return { line: t.captivity.resultGotAway(e.name), ourHeroLives: ours };
    const town = townById(state, taken.townId)?.name ?? "";
    const line = ours ? t.captivity.resultOurTaken(e.name, town, playerName(state, taken.holder)) : t.captivity.resultWeTook(e.name, town);
    return { line, ourHeroLives: ours };
  }
  return null;
}

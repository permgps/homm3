// The scenes of bonded heroes. A scene before a battle opens at once and the battle waits for it; the scenes of the
// day start wait for the human's turn, behind the captivity messages and the returns; those of a quick battle do not
// interrupt and are told by its result window.
import { create } from "zustand";
import { HEROES, hasLevelChoice, type GameEvent, type GameState } from "../../game";
import { useCaptivityNews } from "../captivity/news";
import { useReturnNews } from "../errands/news";
import { toast } from "../feedback";
import type { UnreadPart } from "../unread";
import { sceneLines, sceneModel, type SceneModel } from "./models";

type SceneEvent = Extract<GameEvent, { type: "bondScene" }>;
type MetEvent = Extract<GameEvent, { type: "bondMet" }>;

export interface TownScene extends SceneModel {
  heroIds: number[];
}

export interface BondNewsState {
  /** The scene of the battle that is about to start, or null. */
  battle: SceneModel | null;
  /** The scenes of the day start not yet read, and whether the human's turn has come to read them. */
  town: TownScene[];
  open: boolean;
}

export const useBondNews = create<BondNewsState>()(() => ({ battle: null, town: [], open: false }));

/** Events the player is told of elsewhere: by the window of the scene or by the result of a quick battle. */
const told = new WeakSet<GameEvent>();
/** The lines of a quick battle's scene, by its battleFinished event. */
const resultLines = new WeakMap<GameEvent, string[]>();
/** The window of a battle's scene, by its event: presented twice, it shows once. */
const shown = new WeakMap<GameEvent, Promise<void>>();
let finishBattleScene: (() => void) | null = null;

export const sceneLinesOf = (e: GameEvent): string[] => resultLines.get(e) ?? [];

/** Whether the command resolves its battle at once: a quick battle, or a quick attack on a region. */
const isQuick = (cmd: { type: string; quick?: boolean }): boolean => cmd.type === "quickBattle" || (cmd.type === "attackRegion" && cmd.quick === true);

/** Sorts the bonds among a command's events (the state is the one after it) for player `me`. */
export function collectBonds(state: GameState, events: readonly GameEvent[], cmd: { type: string; quick?: boolean }, me: number): void {
  const town: TownScene[] = [];
  for (const e of events) {
    if (e.type !== "bondScene") continue;
    if (e.occasion === "battle") {
      const finished = events.find((x) => x.type === "battleFinished");
      if (!isQuick(cmd) || !finished) continue;
      told.add(e);
      resultLines.set(finished, sceneLines(sceneModel(e.bond, "battle", null)));
      continue;
    }
    const met = events.find((x): x is MetEvent => x.type === "bondMet" && x.bond === e.bond);
    if (met) told.add(met);
    // The scene's heroes are on the map at a day start.
    if (!e.heroIds.some((id) => state.heroes.some((h) => h.id === id && h.owner === me))) continue;
    const exp = events.reduce((sum, x) => (x.type === "expGained" && x.heroId === e.heroIds[1] ? x.amount : sum), 0);
    town.push({ ...sceneModel(e.bond, "town", met ? { exp } : null), heroIds: [...e.heroIds] });
  }
  if (town.length === 0) return;
  useBondNews.setState((s) => ({ town: [...s.town, ...town] }));
  // A computer player moves next while a hero of the human waits for its level: the window cannot wait for the turn.
  if (state.session.phase === "playing" && state.currentPlayer !== me && state.heroes.some((h) => h.owner === me && hasLevelChoice(h))) revealBonds();
}

/** Opens the scene before a battle; resolves when it is closed. */
export function showBattleScene(e: SceneEvent): Promise<void> {
  if (told.has(e)) return Promise.resolve();
  let promise = shown.get(e);
  if (!promise) {
    promise = new Promise<void>((resolve) => {
      finishBattleScene = resolve;
      useBondNews.setState({ battle: sceneModel(e.bond, "battle", null) });
    });
    shown.set(e, promise);
  }
  return promise;
}

/** The message of a meeting whose scene is not shown, for a human owner. */
export function tellMeeting(state: GameState, e: MetEvent): void {
  const owner = state.heroes.find((h) => h.id === e.heroIds[0])?.owner;
  if (told.has(e) || owner === undefined || !state.players[owner]?.isHuman) return;
  const scene = sceneModel(e.bond, "town", { exp: 0 });
  toast(`${scene.rows.map((r) => r.name).join(" · ")}: ${scene.title}`, "hero");
}

/** The human's turn starts: the scenes of the day start may be read. */
export function revealBonds(): void {
  if (useBondNews.getState().town.length > 0) useBondNews.setState({ open: true });
}

/** The scene whose window is on the screen now, or null. */
export function shownScene(): SceneModel | null {
  const { battle, town, open } = useBondNews.getState();
  if (battle) return battle;
  if (!open || useCaptivityNews.getState().open || useReturnNews.getState().open) return null;
  return town[0] ?? null;
}

/** The scene on the screen is read; true when no other scene follows it. */
export function closeBondScene(): boolean {
  if (useBondNews.getState().battle) {
    useBondNews.setState({ battle: null });
    finishBattleScene?.();
    finishBattleScene = null;
  } else useBondNews.setState((s) => ({ town: s.town.slice(1), open: s.town.length > 1 && s.open }));
  return shownScene() === null;
}

/** Whether a scene of the day start is still to be read: the level-up of every hero is offered after the last one. */
export const sceneWaits = (): boolean => useBondNews.getState().town.length > 0;

/** A new or loaded game, or the end of one, forgets everything. */
export function resetBonds(): void {
  useBondNews.setState({ battle: null, town: [], open: false });
  finishBattleScene?.();
  finishBattleScene = null;
}

function isTownScene(data: unknown): data is TownScene {
  const scene = (data ?? {}) as Partial<TownScene>;
  const isRow = (row: Partial<SceneModel["rows"][number]> | null) =>
    typeof row?.defId === "string" && Object.hasOwn(HEROES, row.defId) && typeof row.name === "string" && typeof row.line === "string";
  return (
    typeof scene.title === "string" &&
    (scene.effect === null || typeof scene.effect === "string") &&
    Array.isArray(scene.rows) &&
    scene.rows.every(isRow) &&
    Array.isArray(scene.heroIds) &&
    scene.heroIds.every((id) => typeof id === "number")
  );
}

/** The scenes of the day start not yet read, for a save. The scene before a battle is not among them: no save is made while it stands. */
export const bondsUnread: UnreadPart<Pick<BondNewsState, "town" | "open">> = {
  take: () => {
    const { town, open } = useBondNews.getState();
    return { town, open };
  },
  check: (data): data is Pick<BondNewsState, "town" | "open"> => {
    const { town, open } = (data ?? {}) as Partial<BondNewsState>;
    return typeof open === "boolean" && Array.isArray(town) && town.every(isTownScene);
  },
  put: ({ town, open }) => useBondNews.setState({ town, open }),
};

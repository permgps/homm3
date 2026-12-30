// The game's coordinator. It owns the World, turns player input into core
// commands (dispatch), keeps the renderer in step with the state, and hands
// events to the presenters. It holds no rules and no player-facing text.
// The computer players' turns are played by the AI driver (ai/aiDriver.ts),
// which this controller feeds through the same command path; the session
// controller (session/sessionController.ts) decides what a turn start, a new
// game or a load leads to.
import {
  activeUnit,
  calendar,
  dispatch,
  isBattleEvent,
  FACTIONS,
  footprint,
  getHero,
  hasLevelChoice,
  hasSpellBook,
  heroBonuses,
  isExplored,
  mapObjectDef,
  movementModes,
  nextHeroId,
  planTurns,
  predictNeutralReaction,
  tileAt,
  tileIndex,
  total,
  CELL_MONSTER,
  CELL_VISIT,
  type BattleState,
  type BattleTarget,
  type Command,
  type CommandResult,
  type GameEvent,
  type GameState,
  type Hex,
  type MapObject,
  type MapDensity,
  type MapSize,
  type NeutralReaction,
  type Point,
  PLAYER_COLOR_IDS,
  type ResourceId,
  type ArmyRef,
  type Resources,
  type Side,
  type StrikeType,
  type World,
} from "../game";
import { create } from "zustand";
import { t } from "../i18n";
import { COMPACT_DEFAULT_ZOOM, COMPACT_ZOOM, DESKTOP_ZOOM } from "../render/Camera";
import type { MapRenderer, PathTargetKind } from "../render/MapRenderer";
import { AiDriver, type RunEnd } from "./ai/aiDriver";
import { audio } from "./audio";
import { BattleSession } from "./battle/session";
import { endedSiege } from "./battle/siegeParts";
import { pointLine } from "./battle/statusLine";
import { sameSettings } from "./battle/tacticChosen";
import { armyStackDialog, unitLabel } from "./battle/unitInfo";
import { beforeCommand, collectNews } from "./captivity/news";
import { closeBondScene, collectBonds } from "./bonds/news";
import { battleUI, useBattleUI } from "./battle/battleUI";
import { CURSORS, mapCursor } from "./cursors";
import { collectReturns, resetReturns } from "./errands/news";
import { watchBefore, watchLands } from "./lands/news";
import { battleOrder, phaseReason, turnIncome } from "./lands/shell";
import { closeRegion } from "./lands/ui";
import { townsOf, toastLostTowns } from "./lostTowns";
import type { FpsReport } from "./debug";
import { toggleFullscreen } from "./fullscreen";
import { haptic } from "./haptics";
import { HeroController, useHeroUI } from "./hero/heroController";
import { isCompact, type InputMode, type Layout } from "./layout";
import { MagicController, humanSide, useMagicUI, type SpellAction } from "./magic/magicController";
import { describeTile, heroInfoText, isTownBody, objectAt, objectName, viewerId } from "./describe";
import { closeDialog, setStatus, showDialog, toast } from "./feedback";
import { mapFocus } from "./mapFocus";
import { presentEvents, type PresenterHost } from "./presenters";
import { PACE_FACTOR, storeSettings, type Settings } from "./settings";
import { sessionController } from "./session/sessionController";
import { skipDays } from "./skipDays";
import { useUI, type SettingsPage } from "./store";
import { TownController, useTown } from "./town/townController";
import { bringBackUnread } from "./unread";
import { offerPart, refusalText } from "./partMove";
import { askMerge, unitMark } from "./stackLevels";
import { WalkStop } from "./walkStop";

const STEP_MS = 150;

/**
 * The events of a computer player's command the human is shown: the session's (turn starts, defeats, the
 * townless warning, the end of the game), the day start's, and what becomes of heroes that are held (the handlers
 * tell only what concerns the human's heroes and captives). Everything else a computer's command reports —
 * its pick-ups, visits, captures, encounters, the result of its battles against neutrals — is its own business
 * and is only seen as its effect on the map.
 */
const SHOWN_FROM_AI = new Set<string>(["playerTurnStarted", "playerDefeated", "townlessWarning", "gameOver", "newDay", "newWeek", "packsAppeared", "income", "townGrowth", "tavernRefreshed", "heroCaptured", "heroRansomed", "captiveJoined", "captiveReleased", "captiveEscaped", "captiveReady", "errandsRefreshed", "heroReturned", "bondScene", "bondMet", "huntTargetChanged", "regaliaPartFell"]);

/** The exchange screen: the pair of heroes it shows, or null when closed (view state only). */
export const useExchangeUI = create<{ pair: [number, number] | null }>(() => ({ pair: null }));

/** The battle panel's commands besides spells (an exit is sent after its confirmation). */
export type BattleCommandKind = "wait" | "defend" | "auto" | "endTactics" | "retreat" | "surrender" | "passBanner";

/** Resolves when the options window is closed; at once when it is not open. */
function optionsClosed(): Promise<void> {
  if (!useUI.getState().settingsOpen) return Promise.resolve();
  return new Promise((resolve) => {
    const stop = useUI.subscribe((now) => {
      if (now.settingsOpen) return;
      stop();
      resolve();
    });
  });
}

export class GameController implements PresenterHost {
  world!: World;
  private renderer: MapRenderer | null = null;
  private stopRequested = false;
  /** The computer players' runs that ended in a defect (read by __game.skipDays). */
  runFailures = 0;
  /** A step of the player's hero is being animated; false while its events (a dialog, a battle) are presented. */
  private stepping = false;
  private readonly walkStop = new WalkStop();
  private hover: Point | null = null;
  private cameraListeners = new Set<() => void>();
  private battle: BattleSession | null = null;
  /** Whether the renderer is currently tuned for a phone (null: not tuned yet). */
  private compactView: boolean | null = null;
  /** Hero screens: the level-up dialog and the hero screen. */
  readonly hero = new HeroController(this);
  /** The town screen: the open town, its dialogs and the picked stack. */
  readonly town = new TownController(this);
  /** The spell book, spell targeting and the town list of the town jump. */
  readonly magic = new MagicController(this);
  /** The computer players' runs; it also holds the player's commands while one is in progress. */
  private readonly driver: AiDriver;
  /** Resolvers waiting for the map renderer (a battle to show right after a load). */
  private rendererWaiters: (() => void)[] = [];

  /** Canvas pixel density cap: phones trade sharpness for GPU time. */
  private static readonly MAX_RESOLUTION = { desktop: 2, compact: 1.5 } as const;

  /** The app opens on the main menu: there is no world until a game is started or loaded. */
  constructor() {
    this.applySettings();
    this.driver = new AiDriver({
      getState: () => this.state,
      dispatch: (command, origin) => (origin === "ai" ? this.dispatchAi(command) : this.dispatchNow(command)),
      useWorker: typeof Worker !== "undefined",
      onRunEnd: (end) => this.onRunEnd(end),
    });
    sessionController.attach(this, this.driver);
  }

  get state(): GameState {
    return this.world.state;
  }

  /** Whether a game is loaded (false on the main menu before the first game). */
  get hasGame(): boolean {
    return this.world !== undefined;
  }

  /** The human player, whose eyes the map, the panels and the dialogs show (viewerId). */
  private get viewer(): number {
    return viewerId(this.state);
  }

  /** True while a computer player's run is played (debug helper __game.aiBusy; pure read). */
  get aiBusy(): boolean {
    return useUI.getState().aiTurn !== null;
  }

  /** Map input and the turn's commands are taken only on the human player's own turn, outside a run. */
  private get inputLocked(): boolean {
    return !this.hasGame || this.aiBusy || this.state.currentPlayer !== this.viewer || this.state.session.phase !== "playing";
  }

  // ---------------------------------------------------------------------------
  // Lifecycle

  attach(renderer: MapRenderer): void {
    this.renderer = renderer;
    renderer.setState(this.state);
    renderer.setGridVisible(useUI.getState().settings.showGrid);
    this.compactView = null;
    renderer.setBattleLayout(useUI.getState().layout);
    this.applyLayout();
    this.refreshScene(true);
    this.centerOnSelected(false);
    for (const resolve of this.rendererWaiters.splice(0)) resolve();
  }

  /** Resolves when the map renderer is attached (at once when it is). */
  private rendererReady(): Promise<MapRenderer> {
    if (this.renderer) return Promise.resolve(this.renderer);
    return new Promise((resolve) => this.rendererWaiters.push(() => resolve(this.renderer!)));
  }

  detach(): void {
    this.renderer = null;
    // The step's animation ends with its renderer and never reports back.
    this.stepping = false;
  }

  /**
   * A new game with the default setup (the dev console's __game.newGame(seed?, size?, density?) and the «Новая карта»
   * buttons): map `size`, the human first with the first faction of FACTIONS, two computer players, normal
   * difficulty, the given or a random seed, as much on the map as on the last one; debug commands in dev builds only.
   */
  newGame(seed = Math.floor(Math.random() * 1_000_000), size: MapSize = "M", density: MapDensity = sessionController.density): void {
    const [first, second] = Object.keys(FACTIONS);
    sessionController.startNewGame({
      size,
      density,
      players: [
        { color: PLAYER_COLOR_IDS[0], faction: first, isHuman: true },
        { color: PLAYER_COLOR_IDS[1], faction: second ?? first, isHuman: false },
        { color: PLAYER_COLOR_IDS[2], faction: first, isHuman: false },
      ],
      difficulty: 1,
      seed,
      // The only places the cheats flag is decided (here and the setup screen): debug commands in dev builds only.
      cheats: import.meta.env.DEV,
    });
  }

  /** `S` and «Сохранить» of the system page and of a battle; `L` and «Загрузить»: the saves window in its mode. */
  save = (): void => this.openSaves("save");
  load = (): void => this.openSaves("load");

  /** The saves window (slots, autosave, legacy saves) in save or load mode; see SessionController.openSaves. */
  openSaves(mode: "save" | "load"): void {
    sessionController.openSaves(mode);
  }

  closeSaves(): void {
    sessionController.closeSaves();
  }

  /** «Продолжить» of the main menu: the autosave. */
  continueGame(): void {
    void sessionController.continueGame();
  }

  /** «В главное меню» (after its confirmation): the game is left, unsaved progress is lost. */
  returnToMenu(): void {
    if (this.aiBusy) return;
    useHeroUI.setState({ heroScreenId: null, picked: null });
    useExchangeUI.setState({ pair: null });
    if (useTown.getState().townId !== null) this.town.close();
    useUI.setState({ settingsOpen: false, kingdomOpen: false, drawerOpen: false, dialog: null });
    closeRegion();
    sessionController.returnToMenu();
  }

  /** Makes `world` the game (a new game or a load with what was unread; SessionHost): any run of the previous game is dropped. */
  setWorld(world: World, unread?: unknown): void {
    this.driver.reset();
    this.world = world;
    this.stepping = false;
    this.walkStop.reset();
    // A new or loaded world closes the spell book and any spell targeting.
    this.magic.reset();
    closeRegion();
    bringBackUnread(unread);
    const first = this.state.heroes.find((h) => h.owner === this.viewer);
    useUI.setState({ game: this.uiState(), selectedHeroId: first?.id ?? null, listTap: null, dialog: null, moving: false });
    useExchangeUI.setState({ pair: null });
    if (this.renderer) {
      this.renderer.setState(this.state);
      this.refreshScene(true);
      this.centerOnSelected(false);
    }
    this.bump();
    // Pending level-ups are part of the state: their dialogs come back after a load.
    this.hero.resumePending();
  }

  // ---------------------------------------------------------------------------
  // Commands

  /**
   * Sends a command to the core; on success the UI store is bumped and, by default, the accepted command's
   * events go to the presenters as on the other player-command path (scene sync, then presentEvents without
   * waiting for its dialogs): a route plan or the sleep toggle reports nothing of its own, but the session's
   * check after it may (the townless warning). The paths that play the events themselves pass "byCaller":
   * dispatchNow, dispatchAi, a hero step, a battle start and a battle action.
   */
  private exec(cmd: Command, events: "present" | "byCaller" = "present", ai = false): CommandResult {
    const before = beforeCommand(this.state, this.viewer, cmd, ai);
    const lands = watchBefore(this.state, this.viewer, cmd, ai);
    const result = dispatch(this.world, cmd);
    if (!result.ok) return result;
    collectNews(this.state, result.events, before);
    watchLands(this.state, result.events, lands);
    collectReturns(this.state, result.events, this.viewer);
    collectBonds(this.state, result.events, cmd, this.viewer);
    this.bump();
    if (events === "present" && result.events.length > 0) {
      this.syncScene(result.events);
      void presentEvents(this.presenterHost(), result.events);
    }
    return result;
  }

  /**
   * Runs a command, updates the scene and presents its events (PresenterHost). One that would cost a stack an
   * increase of its level or its readiness is asked about first (askMerge) and not sent when the player declines.
   */
  async run(cmd: Command): Promise<void> {
    const asked = askMerge(this.state, cmd);
    if (asked && !(await asked)) return;
    await this.runResult(cmd);
  }

  /**
   * Like `run` without its question, and returns the outcome so a screen can show the reason of a refusal. While a computer
   * player's run is in progress the command is held and sent after the run's last command (the AI driver's
   * ordering rule); the promise resolves then.
   */
  runResult(cmd: Command): Promise<CommandResult> {
    return this.driver.submit(cmd);
  }

  /** A command of the player sent now: dispatch, scene, events; a run that waited for it may start after. */
  private async dispatchNow(cmd: Command): Promise<CommandResult> {
    const result = this.exec(cmd, "byCaller");
    if (!result.ok) {
      this.refuse();
      // The hero screen has no line for a reason: what the phase of the turn refuses is said by a toast.
      const refused = useHeroUI.getState().heroScreenId === null ? null : phaseReason(this.state, cmd.type);
      if (refused) toast(refused);
      // A stack too heavy for a hero: the part that fits is offered. Without one, and for the last stack of a hero, the
      // town's rows give the reason in a line, the other screens (the exchange over a town too) by a toast.
      else if (!offerPart(this.state, cmd, result) && (result.reason === "authority" || (result.reason === "rule" && cmd.type === "moveStack")) && (useTown.getState().townId === null || useExchangeUI.getState().pair)) toast(refusalText(cmd, result.reason));
      return result;
    }
    this.syncScene(result.events);
    await presentEvents(this.presenterHost(), result.events);
    // What the gathering has done is kept at once: the campaign is a moment of its own.
    if (cmd.type === "beginCampaign") void sessionController.autosave();
    this.driver.poke();
    return result;
  }

  /**
   * A command of a computer player's run, on the real state: a hero step on tiles the human has explored is
   * animated (the camera follows it, at the hero pace of the settings); one outside them is applied at once.
   * Of its events the human is shown only SHOWN_FROM_AI, plus the loss of one of its towns.
   */
  private async dispatchAi(cmd: Command): Promise<CommandResult> {
    const ownTowns = townsOf(this.state, this.viewer);
    const result = this.exec(cmd, "byCaller", true);
    if (!result.ok) return result;
    const renderer = this.renderer;
    for (const e of result.events) {
      if (e.type !== "heroMoved" || !renderer || !(this.seenByViewer(e.from) || this.seenByViewer(e.to))) continue;
      audio.play("step", 0.25);
      await renderer.animateHeroStep(e.heroId, e.from, e.to, STEP_MS / PACE_FACTOR[this.settings.heroPace]);
    }
    this.syncScene(result.events);
    toastLostTowns(this.state, result.events, ownTowns);
    await presentEvents(
      this.presenterHost(),
      result.events.filter((e) => SHOWN_FROM_AI.has(e.type)),
    );
    return result;
  }

  /** Whether the human player has explored the tile (an AI move there is shown). */
  private seenByViewer(tile: Point): boolean {
    const player = this.state.players[this.viewer];
    return !!player && isExplored(this.state.map, player, tile.x, tile.y);
  }

  /**
   * A run ended (after its held commands were flushed). A human battle is played and the session goes on from
   * the state; a defect (refused, idle, error) is shown as an error and no run follows by itself.
   */
  private onRunEnd(end: RunEnd): void {
    if (end.stop === "humanBattle") {
      void sessionController.resumeFromState();
      return;
    }
    if (end.stop === "refused" || end.stop === "idle" || end.stop === "error") {
      this.runFailures += 1;
      audio.play("error", 0.5);
      toast(t.summary.aiFailed);
      if (import.meta.env.DEV) console.error("AI run stopped:", end);
    }
  }

  /**
   * The presenters' host: the controller itself on the human player's turn; while a computer player moves,
   * the same host whose world shows the state from the human player's side (currentPlayer = the human), so
   * every presenter tells the human's view (the battle result, the fall of the last hero).
   */
  private presenterHost(): PresenterHost {
    if (this.state.currentPlayer === this.viewer) return this;
    const viewWorld = () => this.viewWorld();
    return {
      get world() {
        return viewWorld();
      },
      run: (cmd) => this.run(cmd),
      fight: (heroId, target, quick) => this.fight(heroId, target, quick),
      newGame: (seed) => this.newGame(seed),
      showTown: (objectId) => this.showTown(objectId),
      showDwelling: (objectId) => this.showDwelling(objectId),
      showHero: (heroId) => this.showHero(heroId),
      showLevelUp: (heroId) => this.showLevelUp(heroId),
      showExchange: (a, b) => this.showExchange(a, b),
    };
  }

  /** The world as the human player sees it: a read-only view with currentPlayer = the human (uiState). */
  private viewWorld(): World {
    return { ...this.world, state: this.uiState() };
  }

  /**
   * The state the interface reads (useUI.game): the real state on the human player's turn; while a computer
   * player moves, a shallow read-only copy whose currentPlayer is the human, so the panels, the resource bar
   * and the minimap keep showing the human's kingdom. Nothing writes through it.
   */
  private uiState(): GameState {
    const state = this.state;
    const viewer = viewerId(state);
    return viewer === state.currentPlayer ? state : { ...state, currentPlayer: viewer };
  }

  /** Brings the renderer and the selection in line with the state after events. */
  private syncScene(events: GameEvent[]): void {
    const selected = useUI.getState().selectedHeroId;
    if (!this.state.heroes.some((h) => h.id === selected && h.owner === this.viewer)) {
      const next = this.state.heroes.find((h) => h.owner === this.viewer);
      useUI.setState({ selectedHeroId: next?.id ?? null, listTap: null });
      if (next) this.renderer?.centerOnTile(next.x, next.y, true);
    }
    if (events.some((e) => e.type === "fogChanged")) this.renderer?.updateFog(this.state);
    // What the player sees changes with the fog too (visibleObjects).
    if (events.some((e) => e.type === "objectsChanged" || e.type === "fogChanged")) this.renderer?.syncObjects(this.state);
    this.refreshScene();
  }

  // ---------------------------------------------------------------------------
  // Camera (for the minimap)

  subscribeCamera(fn: () => void): () => void {
    this.cameraListeners.add(fn);
    return () => this.cameraListeners.delete(fn);
  }

  notifyCamera(): void {
    for (const fn of this.cameraListeners) fn();
  }

  viewRect() {
    return this.renderer?.viewRect() ?? null;
  }

  centerOnTile(x: number, y: number): void {
    this.renderer?.centerOnTile(x, y);
  }

  // ---------------------------------------------------------------------------
  // Screen layout and input mode

  /** Called by the UI when the viewport or the pointer type changes. */
  setViewport(layout: Layout, inputMode: InputMode): void {
    const ui = useUI.getState();
    if (ui.layout === layout && ui.inputMode === inputMode) return;
    useUI.setState({ layout, inputMode, ...(isCompact(layout) ? {} : { drawerOpen: false }) });
    this.renderer?.setBattleLayout(layout);
    this.applyLayout();
  }

  /** Tunes the renderer for the layout: zoom range, default zoom and pixel density. */
  private applyLayout(): void {
    const renderer = this.renderer;
    if (!renderer) return;
    const compact = isCompact(useUI.getState().layout);
    if (compact === this.compactView) return;
    this.compactView = compact;
    const limits = compact ? COMPACT_ZOOM : DESKTOP_ZOOM;
    renderer.setMaxResolution(compact ? GameController.MAX_RESOLUTION.compact : GameController.MAX_RESOLUTION.desktop);
    renderer.setZoomLimits(limits.min, limits.max);
    renderer.setZoom(compact ? COMPACT_DEFAULT_ZOOM : 1);
  }

  /** Current layout (read-only, also for the dev console: __game.layout). */
  get layout(): Layout {
    return useUI.getState().layout;
  }

  get inputMode(): InputMode {
    return useUI.getState().inputMode;
  }

  /** Debug cheat (dev builds only): explore the whole map. */
  revealAll(): void {
    void this.run({ type: "cheatRevealMap" });
  }

  /** Debug cheat (dev builds only): add resources to the current player (__game.grant({ gold: 500 })). */
  grant(resources: Partial<Resources>): void {
    void this.run({ type: "cheatGrantResources", resources });
  }

  /** Debug cheat (dev builds only): a hero gains experience, with its level-ups (__game.giveExp(heroId, 3000)). */
  giveExp(heroId: number, amount: number): void {
    void this.run({ type: "cheatGrantExperience", heroId, amount });
  }

  /** Debug cheat (dev builds only): a stack gains experience as after a victory (__game.giveStackExp({ kind: "hero", heroId }, 0, 30)). */
  giveStackExp(ref: ArmyRef, slot: number, amount: number): void {
    void this.run({ type: "cheatGrantStackExperience", ref, slot, amount });
  }

  /** Debug cheat (dev builds only): the player is out of the game (__game.eliminate(playerId)). */
  eliminate(playerId: number): void {
    void this.run({ type: "cheatEliminatePlayer", playerId });
  }

  /** Debug helper (dev builds only): ends `n` turns the ordinary way (skipDays.ts); resolves to the day reached. */
  skipDays(n = 1): Promise<number> {
    return skipDays(this, n);
  }

  /** Whether the AI driver has a run or held commands in hand. */
  get driverBusy(): boolean {
    return this.driver.busy;
  }

  /**
   * Debug helper (dev builds only, pure read): the frame rate over `durationMs` (default 10 s), measured by
   * requestAnimationFrame (__game.fps(3000)). The sampler is loaded on demand, outside the main chunk.
   */
  async fps(durationMs?: number): Promise<FpsReport> {
    const { measureFps } = await import("./debug");
    return measureFps(durationMs);
  }

  /**
   * Debug helper (dev builds only, pure read): what every wandering stack would
   * do if the selected hero came at it now (__game.neutralForecast()).
   */
  neutralForecast(): { monsterId: number; x: number; y: number; reactions: { reaction: NeutralReaction; chance: number }[] }[] {
    const heroId = useUI.getState().selectedHeroId;
    if (heroId === null) return [];
    return this.state.objects
      .filter((o) => o.kind === "monster")
      .map((o) => ({ monsterId: o.id, x: o.x, y: o.y, reactions: predictNeutralReaction(this.state, heroId, o.id) }));
  }

  /** The window of the returns is read: the level-ups and titles that waited are offered at once. */
  closeReturns(): void {
    resetReturns();
    for (const h of this.state.heroes) if (h.owner === this.viewer && hasLevelChoice(h)) void this.showLevelUp(h.id);
  }

  /** A scene of bonded heroes is read: with no other one, the levels that waited behind it are offered. */
  readBondScene(): void {
    if (closeBondScene()) void this.hero.offerWaiting();
  }

  /** Opens the hero screen of a hero (PresenterHost). */
  showHero(heroId: number): boolean {
    return this.hero.showHero(heroId);
  }

  /** Shows the hero's pending level-up dialogs one after another (PresenterHost). */
  showLevelUp(heroId: number): Promise<void> {
    return this.hero.showLevelUp(heroId);
  }

  /** Opens the hire dialog of a map dwelling (PresenterHost). */
  showDwelling(objectId: number): void {
    this.town.openDwelling(objectId);
  }

  /** Opens the exchange screen of two heroes who met (PresenterHost). */
  showExchange(heroAId: number, heroBId: number): void {
    useExchangeUI.setState({ pair: [heroAId, heroBId] });
  }

  /** Closes the exchange screen. */
  closeExchange(): void {
    if (useExchangeUI.getState().pair === null) return;
    useExchangeUI.setState({ pair: null });
    audio.play("close", 0.5);
  }

  /** The hero's terrain-penalty reduction (Pathfinding), passed to route search and step costs. */
  private pathfinding(heroId: number): number {
    return total(heroBonuses(this.state, heroId), "terrainPenaltyReduction");
  }

  /** The hero's route plan with its Pathfinding and its movement modes (flight, water walking). */
  private planOf(heroId: number, path: Point[]) {
    const hero = getHero(this.state, heroId);
    return planTurns(this.state.map, hero, path, this.pathfinding(heroId), [], movementModes(this.state, heroId), this.world.occ);
  }

  // ---------------------------------------------------------------------------
  // Settings and windows

  get settings(): Settings {
    return useUI.getState().settings;
  }

  updateSettings(patch: Partial<Settings>): void {
    const settings = { ...this.settings, ...patch };
    // What is in force already says nothing; only a tactic pressed again does, a battle then begins it anew (tacticChosen.ts).
    if (!("battleTactic" in patch && Object.keys(patch).length === 1) && sameSettings(settings, this.settings)) return;
    useUI.setState({ settings });
    storeSettings(settings);
    this.applySettings();
  }

  /** Pushes the current settings to audio and the renderer. */
  private applySettings(): void {
    const s = this.settings;
    audio.setVolumes(s.musicVolume / 100, s.sfxVolume / 100);
    audio.setMuted(s.muted);
    this.renderer?.setGridVisible(s.showGrid);
  }

  openSettings(page: SettingsPage = "system"): void {
    if (useUI.getState().settingsOpen) return;
    audio.startMusic();
    useUI.setState({ settingsOpen: true, settingsPage: page });
    audio.play("open", 0.5);
  }

  closeSettings(): void {
    if (!useUI.getState().settingsOpen) return;
    useUI.setState({ settingsOpen: false });
    audio.play("close", 0.5);
  }

  openKingdom(): void {
    if (useUI.getState().kingdomOpen) return;
    useUI.setState({ kingdomOpen: true });
    audio.play("open", 0.5);
  }

  closeKingdom(): void {
    if (!useUI.getState().kingdomOpen) return;
    useUI.setState({ kingdomOpen: false });
    audio.play("close", 0.5);
  }

  /** Phone layouts: the slide-over adventure panel. */
  openDrawer(): void {
    if (useUI.getState().drawerOpen) return;
    useUI.setState({ drawerOpen: true });
    audio.play("open", 0.4);
  }

  closeDrawer(): void {
    if (!useUI.getState().drawerOpen) return;
    useUI.setState({ drawerOpen: false });
    audio.play("close", 0.4);
  }

  toggleDrawer(): void {
    if (useUI.getState().drawerOpen) this.closeDrawer();
    else this.openDrawer();
  }

  /** Fullscreen on/off; a phone held sideways also stays in landscape while in fullscreen. */
  toggleFullscreen(): void {
    void toggleFullscreen(useUI.getState().layout === "compact-landscape");
    audio.play("click", 0.4);
  }

  toggleGrid(): void {
    this.updateSettings({ showGrid: !this.settings.showGrid });
  }

  closeDialog(button?: { action?: () => void }): void {
    closeDialog(button);
  }

  // ---------------------------------------------------------------------------
  // Selection

  selectedHero() {
    const id = useUI.getState().selectedHeroId;
    return this.state.heroes.find((h) => h.id === id) ?? null;
  }

  /** Selects a hero and centres the map on it; false (nothing happens) while a hero is walking. */
  selectHero(id: number, center = true): boolean {
    if (useUI.getState().moving) return false;
    // Any selection forgets the first tap in the lists; the hero list's own tap sets it again right after.
    useUI.setState({ selectedHeroId: id, listTap: null });
    const hero = getHero(this.state, id);
    if (center) this.renderer?.centerOnTile(hero.x, hero.y, true);
    this.refreshScene();
    audio.play("click", 0.5);
    return true;
  }

  nextHero(): void {
    const id = nextHeroId(this.state, useUI.getState().selectedHeroId);
    if (id !== null) this.selectHero(id);
    else if (!this.state.heroes.some((h) => h.owner === this.viewer)) this.centerOnSelected();
  }

  /** Shows the selected hero; without a hero on the map the best place there is (mapFocus.ts). */
  centerOnSelected(smooth = true): void {
    // The map leaves a town tapped in the list: its next tap centres again.
    useUI.setState({ listTap: null });
    const at = mapFocus(this.state, this.viewer, useUI.getState().selectedHeroId);
    if (at) this.renderer?.centerOnTile(at.x, at.y, smooth);
  }

  /** Puts the selected hero to sleep or wakes it; sleeping heroes are skipped by "next hero". */
  toggleSleep(): void {
    const hero = this.selectedHero();
    if (!hero || useUI.getState().moving || this.inputLocked) return;
    if (!this.exec({ type: "setAsleep", heroId: hero.id, asleep: !hero.asleep }).ok) return;
    toast(hero.asleep ? t.map.heroResting(hero.name) : t.map.heroAwake(hero.name), "sleep");
  }

  // ---------------------------------------------------------------------------
  // Map input

  onTileClick(x: number, y: number): void {
    audio.startMusic();
    if (useUI.getState().dialog) return;
    // The opponent's turn: the map takes no orders until the turn is the human's again.
    if (this.inputLocked) return;
    // A map spell waits for its tile: the tap goes to the magic controller.
    if (useMagicUI.getState().targeting?.kind === "map") {
      void this.magic.onMapTileTap(x, y);
      return;
    }
    // No orders while a hero walks; the press that stops it comes through pressDuringWalk.
    if (useUI.getState().moving) return;
    const player = this.state.players[this.state.currentPlayer];
    if (!isExplored(this.state.map, player, x, y)) {
      this.refuse();
      return;
    }

    const i = tileIndex(this.state.map, x, y);
    const heroId = this.world.occ.heroAt[i];
    // The selected hero's own tile shows its card. With a hero selected, another own hero is a meeting target:
    // the first tap plans the route, the second walks it (docs/controls.md); an own hero no route reaches is
    // selected instead. An enemy hero's tile is a route target like a stack's.
    if (heroId !== -1 && getHero(this.state, heroId).owner === this.state.currentPlayer) {
      const selected = this.selectedHero();
      if (selected?.id === heroId) {
        this.showHeroInfo(heroId);
        return;
      }
      const last = selected?.path[selected.path.length - 1];
      if (selected && last && last.x === x && last.y === y) {
        void this.moveSelected();
        return;
      }
      if (selected && this.exec({ type: "planRoute", heroId: selected.id, target: { x, y } }).ok) {
        this.refreshPath();
        audio.play("click", 0.4);
        return;
      }
      this.selectHero(heroId, false);
      return;
    }

    const obj = objectAt(this.world, i);
    if (obj && isTownBody(obj, { x, y })) {
      this.showTown(obj.id);
      return;
    }

    const hero = this.selectedHero();
    if (!hero) return;

    const last = hero.path[hero.path.length - 1];
    if (last && last.x === x && last.y === y) {
      void this.moveSelected();
      return;
    }

    if (!this.exec({ type: "planRoute", heroId: hero.id, target: { x, y } }).ok) {
      this.refuse();
      setStatus(t.map.noWay);
      return;
    }
    this.refreshPath();
    audio.play("click", 0.4);
  }

  onTileInfo(x: number, y: number): void {
    const player = this.state.players[this.viewer];
    if (!isExplored(this.state.map, player, x, y)) return;
    const i = tileIndex(this.state.map, x, y);
    if (this.world.occ.heroAt[i] !== -1) {
      this.showHeroInfo(this.world.occ.heroAt[i]);
      return;
    }
    const obj = objectAt(this.world, i);
    showDialog({
      title: obj ? objectName(this.world, obj) : t.terrain[tileAt(this.state.map, x, y).terrain],
      text: describeTile(this.world, x, y, undefined, useUI.getState().selectedHeroId),
      buttons: [{ label: t.common.close, primary: true }],
    });
  }

  /** A long-press on the map or battlefield was recognised. */
  onLongPress(): void {
    haptic("tick");
  }

  /** A refused player action: error sound and a short buzz. */
  private refuse(): void {
    audio.play("error", 0.4);
    haptic("error");
  }

  onTileHover(tile: Point | null): void {
    this.hover = tile;
    if (!tile) {
      if (!useMagicUI.getState().targeting) setStatus("");
      this.renderer?.setCursor(CURSORS.default);
      return;
    }
    // While a map spell waits for its tile the status line keeps its hint.
    if (useMagicUI.getState().targeting) {
      this.renderer?.setCursor(CURSORS.default);
      return;
    }
    setStatus(describeTile(this.world, tile.x, tile.y, useUI.getState().selectedHeroId));
    const hero = this.inputLocked ? null : this.selectedHero();
    this.renderer?.setCursor(mapCursor(this.world, this.viewer, hero, tile, hero ? this.pathfinding(hero.id) : 0));
  }

  // ---------------------------------------------------------------------------
  // Movement

  /**
   * Every press in the window comes here first (src/ui/useWalkStop.ts), at time `t` in ms. While the player's
   * hero walks, the press stops it after the step under way and keeps the rest of the route; true means the
   * press must do nothing else.
   */
  pressDuringWalk(t: number): boolean {
    if (this.stepping) this.stopRequested = true;
    return this.walkStop.press(this.stepping, t);
  }

  async moveSelected(): Promise<void> {
    const hero = this.selectedHero();
    if (!hero || hero.path.length === 0 || useUI.getState().moving || this.inputLocked) return;
    // A meeting with an own hero on the next tile needs no movement points (docs/mechanics/hero-meeting.md).
    const next = hero.path[0];
    const meeting = hero.path.length === 1 && this.state.heroes.some((h) => h.id !== hero.id && h.owner === hero.owner && h.x === next.x && h.y === next.y);
    if (!meeting && this.planOf(hero.id, hero.path)[0].turn > 0) {
      this.refuse();
      toast(t.map.noMpToday);
      return;
    }
    this.stopRequested = false;
    useUI.setState({ moving: true });

    // The core clears the route whenever the hero must stop.
    while (!this.stopRequested && hero.path.length > 0) {
      const r = this.exec({ type: "moveStep", heroId: hero.id }, "byCaller");
      if (!r.ok) {
        if (r.reason === "rule" && this.freesHeroAt(hero.path[0])) {
          this.refuse();
          toast(t.visit.prisonFull, "hero");
        }
        break;
      }
      const moved = r.events.find((e) => e.type === "heroMoved");
      if (moved) {
        audio.play("step", 0.35);
        this.refreshPath();
        this.stepping = true;
        try {
          await this.renderer?.animateHeroStep(hero.id, moved.from, moved.to, STEP_MS / PACE_FACTOR[this.settings.heroPace]);
        } finally {
          this.stepping = false;
        }
      }
      this.syncScene(r.events);
      await presentEvents(this, r.events);
      // The hero ended its step at a dwelling of its own player (just flagged, which the presenter already opened, or flagged
      // before): the hire dialog opens (docs/mechanics/creature-dwellings.md#what-we-adopt).
      if (hero.path.length === 0 && hero.owner === this.state.currentPlayer) this.openOwnDwellingAt(hero);
    }

    useUI.setState({ moving: false });
    this.refreshScene();
    if (this.hover) this.onTileHover(this.hover);
  }

  /** Opens the hire dialog when the hero stands at a dwelling of its own player (and none is open yet). */
  private openOwnDwellingAt(hero: { x: number; y: number; owner: number }): void {
    if (useTown.getState().dwellingId !== null) return;
    const obj = objectAt(this.world, tileIndex(this.state.map, hero.x, hero.y));
    if (obj?.kind === "dwelling" && obj.owner === hero.owner) this.town.openDwelling(obj.id);
  }

  /** Whether the object on the tile frees a hero (the step onto it is refused at the hero limit). Reads data only. */
  private freesHeroAt(tile: Point | undefined): boolean {
    if (!tile) return false;
    const obj = objectAt(this.world, tileIndex(this.state.map, tile.x, tile.y));
    return obj?.kind === "visitable" && (mapObjectDef(obj.type)?.effects.some((e) => e.kind === "freeHero") ?? false);
  }

  // ---------------------------------------------------------------------------
  // Turn

  requestEndTurn(): void {
    if (useUI.getState().moving || useUI.getState().dialog || this.inputLocked) return;
    const idle = this.state.heroes.filter((h) => h.owner === this.state.currentPlayer && !h.asleep && h.mp === h.maxMp);
    // In the regions mode nobody walks: a hero that has not moved is no reason to ask.
    if (idle.length > 0 && !this.state.lands) {
      showDialog({
        title: t.turn.endTitle,
        text: t.turn.idleHeroes(idle.map((h) => h.name)),
        icon: "end-turn",
        buttons: [{ label: t.turn.end, primary: true, action: () => this.doEndTurn() }, { label: t.common.cancel }],
      });
      return;
    }
    this.doEndTurn();
  }

  private doEndTurn(): void {
    audio.play("page");
    void this.run({ type: "endTurn" });
  }

  // ---------------------------------------------------------------------------
  // Battle (PresenterHost)

  async fight(heroId: number, target: BattleTarget, quick: boolean): Promise<void> {
    const renderer = this.renderer;
    audio.play("battle");
    if (quick || !renderer) {
      await this.run(battleOrder(this.state, heroId, target, true, this.settings.battleTactic));
      return;
    }
    // A siege can end inside the command (its round-1 volley kills every attacker): the state before it lets the
    // battle screen still show that volley (endedSiege).
    const prior = target.kind === "town" ? structuredClone(this.state) : null;
    const start = this.exec(battleOrder(this.state, heroId, target, false), "byCaller");
    if (!start.ok) {
      this.refuse();
      return;
    }
    const { world } = this;
    // Two bonded heroes speak before their battle opens (app/bonds/news.ts); the panels do not tell its end meanwhile.
    const scenes = start.events.filter((e) => e.type === "bondScene");
    if (prior && scenes.length > 0 && !this.state.battle) useUI.setState({ game: prior });
    await presentEvents(this.presenterHost(), scenes);
    if (this.world !== world) return;
    this.bump();
    // The battle screen opens with the command's own opening events: a tactics phase, or a siege's round-1 tower volley.
    // A player-led siege ended by that volley: the volley on the battle screen, then the result.
    const ended = prior && !this.state.battle ? endedSiege(prior, heroId, target, start.events) : null;
    if (this.state.battle || ended) return this.playBattle(start.events, ended ?? undefined);
    // A battle with no human side was fought out inside the command: only its result is shown.
    this.syncScene(start.events);
    await presentEvents(this.presenterHost(), start.events);
  }

  /**
   * Plays the battle in progress on the battle screen (SessionHost): the human side by input, a computer side
   * by chooseAction; then its result and the events after it (level-ups) are presented, and the choices of levels
   * that waited for the end of the battle are asked for (HeroController.pending). Used for the player's
   * own attacks, for a computer player's attack on the human (after its run stopped) and after a load. `opening`:
   * the events of the startBattle command that opened it (played first); without them, the battle's own opening.
   * `ended`: a battle that command already finished (endedSiege): its opening is played, then its result.
   */
  async playBattle(opening?: GameEvent[], ended?: BattleState): Promise<void> {
    const renderer = await this.rendererReady();
    const battle = ended ?? this.state.battle;
    if (!battle) return;
    // A computer player's siege of the human's town: its loss is toasted after the result, as on the walk-in path.
    const ownTowns = townsOf(this.state, this.viewer);

    let session: BattleSession | null = null;
    // While a battle spell waits for its target, taps and left clicks go to the magic controller (first previews, second casts).
    // A hero strip reports a pseudo hex (x < 0): it always goes to the session (the hero card).
    const spellTargeting = (hit?: { hex: Hex }) => useMagicUI.getState().targeting?.kind === "battle" && !(hit && hit.hex.x < 0);
    const scene = renderer.enterBattle(battle, {
      onHover: (hit) => {
        if (!spellTargeting()) return session?.onHover(hit);
        pointLine(hit?.hex ?? null);
        session?.rest(hit);
      },
      onClick: (hit, button) => (spellTargeting(hit) && button === 0 ? this.magic.onBattleHexTap(hit.hex) : session?.onClick(hit, button)),
      onTap: (hit) => (spellTargeting(hit) ? this.magic.onBattleHexTap(hit.hex) : session?.onTap(hit)),
      onLongPress: (hit) => session?.onLongPress(hit),
      markOf: unitMark,
    });
    session = new BattleSession(battle, scene, {
      act: (action) => {
        const r = this.exec({ type: "battleAction", action }, "byCaller");
        return r.ok ? r.events : null;
      },
      setCursor: (cursor) => renderer.setCursor(cursor),
      changed: (battleLog, battleAuto) => {
        useUI.setState({ battleLog, battleAuto });
        this.bump();
      },
      pace: () => PACE_FACTOR[this.settings.battlePace],
      tactic: () => this.settings.battleTactic,
    });
    this.battle = session;
    useUI.setState({ battle, battleLog: [], battleAuto: false, battleLoading: true, status: "", drawerOpen: false });
    this.hero.stepBack();
    this.bump();
    // The scene loads the battlefield and the creatures' atlases when it is built: the first turn waits for them
    // behind «Готовим поле боя…», however long it takes, so no place is empty. A file that fails has its stand-in.
    const missing = new Set<string>();
    scene.onStandIn = (unit) => missing.add(unitLabel(unit));
    await scene.ready;
    if (missing.size > 0) toast(t.battle.figuresMissing([...missing].join(", ")));
    scene.onStandIn = (unit) => toast(t.battle.figuresMissing(unitLabel(unit)));
    useUI.setState({ battleLoading: false });

    const played = await session.run(opening);
    // A finished battle plays no turn: its result and what follows are the command's own adventure events.
    const events = ended ? (opening ?? []).filter((e) => !isBattleEvent(e)) : played;
    this.magic.reset();
    // Options opened while the last blow was shown stand over the battle: the result comes when they are closed.
    await optionsClosed();

    // The result dialog is shown over the battlefield; the rest after returning to the map.
    const split = events.findIndex((e) => e.type === "battleFinished") + 1;
    await presentEvents(this.presenterHost(), events.slice(0, split));
    renderer.exitBattle();
    renderer.setCursor(CURSORS.default);
    this.battle = null;
    useUI.setState({ battle: null, battleLog: [], battleAuto: false, battleLogOpen: false });
    this.syncScene(events);
    toastLostTowns(this.state, events, ownTowns);
    await presentEvents(this.presenterHost(), events.slice(split));
    await this.hero.offerWaiting();
    this.driver.poke();
  }

  /**
   * A battle command of the player: wait, defend, auto, the end of tactics, a confirmed exit, or a spell action of
   * the magic controller (false when it is not the player's turn or the core
   * refuses it). Any command but a cast leaves spell targeting first.
   */
  battleCommand(kind: BattleCommandKind): void;
  battleCommand(action: SpellAction): boolean;
  battleCommand(kind: BattleCommandKind | SpellAction): boolean | void {
    if (typeof kind === "object") return this.battle?.submit(kind) ?? false;
    if (useMagicUI.getState().targeting || useMagicUI.getState().book) this.magic.reset();
    // A command picked in the «…» sheet closes it.
    battleUI.setSheet(false);
    this.battle?.command(kind);
  }

  /** A button of «Чем бить»: a spell or the banner being aimed gives way; «Колдовать» opens the book with the spells of the creature. */
  battlePickType(type: StrikeType): void {
    const battle = this.state.battle;
    if (!battle || !this.battle?.playerTurn || this.battle.auto) return;
    if (useMagicUI.getState().targeting) this.magic.reset();
    if (this.battle.chooseType(type)) this.magic.openCreatureBook(activeUnit(battle).id);
  }

  /** The keys 1–3: the button of «Чем бить» in this place. */
  battleTypeKey(place: number): void {
    const options = useBattleUI.getState().aim?.options ?? [];
    if (options.length > 1 && options[place - 1]) this.battlePickType(options[place - 1].type);
  }

  /** «Ударить» and «Отмена» of a strike aimed by a finger. */
  battleAim(kind: "confirm" | "cancel"): void {
    this.battle?.aimCommand(kind);
  }

  /** `Esc` in a battle: takes back the aimed strike, then the chosen type; false when there is neither. */
  battleStepBack(): boolean {
    return this.battle?.stepBack() ?? false;
  }

  /** A battle card, an exit confirmation or the «…» sheet is open (the battle hotkeys wait for its own buttons). */
  battleModalOpen(): boolean {
    return battleUI.modalOpen();
  }

  /** «Бежать» / «Сдаться»: asks for the confirmation first (the dialog's button sends the exit). */
  battleAskExit(kind: "retreat" | "surrender"): void {
    if (!this.battle?.playerTurn) return;
    if (useMagicUI.getState().targeting || useMagicUI.getState().book) this.magic.reset();
    audio.play("open", 0.5);
    battleUI.ask(kind);
  }

  /** The confirmation dialog's answer: sends the exit, or stays in the fight. */
  battleConfirmExit(confirmed: boolean): void {
    const kind = useBattleUI.getState().confirm;
    battleUI.closeConfirm();
    if (confirmed && kind) this.battleCommand(kind);
    else audio.play("close", 0.4);
  }

  /** The saves window opens over the battle (SessionHost): a spell, a strike or a stack being chosen is put down. */
  putDownAim(): void {
    this.magic.reset();
    battleUI.setSheet(false);
    this.battle?.putDown();
  }

  /** «Колдовать» (and its hotkey C): opens the spell book of the player's hero when a cast is possible now. */
  battleOpenBook(): void {
    const battle = this.state.battle;
    if (!battle || !this.battle?.playerTurn || battle.phase !== "fight" || this.battle.auto) return;
    const side = humanSide(this.state, battle);
    const hero = this.state.heroes.find((h) => h.id === battle.sides[side].heroId);
    if (!hero || !hasSpellBook(hero) || battle.sides[side].castThisRound) {
      this.refuse();
      return;
    }
    this.magic.openBook(hero.id, "battle", battle.sides[side].castThisRound);
  }

  /** Battle spell targeting highlights (MagicControllerHost). */
  showBattleSpell(preview: { valid: Hex[]; hex: Hex | null; affected: number[] } | null): void {
    this.battle?.showSpell(preview);
  }

  /** Closes the hero screen (MagicControllerHost: a map spell is aimed on the map). */
  closeHeroScreen(): void {
    this.hero.closeHero();
  }

  /** Map spell targeting: the previewed tile (MagicControllerHost). */
  showMapSpell(tile: Point | null, ok: boolean): void {
    this.renderer?.showSpellTarget(tile, ok);
  }

  /** Stack card of a battle unit (tap on the unit line or the turn queue, long-press or right click on the field). */
  showBattleUnit(unitId: number): void {
    const unit = this.state.battle?.units.find((u) => u.id === unitId);
    if (!unit) return;
    audio.play("open", 0.4);
    battleUI.openUnit(unitId);
  }

  /** Hero card of a battle side (a tap on the hero figure, the hero row, the «…» sheet). */
  showBattleHero(side: Side): void {
    // The battle on the screen: the state holds it no more while its last blow is shown.
    const battle = useUI.getState().battle;
    if (!battle || !this.state.heroes.some((h) => h.id === battle.sides[side].heroId)) return;
    audio.play("open", 0.4);
    battleUI.openHero(side);
  }

  closeBattleCard(): void {
    battleUI.closeCard();
    audio.play("close", 0.4);
  }

  /** How far down the screen a hex of the battlefield stands now, 0 to 1 (null: no battle on the screen). */
  battleHexDepth(hex: Hex): number | null {
    return this.renderer?.battleHexDepth(hex) ?? null;
  }

  /** The «…» sheet of the compact battle layouts. */
  setBattleSheet(open: boolean): void {
    if (useBattleUI.getState().sheet === open) return;
    battleUI.setSheet(open);
    audio.play(open ? "open" : "close", 0.4);
  }

  /** Phone layouts: the full battle log as a sheet. */
  setBattleLogOpen(open: boolean): void {
    if (useUI.getState().battleLogOpen === open) return;
    if (open) battleUI.setSheet(false);
    useUI.setState({ battleLogOpen: open });
    audio.play(open ? "open" : "close", 0.4);
  }

  dismissRotateHint(): void {
    useUI.setState({ rotateHintDismissed: true });
  }

  get battlePlayerTurn(): boolean {
    return this.battle?.playerTurn ?? false;
  }

  // ---------------------------------------------------------------------------
  // Info windows

  private showHeroInfo(heroId: number): void {
    const hero = getHero(this.state, heroId);
    showDialog({
      title: hero.name,
      text: heroInfoText(this.world, this.viewer, heroId),
      icon: "hero",
      ranks: hero.ranks,
      buttons: [{ label: t.common.close, primary: true }],
    });
  }

  /** Info card of one stack of a hero's army (tap or click on an army slot). */
  showArmyStack(heroId: number, slot: number): void {
    const stack = getHero(this.state, heroId).army[slot];
    if (!stack) return;
    showDialog(armyStackDialog(stack));
    audio.play("open", 0.4);
  }

  /** An attack of the card of a region: by hand on the battle screen, or `quick`. */
  attackRegion(heroId: number, regionId: number, quick: boolean): void {
    closeRegion();
    void this.fight(heroId, { kind: "town", id: regionId }, quick);
  }

  /** Opens the screen of one of the current player's towns (PresenterHost); another player's town opens nothing. */
  showTown(objectId: number): void {
    this.town.open(objectId);
  }

  // ---------------------------------------------------------------------------
  // Scene and store

  /** Redraws heroes and the planned path of the selected hero. */
  private refreshScene(full = false): void {
    if (!this.renderer) return;
    if (full) {
      this.renderer.syncObjects(this.state);
      this.renderer.updateFog(this.state);
    }
    this.renderer.syncHeroes(this.state, useUI.getState().selectedHeroId);
    this.refreshPath();
  }

  private refreshPath(): void {
    const hero = this.selectedHero();
    if (!this.renderer) return;
    if (!hero || hero.path.length === 0) {
      this.renderer.showPath(null);
      return;
    }
    const last = hero.path[hero.path.length - 1];
    const cell = this.world.occ.cell[tileIndex(this.state.map, last.x, last.y)];
    const kind: PathTargetKind = cell === CELL_MONSTER ? "attack" : cell === CELL_VISIT ? "visit" : "move";
    this.renderer.showPath(this.planOf(hero.id, hero.path), kind);
  }

  private bump(): void {
    useUI.setState((s) => ({ version: s.version + 1, game: this.uiState() }));
  }

  /** The turn came back to the human player (SessionHost): its hero is selected and the map shows it. */
  focusHumanTurn(): void {
    const own = this.state.heroes.filter((h) => h.owner === this.viewer);
    useUI.setState((s) => ({ selectedHeroId: (own.find((h) => h.id === s.selectedHeroId) ?? own[0])?.id ?? null }));
    this.bump();
    this.refreshScene();
    this.centerOnSelected();
  }

  // ---------------------------------------------------------------------------
  // Read-only helpers for the UI

  /** Of a day; in the regions mode of a turn. */
  income() {
    return turnIncome(this.state, this.viewer);
  }

  /** Tap on a resource (touch has no tooltips): stock and daily income as a toast. */
  showResourceInfo(resource: ResourceId): void {
    const amount = this.state.players[this.viewer].resources[resource];
    toast((this.state.lands ? t.lands.resourceInfo : t.ui.resourceInfo)(t.resources[resource], amount.toLocaleString(t.ui.locale), this.income()[resource]), resource);
  }

  /** Phones show the date shortened in the resource strip; a tap on it shows the full date. */
  showDateInfo(): void {
    if (this.state.lands) return toast(t.lands.turn(this.state.lands.turn));
    const c = calendar(this.state.day);
    toast(t.ui.date(c.month, c.week, c.dayOfWeek));
  }

  objectName(obj: MapObject): string {
    return objectName(this.world, obj);
  }

  /** Town tiles for the minimap. */
  townTiles(obj: MapObject): Point[] {
    const fp = footprint(obj);
    return [...fp.blocked, ...(fp.visit ? [fp.visit] : [])];
  }
}

export const controller = new GameController();

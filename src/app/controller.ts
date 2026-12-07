// The game's coordinator. It owns the World, turns player input into core
// commands (dispatch), keeps the renderer in step with the state, and hands
// events to the presenters. It holds no rules and no player-facing text.
import {
  createWorld,
  dailyIncome,
  dispatch,
  FACTIONS,
  findPath,
  footprint,
  generateGame,
  getHero,
  hasSpellBook,
  heroBonuses,
  isExplored,
  mapObjectDef,
  movementModes,
  nextHeroId,
  planTurns,
  predictNeutralReaction,
  SaveFormatError,
  tileAt,
  tileIndex,
  total,
  CELL_MONSTER,
  CELL_VISIT,
  type BattleTarget,
  type Command,
  type CommandResult,
  type GameEvent,
  type GameState,
  type Hex,
  type MapObject,
  type MapSize,
  type NeutralReaction,
  type Point,
  PLAYER_COLOR_IDS,
  type ResourceId,
  type Resources,
  type Side,
  type World,
} from "../game";
import { create } from "zustand";
import { t } from "../i18n";
import { COMPACT_DEFAULT_ZOOM, COMPACT_ZOOM, DESKTOP_ZOOM } from "../render/Camera";
import type { MapRenderer, PathTargetKind } from "../render/MapRenderer";
import { audio } from "./audio";
import { BattleSession } from "./battle/session";
import { armyStackDialog } from "./battle/unitInfo";
import { battleUI, useBattleUI } from "./battle/battleUI";
import { CURSORS } from "./cursors";
import { toggleFullscreen } from "./fullscreen";
import { haptic } from "./haptics";
import { HeroController } from "./hero/heroController";
import { isCompact, type InputMode, type Layout } from "./layout";
import { MagicController, humanSide, useMagicUI, type SpellAction } from "./magic/magicController";
import { describeTile, heroInfoText, isTownBody, objectAt, objectName } from "./describe";
import { closeDialog, setStatus, showDialog, toast } from "./feedback";
import { presentEvents, type PresenterHost } from "./presenters";
import { QUICKSAVE, localSaves, type SaveStore } from "./saves";
import { PACE_FACTOR, storeSettings, type Settings } from "./settings";
import { useUI, type SettingsPage } from "./store";
import { TownController, useTown } from "./town/townController";

const STEP_MS = 150;

/** The exchange screen: the pair of heroes it shows, or null when closed (view state only, PD-17). */
export const useExchangeUI = create<{ pair: [number, number] | null }>(() => ({ pair: null }));

/** The battle panel's commands besides spells (an exit is sent after its confirmation). */
export type BattleCommandKind = "wait" | "defend" | "auto" | "endTactics" | "retreat" | "surrender";

export class GameController implements PresenterHost {
  world!: World;
  private renderer: MapRenderer | null = null;
  private stopRequested = false;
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

  /** Canvas pixel density cap: phones trade sharpness for GPU time. */
  private static readonly MAX_RESOLUTION = { desktop: 2, compact: 1.5 } as const;

  constructor(private readonly saves: SaveStore = localSaves) {
    this.applySettings();
    this.newGame();
  }

  get state(): GameState {
    return this.world.state;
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
    const hero = this.selectedHero();
    if (hero) renderer.centerOnTile(hero.x, hero.y);
  }

  detach(): void {
    this.renderer = null;
  }

  /**
   * A new game on a map of `size` (the dev console's optional second argument): the human plays the first
   * faction of FACTIONS against a computer player of the second, normal difficulty. Stage 8 replaces this by
   * the new-game setup.
   */
  newGame(seed = Date.now() % 1_000_000, size: MapSize = "M"): void {
    const [first, second] = Object.keys(FACTIONS);
    const players = [
      { color: PLAYER_COLOR_IDS[0], faction: first, isHuman: true },
      { color: PLAYER_COLOR_IDS[1], faction: second ?? first, isHuman: false },
    ];
    // The only place the cheats flag is decided: debug commands in dev builds only.
    this.setWorld(createWorld(generateGame({ seed, size, players, difficulty: 1, cheats: import.meta.env.DEV })));
  }

  save(): void {
    if (this.state.battle) return;
    this.saves.save(QUICKSAVE, this.state);
    toast(t.saves.saved, "map");
    audio.play("page");
  }

  hasSave(): boolean {
    return this.saves.has(QUICKSAVE);
  }

  load(): void {
    if (this.state.battle) return;
    let state: GameState | null;
    try {
      state = this.saves.load(QUICKSAVE);
    } catch (e) {
      if (!(e instanceof SaveFormatError)) throw e;
      audio.play("error", 0.4);
      toast(e.reason === "version" ? t.saves.incompatible : t.saves.broken);
      return;
    }
    if (!state) return;
    this.setWorld(createWorld(state));
    toast(t.saves.loaded, "map");
  }

  private setWorld(world: World): void {
    this.world = world;
    // A new or loaded world closes the spell book and any spell targeting.
    this.magic.reset();
    const first = this.state.heroes.find((h) => h.owner === this.state.currentPlayer);
    useUI.setState({ game: this.state, selectedHeroId: first?.id ?? null, dialog: null, moving: false });
    useExchangeUI.setState({ pair: null });
    if (this.renderer) {
      this.renderer.setState(this.state);
      this.refreshScene(true);
      if (first) this.renderer.centerOnTile(first.x, first.y);
    }
    this.bump();
    // Pending level-ups are part of the state: their dialogs come back after a load.
    this.hero.resumePending();
  }

  // ---------------------------------------------------------------------------
  // Commands

  /** Sends a command to the core; on success the UI store is bumped. */
  private exec(cmd: Command): CommandResult {
    const result = dispatch(this.world, cmd);
    if (result.ok) this.bump();
    return result;
  }

  /** Runs a command, updates the scene and presents its events (PresenterHost). */
  async run(cmd: Command): Promise<void> {
    await this.runResult(cmd);
  }

  /** Like `run`, and returns the outcome so a screen can show the reason of a refusal. */
  async runResult(cmd: Command): Promise<CommandResult> {
    const result = this.exec(cmd);
    if (!result.ok) {
      this.refuse();
      return result;
    }
    this.syncScene(result.events);
    await presentEvents(this, result.events);
    return result;
  }

  /** Brings the renderer and the selection in line with the state after events. */
  private syncScene(events: GameEvent[]): void {
    const selected = useUI.getState().selectedHeroId;
    if (!this.state.heroes.some((h) => h.id === selected)) {
      const next = this.state.heroes.find((h) => h.owner === this.state.currentPlayer);
      useUI.setState({ selectedHeroId: next?.id ?? null });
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

  /** Opens the hero screen of a hero (PresenterHost). */
  showHero(heroId: number): void {
    this.hero.showHero(heroId);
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

  selectHero(id: number, center = true): void {
    if (useUI.getState().moving) return;
    useUI.setState({ selectedHeroId: id });
    const hero = getHero(this.state, id);
    if (center) this.renderer?.centerOnTile(hero.x, hero.y, true);
    this.refreshScene();
    audio.play("click", 0.5);
  }

  nextHero(): void {
    const id = nextHeroId(this.state, useUI.getState().selectedHeroId);
    if (id !== null) this.selectHero(id);
  }

  centerOnSelected(): void {
    const hero = this.selectedHero();
    if (hero) this.renderer?.centerOnTile(hero.x, hero.y, true);
  }

  /** Puts the selected hero to sleep or wakes it; sleeping heroes are skipped by "next hero". */
  toggleSleep(): void {
    const hero = this.selectedHero();
    if (!hero || useUI.getState().moving) return;
    if (!this.exec({ type: "setAsleep", heroId: hero.id, asleep: !hero.asleep }).ok) return;
    toast(hero.asleep ? t.map.heroResting(hero.name) : t.map.heroAwake(hero.name), "sleep");
  }

  // ---------------------------------------------------------------------------
  // Map input

  onTileClick(x: number, y: number): void {
    audio.startMusic();
    if (useUI.getState().dialog) return;
    // A map spell waits for its tile: the tap goes to the magic controller.
    if (useMagicUI.getState().targeting?.kind === "map") {
      void this.magic.onMapTileTap(x, y);
      return;
    }
    if (useUI.getState().moving) {
      this.stopRequested = true;
      return;
    }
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
    const player = this.state.players[this.state.currentPlayer];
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
    this.renderer?.setCursor(this.cursorFor(tile));
  }

  private cursorFor(tile: Point): string {
    const { state, occ } = this.world;
    const hero = this.selectedHero();
    const player = state.players[state.currentPlayer];
    if (!hero || !isExplored(state.map, player, tile.x, tile.y)) return CURSORS.default;
    const i = tileIndex(state.map, tile.x, tile.y);
    if (occ.heroAt[i] !== -1) return CURSORS.visit;
    if (isTownBody(objectAt(this.world, i), tile)) return CURSORS.visit;
    if (!findPath(state.map, occ, hero, tile, this.pathfinding(hero.id), [], movementModes(state, hero.id))) return CURSORS.default;
    if (occ.cell[i] === CELL_MONSTER || occ.guard[i] !== -1) return CURSORS.attack;
    if (occ.cell[i] === CELL_VISIT) return CURSORS.visit;
    return CURSORS.move;
  }

  // ---------------------------------------------------------------------------
  // Movement

  async moveSelected(): Promise<void> {
    const hero = this.selectedHero();
    if (!hero || hero.path.length === 0 || useUI.getState().moving) return;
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
      const r = this.exec({ type: "moveStep", heroId: hero.id });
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
        await this.renderer?.animateHeroStep(hero.id, moved.from, moved.to, STEP_MS / PACE_FACTOR[this.settings.heroPace]);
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
    if (useUI.getState().moving || useUI.getState().dialog) return;
    const idle = this.state.heroes.filter((h) => h.owner === this.state.currentPlayer && !h.asleep && h.mp === h.maxMp);
    if (idle.length > 0) {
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
      await this.run({ type: "quickBattle", heroId, target });
      return;
    }
    const start = this.exec({ type: "startBattle", heroId, target });
    if (!start.ok) {
      this.refuse();
      return;
    }
    const battle = this.state.battle;
    // A battle with no human side was fought out inside the command: only its result is shown.
    if (!battle) {
      this.syncScene(start.events);
      await presentEvents(this, start.events);
      return;
    }

    let session: BattleSession | null = null;
    // While a battle spell waits for its target, taps and left clicks go to the magic controller (first previews, second casts).
    // A hero strip reports a pseudo hex (x < 0): it always goes to the session (the hero card).
    const spellTargeting = (hit?: { hex: Hex }) => useMagicUI.getState().targeting?.kind === "battle" && !(hit && hit.hex.x < 0);
    const scene = renderer.enterBattle(battle, {
      onHover: (hit) => (spellTargeting() ? undefined : session?.onHover(hit)),
      onClick: (hit, button) => (spellTargeting(hit) && button === 0 ? this.magic.onBattleHexTap(hit.hex) : session?.onClick(hit, button)),
      onTap: (hit) => (spellTargeting(hit) ? this.magic.onBattleHexTap(hit.hex) : session?.onTap(hit)),
      onLongPress: (hit) => session?.onLongPress(hit),
    });
    session = new BattleSession(battle, scene, {
      act: (action) => {
        const r = this.exec({ type: "battleAction", action });
        return r.ok ? r.events : null;
      },
      setCursor: (cursor) => renderer.setCursor(cursor),
      changed: (battleLog, battleAuto) => {
        useUI.setState({ battleLog, battleAuto });
        this.bump();
      },
      pace: () => PACE_FACTOR[this.settings.battlePace],
    });
    this.battle = session;
    useUI.setState({ battle, battleLog: [], battleAuto: false, status: "", drawerOpen: false });
    this.bump();

    const events = await session.run();
    this.magic.reset();

    // The result dialog is shown over the battlefield; the rest after returning to the map.
    const split = events.findIndex((e) => e.type === "battleFinished") + 1;
    await presentEvents(this, events.slice(0, split));
    renderer.exitBattle();
    renderer.setCursor(CURSORS.default);
    this.battle = null;
    useUI.setState({ battle: null, battleLog: [], battleAuto: false, battleLogOpen: false });
    this.syncScene(events);
    await presentEvents(this, events.slice(split));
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
    const battle = this.state.battle;
    if (!battle || battle.sides[side].heroId === null) return;
    audio.play("open", 0.4);
    battleUI.openHero(side);
  }

  closeBattleCard(): void {
    battleUI.closeCard();
    audio.play("close", 0.4);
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
      text: heroInfoText(this.world, this.state.currentPlayer, heroId),
      icon: "hero",
      buttons: [{ label: t.common.close, primary: true }],
    });
  }

  /** Info card of one stack of a hero's army (tap or click on an army slot). */
  showArmyStack(heroId: number, slot: number): void {
    const stack = getHero(this.state, heroId).army[slot];
    if (!stack) return;
    showDialog(armyStackDialog(stack.creature, stack.count));
    audio.play("open", 0.4);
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
    useUI.setState((s) => ({ version: s.version + 1, game: this.state }));
  }

  // ---------------------------------------------------------------------------
  // Read-only helpers for the UI

  income() {
    return dailyIncome(this.state, this.state.currentPlayer);
  }

  /** Tap on a resource (touch has no tooltips): stock and daily income as a toast. */
  showResourceInfo(resource: ResourceId): void {
    const amount = this.state.players[this.state.currentPlayer].resources[resource];
    toast(t.ui.resourceInfo(t.resources[resource], amount.toLocaleString(t.ui.locale), this.income()[resource]), resource);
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

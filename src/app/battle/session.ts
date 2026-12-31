// Runs one tactical battle: alternates AI and player turns, turns pointer
// input into battle actions, sends them as commands and plays the resulting
// events on the scene. It never changes the battle state itself.
import {
  CATAPULT_SHOTS,
  TOWER_HP,
  actingSide,
  activeUnit,
  catapultHitChance,
  chooseTurn,
  healPreview,
  isBattleEvent,
  isLegal,
  occupiedHexes,
  openingEvents,
  ownerSide,
  reachable,
  reliefAt,
  sideController,
  sideSkillLevel,
  siegeTargetKind,
  siegeTargetStanding,
  tacticsSide,
  unitAt,
  type BattleAction,
  type BattleState,
  type BattleTactic,
  type BattleUnit,
  type GameEvent,
  type GameState,
  type GuardWatch,
  type Hex,
  type MovePath,
  type Side,
  type StrikeType,
  type WallSegmentId,
} from "../../game";
import { t } from "../../i18n";
import type { BattleScene, HoverKind, StrikeCues } from "../../render/BattleScene";
import type { AimView } from "../../render/battle/battleAim";
import type { BattleHit } from "../../render/MapRenderer";
import { audio } from "../audio";
import { CURSORS } from "../cursors";
import { BATTLE_HANDLERS, type BattlePlaybackHost } from "../presenters/battle";
import { useUI, type BattleLogLine } from "../store";
import { haptic } from "../haptics";
import { bannerOutline, bannerTargets } from "./banner";
import { battleUI, useBattleUI } from "./battleUI";
import { fireInfo, withFire } from "./fire";
import type { StrikeForecast } from "./forecast";
import { machineTargets, partName, siegePartAt, siegePoints } from "./siegeParts";
import { sayBattle } from "./statusLine";
import { tacticChosen } from "./tacticChosen";
import { StrikeAim, type AimShown } from "./strikeAim";
import { TapConfirm, type TapKind } from "./touch";
import { strikeRefusal, unitLabel } from "./unitInfo";
import { TurnMarks, moveAim } from "./zoneView";

export interface BattleHooks {
  /** Sends the action as a battle command; null if the core refused it. */
  act(action: BattleAction): GameEvent[] | null;
  setCursor(cursor: string): void;
  /** Battle state or log changed: refresh the React panel. */
  changed(log: BattleLogLine[], auto: boolean): void;
  /** Animation speed multiplier from the settings (read every turn). */
  pace(): number;
  /** How the player wants his stacks moved in auto-battle (read before every decision). */
  tactic(): BattleTactic;
}

interface Plan {
  action: BattleAction | null;
  status: string;
  cursor: string;
  kind: HoverKind;
  /** The forecast of the strike or shot aimed. */
  strike?: StrikeForecast;
  /** The ghost, the arrow and the markers of the strike aimed. */
  view?: AimView;
  /** The way of the move aimed, or to the place of the strike. */
  way?: MovePath;
  /** What the two-tap rule compares beyond the hex (the healed stack, the wall part, the placed stack). */
  tap?: { kind: TapKind; key?: string };
  /** Tactics phase: a tap picks this own stack to place. */
  pick?: number;
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** The live game state (the controller's world state) that battle rules read. */
const game = (): GameState => useUI.getState().game!;

/** The side the player commands: a human side of the battle (side 0 when none or both are). */
export function playerSide(state: GameState, b: BattleState): Side {
  return sideController(state, b, 0) === "human" ? 0 : sideController(state, b, 1) === "human" ? 1 : 0;
}

export class BattleSession implements BattlePlaybackHost {
  auto = false;
  readonly log: BattleLogLine[] = [];
  /**
   * The battle as the handlers and the scene see it while an action is shown: the state the action has left, with every
   * stack that was there before it or came in it. The end of a battle takes summoned stacks and copies off the list of
   * the state at once, though the events of the last action still name them.
   */
  private shown: BattleState;
  /** The names of the two heroes: a beaten hero leaves the state with the last action, before the log tells of it. */
  private heroNames: (string | null)[];
  private pending: ((a: BattleAction) => void) | null = null;
  private lastHit: BattleHit | null = null;
  /** Touch: the previewed tap waiting for its confirming second tap. */
  private taps = new TapConfirm();
  /** The zones, the way and the reach of an enemy on the field. */
  private marks: TurnMarks;
  /** What the acting stack strikes with, whom and from where. */
  private strikes: StrikeAim;
  /** What each side of the player in auto-battle remembers between its decisions; empty since the tactic was chosen or auto-battle switched on. */
  private watches: Partial<Record<Side, GuardWatch | null>> = {};

  constructor(
    readonly b: BattleState,
    private scene: BattleScene,
    private hooks: BattleHooks,
  ) {
    this.shown = b;
    this.marks = new TurnMarks(b, scene, game, playerSide(game(), b));
    this.strikes = new StrikeAim(b, game, () => this.pending && this.dropAim());
    const heroes = b.sides.map((side) => game().heroes.find((h) => h.id === side.heroId));
    this.heroNames = heroes.map((hero) => hero?.name ?? null);
    scene.setHeroes(heroes.map((hero) => {
      const owner = game().players.find((p) => p.id === hero?.owner);
      return hero ? { sprite: hero.sprite, name: hero.name, color: owner?.color ?? null } : null;
    }));
  }

  /**
   * Resolves when the battle is over, with the events that followed it on the
   * adventure map. Each turn belongs to a side — the active unit's, or in the
   * tactics phase the tactics side's; a human side (sideController) waits for
   * the player, an AI side's action comes from chooseAction and is sent as a
   * battle command like the player's. `opening`: the events of the startBattle command that opened the battle
   * (its tactics phase, or a siege's round-1 tower volley fired before a defender's first turn); without them
   * (a loaded battle), the battle's own opening events.
   */
  async run(opening?: GameEvent[]): Promise<GameEvent[]> {
    const after: GameEvent[] = [];
    const stop = useUI.subscribe((now, was) => {
      if (tacticChosen(now.settings, was.settings)) this.watches = {};
    });
    battleUI.reset();
    battleUI.setField((hex) => this.scene.hexSpot(hex), {
      now: () => this.scene.fieldPlace(),
      clamp: (place, free, loose) => this.scene.clampField(place, free, loose),
      focus: (place, free) => this.scene.focusField(place, free),
      moves: () => this.scene.fieldMoves,
    });
    const first = opening ?? openingEvents(this.b);
    // The round line comes first (a round-1 volley is part of that round), unless the opening reports the round's start.
    if (this.b.phase === "fight" && !first.some((e) => e.type === "roundStarted")) this.write(t.battle.round(this.b.round), true);
    // The volley of the opening was shot before the field was drawn: whom it has killed stands until its arrow comes.
    for (const e of first)
      if (e.type === "unitDied") await this.scene.rise(e.unitId, first.reduce((n, x) => n + (x.type === "towerShot" && x.targetId === e.unitId ? x.killed : 0), 0));
    await this.play(first);
    while (this.b.winner === null) {
      const tactics = this.b.phase === "tactics";
      const side: Side = tactics ? (tacticsSide(this.b) ?? 0) : activeUnit(this.b).side;
      const ofPlayer = sideController(game(), this.b, side) === "human";
      const playerTurn = ofPlayer && !this.auto;
      this.scene.speed = (this.auto ? 2.5 : 1) * this.hooks.pace();
      if (tactics) {
        this.scene.clearTurn();
        if (playerTurn) this.showTactics();
      } else {
        const unit = activeUnit(this.b);
        const reach = [...reachable(game(), this.b, unit).keys()].map((i) => ({ x: i % this.b.width, y: Math.floor(i / this.b.width) }));
        this.scene.showTurn(unit.id, reach, playerTurn);
        if (playerTurn) this.scene.markTargets(machineTargets(game(), this.b, unit));
        this.marks.turn(playerTurn ? unit : null, reach);
      }
      this.taps.clear();
      this.notify();

      let action: BattleAction;
      if (playerTurn) {
        const chosen = new Promise<BattleAction>((resolve) => (this.pending = resolve));
        this.strikes.begin(tactics ? null : activeUnit(this.b));
        this.aim(null, null);
        // The outline is new: what the pointer rests on is said again, with its zone, without a move.
        if (this.lastHit && useBattleUI.getState().pointer) this.onHover(this.lastHit);
        this.marks.warn();
        action = await chosen;
        this.pending = null;
        battleUI.setPassing(false);
      } else {
        await delay((this.auto ? 60 : 350) / this.hooks.pace());
        action = ofPlayer ? this.autoAction(side) : chooseTurn(game(), this.b).action;
      }
      this.strikes.end(action);
      this.aim(null, null);
      this.marks.end();
      this.scene.markTargets([]);
      this.taps.clear();
      sayBattle("", null);
      this.hooks.setCursor(CURSORS.default);
      if (action.type === "tacticsMove") battleUI.pickTactics(null);
      // A cast may shake the walls (the quake): no event names the parts it hit, so the log compares the points.
      const walls = action.type === "cast" ? siegePoints(this.b) : null;
      // The very list of the state: the rules add to it what comes in the action, and put another in its place at the end.
      const stacks = this.b.units;
      const events = this.hooks.act(action);
      if (!events) {
        audio.play("error", 0.3);
        haptic("error");
        continue;
      }
      await this.play(events, stacks);
      if (walls) this.logWallsHit(walls);
      // The battle command that ends the fight also applies its result to the map.
      if (this.b.winner !== null) after.push(...events.filter((e) => !isBattleEvent(e)));
    }
    stop();
    this.marks.close();
    this.strikes.close();
    this.scene.clearTurn();
    battleUI.reset();
    this.notify();
    return after;
  }

  /** The decision of auto-battle for a side of the player, by the tactic of the settings. */
  private autoAction(side: Side): BattleAction {
    const turn = chooseTurn(game(), this.b, this.hooks.tactic(), this.watches[side]);
    this.watches[side] = turn.watch;
    return turn.action;
  }

  /** Tactics phase of the player: the strip of allowed columns and the picked stack. */
  private showTactics(): void {
    const side = tacticsSide(this.b);
    if (side === null) return;
    this.scene.showTactics(side, this.b.sides[side].tacticsColumns, useBattleUI.getState().tacticsUnit);
  }

  // ---------------------------------------------------------------------------
  // Input

  onHover(hit: BattleHit | null): void {
    if (!hit && !this.strikes.leave()) return;
    this.lastHit = hit;
    battleUI.setPointer(hit?.hex ?? null);
    if (!hit) {
      this.aim(null, null);
      sayBattle("", null);
      this.hooks.setCursor(CURSORS.default);
      return;
    }
    const plan = this.pointed(hit) ?? this.plan(hit);
    this.aim(this.scene.heroSide(hit.hex) === null ? hit.hex : null, plan);
    sayBattle(this.marks.warning(hit.hex) ?? plan.status, hit.hex);
    this.hooks.setCursor(plan.cursor);
  }

  /** The pointer moves while a spell is aimed: nothing is shown, but the next click must know where it rests. */
  rest(hit: BattleHit | null): void {
    this.lastHit = hit;
  }

  /** What the mouse aims at on a hex with an enemy; null: no strike is aimed there. */
  private pointed(hit: BattleHit): Plan | null {
    const free = this.pending !== null && !useBattleUI.getState().passing && this.scene.heroSide(hit.hex) === null;
    if (!free) this.strikes.leave();
    const shown = free ? this.strikes.point(hit) : null;
    return shown && this.strikePlan(shown);
  }

  private strikePlan(shown: AimShown): Plan {
    return { ...shown, action: null, kind: !shown.view || shown.view.line?.open === false ? "info" : shown.view.ghost ? "attack" : "shoot" };
  }

  onClick(hit: BattleHit, button: number): void {
    this.marks.dropThreat();
    const heroSide = this.scene.heroSide(hit.hex);
    if (heroSide !== null) {
      if (this.b.sides[heroSide].heroId !== null) battleUI.openHero(heroSide);
      return;
    }
    const unit = unitAt(this.b, hit.hex.x, hit.hex.y);
    if (button === 2) {
      if (unit) battleUI.openUnit(unit.id);
      else if (reliefAt(this.b, hit.hex) !== null || fireInfo(this.b, hit.hex)) battleUI.openRelief({ x: hit.hex.x, y: hit.hex.y });
      return;
    }
    if (button !== 0 || !this.pending) return;
    // The click does what was shown last, though the pointer has moved a little since.
    if (!this.lastHit) this.onHover(hit);
    const strike = this.strikes.confirm();
    if (strike) return this.pending(strike);
    if (this.strikes.byLine && !useBattleUI.getState().passing) {
      // A closed line, or an aim a window has taken away under a resting mouse: shown (again), nothing is done.
      this.onHover(hit);
      return this.refuse();
    }
    // A window has taken the aim away under a resting mouse: the click shows it again, the next one strikes.
    if (this.strikes.foeOn(hit.hex)) this.onHover(hit);
    const plan = this.plan(this.lastHit ?? hit);
    if (plan.pick !== undefined) return this.pick(plan.pick);
    if (plan.action) this.pending(plan.action);
    else this.refuse();
  }

  /**
   * Finger tap: the first tap previews (the aim of a strike with its forecast, a way,
   * a heal, a hit chance), a second tap on the same target performs the action.
   * A tap on a hero opens its card; in the tactics phase a tap on an own stack picks it.
   */
  onTap(hit: BattleHit): void {
    this.marks.dropThreat();
    const heroSide = this.scene.heroSide(hit.hex);
    if (heroSide !== null) {
      if (this.b.sides[heroSide].heroId !== null) battleUI.openHero(heroSide);
      return;
    }
    if (this.touchedAim(hit)) return;
    const plan = this.plan(hit, true);
    // The button has already said what the touch is for, and it takes no turn: one touch hands the banner over.
    if (plan.action?.type === "passBanner" && this.pending) return this.pending(plan.action);
    if (plan.pick !== undefined && this.pending) {
      this.taps.clear();
      this.pick(plan.pick);
      sayBattle(plan.status, hit.hex);
      return;
    }
    const legal = plan.action !== null && this.pending !== null;
    if (this.taps.tap({ hex: hit.hex, legal, kind: plan.tap?.kind, key: plan.tap?.key }) === "act" && plan.action && this.pending) {
      this.pending(plan.action);
      return;
    }
    this.aim(hit.hex, plan);
    sayBattle(plan.status, hit.hex);
    if (this.pending && plan.kind === "none") this.refuse();
  }

  /** A touch while a stack may strike: true when it was about the aim and nothing else is to be done. */
  private touchedAim(hit: BattleHit): boolean {
    if (!this.pending || useBattleUI.getState().passing) return false;
    const done = this.strikes.touch(hit, this.b.phase === "fight" && moveAim(game(), this.b, activeUnit(this.b), hit.hex) !== null);
    if (done.kind === "none") return false;
    if (done.kind === "act") this.pending(done.action);
    else if (done.kind === "cancelled") this.dropAim();
    else {
      this.taps.clear();
      this.aim(hit.hex, this.strikePlan(done.shown));
      sayBattle(done.shown.status, hit.hex);
      if (done.kind === "refused") this.refuse();
    }
    return true;
  }

  /** Nothing is aimed at any more; the chosen type of the strike stays. */
  private dropAim(): void {
    this.strikes.drop();
    this.taps.clear();
    this.aim(null, null);
    sayBattle("", null);
  }

  /**
   * A button of «Чем бить» (null: the default type again). A target already aimed at is aimed at anew when the type can
   * reach it. True: the button is «Колдовать», nothing is aimed at now and the choice of spells may open.
   */
  chooseType(type: StrikeType | null): boolean {
    if (!this.pending) return false;
    if (useBattleUI.getState().passing) this.choosePassing(false);
    const closed = this.strikes.options.find((o) => o.type === type)?.refusal;
    if (type && closed) {
      sayBattle(t.battle.aim.refused(t.battle.strikeTypes.name[type], strikeRefusal(type, closed)), null);
      this.refuse();
      return false;
    }
    if (type === "creatureCast") {
      this.dropAim();
      return true;
    }
    this.taps.clear();
    const shown = this.strikes.chooseType(type);
    audio.play("click", 0.4);
    if (this.lastHit && useBattleUI.getState().pointer) this.onHover(this.lastHit);
    else {
      this.aim(null, shown && this.strikePlan(shown));
      sayBattle(shown?.status ?? "", null);
    }
    return false;
  }

  /** «Ударить» and «Отмена» of a strike aimed by a finger. */
  aimCommand(kind: "confirm" | "cancel"): void {
    if (!this.pending) return;
    if (kind === "cancel") return this.dropAim();
    const action = this.strikes.confirm();
    if (action) this.pending(action);
    else this.refuse();
  }

  /** `Esc` takes back the aim of a finger, then the chosen type; false when there is neither. */
  stepBack(): boolean {
    const step = this.pending && this.strikes.stepBack();
    if (step === "aim") this.dropAim();
    else if (step === "type") this.chooseType(null);
    return !!step;
  }

  /** Shows what is aimed at (null: nothing): the highlighted hex, and for a strike its picture, its forecast and the outlined stacks that help it. */
  private aim(hex: Hex | null, plan: Plan | null): void {
    const strike = plan?.strike ?? null;
    this.scene.setHover(plan?.view ? null : hex, plan?.kind ?? "none");
    this.scene.showAim(plan?.view ?? this.strikes.idle());
    if (!plan?.view) this.scene.releaseField();
    this.scene.markHelpers(strike?.helpers ?? [], strike?.targetId ?? null);
    this.marks.way(plan?.way ?? null);
    this.showOutline(hex);
    battleUI.setForecast(strike);
  }

  /** Outlines where the player's banner reaches, while a stack of theirs is to act, is picked to be placed, is asked for or stands on `hex`. */
  private showOutline(hex: Hex | null): void {
    const { passing, tacticsUnit } = useBattleUI.getState();
    const selected = this.pending !== null && (this.b.phase === "fight" || passing || tacticsUnit !== null);
    const side = playerSide(game(), this.b);
    const hexes = bannerOutline(this.b, side, selected, hex ? unitAt(this.b, hex.x, hex.y) : undefined);
    this.scene.showBanner(hexes);
    battleUI.setOutline({ battle: this.b, side, hexes });
  }

  /** Finger long-press: the stack card (the right click of the mouse), or the hero card. */
  onLongPress(hit: BattleHit): void {
    this.onClick(hit, 2);
  }

  /** Tactics phase: the own stack to place next. */
  private pick(unitId: number): void {
    battleUI.pickTactics(unitId);
    this.showTactics();
    this.showOutline(null);
    audio.play("click", 0.4);
  }

  /**
   * A spell action of the player's turn (the magic controller's cast): sent
   * when the core accepts it now; false when it is not the player's turn or
   * the core refuses it.
   */
  submit(action: Extract<BattleAction, { type: "cast" | "creatureCast" | "reviveAlly" }>): boolean {
    if (!this.pending || !isLegal(game(), this.b, action)) return false;
    this.pending(action);
    return true;
  }

  /** Spell targeting: the valid hexes, the previewed hex and the units a cast would reach (null clears). */
  showSpell(preview: { valid: Hex[]; hex: Hex | null; affected: number[] } | null): void {
    // A spell is aimed instead of the strike: the next touch on that target previews it anew.
    if (preview && useBattleUI.getState().forecast) {
      this.strikes.drop();
      this.aim(null, null);
      this.taps.clear();
    }
    this.scene.setSpellPreview(preview);
    if (!preview && useBattleUI.getState().spell.length > 0) this.scene.releaseField();
    const reached = this.b.units.filter((u) => preview?.affected.includes(u.id)).flatMap((u) => occupiedHexes(u));
    battleUI.setSpell(preview?.hex ? [preview.hex, ...reached] : []);
  }

  /** A panel button: wait, defend, the auto toggle, the handing over of the banner («Передать знамя»), the end of the tactics phase («Тактика: начать бой»), or a confirmed exit («Бежать», «Сдаться»). */
  command(kind: "wait" | "defend" | "auto" | "endTactics" | "retreat" | "surrender" | "passBanner"): void {
    // The last blow is still shown: nothing is left to order.
    if (this.b.winner !== null) return;
    if (kind === "auto") {
      this.auto = !this.auto;
      this.scene.speed = (this.auto ? 2.5 : 1) * this.hooks.pace();
      this.watches = {};
      if (this.auto && this.pending) this.pending(this.autoAction(actingSide(this.b)));
      this.notify();
      return;
    }
    if (!this.pending) return;
    if (kind === "passBanner") return this.choosePassing(!useBattleUI.getState().passing);
    const action: BattleAction = { type: kind };
    if (isLegal(game(), this.b, action)) this.pending(action);
    else this.refuse();
  }

  /** «Передать знамя»: the stacks that may get it are outlined, and the next one touched does; pressed again, everything is as before. */
  private choosePassing(on: boolean): void {
    const targets = on ? bannerTargets(game(), this.b) : [];
    if (on && targets.length === 0) return this.refuse();
    battleUI.setPassing(on);
    this.strikes.drop();
    this.aim(null, null);
    this.taps.clear();
    // The last blow may still be shown: nobody acts in a battle that is over.
    const machine = this.b.winner === null && this.b.phase === "fight" ? machineTargets(game(), this.b, activeUnit(this.b)) : [];
    this.scene.markTargets(on ? targets.flatMap((u) => occupiedHexes(u)).map((hex) => ({ hex })) : machine);
    sayBattle(on ? (useUI.getState().inputMode === "touch" ? t.battle.banner.choose : t.battle.banner.chooseMouse) : "", null);
  }

  /** What a touch or a click does while the banner is handed over. */
  private bannerPlan(hex: Hex): Plan {
    const none: Plan = { action: null, status: t.battle.banner.notHim, cursor: CURSORS.default, kind: "none" };
    const unit = unitAt(this.b, hex.x, hex.y);
    if (!unit) return { ...none, status: useUI.getState().inputMode === "touch" ? t.battle.banner.choose : t.battle.banner.chooseMouse };
    const action: BattleAction = { type: "passBanner", unitId: unit.id };
    return isLegal(game(), this.b, action) ? { action, status: t.battle.banner.give(unitLabel(unit)), cursor: CURSORS.move, kind: "heal" } : none;
  }

  /** A window opens over the field on the player's move: an aimed strike and the choice of a stack for the banner are put down, nothing is sent. A stack picked to be placed stays picked. */
  putDown(): void {
    this.choosePassing(false);
  }

  private refuse(): void {
    audio.play("error", 0.3);
    haptic("error");
  }

  get playerTurn(): boolean {
    return this.pending !== null;
  }

  /** What a click / tap on `hit` would do; `touch` picks touch wording for hints. */
  private plan(hit: BattleHit, touch = false): Plan {
    const none: Plan = { action: null, status: "", cursor: CURSORS.default, kind: "none" };
    if (this.b.winner !== null) return none;
    const hint = touch ? t.battle.unitHintTouch : t.battle.unitHint;
    const heroSide = this.scene.heroSide(hit.hex);
    if (heroSide !== null) {
      const hero = game().heroes.find((h) => h.id === this.b.sides[heroSide].heroId);
      return hero ? { ...none, kind: "info", status: t.battle.heroHint(hero.name) } : none;
    }
    if (this.pending && useBattleUI.getState().passing) return this.bannerPlan(hit.hex);
    if (this.b.phase === "tactics") return this.tacticsPlan(hit, touch);
    const me = activeUnit(this.b);
    const target = unitAt(this.b, hit.hex.x, hit.hex.y);
    const playerTurn = this.pending !== null;
    if (playerTurn && me.machine === "firstAidTent" && target && ownerSide(target) === ownerSide(me)) return this.healPlan(me, target);
    if (playerTurn && me.machine === "catapult") return this.catapultPlan(me, hit.hex, touch);

    if (target && (target.side === me.side || !playerTurn)) {
      return { ...none, kind: "info", status: hint(unitLabel(target), target.count) };
    }
    if (!playerTurn) return { ...none, status: withFire(this.b, hit.hex, "") };

    // A strike is aimed before this (pointed, touchedAim); a tent or a catapult strikes nobody.
    if (target) return { ...none, kind: "info", status: hint(unitLabel(target), target.count) };

    const move = moveAim(game(), this.b, me, hit.hex);
    if (move) return { action: { type: "move", to: hit.hex }, status: withFire(this.b, hit.hex, move.status), cursor: CURSORS.move, kind: "move", way: move.way, tap: { kind: "move" } };
    return { ...none, status: withFire(this.b, hit.hex, "") };
  }

  /** Tactics phase: pick an own stack, then a free hex of the strip (first tap previews, second places). */
  private tacticsPlan(hit: BattleHit, touch: boolean): Plan {
    const none: Plan = { action: null, status: "", cursor: CURSORS.default, kind: "none" };
    const side = tacticsSide(this.b);
    const unit = unitAt(this.b, hit.hex.x, hit.hex.y);
    const hint = touch ? t.battle.unitHintTouch : t.battle.unitHint;
    const mine = side !== null && this.pending !== null && sideController(game(), this.b, side) === "human";
    if (unit) {
      if (mine && unit.side === side && unit.machine === null) {
        return { ...none, kind: "info", pick: unit.id, status: (touch ? t.battle.tacticsPick : t.battle.tacticsPickMouse)(unitLabel(unit)) };
      }
      return { ...none, kind: "info", status: hint(unitLabel(unit), unit.count) };
    }
    if (!mine) return none;
    const picked = useBattleUI.getState().tacticsUnit;
    const placed = picked === null ? undefined : this.b.units.find((u) => u.id === picked);
    if (!placed) return { ...none, status: t.battle.tacticsSelect };
    const action: BattleAction = { type: "tacticsMove", unitId: placed.id, to: hit.hex };
    if (!isLegal(game(), this.b, action)) return { ...none, status: t.battle.tacticsOutside };
    return { action, status: t.battle.tacticsPlace(unitLabel(placed)), cursor: CURSORS.move, kind: "move", tap: { kind: "tactics", key: String(placed.id) } };
  }

  /** The tent's aim: the exact heal of the next action (healPreview); a stack it would not heal arms nothing. */
  private healPlan(tent: BattleUnit, target: BattleUnit): Plan {
    const n = healPreview(game(), this.b, tent.id, target.id);
    if (n <= 0) return { action: null, status: t.battle.tentHealthy(unitLabel(target)), cursor: CURSORS.default, kind: "info" };
    return {
      action: { type: "heal", targetId: target.id },
      status: t.battle.tentPreview(unitLabel(target), n),
      cursor: CURSORS.move,
      kind: "heal",
      tap: { kind: "heal", key: String(target.id) },
    };
  }

  /** The catapult's aim: the part on the hex, its strength, the hit chance (catapultHitChance) and the shots of this turn. */
  private catapultPlan(catapult: BattleUnit, hex: Hex, touch: boolean): Plan {
    const none: Plan = { action: null, status: t.battle.catapultNoTarget, cursor: CURSORS.default, kind: "none" };
    const siege = this.b.siege;
    const segment = siegePartAt(this.b, hex);
    if (!siege || segment === null || siegeTargetKind(siege, segment) === null || !siegeTargetStanding(siege, segment as WallSegmentId)) {
      const unit = unitAt(this.b, hex.x, hex.y);
      return unit ? { ...none, kind: "info", status: (touch ? t.battle.unitHintTouch : t.battle.unitHint)(unitLabel(unit), unit.count) } : none;
    }
    const action: BattleAction = { type: "catapultShot", segment };
    if (!isLegal(game(), this.b, action)) return none;
    const side = ownerSide(catapult);
    const part = segment === "gate" ? siege.gate : (siege.walls.find((w) => w.id === segment) ?? { hp: siege.towers.find((x) => x.id === segment)?.hp ?? 0, maxHp: TOWER_HP });
    const percent = Math.round(catapultHitChance(game(), this.b, side, segment) * 100);
    const shots = CATAPULT_SHOTS[sideSkillLevel(game(), this.b, side, "ballistics")];
    return {
      action,
      status: t.battle.catapultAim(partName(segment), part.hp, part.maxHp, percent, shots),
      cursor: CURSORS.shoot,
      kind: "shoot",
      tap: { kind: "catapult", key: segment },
    };
  }

  // ---------------------------------------------------------------------------
  // Playback

  private async play(events: GameEvent[], stacks = this.b.units): Promise<void> {
    this.shown = stacks === this.b.units ? this.b : { ...this.b, units: stacks };
    this.scene.follow(this.shown);
    for (const e of events) {
      if (!isBattleEvent(e)) continue;
      try {
        await BATTLE_HANDLERS[e.type](e as never, this);
      } catch (error) {
        // A fault in the showing of one event does not hold up the battle: its state and its result do not hang on it.
        console.error(error);
      }
    }
    this.scene.sync(this.shown);
    if (events.some((e) => e.type === "turnStarted")) {
      this.marks.newTurn();
      this.strikes.newTurn();
    }
    if (this.lastHit && this.pending) this.onHover(this.lastHit);
  }

  // BattlePlaybackHost: what the battle handlers use.

  get battle(): BattleState {
    return this.shown;
  }

  animateMove(unitId: number, path: Hex[]): Promise<void> {
    return this.scene.animateMove(unitId, path);
  }

  animateStrike(attackerId: number, target: BattleUnit, ranged: boolean, damage: number, killed: number, cues: StrikeCues): Promise<void> {
    return this.scene.animateStrike(attackerId, target, ranged, damage, killed, cues);
  }

  flinch(unitId: number): void {
    void this.scene.flinch(unitId);
  }

  animateDefend(unitId: number): void {
    this.scene.animateDefend(unitId);
  }

  animateSummon(unitId: number): Promise<void> {
    return this.scene.animateSummon(unitId);
  }

  animateBreath(unitId: number, element: string, hexes: number[], cues: StrikeCues): Promise<void> {
    return this.scene.animateBreath(unitId, element, hexes.map((i) => ({ x: i % this.b.width, y: Math.floor(i / this.b.width) })), cues);
  }

  animateDeath(unitId: number): Promise<void> {
    return this.scene.animateDeath(unitId);
  }

  animateRise(unitId: number, count: number): Promise<void> {
    return this.scene.rise(unitId, count);
  }

  animateSpell(spellId: string, targets: Hex[], casterId: number | null, cues: StrikeCues): Promise<void> {
    return this.scene.playSpellEffect(spellId, targets, casterId, cues);
  }

  pulse(unitId: number, color: number, text: string): void {
    this.scene.pulse(unitId, color, text);
  }

  heroName(side: Side): string | null {
    return this.heroNames[side];
  }

  animateCatapult(aim: string, struck: string, hit: boolean): Promise<void> {
    return this.scene.animateCatapult(aim, struck, hit);
  }

  animateTowerShot(tower: string, targetId: number): Promise<void> {
    return this.scene.animateTowerShot(tower, targetId);
  }

  animateBannerPass(side: Side, unitId: number): Promise<void> {
    return this.scene.animateBannerPass(side, unitId);
  }

  animateBannerFall(side: Side, text: string): Promise<void> {
    return this.scene.animateBannerFall(side, text);
  }

  animateHeroLeaves(side: Side): Promise<void> {
    return this.scene.animateHeroLeaves(side);
  }

  /** The log lines of the fortification parts a cast damaged since `before` (and of those it brought down). */
  private logWallsHit(before: Map<string, number>): void {
    const after = siegePoints(this.b);
    const hit = [...before].filter(([id, hp]) => (after.get(id) ?? hp) < hp).map(([id]) => id);
    if (hit.length === 0) return;
    this.write(t.battle.log.wallsShaken(hit.map(partName).join(", ")));
    for (const id of hit) if ((after.get(id) ?? 0) <= 0) this.write(id === "gate" ? t.battle.log.gateDestroyed : t.battle.log.partDestroyed(partName(id)));
  }

  write(text: string, round = false): void {
    this.log.push({ text, round });
    if (this.log.length > 60) this.log.shift();
    this.notify();
  }

  private notify(): void {
    this.hooks.changed([...this.log], this.auto);
  }
}

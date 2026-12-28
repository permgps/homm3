// Runs one tactical battle: alternates AI and player turns, turns pointer
// input into battle actions, sends them as commands and plays the resulting
// events on the scene. It never changes the battle state itself.
import {
  CATAPULT_SHOTS,
  SIEGE_LAYOUTS,
  TOWER_HP,
  activeUnit,
  attackHexes,
  battleSetup,
  canHeal,
  canShoot,
  castRefusal,
  catapultHitChance,
  chooseAction,
  createBattle,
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
  type BattleEvent,
  type BattleState,
  type BattleTarget,
  type BattleUnit,
  type GameEvent,
  type GameState,
  type Hex,
  type MovePath,
  type Side,
  type WallSegmentId,
} from "../../game";
import { t } from "../../i18n";
import type { BattleScene, HoverKind } from "../../render/BattleScene";
import type { BattleHit } from "../../render/MapRenderer";
import { audio } from "../audio";
import { CURSORS } from "../cursors";
import { BATTLE_HANDLERS, type BattlePlaybackHost } from "../presenters/battle";
import { useUI, type BattleLogLine } from "../store";
import { haptic } from "../haptics";
import { bannerOutline, bannerTargets } from "./banner";
import { battleUI, useBattleUI } from "./battleUI";
import { strikeForecast, type StrikeForecast } from "./forecast";
import { sayBattle } from "./statusLine";
import { TapConfirm, type TapKind } from "./touch";
import { unitLabel } from "./unitInfo";
import { TurnMarks, moveAim } from "./zoneView";

export interface BattleHooks {
  /** Sends the action as a battle command; null if the core refused it. */
  act(action: BattleAction): GameEvent[] | null;
  setCursor(cursor: string): void;
  /** Battle state or log changed: refresh the React panel. */
  changed(log: BattleLogLine[], auto: boolean): void;
  /** Animation speed multiplier from the settings (read every turn). */
  pace(): number;
}

interface Plan {
  action: BattleAction | null;
  status: string;
  cursor: string;
  kind: HoverKind;
  from?: Hex | null;
  /** The forecast of the strike or shot aimed. */
  strike?: StrikeForecast;
  /** The way of the move aimed. */
  way?: MovePath;
  /** What the two-tap rule compares beyond the hex (the healed stack, the wall part, the placed stack). */
  tap?: { kind: TapKind; key?: string };
  /** Tactics phase: a tap picks this own stack to place. */
  pick?: number;
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const same = (a: Hex, b: Hex) => a.x === b.x && a.y === b.y;
/** The live game state (the controller's world state) that battle rules read. */
const game = (): GameState => useUI.getState().game!;

/** The side the player commands: a human side of the battle (side 0 when none or both are). */
export function playerSide(state: GameState, b: BattleState): Side {
  return sideController(state, b, 0) === "human" ? 0 : sideController(state, b, 1) === "human" ? 1 : 0;
}

/**
 * A siege that its round-1 tower volley ended inside the startBattle command (no battle is left in the state after
 * it): the battle as that command built it, made again by the core's own `createBattle` on `prior`, a copy of the
 * state taken before the command, so that the battle screen can show the volley before the result. Null when the
 * events hold no volley, no human side led the battle, or the copy's volley is not the command's own.
 */
export function endedSiege(prior: GameState, heroId: number, target: BattleTarget, events: GameEvent[]): BattleState | null {
  if (target.kind !== "town" || !events.some((e) => e.type === "towerShot")) return null;
  const copy = structuredClone(prior);
  const opening: BattleEvent[] = [];
  const b = createBattle(copy, battleSetup(copy, heroId, target), opening);
  if (b.winner === null || (sideController(copy, b, 0) !== "human" && sideController(copy, b, 1) !== "human")) return null;
  const shots = (list: GameEvent[]) => JSON.stringify(list.filter((e) => e.type === "towerShot"));
  return shots(opening) === shots(events) ? b : null;
}

/** A siege target's Russian name. */
const partName = (id: string): string => t.battle.siegeParts[id] ?? id;

/** The fortification's points by part (wall segments, the gate, the towers); empty outside a siege. */
function siegePoints(b: BattleState): Map<string, number> {
  const points = new Map<string, number>();
  const siege = b.siege;
  if (!siege) return points;
  for (const w of siege.walls) points.set(w.id, w.hp);
  points.set("gate", siege.gate.hp);
  for (const tower of siege.towers) points.set(tower.id, tower.hp);
  return points;
}

/** The catapult target standing on hex `h` (a wall segment, the gate, or a tower by its layout hex), or null. */
export function siegePartAt(b: BattleState, h: Hex): string | null {
  const siege = b.siege;
  if (!siege) return null;
  const i = h.y * b.width + h.x;
  const wall = siege.walls.find((w) => w.hexes.includes(i));
  if (wall) return wall.id;
  if (siege.gate.hexes.includes(i)) return "gate";
  const tower = SIEGE_LAYOUTS.standard.towers.find((tw) => tw.hex === i && siege.towers.some((x) => x.id === tw.id));
  return tower ? tower.id : null;
}

/** Every standing catapult target of the siege with the hex it is aimed at. */
function siegeTargets(b: BattleState): { id: string; hex: Hex }[] {
  const siege = b.siege;
  if (!siege) return [];
  const at = (i: number): Hex => ({ x: i % b.width, y: Math.floor(i / b.width) });
  const out: { id: string; hex: Hex }[] = [];
  for (const w of siege.walls) if (w.hp > 0) out.push({ id: w.id, hex: at(w.hexes[0]) });
  if (siege.gate.hp > 0) out.push({ id: "gate", hex: at(siege.gate.hexes[0]) });
  for (const tw of SIEGE_LAYOUTS.standard.towers) if (siege.towers.some((x) => x.id === tw.id && x.alive && x.hp > 0)) out.push({ id: tw.id, hex: at(tw.hex) });
  return out;
}

export class BattleSession implements BattlePlaybackHost {
  auto = false;
  readonly log: BattleLogLine[] = [];
  private pending: ((a: BattleAction) => void) | null = null;
  private lastHit: BattleHit | null = null;
  /** Touch: the previewed tap waiting for its confirming second tap. */
  private taps = new TapConfirm();
  /** The zones, the way and the reach of an enemy on the field. */
  private marks: TurnMarks;

  constructor(
    readonly b: BattleState,
    private scene: BattleScene,
    private hooks: BattleHooks,
  ) {
    this.marks = new TurnMarks(b, scene, game, playerSide(game(), b));
    scene.setHeroes(([0, 1] as const).map((side) => {
      const hero = game().heroes.find((h) => h.id === b.sides[side].heroId);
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
    battleUI.reset();
    battleUI.setHexSpot((hex) => this.scene.hexSpot(hex));
    const first = opening ?? openingEvents(this.b);
    // The round line comes first (a round-1 volley is part of that round), unless the opening reports the round's start.
    if (this.b.phase === "fight" && !first.some((e) => e.type === "roundStarted")) this.write(t.battle.round(this.b.round), true);
    await this.play(first);
    while (this.b.winner === null) {
      const tactics = this.b.phase === "tactics";
      const side: Side = tactics ? (tacticsSide(this.b) ?? 0) : activeUnit(this.b).side;
      const playerTurn = sideController(game(), this.b, side) === "human" && !this.auto;
      this.scene.speed = (this.auto ? 2.5 : 1) * this.hooks.pace();
      if (tactics) {
        this.scene.clearTurn();
        if (playerTurn) this.showTactics();
      } else {
        const unit = activeUnit(this.b);
        const reach = [...reachable(game(), this.b, unit).keys()].map((i) => ({ x: i % this.b.width, y: Math.floor(i / this.b.width) }));
        this.scene.showTurn(unit.id, reach, playerTurn);
        if (playerTurn) this.scene.markTargets(this.machineTargets(unit));
        this.marks.turn(playerTurn ? unit : null, reach);
      }
      this.taps.clear();
      this.notify();

      let action: BattleAction;
      if (playerTurn) {
        const chosen = new Promise<BattleAction>((resolve) => (this.pending = resolve));
        this.showOutline(null);
        // The outline is new: what the pointer rests on is said again, with its zone, without a move.
        if (this.lastHit && useBattleUI.getState().pointer) this.onHover(this.lastHit);
        this.marks.warn();
        action = await chosen;
        this.pending = null;
        battleUI.setPassing(false);
      } else {
        await delay((this.auto ? 60 : 350) / this.hooks.pace());
        action = chooseAction(game(), this.b);
      }
      this.aim(null, null);
      this.marks.end();
      this.scene.markTargets([]);
      this.taps.clear();
      sayBattle("", null);
      this.hooks.setCursor(CURSORS.default);
      if (action.type === "tacticsMove") battleUI.pickTactics(null);
      // A cast may shake the walls (the quake): no event names the parts it hit, so the log compares the points.
      const walls = action.type === "cast" ? siegePoints(this.b) : null;
      const events = this.hooks.act(action);
      if (!events) {
        audio.play("error", 0.3);
        haptic("error");
        continue;
      }
      await this.play(events);
      if (walls) this.logWallsHit(walls);
      // The battle command that ends the fight also applies its result to the map.
      if (this.b.winner !== null) after.push(...events.filter((e) => !isBattleEvent(e)));
    }
    this.marks.close();
    this.scene.clearTurn();
    battleUI.reset();
    this.notify();
    return after;
  }

  /** Tactics phase of the player: the strip of allowed columns and the picked stack. */
  private showTactics(): void {
    const side = tacticsSide(this.b);
    if (side === null) return;
    this.scene.showTactics(side, this.b.sides[side].tacticsColumns, useBattleUI.getState().tacticsUnit);
  }

  /** The outlined targets of a controlled machine: the tent's hurt stacks, the catapult's parts with their hit chance. */
  private machineTargets(unit: BattleUnit): { hex: Hex; label?: string }[] {
    if (unit.machine === "firstAidTent") return this.b.units.filter((u) => canHeal(game(), this.b, unit, u)).map((u) => ({ hex: { x: u.x, y: u.y } }));
    if (unit.machine === "catapult") {
      const side = ownerSide(unit);
      return siegeTargets(this.b).map((p) => ({ hex: p.hex, label: `${Math.round(catapultHitChance(game(), this.b, side, p.id) * 100)}%` }));
    }
    if (unit.machine === "ballista") return this.b.units.filter((u) => u.count > 0 && u.side !== unit.side).map((u) => ({ hex: { x: u.x, y: u.y } }));
    return [];
  }

  // ---------------------------------------------------------------------------
  // Input

  onHover(hit: BattleHit | null): void {
    this.lastHit = hit;
    battleUI.setPointer(hit?.hex ?? null);
    if (!hit) {
      this.aim(null, null);
      sayBattle("", null);
      this.hooks.setCursor(CURSORS.default);
      return;
    }
    const plan = this.plan(hit);
    this.aim(this.scene.heroSide(hit.hex) === null ? hit.hex : null, plan);
    sayBattle(this.marks.warning(hit.hex) ?? plan.status, hit.hex);
    this.hooks.setCursor(plan.cursor);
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
      else if (reliefAt(this.b, hit.hex) !== null) battleUI.openRelief({ x: hit.hex.x, y: hit.hex.y });
      return;
    }
    if (button !== 0 || !this.pending) return;
    const plan = this.plan(hit);
    if (plan.pick !== undefined) return this.pick(plan.pick);
    if (plan.action) this.pending(plan.action);
    else this.refuse();
  }

  /**
   * Finger tap: the first tap previews (highlight, attack side, damage forecast,
   * heal, hit chance), a second tap on the same target performs the action.
   * A tap on a hero opens its card; in the tactics phase a tap on an own stack picks it.
   */
  onTap(hit: BattleHit): void {
    this.marks.dropThreat();
    const heroSide = this.scene.heroSide(hit.hex);
    if (heroSide !== null) {
      if (this.b.sides[heroSide].heroId !== null) battleUI.openHero(heroSide);
      return;
    }
    const plan = this.plan(hit, true);
    // The button has already said what the touch is for, and it takes no turn: one touch hands the banner over.
    if (plan.action?.type === "passBanner" && this.pending) return this.pending(plan.action);
    if (plan.pick !== undefined && this.pending) {
      this.taps.clear();
      this.pick(plan.pick);
      sayBattle(plan.status, hit.hex);
      return;
    }
    const from = plan.action?.type === "attack" ? plan.action.from : null;
    const legal = plan.action !== null && this.pending !== null;
    if (this.taps.tap({ hex: hit.hex, from, legal, kind: plan.tap?.kind, key: plan.tap?.key }) === "act" && plan.action && this.pending) {
      this.pending(plan.action);
      return;
    }
    this.aim(hit.hex, plan);
    sayBattle(plan.status, hit.hex);
    if (this.pending && plan.kind === "none") this.refuse();
  }

  /** Shows what is aimed at (null: nothing): the highlighted hexes, and for a strike its forecast and the outlined stacks that help it. */
  private aim(hex: Hex | null, plan: Plan | null): void {
    const strike = plan?.strike ?? null;
    this.scene.setHover(hex, plan?.kind ?? "none", plan?.from);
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
  submit(action: Extract<BattleAction, { type: "cast" | "creatureCast" }>): boolean {
    if (!this.pending || castRefusal(game(), this.b, action) !== null) return false;
    this.pending(action);
    return true;
  }

  /** Spell targeting: the valid hexes, the previewed hex and the units a cast would reach (null clears). */
  showSpell(preview: { valid: Hex[]; hex: Hex | null; affected: number[] } | null): void {
    // A spell is aimed instead of the strike: the next touch on that target previews it anew.
    if (preview && useBattleUI.getState().forecast) {
      this.aim(null, null);
      this.taps.clear();
    }
    this.scene.setSpellPreview(preview);
  }

  /** A panel button: wait, defend, the auto toggle, the handing over of the banner («Передать знамя»), the end of the tactics phase («Тактика: начать бой»), or a confirmed exit («Бежать», «Сдаться»). */
  command(kind: "wait" | "defend" | "auto" | "endTactics" | "retreat" | "surrender" | "passBanner"): void {
    if (kind === "auto") {
      this.auto = !this.auto;
      this.scene.speed = (this.auto ? 2.5 : 1) * this.hooks.pace();
      if (this.auto && this.pending) this.pending(chooseAction(game(), this.b));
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
    this.aim(null, null);
    this.taps.clear();
    const machine = this.b.phase === "fight" ? this.machineTargets(activeUnit(this.b)) : [];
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
    if (!playerTurn) return none;

    if (target) {
      const shot = canShoot(this.b, me) ? strikeForecast(game(), this.b, me, target, true, me) : null;
      if (shot) {
        return {
          action: { type: "shoot", targetId: target.id },
          // A war machine's endless bolts read as «∞».
          status: t.battle.shoot(this.preview(target, shot), me.shots >= Number.MAX_SAFE_INTEGER ? "∞" : me.shots),
          cursor: CURSORS.shoot,
          kind: "shoot",
          strike: shot,
          tap: { kind: "shoot" },
        };
      }
      if (me.machine !== null) return { ...none, kind: "info", status: hint(unitLabel(target), target.count) };
      const options = attackHexes(game(), this.b, me, target);
      const from = hit.byPointer.find((h) => options.some((o) => same(o, h))) ?? options[0];
      const strike = from ? strikeForecast(game(), this.b, me, target, false, from) : null;
      if (!strike) return { ...none, kind: "info", status: t.battle.outOfReach(unitLabel(target)) };
      return {
        action: { type: "attack", targetId: target.id, from },
        status: t.battle.attack(this.preview(target, strike)),
        cursor: CURSORS.attack,
        kind: "attack",
        from: same(from, me) ? null : from,
        strike,
        tap: { kind: "attack" },
      };
    }

    const move = moveAim(game(), this.b, me, hit.hex);
    if (move) return { action: { type: "move", to: hit.hex }, status: move.status, cursor: CURSORS.move, kind: "move", way: move.way, tap: { kind: "move" } };
    return none;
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

  private preview(target: BattleUnit, strike: StrikeForecast): string {
    const [lo, hi] = strike.damage;
    const [k1, k2] = strike.kills;
    const kills = k1 === k2 ? `${k1}` : `${k1}–${k2}`;
    return t.battle.preview(unitLabel(target), lo, hi, kills);
  }

  // ---------------------------------------------------------------------------
  // Playback

  private async play(events: GameEvent[]): Promise<void> {
    for (const e of events) {
      if (!isBattleEvent(e)) continue;
      await BATTLE_HANDLERS[e.type](e as never, this);
    }
    this.scene.sync(this.b);
    if (events.some((e) => e.type === "turnStarted")) this.marks.newTurn();
    if (this.lastHit && this.pending) this.onHover(this.lastHit);
  }

  // BattlePlaybackHost: what the battle handlers use.

  get battle(): BattleState {
    return this.b;
  }

  animateMove(unitId: number, path: Hex[]): Promise<void> {
    return this.scene.animateMove(unitId, path);
  }

  animateStrike(attackerId: number, target: BattleUnit, ranged: boolean, damage: number, killed: number): Promise<void> {
    return this.scene.animateStrike(attackerId, target, ranged, damage, killed);
  }

  animateDeath(unitId: number): Promise<void> {
    return this.scene.animateDeath(unitId);
  }

  animateSpell(spellId: string, targets: Hex[]): Promise<void> {
    return this.scene.playSpellEffect(spellId, targets);
  }

  pulse(unitId: number, color: number, text: string): void {
    this.scene.pulse(unitId, color, text);
  }

  heroName(side: Side): string | null {
    const heroId = this.b.sides[side].heroId;
    return game().heroes.find((h) => h.id === heroId)?.name ?? null;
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

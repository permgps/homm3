// Runs one tactical battle: alternates AI and player turns, turns pointer
// input into battle actions, sends them as commands and plays the resulting
// events on the scene. It never changes the battle state itself.
import {
  activeUnit,
  attackHexes,
  canShoot,
  chooseAction,
  damageRange,
  getUnit,
  isBattleEvent,
  isLegal,
  killsFor,
  reachable,
  unitAt,
  type BattleAction,
  type BattleState,
  type BattleUnit,
  type GameEvent,
  type Hex,
} from "../../game";
import { creatureName, t } from "../../i18n";
import type { BattleScene, HoverKind } from "../../render/BattleScene";
import type { BattleHit } from "../../render/MapRenderer";
import { audio } from "../audio";
import { CURSORS } from "../cursors";
import type { BattleLogLine } from "../store";
import { setStatus, showDialog } from "../feedback";
import { haptic } from "../haptics";
import { TapConfirm } from "./touch";
import { unitInfoDialog } from "./unitInfo";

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
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));
const same = (a: Hex, b: Hex) => a.x === b.x && a.y === b.y;

export class BattleSession {
  auto = false;
  readonly log: BattleLogLine[] = [];
  private pending: ((a: BattleAction) => void) | null = null;
  private lastHit: BattleHit | null = null;
  /** Touch: the previewed tap waiting for its confirming second tap. */
  private taps = new TapConfirm();

  constructor(
    readonly b: BattleState,
    private scene: BattleScene,
    private hooks: BattleHooks,
  ) {}

  /** Resolves when the battle is over, with the events that followed it on the adventure map. */
  async run(): Promise<GameEvent[]> {
    const after: GameEvent[] = [];
    this.write(t.battle.round(this.b.round), true);
    while (this.b.winner === null) {
      const unit = activeUnit(this.b);
      const playerTurn = unit.side === 0 && !this.auto;
      this.scene.speed = (this.auto ? 2.5 : 1) * this.hooks.pace();
      const reach = [...reachable(this.b, unit).keys()].map((i) => ({ x: i % this.b.width, y: Math.floor(i / this.b.width) }));
      this.scene.showTurn(unit.id, reach, playerTurn);
      this.taps.clear();
      this.notify();

      let action: BattleAction;
      if (playerTurn) {
        action = await new Promise<BattleAction>((resolve) => (this.pending = resolve));
        this.pending = null;
      } else {
        await delay((this.auto ? 60 : 350) / this.hooks.pace());
        action = chooseAction(this.b);
      }
      this.scene.setHover(null, "none");
      this.taps.clear();
      setStatus("");
      this.hooks.setCursor(CURSORS.default);
      const events = this.hooks.act(action);
      if (!events) {
        audio.play("error", 0.3);
        haptic("error");
        continue;
      }
      await this.play(events);
      // The battle command that ends the fight also applies its result to the map.
      if (this.b.winner !== null) after.push(...events.filter((e) => !isBattleEvent(e)));
    }
    this.scene.clearTurn();
    this.notify();
    return after;
  }

  // ---------------------------------------------------------------------------
  // Input

  onHover(hit: BattleHit | null): void {
    this.lastHit = hit;
    if (!hit) {
      this.scene.setHover(null, "none");
      setStatus("");
      this.hooks.setCursor(CURSORS.default);
      return;
    }
    const plan = this.plan(hit);
    this.scene.setHover(hit.hex, plan.kind, plan.from);
    setStatus(plan.status);
    this.hooks.setCursor(plan.cursor);
  }

  onClick(hit: BattleHit, button: number): void {
    const unit = unitAt(this.b, hit.hex.x, hit.hex.y);
    if (button === 2) {
      if (unit) showDialog(unitInfoDialog(unit));
      return;
    }
    if (button !== 0 || !this.pending) return;
    const plan = this.plan(hit);
    if (plan.action) this.pending(plan.action);
    else this.refuse();
  }

  /**
   * Finger tap: the first tap previews (highlight, attack side, damage forecast),
   * a second tap on the same hex from the same side performs the action.
   */
  onTap(hit: BattleHit): void {
    const plan = this.plan(hit, true);
    const from = plan.action?.type === "attack" ? plan.action.from : null;
    const legal = plan.action !== null && this.pending !== null;
    if (this.taps.tap({ hex: hit.hex, from, legal }) === "act" && plan.action && this.pending) {
      this.pending(plan.action);
      return;
    }
    this.scene.setHover(hit.hex, plan.kind, plan.from);
    setStatus(plan.status);
    if (this.pending && plan.kind === "none") this.refuse();
  }

  /** Finger long-press: the stack card (the right click of the mouse). */
  onLongPress(hit: BattleHit): void {
    this.onClick(hit, 2);
  }

  command(kind: "wait" | "defend" | "auto"): void {
    if (kind === "auto") {
      this.auto = !this.auto;
      this.scene.speed = (this.auto ? 2.5 : 1) * this.hooks.pace();
      if (this.auto && this.pending) this.pending(chooseAction(this.b));
      this.notify();
      return;
    }
    if (!this.pending) return;
    const action: BattleAction = { type: kind };
    if (isLegal(this.b, action)) this.pending(action);
    else this.refuse();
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
    const me = activeUnit(this.b);
    const target = unitAt(this.b, hit.hex.x, hit.hex.y);
    const playerTurn = this.pending !== null;

    if (target && (target.side === me.side || !playerTurn)) {
      const hint = touch ? t.battle.unitHintTouch : t.battle.unitHint;
      return { ...none, kind: "info", status: hint(creatureName(target.creature), target.count) };
    }
    if (!playerTurn) return none;

    if (target) {
      if (canShoot(this.b, me)) {
        return {
          action: { type: "shoot", targetId: target.id },
          status: t.battle.shoot(this.preview(me, target, true), me.shots),
          cursor: CURSORS.shoot,
          kind: "shoot",
        };
      }
      const options = attackHexes(this.b, me, target);
      const from = hit.byPointer.find((h) => options.some((o) => same(o, h))) ?? options[0];
      if (!from) return { ...none, kind: "info", status: t.battle.outOfReach(creatureName(target.creature)) };
      return {
        action: { type: "attack", targetId: target.id, from },
        status: t.battle.attack(this.preview(me, target, false)),
        cursor: CURSORS.attack,
        kind: "attack",
        from: same(from, me) ? null : from,
      };
    }

    const reach = reachable(this.b, me);
    if (reach.has(hit.hex.y * this.b.width + hit.hex.x)) {
      return { action: { type: "move", to: hit.hex }, status: t.battle.moveHere, cursor: CURSORS.move, kind: "move" };
    }
    return none;
  }

  private preview(me: BattleUnit, target: BattleUnit, ranged: boolean): string {
    const [lo, hi] = damageRange(me, target, ranged);
    const k1 = killsFor(target, lo);
    const k2 = killsFor(target, hi);
    const kills = k1 === k2 ? `${k1}` : `${k1}–${k2}`;
    return t.battle.preview(creatureName(target.creature), lo, hi, kills);
  }

  // ---------------------------------------------------------------------------
  // Playback

  private async play(events: GameEvent[]): Promise<void> {
    for (const e of events) {
      switch (e.type) {
        case "unitMoved":
          audio.play("step", 0.3);
          await this.scene.animateMove(e.unitId, e.path);
          break;
        case "strike": {
          const att = getUnit(this.b, e.attackerId);
          const target = getUnit(this.b, e.targetId);
          audio.play(e.ranged ? "click" : "battle", e.ranged ? 0.6 : 0.7);
          await this.scene.animateStrike(e.attackerId, target, e.ranged, e.damage, e.killed);
          const verb = e.retaliation ? "retaliate" : e.ranged ? "shoot" : "attack";
          this.write(t.battle.strike(creatureName(att.creature), verb, creatureName(target.creature), e.damage, e.killed));
          break;
        }
        case "unitDied":
          audio.play("monster", 0.4);
          this.write(t.battle.died(creatureName(getUnit(this.b, e.unitId).creature)));
          await this.scene.animateDeath(e.unitId);
          break;
        case "unitWaited":
          this.scene.pulse(e.unitId, 0xe9e2c8, t.battle.waitBadge);
          this.write(t.battle.waits(creatureName(getUnit(this.b, e.unitId).creature)));
          break;
        case "unitDefended":
          this.scene.pulse(e.unitId, 0x9fd0ff, t.battle.defendBadge);
          this.write(t.battle.defends(creatureName(getUnit(this.b, e.unitId).creature)));
          break;
        case "roundStarted":
          this.write(t.battle.round(e.round), true);
          break;
        default:
          break;
      }
    }
    this.scene.sync(this.b);
    if (this.lastHit && this.pending) this.onHover(this.lastHit);
  }

  private write(text: string, round = false): void {
    this.log.push({ text, round });
    if (this.log.length > 60) this.log.shift();
    this.notify();
  }

  private notify(): void {
    this.hooks.changed([...this.log], this.auto);
  }
}

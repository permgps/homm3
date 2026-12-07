// Battle events → animations, sounds and log lines. Every BattleEvent type
// must have an entry in BATTLE_HANDLERS (the compiler enforces it); the battle
// session plays them in order through BattlePlaybackHost.
import { getUnit, type BattleEvent, type BattleState, type BattleUnit, type Hex } from "../../game";
import { creatureName, t } from "../../i18n";
import { audio } from "../audio";

/** What a battle handler may use: the battle on screen, its scene and its log. */
export interface BattlePlaybackHost {
  /** The battle being played (read-only for handlers). */
  readonly battle: BattleState;
  animateMove(unitId: number, path: Hex[]): Promise<void>;
  animateStrike(attackerId: number, target: BattleUnit, ranged: boolean, damage: number, killed: number): Promise<void>;
  animateDeath(unitId: number): Promise<void>;
  pulse(unitId: number, color: number, text: string): void;
  /** Adds a line to the battle log (`round` marks a round header). */
  write(text: string, round?: boolean): void;
}

export type BattleHandler<K extends BattleEvent["type"]> = (
  e: Extract<BattleEvent, { type: K }>,
  host: BattlePlaybackHost,
) => void | Promise<void>;

const ignore = () => {};

export const BATTLE_HANDLERS: { [K in BattleEvent["type"]]: BattleHandler<K> } = {
  unitMoved: async (e, host) => {
    audio.play("step", 0.3);
    await host.animateMove(e.unitId, e.path);
  },

  strike: async (e, host) => {
    const att = getUnit(host.battle, e.attackerId);
    const target = getUnit(host.battle, e.targetId);
    audio.play(e.ranged ? "click" : "battle", e.ranged ? 0.6 : 0.7);
    await host.animateStrike(e.attackerId, target, e.ranged, e.damage, e.killed);
    const verb = e.retaliation ? "retaliate" : e.ranged ? "shoot" : "attack";
    host.write(t.battle.strike(creatureName(att.creature), verb, creatureName(target.creature), e.damage, e.killed));
  },

  unitDied: async (e, host) => {
    audio.play("monster", 0.4);
    host.write(t.battle.died(creatureName(getUnit(host.battle, e.unitId).creature)));
    await host.animateDeath(e.unitId);
  },

  unitWaited: (e, host) => {
    host.pulse(e.unitId, 0xe9e2c8, t.battle.waitBadge);
    host.write(t.battle.waits(creatureName(getUnit(host.battle, e.unitId).creature)));
  },

  unitDefended: (e, host) => {
    host.pulse(e.unitId, 0x9fd0ff, t.battle.defendBadge);
    host.write(t.battle.defends(creatureName(getUnit(host.battle, e.unitId).creature)));
  },

  roundStarted: (e, host) => host.write(t.battle.round(e.round), true),

  // The scene shows the active unit itself; the result dialog follows the battle.
  turnStarted: ignore,
  battleEnded: ignore,
};

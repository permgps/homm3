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

/** A unit's creature name; a unit that already left the field (a summon after the battle) reads as its id. */
function nameOf(host: BattlePlaybackHost, unitId: number): string {
  const unit = host.battle.units.find((u) => u.id === unitId);
  return unit ? creatureName(unit.creature) : `#${unitId}`;
}

/** A spell's Russian name (its id when the text is missing). */
function spellName(id: string): string {
  return (t.spells as Record<string, { name: string } | undefined>)[id]?.name ?? id;
}

/** An obstacle kind's Russian name. */
function obstacleName(kind: string): string {
  return t.battle.obstacles[kind] ?? kind;
}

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

  abilityTriggered: (e, host) => {
    const who = creatureName(getUnit(host.battle, e.unitId).creature);
    const whom = e.targetId === undefined ? null : creatureName(getUnit(host.battle, e.targetId).creature);
    const ability = t.abilities[e.ability].name;
    audio.play("confirm", 0.4);
    host.pulse(e.targetId ?? e.unitId, 0xf2a65a, ability);
    host.write(t.battle.abilityTriggered(who, ability, whom));
  },

  unitHealed: (e, host) => {
    audio.play("pickup", 0.4);
    host.pulse(e.unitId, 0x8fdc8f, t.battle.healBadge(e.hp));
    host.write(t.battle.healed(creatureName(getUnit(host.battle, e.unitId).creature), e.hp, e.resurrected));
  },

  moraleTriggered: (e, host) => {
    const who = creatureName(getUnit(host.battle, e.unitId).creature);
    audio.play(e.good ? "confirm" : "error", 0.4);
    host.pulse(e.unitId, e.good ? 0xffd76a : 0x9a8fd0, e.good ? t.battle.moraleGoodBadge : t.battle.moraleBadBadge);
    host.write(e.good ? t.battle.moraleGood(who) : t.battle.moraleBad(who));
  },

  spellCast: (e, host) => {
    audio.play("confirm", 0.5);
    for (const id of e.affected) host.pulse(id, 0xb48cff, t.battle.spellBadge);
    host.write(t.battle.spellCast(spellName(e.spell), e.affected.length));
  },

  spellResisted: (e, host) => {
    audio.play("error", 0.4);
    host.pulse(e.unitId, 0xd0d0d0, t.battle.resistBadge);
    host.write(t.battle.spellResisted(nameOf(host, e.unitId)));
  },

  effectApplied: (e, host) => host.write(t.battle.effectApplied(nameOf(host, e.unitId), e.rounds)),

  effectExpired: (e, host) => host.write(t.battle.effectExpired(nameOf(host, e.unitId), spellName(e.spell))),

  unitSummoned: (e, host) => {
    const unit = host.battle.units.find((u) => u.id === e.unitId);
    audio.play("pickup", 0.5);
    host.pulse(e.unitId, 0x8fd0ff, t.battle.summonBadge);
    host.write(t.battle.unitSummoned(nameOf(host, e.unitId), unit?.count ?? 0));
  },

  unitResurrected: (e, host) => {
    audio.play("pickup", 0.4);
    host.pulse(e.unitId, 0x8fdc8f, `+${e.count}`);
    host.write(t.battle.unitResurrected(nameOf(host, e.unitId), e.count));
  },

  hexObstacleCreated: (e, host) => host.write(t.battle.obstacleCreated(obstacleName(e.obstacle))),

  hexObstacleRemoved: (e, host) => host.write(t.battle.obstacleRemoved(obstacleName(e.obstacle))),

  tacticsStarted: (e, host) => host.write(t.battle.log.tacticsStarted(e.columns)),

  tacticsEnded: (_e, host) => host.write(t.battle.log.tacticsEnded),

  luckTriggered: (e, host) => {
    const who = creatureName(getUnit(host.battle, e.unitId).creature);
    audio.play(e.good ? "coins" : "error", 0.4);
    host.pulse(e.unitId, e.good ? 0x7fe0c0 : 0xb07070, e.good ? t.battle.luckGoodBadge : t.battle.luckBadBadge);
    host.write(e.good ? t.battle.luckGood(who) : t.battle.luckBad(who));
  },
};

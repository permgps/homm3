// Battle events → animations, sounds and log lines. Every BattleEvent type
// must have an entry in BATTLE_HANDLERS (the compiler enforces it); the battle
// session plays them in order through BattlePlaybackHost.
import { BANNER_FALL_MORALE, SPELLS, getUnit, surroundPercent, type BattleEvent, type BattleState, type BattleUnit, type Hex, type Side, type SpellDef } from "../../game";
import { creatureName, t } from "../../i18n";
import { audio, breathSfx, castSfx, deathSfx, hitSfx } from "../audio";
import type { StrikeCues } from "../../render/BattleScene";
import { BANNER_TEXT_COLORS, BREATH_BADGE } from "../../render/sprites";

/** What a battle handler may use: the battle on screen, its scene and its log. */
export interface BattlePlaybackHost {
  /** The battle being played (read-only for handlers). */
  readonly battle: BattleState;
  animateMove(unitId: number, path: Hex[]): Promise<void>;
  /** The blow or the shot; the scene calls the cues when the thing leaves and when it lands. */
  animateStrike(attackerId: number, target: BattleUnit, ranged: boolean, damage: number, killed: number, cues: StrikeCues): Promise<void>;
  /** The unit recoils from what has hit it. */
  flinch(unitId: number): void;
  /** The unit takes up its defence. */
  animateDefend(unitId: number): void;
  /** The unit appears in the middle of the battle. */
  animateSummon(unitId: number): Promise<void>;
  animateDeath(unitId: number): Promise<void>;
  /** `count` creatures of the unit come back; a fallen one gets up from its body. Only this makes a fallen unit stand. */
  animateRise(unitId: number, count: number): Promise<void>;
  /** The unit breathes the element along the hexes (field indices, from it outward); resolves when the breath has reached them. */
  animateBreath(unitId: number, element: string, hexes: number[], cues: StrikeCues): Promise<void>;
  /** The particle-and-flash effect of a spell over the given hexes, cast by the unit `casterId` (null: a hero); resolves when what it did may be shown. */
  animateSpell(spellId: string, targets: Hex[], casterId: number | null, cues: StrikeCues): Promise<void>;
  pulse(unitId: number, color: number, text: string): void;
  /** Adds a line to the battle log (`round` marks a round header). */
  write(text: string, round?: boolean): void;
  /** The name of the hero leading the side, or null for a side without one. */
  heroName(side: Side): string | null;
  /** A catapult stone flies at the fortification part `aim` and lands on `struck` (a hit or a miss mark). */
  animateCatapult(aim: string, struck: string, hit: boolean): Promise<void>;
  /** An arrow flies from the town's tower `tower` to the unit. */
  animateTowerShot(tower: string, targetId: number): Promise<void>;
  /** The banner of the side goes over to the unit. */
  animateBannerPass(side: Side, unitId: number): Promise<void>;
  /** The banner of the side falls where its bearer stood, with these words over it. */
  animateBannerFall(side: Side, text: string): Promise<void>;
  /** The side's hero leaves the field (a retreat or a surrender). */
  animateHeroLeaves(side: Side): Promise<void>;
}

export type BattleHandler<K extends BattleEvent["type"]> = (
  e: Extract<BattleEvent, { type: K }>,
  host: BattlePlaybackHost,
) => void | Promise<void>;

const ignore = () => {};

/** A unit's display name: its creature's, or its war machine's. */
function unitName(unit: BattleUnit): string {
  const machine = unit.machine === null ? undefined : (t.warMachines as Record<string, { name: string } | undefined>)[unit.machine];
  return machine?.name ?? creatureName(unit.creature);
}

/** A unit's name; a unit that already left the field (a summon after the battle) reads as its id. */
function nameOf(host: BattlePlaybackHost, unitId: number): string {
  const unit = host.battle.units.find((u) => u.id === unitId);
  return unit ? unitName(unit) : `#${unitId}`;
}

/** The damage over a stack, with the dead after it. */
const lossBadge = (damage: number, killed: number): string => (killed > 0 ? `−${damage} (${killed})` : `−${damage}`);

/** A siege target's Russian name (a wall segment, the gate or a tower; its id when the text is missing). */
function siegePartName(id: string): string {
  return t.battle.siegeParts[id] ?? id;
}

/** A spell's Russian name (its id when the text is missing). */
function spellName(id: string): string {
  return (t.spells as Record<string, { name: string } | undefined>)[id]?.name ?? id;
}

/** An obstacle kind's Russian name. */
function obstacleName(kind: string): string {
  return t.battle.obstacles[kind] ?? kind;
}

/**
 * The hexes a spell's effect plays on: the current hexes of the units it affected, in the order the event
 * lists them (a chain spell: the order it hit them); none affected: the target hex; no target either: the
 * field's centre.
 */
function spellHexes(e: Extract<BattleEvent, { type: "spellCast" }>, battle: BattleState): Hex[] {
  const hexes: Hex[] = [];
  for (const id of e.affected) {
    const unit = battle.units.find((u) => u.id === id);
    if (unit) hexes.push({ x: unit.x, y: unit.y });
  }
  if (hexes.length > 0) return hexes;
  if (e.target) return [e.target];
  return [{ x: Math.floor(battle.width / 2), y: Math.floor(battle.height / 2) }];
}

export const BATTLE_HANDLERS: { [K in BattleEvent["type"]]: BattleHandler<K> } = {
  unitMoved: async (e, host) => {
    audio.play("step", 0.3);
    await host.animateMove(e.unitId, e.path);
  },

  strike: async (e, host) => {
    const att = getUnit(host.battle, e.attackerId);
    const target = getUnit(host.battle, e.targetId);
    await host.animateStrike(e.attackerId, target, e.ranged, e.damage, e.killed, {
      release: () => audio.play("click", 0.6),
      hit: () => audio.play(hitSfx(target.machine ?? target.creature), 0.7),
    });
    const verb = e.retaliation ? "retaliate" : e.ranged ? "shoot" : "attack";
    host.write(t.battle.strike(unitName(att), verb, unitName(target), e.damage, e.killed, surroundPercent(e.surround)));
  },

  breathed: async (e, host) => {
    host.write(t.battle.log.breathed(nameOf(host, e.unitId), t.battle.breath.exhaled[e.element] ?? e.element));
    await host.animateBreath(e.unitId, e.element, e.hexes, { release: () => audio.play(breathSfx(e.element), 0.7) });
  },

  breathHit: (e, host) => {
    const [whom, element] = [nameOf(host, e.targetId), t.battle.breath.element[e.element] ?? e.element];
    if (!e.immune) host.flinch(e.targetId);
    host.pulse(e.targetId, e.immune ? BREATH_BADGE.immune : BREATH_BADGE.hurt, e.immune ? t.battle.breath.immuneBadge : lossBadge(e.damage, e.killed));
    host.write(e.immune ? t.battle.log.breathImmune(element, whom) : t.battle.log.breathHit(element, whom, e.damage, e.killed));
  },

  breathEffect: (e, host) => host.write(t.battle.log.breathEffect[e.element]?.(nameOf(host, e.unitId)) ?? ""),

  breathEffectEnded: (e, host) => host.write(t.battle.log.breathEffectEnded[e.element]?.(nameOf(host, e.unitId)) ?? ""),

  burned: (e, host) => {
    audio.play("burn", 0.5);
    host.pulse(e.unitId, BREATH_BADGE.hurt, lossBadge(e.damage, e.killed));
    host.write(t.battle.log.burned(nameOf(host, e.unitId), e.damage, e.killed));
  },

  unitDied: async (e, host) => {
    const unit = getUnit(host.battle, e.unitId);
    audio.play(deathSfx(unit.machine ?? unit.creature), 0.6);
    host.write(t.battle.died(unitName(unit)));
    await host.animateDeath(e.unitId);
  },

  unitWaited: (e, host) => {
    host.pulse(e.unitId, 0xe9e2c8, t.battle.waitBadge);
    host.write(t.battle.waits(unitName(getUnit(host.battle, e.unitId))));
  },

  unitDefended: (e, host) => {
    host.animateDefend(e.unitId);
    host.pulse(e.unitId, 0x9fd0ff, t.battle.defendBadge);
    host.write(t.battle.defends(unitName(getUnit(host.battle, e.unitId))));
  },

  roundStarted: (e, host) => host.write(t.battle.round(e.round), true),

  // The scene shows the active unit itself; the result dialog follows the battle.
  turnStarted: ignore,
  battleEnded: ignore,

  abilityTriggered: (e, host) => {
    const who = unitName(getUnit(host.battle, e.unitId));
    const whom = e.targetId === undefined ? null : unitName(getUnit(host.battle, e.targetId));
    const ability = t.abilities[e.ability].name;
    audio.play("confirm", 0.4);
    host.pulse(e.targetId ?? e.unitId, 0xf2a65a, ability);
    host.write(t.battle.log.abilityTriggered(who, ability, whom));
  },

  // Every way back, by a spell, a creature or an ability, comes here with its risen creatures.
  unitHealed: async (e, host) => {
    if (e.resurrected > 0) await host.animateRise(e.unitId, e.resurrected);
    audio.play("pickup", 0.4);
    host.pulse(e.unitId, 0x8fdc8f, t.battle.healBadge(e.hp));
    host.write(t.battle.log.healed(unitName(getUnit(host.battle, e.unitId)), e.hp, e.resurrected));
  },

  moraleTriggered: (e, host) => {
    const who = unitName(getUnit(host.battle, e.unitId));
    audio.play(e.good ? "confirm" : "error", 0.4);
    host.pulse(e.unitId, e.good ? 0xffd76a : 0x9a8fd0, e.good ? t.battle.moraleGoodBadge : t.battle.moraleBadBadge);
    host.write(e.good ? t.battle.log.moraleGood(who) : t.battle.log.moraleBad(who));
  },

  spellCast: async (e, host) => {
    const school = (SPELLS as Record<string, SpellDef | undefined>)[e.spell]?.schools[0];
    await host.animateSpell(e.spell, spellHexes(e, host.battle), e.caster.kind === "creature" ? e.caster.unitId : null, {
      release: () => audio.play(school ? castSfx(school) : "confirm", 0.6),
    });
    for (const id of e.affected) host.pulse(id, 0xb48cff, t.battle.spellBadge);
    // A hero's cast names its hero (or its side), a creature's cast its stack.
    if (e.caster.kind === "creature") host.write(t.battle.log.creatureCast(nameOf(host, e.caster.unitId), spellName(e.spell), e.affected.length));
    else host.write(t.battle.log.heroCast(host.heroName(e.side) ?? t.battle.heroCard.noHero, spellName(e.spell), e.affected.length));
  },

  spellResisted: (e, host) => {
    audio.play("error", 0.4);
    host.pulse(e.unitId, 0xd0d0d0, t.battle.resistBadge);
    host.write(t.battle.log.spellResisted(nameOf(host, e.unitId)));
  },

  effectApplied: (e, host) => host.write(t.battle.log.effectApplied(nameOf(host, e.unitId), e.rounds)),

  effectExpired: (e, host) => host.write(t.battle.log.effectExpired(nameOf(host, e.unitId), spellName(e.spell))),

  unitSummoned: async (e, host) => {
    const unit = host.battle.units.find((u) => u.id === e.unitId);
    await host.animateSummon(e.unitId);
    audio.play("pickup", 0.5);
    host.pulse(e.unitId, 0x8fd0ff, t.battle.summonBadge);
    host.write(t.battle.log.unitSummoned(nameOf(host, e.unitId), unit?.count ?? 0));
  },

  unitResurrected: (e, host) => {
    audio.play("pickup", 0.4);
    host.pulse(e.unitId, 0x8fdc8f, `+${e.count}`);
    host.write(t.battle.log.unitResurrected(nameOf(host, e.unitId), e.count));
  },

  // The breath that sets a whole line on fire, and the turn that puts it out, need no line for each hex.
  hexObstacleCreated: (e, host) => e.obstacle === "breathFire" ? undefined : host.write(t.battle.log.obstacleCreated(obstacleName(e.obstacle))),

  hexObstacleRemoved: (e, host) => e.obstacle === "breathFire" ? undefined : host.write(t.battle.log.obstacleRemoved(obstacleName(e.obstacle))),

  tacticsStarted: (e, host) => host.write(t.battle.log.tacticsStarted(e.columns)),

  tacticsEnded: (_e, host) => host.write(t.battle.log.tacticsEnded),

  luckTriggered: (e, host) => {
    const who = unitName(getUnit(host.battle, e.unitId));
    audio.play(e.good ? "coins" : "error", 0.4);
    host.pulse(e.unitId, e.good ? 0x7fe0c0 : 0xb07070, e.good ? t.battle.luckGoodBadge : t.battle.luckBadBadge);
    host.write(e.good ? t.battle.log.luckGood(who) : t.battle.log.luckBad(who));
  },

  heroRetreated: async (e, host) => {
    audio.play("error", 0.5);
    host.write(t.battle.log.heroRetreated(e.side));
    await host.animateHeroLeaves(e.side);
  },

  heroSurrendered: async (e, host) => {
    audio.play("coins", 0.5);
    host.write(t.battle.log.heroSurrendered(e.side, e.cost));
    await host.animateHeroLeaves(e.side);
  },

  unitHealedByTent: (e, host) => {
    audio.play("pickup", 0.4);
    host.pulse(e.unitId, 0x8fdc8f, t.battle.healBadge(e.healed));
    host.write(t.battle.log.tentHealed(nameOf(host, e.unitId), e.healed));
  },

  catapultFired: async (e, host) => {
    audio.play("battle", 0.5);
    await host.animateCatapult(e.segment, e.struck, e.hit);
    host.write(t.battle.log.catapultFired(siegePartName(e.segment), e.hit, siegePartName(e.struck), e.damage));
    // A part that is down now gets its own line (the state already holds the result of the whole action).
    const siege = host.battle.siege;
    if (e.damage > 0 && siege) {
      if (e.struck === "gate" && siege.gate.hp <= 0) host.write(t.battle.log.gateDestroyed);
      else if (siege.walls.some((w) => w.id === e.struck && w.hp <= 0) || siege.towers.some((w) => w.id === e.struck && w.hp <= 0))
        host.write(t.battle.log.partDestroyed(siegePartName(e.struck)));
    }
  },

  towerShot: async (e, host) => {
    const target = host.battle.units.find((u) => u.id === e.targetId);
    audio.play("click", 0.6);
    await host.animateTowerShot(e.tower, e.targetId);
    if (target) host.pulse(target.id, 0xe0a060, `−${e.damage}`);
    host.write(t.battle.log.towerShot(nameOf(host, e.targetId), e.damage, e.killed));
  },

  bannerPassed: async (e, host) => {
    audio.play("confirm", 0.4);
    host.write(t.battle.log.bannerPassed(host.heroName(e.side) ?? "", nameOf(host, e.unitId)));
    await host.animateBannerPass(e.side, e.unitId);
    host.pulse(e.unitId, BANNER_TEXT_COLORS.passed, t.battle.banner.passedBadge);
  },

  bannerFallen: async (e, host) => {
    audio.play("error", 0.6);
    host.write(t.battle.log.bannerFallen(host.heroName(e.side) ?? "", nameOf(host, e.unitId), BANNER_FALL_MORALE.own, BANNER_FALL_MORALE.enemy));
    await host.animateBannerFall(e.side, t.battle.banner.fallenBadge);
  },
};

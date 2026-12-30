// What the battle cards show: a stack (its stats with bonuses, active spell
// effects, morale and luck, abilities; a war machine's action and controller)
// and a hero (class, level, primary skills, mana, the spells of this battle).
// Pure reads of the state through the core queries; the cards are React (src/ui/battle).
import {
  BANNER_ATTACK,
  BANNER_DEFENSE,
  BANNER_RADIUS,
  CREATURES,
  WAR_MACHINES,
  bannerBearer,
  bannerHexes,
  battleSteps,
  breathOf,
  breathsLeft,
  heroBonuses,
  isArmyStack,
  isWarMachineId,
  luckOf,
  machineControlled,
  maxMana,
  moraleOf,
  ownerSide,
  sideSkillLevel,
  stepsOfSpeed,
  suppliedByCart,
  total,
  unitBonuses,
  type ArmySlot,
  type BattleState,
  type BattleUnit,
  type GameState,
  type Side,
  type StrikeRefusal,
  type StrikeType,
} from "../../game";
import { creatureName, t } from "../../i18n";
import type { Dialog } from "../store";
import { traitNames } from "../describe";
import { levelLines, unitMark } from "../stackLevels";
import { fireUnder } from "./fire";
import { reliefInfo } from "./relief";

/** Why a type of strike cannot be used now, in words; what a type of its own supply has run out of is named by the type. */
export function strikeRefusal(type: StrikeType, refusal: StrikeRefusal): string {
  const words = t.battle.strikeTypes.refusal;
  if (refusal !== "noUses") return words[refusal];
  return type === "creatureCast" ? words.noUses.creatureCast : words.noUses.lineBreath;
}

/** Info card of a stack in a hero's army (outside battle): full health and ammunition. */
export function armyStackDialog(stack: ArmySlot): Dialog {
  const { creature, count } = stack;
  const d = CREATURES[creature];
  const s = t.battle.unitInfo;
  const lines = [
    s.count(count),
    s.attackDefense(d.attack, `${d.defense}`),
    s.damage(d.minDamage, d.maxDamage),
    s.speedSteps(d.speed, stepsOfSpeed(d.speed)),
    s.health(d.hp, d.hp),
  ];
  if (d.shots > 0) lines.push(s.shots(d.shots, d.shots));
  lines.push(t.ui.battle.speedNote, "");
  const traits = traitNames(creature, stack.path);
  if (traits.length > 0) lines.push(s.traits(t.battle.card.abilities, traits), "");
  lines.push(...levelLines(stack));
  return { title: creatureName(creature), text: lines.join("\n"), icon: "battle", line: stack, buttons: [{ label: t.common.close, primary: true }] };
}

/** The base numbers of a battle unit: its creature's, or its war machine's (a machine has no CREATURES row). */
export function unitBase(unit: BattleUnit): { attack: number; defense: number; minDamage: number; maxDamage: number; hp: number; speed: number; shots: number } {
  if (unit.machine !== null && isWarMachineId(unit.machine)) {
    return { ...WAR_MACHINES[unit.machine].creatureStats };
  }
  const d = CREATURES[unit.creature];
  return d
    ? { attack: d.attack, defense: d.defense, minDamage: d.minDamage, maxDamage: d.maxDamage, hp: d.hp, speed: d.speed, shots: d.shots }
    : { attack: 0, defense: 0, minDamage: 0, maxDamage: 0, hp: 1, speed: 0, shots: 0 };
}

/** A battle unit's display name: its war machine's, or its creature's. */
export function unitLabel(unit: BattleUnit): string {
  const machine = unit.machine === null ? undefined : (t.warMachines as Record<string, { name: string } | undefined>)[unit.machine];
  return machine?.name ?? creatureName(unit.creature);
}

/** A spell's Russian name (its id when the text is missing). */
export function spellLabel(id: string): string {
  return (t.spells as Record<string, { name: string } | undefined>)[id]?.name ?? id;
}

/** One active effect of the stack card: of a spell, or of a breath. */
export interface EffectRow {
  /** The spell of its picture; null: a breath. */
  spell: string | null;
  name: string;
  /** Rounds left; null for an effect that lasts to the end of the battle. */
  rounds: number | null;
  /** When it ends, where rounds do not say it. */
  until?: string;
}

export interface UnitCardModel {
  unitId: number;
  side: Side;
  name: string;
  count: number;
  /** A war machine: what it does and who controls it. */
  machine: { acts: string; control: string } | null;
  /** `wide`: a value too long for one column takes a whole row. */
  stats: { label: string; value: string; wide?: true }[];
  /** What «Скорость» and «Ход» say; null for a war machine, which has neither. */
  speedNote: string | null;
  morale: number | null;
  luck: number | null;
  effects: EffectRow[];
  abilities: string[];
  retaliation: string | null;
  /** The level and the way to the next one, a line each; empty for a stack without levels. */
  level: string[];
  /** What the relief under the stack's head does to it, one line (that of a tail does nothing); empty on plain ground. */
  relief: string[];
  /** What the burning ground under the stack does to it, or null. */
  fire: string | null;
  /** That the stack carries the banner of its side, or null. */
  banner: string | null;
}

/** The spell behind an effect (a ray's per-cast source id "<spell>:<n>" gives its spell); null for a bonus that is no spell. */
function effectSpell(source: { kind: string; id?: string }): string | null {
  if (source.kind !== "spell" || typeof source.id !== "string") return null;
  const cut = source.id.indexOf(":");
  return cut < 0 ? source.id : source.id.slice(0, cut);
}

/** What the banner does while this stack carries it: its side's bonus, or nobody's while the stack fights for the other side; null for a stack without a banner. */
function bannerLine(battle: BattleState, unit: BattleUnit): string | null {
  const side = ownerSide(unit);
  if (bannerBearer(battle, side)?.id !== unit.id) return null;
  return bannerHexes(battle, side).length > 0 ? t.battle.banner.carries(BANNER_RADIUS, BANNER_ATTACK, BANNER_DEFENSE) : t.battle.banner.idle;
}

/** A player's stack tells its level and the way to the next one; a copy and a stack of no player only the level it fights with; others nothing. */
function unitLevelLines(battle: BattleState, unit: BattleUnit): string[] {
  const gains = isArmyStack(unit) && battle.sides[unit.side].owner !== null;
  return unitMark(unit) ? levelLines(unit, gains) : [];
}

/** The stack card of a battle unit: stats with bonuses (base in brackets), effects, morale, luck, abilities. */
export function unitCardModel(game: GameState, battle: BattleState, unit: BattleUnit): UnitCardModel {
  const base = unitBase(unit);
  const bonuses = unitBonuses(game, battle, unit.id);
  const c = t.battle.card;
  const ui = t.ui.battle;
  const now = (type: "attack" | "defense" | "speed" | "hp", fallback: number) => (unit.count > 0 ? total(bonuses, type) : fallback);
  const hp = now("hp", base.hp);
  const stats: UnitCardModel["stats"] = [
    { label: ui.attack, value: c.stat(now("attack", base.attack), base.attack) },
    { label: ui.defense, value: c.stat(now("defense", base.defense), base.defense) },
    { label: ui.damage, value: `${base.minDamage}–${base.maxDamage}` },
    { label: ui.health, value: c.health(unit.hp, hp) },
  ];
  if (unit.machine === null) {
    stats.push({ label: ui.speed, value: c.stat(now("speed", base.speed), base.speed) });
    const steps = stepsOfSpeed(base.speed);
    stats.push({ label: ui.steps, value: c.stat(unit.count > 0 ? battleSteps(game, battle, unit) : steps, steps) });
  }
  if (base.shots > 0 && unit.machine === null) {
    stats.push({ label: ui.shots, value: suppliedByCart(battle, ownerSide(unit)) ? c.shotsSupplied : c.shotsLeft(unit.shots, base.shots) });
  }
  const breath = breathOf(unit.creature, unit.path);
  if (breath) {
    const words = t.battle.breath;
    stats.push({ label: words.leftLabel, value: `${words.kind(words.element[breath.element] ?? breath.element, breath.length)} · ${words.left(breathsLeft(unit), breath.uses)}`, wide: true });
  }
  const effects: EffectRow[] = [];
  for (const e of unit.effects) {
    if (e.source.kind === "breath") {
      const { effect, does, untilTurnEnd } = t.battle.breath;
      const rounds = e.duration.kind === "rounds" ? e.duration.rounds : null;
      effects.push({ spell: null, name: `${effect[e.source.id]}: ${does[e.source.id]?.(e.value)}`, rounds, ...(rounds === null ? { until: untilTurnEnd } : {}) });
      continue;
    }
    const spell = effectSpell(e.source);
    if (!spell) continue;
    effects.push({ spell, name: spellLabel(spell), rounds: e.duration.kind === "rounds" ? e.duration.rounds : null });
  }
  let machine: UnitCardModel["machine"] = null;
  if (unit.machine !== null) {
    const heroId = battle.sides[ownerSide(unit)].heroId;
    const hero = game.heroes.find((h) => h.id === heroId);
    machine = { acts: c.machineActs[unit.machine] ?? "", control: machineControlled(game, battle, unit) && hero ? c.controlledBy(hero.name) : c.selfControlled };
  }
  const ground = reliefInfo(battle, unit);
  const abilities = unit.machine === null ? traitNames(unit.creature, unit.path) : [];
  return {
    unitId: unit.id,
    side: ownerSide(unit),
    name: unitLabel(unit),
    count: unit.count,
    machine,
    stats,
    speedNote: unit.machine === null ? ui.speedNote : null,
    morale: unit.machine === null ? moraleOf(game, battle, unit) : null,
    luck: unit.machine === null ? luckOf(game, battle, unit) : null,
    effects,
    abilities,
    retaliation: unit.machine === null ? (unit.retaliationsLeft > 0 ? c.retaliate : c.retaliated) : null,
    level: unitLevelLines(battle, unit),
    relief: ground ? [ground.under] : [],
    fire: fireUnder(battle, unit),
    banner: bannerLine(battle, unit),
  };
}

export interface HeroCardModel {
  side: Side;
  name: string;
  classLevel: string;
  /** The hero's titles (RANK_TITLES keys), in the order they were taken. */
  ranks: readonly string[];
  primary: { label: string; value: number }[];
  mana: string;
  hasBook: boolean;
  castThisRound: boolean;
  spellsCast: { spell: string; name: string }[];
  skills: string[];
}

/** The skills that act in a battle, in this order (tactics, the machines, the offence and defence skills). */
const BATTLE_SKILLS = ["tactics", "artillery", "ballistics", "firstAid", "archery", "offense", "armorer", "resistance"];

/** The hero card of the side's hero, or null for a side without one. */
export function heroCardModel(game: GameState, battle: BattleState, side: Side): HeroCardModel | null {
  const heroId = battle.sides[side].heroId;
  const hero = heroId === null ? undefined : game.heroes.find((h) => h.id === heroId);
  if (!hero) return null;
  const b = heroBonuses(game, hero.id);
  const h = t.battle.heroCard;
  const cls = (t.heroClasses as Record<string, string>)[hero.classId] ?? hero.classId;
  const words = t.hero.levelUp.levelWords;
  const skills = BATTLE_SKILLS.flatMap((id) => {
    const level = sideSkillLevel(game, battle, side, id);
    const name = (t.skills as Record<string, { name: string } | undefined>)[id]?.name;
    return level > 0 && name ? [h.skillLine(name, words[level - 1])] : [];
  });
  return {
    side,
    name: hero.name,
    classLevel: h.classLevel(cls, hero.level),
    ranks: hero.ranks,
    primary: (["attack", "defense", "power", "knowledge"] as const).map((k) => ({ label: t.primary[k], value: total(b, k === "power" ? "spellPower" : k) })),
    mana: h.mana(hero.mana, maxMana(game, hero)),
    hasBook: !!hero.artifacts.equipped.spellbook,
    castThisRound: battle.sides[side].castThisRound,
    spellsCast: battle.sides[side].spellsCast.map((spell) => ({ spell, name: spellLabel(spell) })),
    skills,
  };
}

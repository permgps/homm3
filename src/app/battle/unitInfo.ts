// What the battle cards show: a stack (its stats with bonuses, active spell
// effects, morale and luck, abilities; a war machine's action and controller)
// and a hero (class, level, primary skills, mana, the spells of this battle).
// Pure reads of the state through the core queries; the cards are React (src/ui/battle).
import {
  CREATURES,
  HEROES,
  WAR_MACHINES,
  heroBonuses,
  isWarMachineId,
  luckOf,
  machineControlled,
  maxMana,
  moraleOf,
  ownerSide,
  sideSkillLevel,
  suppliedByCart,
  total,
  unitBonuses,
  type BattleState,
  type BattleUnit,
  type GameState,
  type Side,
} from "../../game";
import { creatureName, t } from "../../i18n";
import type { Dialog } from "../store";

/** Info card of a stack in a hero's army (outside battle): full health and ammunition. */
export function armyStackDialog(creature: string, count: number): Dialog {
  const d = CREATURES[creature];
  const s = t.battle.unitInfo;
  const lines = [
    s.count(count),
    s.attackDefense(d.attack, `${d.defense}`),
    s.damageSpeed(d.minDamage, d.maxDamage, d.speed),
    s.health(d.hp, d.hp),
  ];
  if (d.shots > 0) lines.push(s.shots(d.shots, d.shots));
  return { title: creatureName(creature), text: lines.join("\n"), icon: "battle", buttons: [{ label: t.common.close, primary: true }] };
}

/** The base numbers of a battle unit: its creature's, or its war machine's (a machine has no CREATURES row). */
export function unitBase(unit: BattleUnit): { attack: number; defense: number; minDamage: number; maxDamage: number; hp: number; speed: number; shots: number; sprite: string } {
  if (unit.machine !== null && isWarMachineId(unit.machine)) {
    const m = WAR_MACHINES[unit.machine].creatureStats;
    return { ...m, sprite: unit.machine };
  }
  const d = CREATURES[unit.creature];
  return d
    ? { attack: d.attack, defense: d.defense, minDamage: d.minDamage, maxDamage: d.maxDamage, hp: d.hp, speed: d.speed, shots: d.shots, sprite: d.sprite }
    : { attack: 0, defense: 0, minDamage: 0, maxDamage: 0, hp: 1, speed: 0, shots: 0, sprite: "" };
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

/** One active spell effect row of the stack card. */
export interface EffectRow {
  spell: string;
  name: string;
  /** Rounds left; null for an effect that lasts to the end of the battle. */
  rounds: number | null;
}

export interface UnitCardModel {
  unitId: number;
  side: Side;
  name: string;
  sprite: string;
  count: number;
  /** A war machine: what it does and who controls it. */
  machine: { acts: string; control: string } | null;
  stats: { label: string; value: string }[];
  morale: number | null;
  luck: number | null;
  effects: EffectRow[];
  abilities: string[];
  retaliation: string | null;
}

/** The spell behind an effect (a ray's per-cast source id "<spell>:<n>" gives its spell); null for a bonus that is no spell. */
function effectSpell(source: { kind: string; id?: string }): string | null {
  if (source.kind !== "spell" || typeof source.id !== "string") return null;
  const cut = source.id.indexOf(":");
  return cut < 0 ? source.id : source.id.slice(0, cut);
}

/** The stack card of a battle unit: stats with bonuses (base in brackets), effects, morale, luck, abilities. */
export function unitCardModel(game: GameState, battle: BattleState, unit: BattleUnit): UnitCardModel {
  const base = unitBase(unit);
  const bonuses = unitBonuses(game, battle, unit.id);
  const c = t.battle.card;
  const ui = t.ui.battle;
  const now = (type: "attack" | "defense" | "speed" | "hp", fallback: number) => (unit.count > 0 ? total(bonuses, type) : fallback);
  const hp = now("hp", base.hp);
  const stats = [
    { label: ui.attack, value: c.stat(now("attack", base.attack), base.attack) },
    { label: ui.defense, value: c.stat(now("defense", base.defense), base.defense) },
    { label: ui.damage, value: `${base.minDamage}–${base.maxDamage}` },
    { label: ui.health, value: c.health(unit.hp, hp) },
  ];
  if (unit.machine === null) stats.push({ label: ui.speed, value: c.stat(now("speed", base.speed), base.speed) });
  if (base.shots > 0 && unit.machine === null) {
    stats.push({ label: ui.shots, value: suppliedByCart(battle, ownerSide(unit)) ? c.shotsSupplied : c.shotsLeft(unit.shots, base.shots) });
  }
  const effects: EffectRow[] = [];
  for (const e of unit.effects) {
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
  const def = CREATURES[unit.creature];
  const abilities = unit.machine === null && def ? def.abilities.map((a) => (t.abilities as Record<string, { name: string } | undefined>)[a.id]?.name ?? a.id) : [];
  return {
    unitId: unit.id,
    side: ownerSide(unit),
    name: unitLabel(unit),
    sprite: base.sprite,
    count: unit.count,
    machine,
    stats,
    morale: unit.machine === null ? moraleOf(game, battle, unit) : null,
    luck: unit.machine === null ? luckOf(game, battle, unit) : null,
    effects,
    abilities,
    retaliation: unit.machine === null ? (unit.retaliationsLeft > 0 ? c.retaliate : c.retaliated) : null,
  };
}

export interface HeroCardModel {
  side: Side;
  name: string;
  sprite: string;
  classLevel: string;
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
    sprite: HEROES[hero.defId]?.portrait ?? hero.sprite,
    classLevel: h.classLevel(cls, hero.level),
    primary: (["attack", "defense", "power", "knowledge"] as const).map((k) => ({ label: t.primary[k], value: total(b, k === "power" ? "spellPower" : k) })),
    mana: h.mana(hero.mana, maxMana(game, hero)),
    hasBook: !!hero.artifacts.equipped.spellbook,
    castThisRound: battle.sides[side].castThisRound,
    spellsCast: battle.sides[side].spellsCast.map((spell) => ({ spell, name: spellLabel(spell) })),
    skills,
  };
}

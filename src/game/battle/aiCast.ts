// The battle AI and magic: what a spell is worth, the best one of the hero, and the best cast of a creature, which spends
// its turn on a spell of its own or on raising the fallen. docs/mechanics/battle-ai.md#casts-of-creatures
import type { BattleState, BattleUnit, GameState, Hex, Side } from "../core";
import { CREATURES, spellDef } from "../content";
import {
  AI_BUFF_VALUE_PERCENT,
  AI_CAST_MIN_VALUE,
  AI_CAST_VALUE_PER_MANA,
  AI_CONTROL_VALUE_PERCENT,
  AI_CREATURE_BUFF_VALUE_PERCENT,
  AI_SPELL_HORIZON_ROUNDS,
  AI_SUMMON_VALUE_PERCENT,
} from "../config";
import { affectedUnits, hasSpellBook, isImmune, manaCost, resistChance, schoolLevel, spellEffectValue, validTargets, type CasterRef } from "../magic";
import { reviveGain, reviveTargets } from "./abilities";
import { aiValueOf, damageValue, hpOf, signFor, type Scored } from "./aiScore";
import type { BattleAction } from "./events";
import { hexGeometry, hexIndex, hexNeighbors, inField } from "./hex";
import { missingHp } from "./machines";
import { alive } from "./rules";
import { castRefusal, casterSchoolLevel, creatureCastAims, ownerSide } from "./spells";

// ---------------------------------------------------------------------------
// What a spell is worth (docs/mechanics/battle-ai.md#formula, spellValue)

/** The spell id behind an effect on a unit (a ray's source id "<spell>:<n>" gives its spell). */
function effectSpell(source: { kind: string; id?: string }): string | null {
  if (source.kind !== "spell" || typeof source.id !== "string") return null;
  const cut = source.id.indexOf(":");
  return cut < 0 ? source.id : source.id.slice(0, cut);
}

/**
 * The expected value of the caster casting `spell` at `target` for its side: damage by the
 * AI value it kills (each enemy discounted by its resistance, own units in
 * full); a timed bonus by AI_BUFF_VALUE_PERCENT (a creature's by AI_CREATURE_BUFF_VALUE_PERCENT) of each affected stack's AI
 * value per round over at most AI_SPELL_HORIZON_ROUNDS rounds (nothing on a
 * stack that already carries it); control by AI_CONTROL_VALUE_PERCENT of the
 * target's AI value; a summon by AI_SUMMON_VALUE_PERCENT of the summoned
 * stack's; a heal or raise by the creatures and hit points restored. Help for
 * the enemy and harm to own units count against it; every other effect is 0.
 */
function spellValue(state: GameState, b: BattleState, caster: CasterRef, side: Side, spell: string, level: 0 | 1 | 2 | 3, target: Hex | null): number {
  const def = spellDef(spell);
  if (!def) return 0;
  const values = spellEffectValue(state, caster, spell, level, b);
  const units = affectedUnits(b, hexGeometry(b), caster, spell, target, level).filter((u) => !isImmune(u, spell));
  const buffPercent = caster.kind === "creature" ? AI_CREATURE_BUFF_VALUE_PERCENT : AI_BUFF_VALUE_PERCENT;
  const hostile = def.tags.includes("damage") || def.tags.includes("negative");
  let sum = 0;
  def.effects[level].forEach((effect, i) => {
    const v = values[i];
    switch (effect.kind) {
      case "damage": {
        const chain = def.effects[level].find((e) => e.kind === "chain");
        units.forEach((u, index) => {
          const falloff = chain?.kind === "chain" ? ((100 - chain.falloffPercent) / 100) ** index : 1;
          const sign = signFor(u, side);
          const keep = sign > 0 ? 1 - resistChance(state, b, u, spell) : 1;
          sum += sign * keep * damageValue(state, b, u, v.amount * falloff);
        });
        break;
      }
      case "bonus": {
        const rounds = Math.min(v.rounds ?? AI_SPELL_HORIZON_ROUNDS, AI_SPELL_HORIZON_ROUNDS);
        for (const u of units) {
          if (u.machine !== null || u.effects.some((e) => effectSpell(e.source) === spell)) continue;
          // A help spell helps its own side; a hostile one hurts the side it lands on.
          const helps = hostile ? ownerSide(u) !== side : ownerSide(u) === side;
          const keep = ownerSide(u) !== side ? 1 - resistChance(state, b, u, spell) : 1;
          sum += (helps ? 1 : -1) * keep * u.count * aiValueOf(u) * (buffPercent / 100) * rounds;
        }
        break;
      }
      case "control":
        for (const u of units) {
          if (u.machine !== null) continue;
          const sign = signFor(u, side);
          const keep = sign > 0 ? 1 - resistChance(state, b, u, spell) : 1;
          sum += sign * keep * u.count * aiValueOf(u) * (AI_CONTROL_VALUE_PERCENT / 100);
        }
        break;
      case "summon":
        sum += Math.floor(v.amount) * (CREATURES[effect.creature]?.aiValue ?? 0) * (AI_SUMMON_VALUE_PERCENT / 100);
        break;
      case "heal":
      case "resurrect":
        for (const u of units) {
          if (u.machine !== null) continue;
          const hp = hpOf(state, b, u);
          const lost = effect.kind === "resurrect" ? Math.max(0, u.initialCount - u.count) * hp : 0;
          const restored = Math.min(v.amount, missingHp(state, b, u) + lost);
          sum += -signFor(u, side) * (restored / hp) * aiValueOf(u);
        }
        break;
      default:
        break;
    }
  });
  return sum;
}

// ---------------------------------------------------------------------------
// The hero's spell

/** Hexes worth aiming an area spell at: every living unit's hexes and their neighbours, by index. */
function areaAims(b: BattleState): Hex[] {
  const seen = new Set<number>();
  for (const u of alive(b)) {
    for (const h of [{ x: u.x, y: u.y }, ...hexNeighbors(b, u)]) if (inField(b, h.x, h.y)) seen.add(hexIndex(b, h.x, h.y));
  }
  return [...seen].sort((p, q) => p - q).map((i) => ({ x: i % b.width, y: Math.floor(i / b.width) }));
}

/**
 * The best hero cast of the active unit's side, or null: when its hero has a
 * spell book, has not cast this round and can pay, every known battle spell
 * at every target (an area spell at the hexes of units and their neighbours)
 * is valued; the best whose value is at least max(AI_CAST_MIN_VALUE, mana
 * cost × AI_CAST_VALUE_PER_MANA) and that the rules accept is cast. Ties keep
 * the earlier spell of the hero's list, then the lower hex.
 */
export function bestSpell(state: GameState, b: BattleState, side: Side): BattleAction | null {
  const heroId = b.sides[side].heroId;
  const hero = heroId === null ? undefined : state.heroes.find((h) => h.id === heroId);
  if (!hero || !hasSpellBook(hero) || b.sides[side].castThisRound) return null;
  const caster = { kind: "hero" as const, side, heroId: hero.id };
  const geometry = hexGeometry(b);
  const candidates: { action: BattleAction; value: number }[] = [];
  for (const spell of hero.spells) {
    const def = spellDef(spell);
    if (!def || def.kind !== "battle") continue;
    const cost = manaCost(state, hero.id, spell);
    if (hero.mana < cost) continue;
    const level = schoolLevel(state, hero.id, spell);
    const area = def.target.area[level];
    const valid = validTargets(b, geometry, caster, spell, level);
    const aims: (Hex | null)[] = valid.length === 0 ? [null] : typeof area === "object" ? areaAims(b).filter((h) => valid.some((v) => v.x === h.x && v.y === h.y)) : valid;
    const threshold = Math.max(AI_CAST_MIN_VALUE, cost * AI_CAST_VALUE_PER_MANA);
    let best: { action: BattleAction; value: number } | null = null;
    for (const target of aims) {
      const value = spellValue(state, b, caster, side, spell, level, target);
      if (value >= threshold && (!best || value > best.value)) best = { action: { type: "cast", spell, target }, value };
    }
    if (best) candidates.push(best);
  }
  // The most valuable first (a stable sort keeps the hero's spell order among equals).
  candidates.sort((x, y) => y.value - x.value);
  for (const c of candidates) if (c.action.type === "cast" && castRefusal(state, b, c.action) === null) return c.action;
  return null;
}

// ---------------------------------------------------------------------------
// The cast of a creature

/**
 * The best thing the unit can do with its turn besides striking: a spell of its own by the measure of a hero's, or
 * raising the fallen by the AI value of the health it gives back. The first spell of its list and the lower target of
 * equal ones; null when nothing it can do is worth more than 0.
 */
export function bestCreatureCast(state: GameState, b: BattleState, unit: BattleUnit): Scored | null {
  let best: Scored | null = null;
  const offer = (action: BattleAction, score: number, targetId: number, hex: number) => {
    if (score > 0 && (!best || score > best.score)) best = { action, score, targetId, hex };
  };
  if (unit.castsLeft > 0) {
    const caster: CasterRef = { kind: "creature", unitId: unit.id };
    for (const { spell, target } of creatureCastAims(b, unit)) {
      const action: BattleAction = { type: "creatureCast", spell, target };
      if (castRefusal(state, b, action) !== null) continue;
      const level = casterSchoolLevel(state, b, caster, spell) as 0 | 1 | 2 | 3;
      offer(action, spellValue(state, b, caster, unit.side, spell, level, target), -1, hexIndex(b, target.x, target.y));
    }
  }
  for (const target of reviveTargets(state, b, unit)) {
    const { hp } = reviveGain(state, b, unit, target);
    offer({ type: "reviveAlly", targetId: target.id }, (hp / hpOf(state, b, target)) * aiValueOf(target), target.id, hexIndex(b, target.x, target.y));
  }
  return best;
}

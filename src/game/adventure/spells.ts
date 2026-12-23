// Adventure spells on the map: what a cast needs (a target tile, an own town)
// and what it does — reveals for the player, timed hero states (disguise,
// flight, water walking), the jump to a tile and the jump to an own town. The
// payment is magic/adventure.ts's. docs/mechanics/adventure-spells.md#formula
import { inBounds, tileIndex, type CommandOutcome, type GameState, type Point, type Rejection, type Reveal, type TownObject } from "../core";
import { TERRAIN, spellDef, spellIds, type SpellEffectSpec } from "../content";
import { addEffect, scoutingRadius, type HeroEvent } from "../hero";
import { adventurePaymentRefusal, payAdventureSpell, schoolLevel, spellPower, type MagicEvent } from "../magic";
import { isGarrisonHero, leaveTowns, type TownEvent } from "../town";
import { CELL_FREE, buildOccupancy, isExplored, reveal } from "../world";
import type { AdventureEvent } from "./events";
import { visitObject } from "./objects";

type SpellEvent = AdventureEvent | HeroEvent | MagicEvent | TownEvent;

/** The effects of `spell` at the hero's school level (empty for an unknown hero or spell). */
function effectsAt(state: GameState, heroId: number, spell: string): SpellEffectSpec[] {
  const def = spellDef(spell);
  if (!def || !state.heroes.some((h) => h.id === heroId)) return [];
  return def.effects[schoolLevel(state, heroId, spell)];
}

/** The spell whose effects jump to an own town (the content table names it, not this code). */
function townJumpSpell(): string | null {
  return spellIds().find((id) => spellDef(id)!.effects.some((level) => level.some((e) => e.kind === "townTeleport"))) ?? null;
}

/** Own towns of the hero's player whose entrance is free: no visiting hero and no hero on it. */
function freeOwnTowns(state: GameState, heroId: number): TownObject[] {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero) return [];
  return state.objects.filter(
    (o): o is TownObject =>
      o.kind === "town" && o.owner === hero.owner && o.visitingHeroId === null && !state.heroes.some((h) => h.x === o.x && h.y === o.y && !isGarrisonHero(state, h.id)),
  );
}

/**
 * Where the hero's town jump may go: with `choose` (advanced and expert) every
 * own town with a free entrance, by id; without it the one the rule picks — the
 * nearest by squared straight distance to the entrance, ties the lower id — or
 * none. Pure. docs/mechanics/adventure-spells.md#what-we-adopt
 */
export function townPortalChoice(state: GameState, heroId: number): { choose: boolean; towns: number[] } {
  const hero = state.heroes.find((h) => h.id === heroId);
  const spell = townJumpSpell();
  if (!hero || spell === null) return { choose: false, towns: [] };
  const jump = effectsAt(state, heroId, spell).find((e) => e.kind === "townTeleport");
  const choose = jump?.kind === "townTeleport" && jump.choose;
  const towns = freeOwnTowns(state, heroId).sort((a, b) => a.id - b.id);
  if (choose) return { choose, towns: towns.map((t) => t.id) };
  const d = (t: TownObject) => (t.x - hero.x) ** 2 + (t.y - hero.y) ** 2;
  const nearest = towns.reduce<TownObject | null>((best, t) => (best === null || d(t) < d(best) ? t : best), null);
  return { choose: false, towns: nearest ? [nearest.id] : [] };
}

/** Why the effects refuse the target, or null: a jump's tile (in range, explored, free, passable) or a town to go to; no target for the other spells. */
function targetRefusal(state: GameState, heroId: number, effects: SpellEffectSpec[], target: Point | null): Rejection | null {
  const hero = state.heroes.find((h) => h.id === heroId)!;
  const jump = effects.find((e) => e.kind === "mapTeleport");
  const portal = effects.some((e) => e.kind === "townTeleport");
  // A garrison hero is off the map: it makes no map jump (our value).
  if ((jump || portal) && isGarrisonHero(state, heroId)) return "rule";
  if (jump?.kind === "mapTeleport") {
    if (!target || typeof target.x !== "number" || typeof target.y !== "number" || !inBounds(state.map, target.x, target.y)) return "rule";
    const dx = target.x - hero.x;
    const dy = target.y - hero.y;
    if ((dx === 0 && dy === 0) || Math.abs(dx) > jump.rangeOther || dy < -jump.rangeUp || dy > jump.rangeOther) return "rule";
    if (!isExplored(state.map, state.players[hero.owner], target.x, target.y)) return "rule";
    const occ = buildOccupancy(state);
    const i = tileIndex(state.map, target.x, target.y);
    if (occ.cell[i] !== CELL_FREE || occ.heroAt[i] !== -1 || !TERRAIN[state.map.tiles[i].terrain].passable) return "rule";
    return null;
  }
  if (target !== null) return "rule";
  if (portal && townPortalChoice(state, heroId).towns.length === 0) return "rule";
  return null;
}

/**
 * Whether the hero may cast `spell` at `target` now (the shell's first-tap
 * preview; castAdventureSpell checks through it): "invalid" for an unknown
 * hero or spell; "rule" — no book, the spell not known or not an adventure
 * spell, today's casts used up, a garrison hero's jump, a jump tile out of
 * range, unexplored, taken or not passable, a target given to a spell that
 * takes none, no own town with a free entrance for the town jump; "resources"
 * — too little mana or movement. Pure. docs/mechanics/adventure-spells.md#formula
 */
export function adventureSpellCheck(state: GameState, heroId: number, spell: string, target: Point | null): { ok: true } | { ok: false; reason: Rejection } {
  const pay = adventurePaymentRefusal(state, heroId, spell);
  if (pay === "invalid" || pay === "rule") return { ok: false, reason: pay };
  const refusal = targetRefusal(state, heroId, effectsAt(state, heroId, spell), target);
  if (refusal) return { ok: false, reason: refusal };
  if (pay) return { ok: false, reason: pay };
  return { ok: true };
}

/** The hero lands on `to`: leaves its town, moves, clears its route, explores around itself. */
function land(state: GameState, heroId: number, to: Point, events: SpellEvent[]): void {
  const hero = state.heroes.find((h) => h.id === heroId)!;
  const from = { x: hero.x, y: hero.y };
  leaveTowns(state, heroId);
  hero.x = to.x;
  hero.y = to.y;
  hero.path = [];
  events.push({ type: "heroMoved", heroId, from, to: { x: to.x, y: to.y } });
  if (reveal(state.map, state.players[hero.owner], to.x, to.y, scoutingRadius(state, heroId))) events.push({ type: "fogChanged" });
}

/** Adds or renews the player's reveal: one entry per kind, one per hero for stack sizes. */
function addReveal(state: GameState, owner: number, entry: Reveal): void {
  const player = state.players[owner];
  player.revealed = player.revealed.filter((r) => !(r.kind === entry.kind && (entry.kind !== "stackCounts" || r.heroId === entry.heroId)));
  player.revealed.push(entry);
}

/**
 * The hero casts an adventure spell: refused (adventureSpellCheck; for the
 * town jump also a `townId` that is not among townPortalChoice's towns, or no
 * `townId` when the hero chooses) before any change; else the hero pays
 * (payAdventureSpell, its `adventureSpellCast` event first) and the effects of
 * its school level apply: reveals for its player until the last day, timed
 * hero states, a jump to the tile (no battle with a stack next to it) or to the
 * town (its visit follows). Mutates. docs/mechanics/adventure-spells.md#formula
 */
export function castAdventureSpell(state: GameState, heroId: number, spell: string, target: Point | null, townId?: number): CommandOutcome<SpellEvent> {
  const check = adventureSpellCheck(state, heroId, spell, target);
  if (!check.ok) return check;
  const effects = effectsAt(state, heroId, spell);
  let townTo: TownObject | null = null;
  if (effects.some((e) => e.kind === "townTeleport")) {
    const choice = townPortalChoice(state, heroId);
    const id = townId ?? (choice.choose ? undefined : choice.towns[0]);
    if (id === undefined || !choice.towns.includes(id)) return { ok: false, reason: "rule" };
    townTo = state.objects.find((o): o is TownObject => o.kind === "town" && o.id === id)!;
  } else if (townId !== undefined) {
    return { ok: false, reason: "rule" };
  }

  const hero = state.heroes.find((h) => h.id === heroId)!;
  const power = spellPower(state, { kind: "hero", side: 0, heroId });
  const paid = payAdventureSpell(state, heroId, spell);
  if (!paid.ok) return paid;
  const events: SpellEvent[] = [...paid.events];
  let shown = false;
  for (const e of effects) {
    switch (e.kind) {
      case "reveal": {
        const until = state.day + e.days - 1;
        const radius = e.radiusPerPower !== undefined ? Math.max(e.radiusMin ?? 0, e.radiusPerPower * power) : undefined;
        addReveal(state, hero.owner, e.reveal === "stackCounts" ? { kind: e.reveal, until, heroId, radius } : { kind: e.reveal, until });
        shown = true;
        break;
      }
      case "heroEffect":
        events.push(...addEffect(state, heroId, e.bonus, { kind: "spell", id: spell }));
        break;
      case "mapTeleport":
        if (target) land(state, heroId, target, events);
        break;
      case "townTeleport":
        if (townTo) {
          land(state, heroId, townTo, events);
          events.push(...visitObject(state, hero, townTo));
        }
        break;
      default:
        break;
    }
  }
  if (shown) events.push({ type: "objectsChanged" });
  return { ok: true, events };
}

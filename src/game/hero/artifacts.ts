// Artifacts on the paper doll: equip, unequip, take apart, hand over, give.
// A combination assembles inside equip when its last part is equipped and is
// taken apart by disassembleArtifact; its other parts' slots are locked while
// it is assembled. docs/mechanics/artifacts.md#formula
import type { ArtifactLocation, CommandOutcome, GameState, Hero, SlotId } from "../core";
import { SLOT_IDS } from "../core";
import { ARTIFACTS, SLOT_KIND_OF, artifactDef, type ArtifactDef } from "../content";
import { HERO_MEETING_DISTANCE } from "../config";
import { sameTownHeroes } from "./army";
import type { HeroEvent } from "./events";

type Outcome = CommandOutcome<HeroEvent>;

const refuse = (): Outcome => ({ ok: false, reason: "invalid" });

const isSlot = (s: unknown): s is SlotId => typeof s === "string" && (SLOT_IDS as string[]).includes(s);

/** Does the artifact definition fit this slot? War-machine slots fit no artifact, the spell book slot only the spell book. */
function fits(def: ArtifactDef, slot: SlotId): boolean {
  const kind = SLOT_KIND_OF[slot];
  return kind !== "warMachine" && kind === def.slot;
}

/** The index of the combination's main part: the first part, in `parts` order, whose kind is the combination's own. */
function mainIndex(def: ArtifactDef): number {
  return (def.parts ?? []).findIndex((p) => artifactDef(p)?.slot === def.slot);
}

/** Is this slot empty and unlocked? */
function isFree(hero: Hero, slot: SlotId): boolean {
  return hero.artifacts.equipped[slot] === undefined && !hero.artifacts.locked.includes(slot);
}

/**
 * The slots an assembled combination locks, one per part other than its main
 * part, in `parts` order: for each, the first free slot (in SLOT_IDS order,
 * not `taken`) that fits that part's kind. Null when some part finds none.
 */
function pickLocks(hero: Hero, def: ArtifactDef, taken: SlotId[]): SlotId[] | null {
  const parts = def.parts ?? [];
  const main = mainIndex(def);
  const picked: SlotId[] = [];
  for (let i = 0; i < parts.length; i++) {
    if (i === main) continue;
    const partDef = artifactDef(parts[i]);
    const slot = partDef && SLOT_IDS.find((s) => isFree(hero, s) && fits(partDef, s) && !taken.includes(s) && !picked.includes(s));
    if (!slot) return null;
    picked.push(slot);
  }
  return picked;
}

/**
 * The slots an assembled combination holds locked, one per part other than the
 * main part, in `parts` order: for each, the first slot of hero.artifacts.locked
 * (in SLOT_IDS order) that fits that part's kind. Null when some part finds none.
 */
function heldLocks(hero: Hero, def: ArtifactDef): SlotId[] | null {
  const parts = def.parts ?? [];
  const main = mainIndex(def);
  const held = SLOT_IDS.filter((s) => hero.artifacts.locked.includes(s));
  const out: SlotId[] = [];
  for (let i = 0; i < parts.length; i++) {
    if (i === main) continue;
    const partDef = artifactDef(parts[i]);
    const slot = partDef && held.find((s) => fits(partDef, s) && !out.includes(s));
    if (!slot) return null;
    out.push(slot);
  }
  return out;
}

const unlock = (hero: Hero, slots: SlotId[]): void => {
  hero.artifacts.locked = hero.artifacts.locked.filter((s) => !slots.includes(s));
};

/** Where an artifact leaves from: its id and definition, or null when the location holds nothing movable. */
function sourceOf(hero: Hero, from: ArtifactLocation): { id: string; def: ArtifactDef } | null {
  let id: string | undefined;
  if ("slot" in from) {
    if (!isSlot(from.slot) || SLOT_KIND_OF[from.slot] === "warMachine" || SLOT_KIND_OF[from.slot] === "spellbook") return null;
    if (hero.artifacts.locked.includes(from.slot)) return null;
    id = hero.artifacts.equipped[from.slot];
  } else {
    id = Number.isInteger(from.backpack) ? hero.artifacts.backpack[from.backpack] : undefined;
  }
  const def = id === undefined ? undefined : artifactDef(id);
  return id !== undefined && def && def.slot !== "spellbook" ? { id, def } : null;
}

/** Takes the artifact out of its place (releasing a combination's locks). */
function remove(hero: Hero, from: ArtifactLocation, def: ArtifactDef): void {
  if ("slot" in from) {
    delete hero.artifacts.equipped[from.slot];
    if (def.parts?.length) {
      const held = heldLocks(hero, def);
      if (held) unlock(hero, held);
    }
  } else {
    hero.artifacts.backpack.splice(from.backpack, 1);
  }
}

/** Puts an assembled combination (or any artifact) into a free slot, locking the slots of a combination's other parts. Null when it cannot be done. */
function place(hero: Hero, slot: SlotId, id: string, def: ArtifactDef): boolean {
  let locks: SlotId[] = [];
  if (def.parts?.length) {
    const picked = pickLocks(hero, def, [slot]);
    if (!picked) return false;
    locks = picked;
  }
  hero.artifacts.equipped[slot] = id;
  hero.artifacts.locked.push(...locks);
  return true;
}

/**
 * The assembly step: while the hero's worn parts (unlocked equipped artifacts) complete a combination, the
 * parts leave the doll, the combination takes its main part's slot and locks one slot per other part; returns
 * one artifactAssembled per combination assembled, or [] when none is complete. `placed` names the slots that
 * were just filled (an equip, a pick-up, loot): then only a combination that has the artifact now in one of
 * them among its parts assembles, so parts taken apart by disassembleArtifact stay apart until one of them is
 * put on again (docs/mechanics/artifacts.md#formula: "the combination that has this artifact among its parts").
 * Equipping and a map pick-up both end here, so artifactAssembled is built by this module only. Mutates.
 */
export function assembleCompleted(state: GameState, heroId: number, placed?: readonly SlotId[]): HeroEvent[] {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero) return [];
  const events: HeroEvent[] = [];
  const table = ARTIFACTS as Record<string, ArtifactDef>;
  // The artifacts just put on (worn, not locked): a combination must have one of them among its parts.
  const fresh = placed
    ?.filter((s) => !hero.artifacts.locked.includes(s))
    .map((s) => hero.artifacts.equipped[s])
    .filter((a): a is string => a !== undefined);
  for (let again = true; again; ) {
    again = false;
    for (const [cid, def] of Object.entries(table)) {
      if (!def.parts?.length || mainIndex(def) < 0) continue;
      if (fresh && !def.parts.some((p) => fresh.includes(p))) continue;
      const worn = Object.entries(hero.artifacts.equipped).filter(([slot]) => !hero.artifacts.locked.includes(slot as SlotId));
      if (!def.parts.every((p) => worn.some(([, a]) => a === p))) continue;
      const slotOf = (part: string) => SLOT_IDS.find((s) => hero.artifacts.equipped[s] === part && !hero.artifacts.locked.includes(s));
      const mainSlot = slotOf(def.parts[mainIndex(def)]);
      if (!mainSlot) continue;
      for (const part of def.parts) {
        const s = slotOf(part);
        if (s) delete hero.artifacts.equipped[s];
      }
      place(hero, mainSlot, cid, def);
      events.push({ type: "artifactAssembled", heroId, artifact: cid, slot: mainSlot });
      again = true;
      break;
    }
  }
  return events;
}

/**
 * Moves an artifact from a slot or a backpack place onto a doll slot. The slot
 * must fit the artifact's kind and not be locked; an occupied slot swaps (the
 * displaced artifact takes the place the new one left: a backpack place, or the
 * source slot when it fits there, else the end of the backpack), refused when
 * either artifact is an assembled combination. An assembled combination needs a
 * free slot per other part and locks them. When the equipped artifact completes
 * a combination, the combination assembles at once: the parts leave the doll,
 * the combination takes its main part's slot and locks one slot per other part.
 * Emits artifactEquipped, then artifactAssembled. Mutates after validating.
 */
export function equip(state: GameState, heroId: number, from: ArtifactLocation, to: SlotId): Outcome {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero || !isSlot(to) || SLOT_KIND_OF[to] === "warMachine") return refuse();
  const source = sourceOf(hero, from);
  if (!source || !fits(source.def, to) || hero.artifacts.locked.includes(to)) return refuse();
  if ("slot" in from && from.slot === to) return refuse();
  const { id, def } = source;
  const occupant = hero.artifacts.equipped[to];
  const occupantDef = occupant === undefined ? undefined : artifactDef(occupant);
  if (occupant !== undefined && (!occupantDef || occupantDef.parts?.length || def.parts?.length)) return refuse();
  if (def.parts?.length) {
    // An assembled combination: the slots of its other parts must be free once it has left its place.
    const probe: Hero = JSON.parse(JSON.stringify(hero));
    remove(probe, from, def);
    if (!place(probe, to, id, def)) return refuse();
  }

  const events: HeroEvent[] = [];
  remove(hero, from, def);
  if (occupant !== undefined && occupantDef) {
    // The displaced artifact goes where the new one came from.
    if ("backpack" in from) hero.artifacts.backpack.splice(from.backpack, 0, occupant);
    else if (fits(occupantDef, from.slot)) hero.artifacts.equipped[from.slot] = occupant;
    else hero.artifacts.backpack.push(occupant);
    delete hero.artifacts.equipped[to];
  }
  place(hero, to, id, def);
  events.push({ type: "artifactEquipped", heroId, artifact: id, slot: to });

  // The equipped part may have completed its combination (only that one: parts taken apart stay apart).
  if (!def.parts?.length) events.push(...assembleCompleted(state, heroId, [to]));
  return { ok: true, events };
}

/**
 * Takes the artifact in a slot off, to the end of the backpack. Refused for an
 * empty or locked slot, a war-machine slot and the spell book. An assembled
 * combination goes whole and releases the slots it locked. Mutates after validating.
 */
export function unequip(state: GameState, heroId: number, slot: SlotId): Outcome {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero || !isSlot(slot)) return refuse();
  const source = sourceOf(hero, { slot });
  if (!source) return refuse();
  remove(hero, { slot }, source.def);
  hero.artifacts.backpack.push(source.id);
  return { ok: true, events: [{ type: "artifactUnequipped", heroId, artifact: source.id, slot }] };
}

/**
 * Takes the assembled combination in a slot apart: its main part goes back to
 * that slot, each other part to the slot it unlocks. Refused unless the slot
 * holds an assembled combination. Emits artifactDisassembled. Mutates after validating.
 */
export function disassembleArtifact(state: GameState, heroId: number, slot: SlotId): Outcome {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (!hero || !isSlot(slot) || hero.artifacts.locked.includes(slot)) return refuse();
  const id = hero.artifacts.equipped[slot];
  const def = id === undefined ? undefined : artifactDef(id);
  if (id === undefined || !def?.parts?.length) return refuse();
  const main = mainIndex(def);
  const held = heldLocks(hero, def);
  if (main < 0 || !held) return refuse();
  unlock(hero, held);
  let next = 0;
  def.parts.forEach((part, i) => {
    hero.artifacts.equipped[i === main ? slot : held[next++]] = part;
  });
  return { ok: true, events: [{ type: "artifactDisassembled", heroId, artifact: id, slot }] };
}

/**
 * Hands an artifact from one hero's slot or backpack to another hero of the
 * same owner on an adjacent tile, or between the garrison hero and the visiting
 * hero of one town (docs/mechanics/garrison.md#what-we-adopt): to the end of the receiver's backpack, or to
 * a fitting empty slot (locks included). The spell book and the catapult never
 * move; another war machine moves only to the receiver's empty place of that
 * machine. Never assembles. Emits artifactTransferred. Mutates after validating.
 */
export function transferArtifact(
  state: GameState,
  fromHeroId: number,
  toHeroId: number,
  from: ArtifactLocation,
  to: ArtifactLocation,
): Outcome {
  const giver = state.heroes.find((h) => h.id === fromHeroId);
  const taker = state.heroes.find((h) => h.id === toHeroId);
  if (!giver || !taker || giver === taker || giver.owner !== taker.owner) return refuse();
  const adjacent = Math.max(Math.abs(giver.x - taker.x), Math.abs(giver.y - taker.y)) === HERO_MEETING_DISTANCE;
  if (!adjacent && !sameTownHeroes(state, giver, taker)) return refuse();
  if ("slot" in from && isSlot(from.slot) && SLOT_KIND_OF[from.slot] === "warMachine") {
    // A ballista, ammo cart or first aid tent goes to the receiver's empty place of the same machine, never to a
    // backpack; the catapult never moves (docs/mechanics/hero-meeting.md#what-we-adopt).
    const machine = giver.artifacts.equipped[from.slot];
    if (machine === undefined || from.slot === "catapult" || !("slot" in to) || to.slot !== from.slot || taker.artifacts.equipped[to.slot] !== undefined) return refuse();
    delete giver.artifacts.equipped[from.slot];
    taker.artifacts.equipped[to.slot] = machine;
    return { ok: true, events: [{ type: "artifactTransferred", fromHeroId, toHeroId, artifact: machine, to: { slot: to.slot } }] };
  }
  const source = sourceOf(giver, from);
  if (!source) return refuse();
  const { id, def } = source;
  if ("slot" in to) {
    if (!isSlot(to.slot) || !fits(def, to.slot) || !isFree(taker, to.slot)) return refuse();
    const probe: Hero = JSON.parse(JSON.stringify(taker));
    if (!place(probe, to.slot, id, def)) return refuse();
  }
  remove(giver, from, def);
  let landed: ArtifactLocation;
  if ("slot" in to) {
    place(taker, to.slot, id, def);
    landed = { slot: to.slot };
  } else {
    taker.artifacts.backpack.push(id);
    landed = { backpack: taker.artifacts.backpack.length - 1 };
  }
  return { ok: true, events: [{ type: "artifactTransferred", fromHeroId, toHeroId, artifact: id, to: landed }] };
}

/**
 * Puts an artifact on the hero: into the first free, unlocked fitting slot (doll
 * order), else onto the end of the backpack; returns where it went. A part that
 * completes a combination is put on like any other: giveArtifact never
 * assembles, so a caller that may have put on a last part runs assembleCompleted
 * straight after with the slot it went to, and passes on its events. The caller has validated the hero and
 * the id. Emits no event. Mutates.
 */
export function giveArtifact(state: GameState, heroId: number, artifact: string): ArtifactLocation {
  const hero = state.heroes.find((h) => h.id === heroId);
  const def = artifactDef(artifact);
  if (!hero || !def) throw new Error(`Cannot give artifact ${artifact} to hero ${heroId}`);
  const slot = SLOT_IDS.find((s) => isFree(hero, s) && fits(def, s));
  if (slot && place(hero, slot, artifact, def)) return { slot };
  hero.artifacts.backpack.push(artifact);
  return { backpack: hero.artifacts.backpack.length - 1 };
}

/**
 * Takes every artifact of `ids` off the hero, worn or in the backpack, and returns them in the order of `ids`; a
 * combination made of them comes off whole and counts as its parts. The caller decides where they go. Mutates.
 */
export function stripArtifacts(hero: Hero, ids: readonly string[]): string[] {
  const taken: string[] = [];
  const take = (from: ArtifactLocation, id: string | undefined): boolean => {
    const def = id === undefined ? undefined : artifactDef(id);
    if (id === undefined || !def) return false;
    const parts = def.parts?.length ? def.parts : [id];
    if (!parts.every((part) => ids.includes(part))) return false;
    remove(hero, from, def);
    taken.push(...parts);
    return true;
  };
  for (const slot of SLOT_IDS) take({ slot }, hero.artifacts.equipped[slot]);
  for (let i = 0; i < hero.artifacts.backpack.length; ) if (!take({ backpack: i }, hero.artifacts.backpack[i])) i++;
  return taken.sort((a, b) => ids.indexOf(a) - ids.indexOf(b));
}

// Artifacts: equipping, taking off, combinations, transfer, slots.
// Test artifacts are injected into ARTIFACTS and removed again after each case.
import { afterEach, describe, expect, it } from "vitest";
import { assembleCompleted, disassembleArtifact, equip, giveArtifact, transferArtifact, unequip } from ".";
import { SLOT_IDS, type GameState, type Hero, type SlotId } from "../core";
import { ARTIFACTS, SLOT_KIND_OF, type ArtifactDef } from "../content";
import { heroBonuses, total } from "../bonus";
import { addHero, addTown, flatWorld } from "../testing";

const table = ARTIFACTS as Record<string, ArtifactDef>;
const injected: string[] = [];

const bonus = (type: "attack" | "defense" | "knowledge" | "spellPower" | "luck" | "morale", value: number): ArtifactDef["bonuses"][number] => ({
  type,
  value,
  mode: "add",
  duration: { kind: "permanent" },
});

function inject(id: string, def: Partial<ArtifactDef> & Pick<ArtifactDef, "slot">): void {
  table[id] = { class: "minor", value: 1000, bonuses: [], ...def };
  injected.push(id);
}

/** brief: docs/mechanics/artifacts.md#tests — the example artifacts. */
function injectExamples(): void {
  inject("helmA", { slot: "head", bonuses: [bonus("knowledge", 1)] });
  inject("amuletB", { slot: "neck", bonuses: [bonus("spellPower", 1)] });
  inject("crownC", { slot: "head", parts: ["helmA", "amuletB"], bonuses: [bonus("attack", 2)] });
  inject("ringD", { slot: "ring", bonuses: [bonus("defense", 1)] });
  inject("charmE", { slot: "misc", bonuses: [bonus("luck", 1)] });
  inject("swordF", { slot: "hand", bonuses: [bonus("attack", 2)] });
  inject("hoodG", { slot: "head" });
  inject("amuletB2", { slot: "neck" });
  inject("shoulderS", { slot: "shoulders" });
  inject("bootsT", { slot: "feet" });
  inject("torsoU", { slot: "torso" });
  // A combination of three miscellaneous parts.
  inject("trinket1", { slot: "misc", bonuses: [bonus("morale", 1)] });
  inject("trinket2", { slot: "misc" });
  inject("trinket3", { slot: "misc" });
  inject("setM", { slot: "misc", parts: ["trinket1", "trinket2", "trinket3"], bonuses: [bonus("luck", 2)] });
}

afterEach(() => {
  for (const id of injected.splice(0)) delete table[id];
});

function world(): { state: GameState; hero: Hero; other: Hero } {
  injectExamples();
  const state = flatWorld(16, 16);
  const hero = addHero(state, { x: 3, y: 8 });
  const other = addHero(state, { x: 4, y: 8 });
  return { state, hero, other };
}

const attack = (state: GameState, hero: Hero) => total(heroBonuses(state, hero.id), "attack");

describe("equip", () => {
  it("puts a backpack artifact into a fitting slot", () => {
    const { state, hero } = world();
    hero.artifacts.backpack = ["ringD", "swordF", "charmE"];
    // brief: docs/mechanics/artifacts.md#tests — ringD to ring2, swordF to leftHand, charmE to misc4
    expect(equip(state, hero.id, { backpack: 0 }, "ring2")).toEqual({ ok: true, events: [{ type: "artifactEquipped", heroId: hero.id, artifact: "ringD", slot: "ring2" }] });
    expect(equip(state, hero.id, { backpack: 0 }, "leftHand").ok).toBe(true);
    expect(equip(state, hero.id, { backpack: 0 }, "misc4").ok).toBe(true);
    expect(hero.artifacts.equipped).toEqual({ ring2: "ringD", leftHand: "swordF", misc4: "charmE" });
    expect(hero.artifacts.backpack).toEqual([]);
  });

  it("refuses a non-fitting, a locked and a war-machine slot and leaves the state unchanged", () => {
    const { state, hero } = world();
    hero.artifacts.backpack = ["ringD", "swordF"];
    hero.artifacts.locked = ["neck"];
    hero.artifacts.backpack.push("amuletB2");
    const before = JSON.stringify(state);
    // brief: docs/mechanics/artifacts.md#tests — ringD to head and swordF to ballista are refused
    expect(equip(state, hero.id, { backpack: 0 }, "head")).toEqual({ ok: false, reason: "invalid" });
    expect(equip(state, hero.id, { backpack: 1 }, "ballista").ok).toBe(false);
    expect(equip(state, hero.id, { backpack: 2 }, "neck").ok).toBe(false);
    expect(equip(state, hero.id, { backpack: 7 }, "ring1").ok).toBe(false);
    expect(equip(state, 99999, { backpack: 0 }, "ring1").ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });

  it("unequip puts the artifact at the end of the backpack", () => {
    const { state, hero } = world();
    hero.artifacts.equipped = { ring2: "ringD" };
    hero.artifacts.backpack = ["charmE"];
    // brief: docs/mechanics/artifacts.md#tests — backpack [charmE, ringD], ring2 empty
    expect(unequip(state, hero.id, "ring2")).toEqual({ ok: true, events: [{ type: "artifactUnequipped", heroId: hero.id, artifact: "ringD", slot: "ring2" }] });
    expect(hero.artifacts.backpack).toEqual(["charmE", "ringD"]);
    expect(hero.artifacts.equipped.ring2).toBeUndefined();
    const before = JSON.stringify(state);
    expect(unequip(state, hero.id, "ring2").ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });

  it("an equipped artifact's bonus counts, a backpack artifact's does not, and it is gone after unequip", () => {
    const { state, hero } = world();
    hero.artifacts.backpack = ["swordF"];
    // brief: docs/mechanics/artifacts.md#tests — attack 2, with swordF 4, after unequip 2
    expect(attack(state, hero)).toBe(2);
    equip(state, hero.id, { backpack: 0 }, "rightHand");
    expect(attack(state, hero)).toBe(4);
    expect(heroBonuses(state, hero.id).some((b) => b.source.kind === "artifact" && b.source.id === "swordF")).toBe(true);
    unequip(state, hero.id, "rightHand");
    expect(attack(state, hero)).toBe(2);
  });

  it("swaps with the artifact in the slot", () => {
    const { state, hero } = world();
    hero.artifacts.equipped = { head: "helmA" };
    hero.artifacts.backpack = ["hoodG"];
    // brief: docs/mechanics/artifacts.md#tests — head holds hoodG, backpack index 0 holds helmA
    expect(equip(state, hero.id, { backpack: 0 }, "head").ok).toBe(true);
    expect(hero.artifacts.equipped.head).toBe("hoodG");
    expect(hero.artifacts.backpack).toEqual(["helmA"]);
  });

  it("swaps two artifacts between two slots of one kind", () => {
    const { state, hero } = world();
    inject("ringH", { slot: "ring" });
    hero.artifacts.equipped = { ring1: "ringD", ring2: "ringH" };
    expect(equip(state, hero.id, { slot: "ring1" }, "ring2").ok).toBe(true);
    expect(hero.artifacts.equipped).toEqual({ ring1: "ringH", ring2: "ringD" });
  });

  it("the spell book cannot be unequipped, moved or replaced", () => {
    const { state, hero } = world();
    hero.artifacts.equipped = { spellbook: "spellbook" };
    hero.artifacts.backpack = ["spellbook"];
    const before = JSON.stringify(state);
    // brief: docs/mechanics/artifacts.md#tests — unequip(spellbook) and equipping into spellbook are refused
    expect(unequip(state, hero.id, "spellbook").ok).toBe(false);
    expect(equip(state, hero.id, { backpack: 0 }, "spellbook").ok).toBe(false);
    expect(equip(state, hero.id, { slot: "spellbook" }, "misc1").ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });

  it("giveArtifact returns the slot it took, or the last backpack index when the slot is taken", () => {
    const { state, hero } = world();
    // brief: docs/mechanics/artifacts.md#tests — ringD with both rings free goes to ring1; with both full to the backpack end
    expect(giveArtifact(state, hero.id, "ringD")).toEqual({ slot: "ring1" });
    expect(giveArtifact(state, hero.id, "ringD")).toEqual({ slot: "ring2" });
    expect(giveArtifact(state, hero.id, "ringD")).toEqual({ backpack: 0 });
    expect(giveArtifact(state, hero.id, "charmE")).toEqual({ slot: "misc1" });
    expect(hero.artifacts.backpack).toEqual(["ringD"]);
  });

  it("giveArtifact puts on the last part of a combination without assembling it; the caller's assembleCompleted does", () => {
    const { state, hero } = world();
    hero.artifacts.equipped = { head: "helmA" };
    // brief: docs/mechanics/artifacts.md#tests — amuletB given to a hero wearing helmA with neck free → neck, no event
    // and no assembly by giveArtifact itself; the caller's assembleCompleted then gives crownC in head, neck locked
    expect(giveArtifact(state, hero.id, "amuletB")).toEqual({ slot: "neck" });
    expect(hero.artifacts.equipped).toEqual({ head: "helmA", neck: "amuletB" });
    expect(hero.artifacts.locked).toEqual([]);
    expect(hero.artifacts.backpack).toEqual([]);
    expect(assembleCompleted(state, hero.id)).toEqual([{ type: "artifactAssembled", heroId: hero.id, artifact: "crownC", slot: "head" }]);
    expect(hero.artifacts.equipped).toEqual({ head: "crownC" });
    expect(hero.artifacts.locked).toEqual(["neck"]);
  });
});

describe("combination", () => {
  it("equipping the last part assembles the combination", () => {
    const { state, hero } = world();
    hero.artifacts.backpack = ["helmA", "amuletB"];
    // brief: docs/mechanics/artifacts.md#tests — helmA to head: no event; amuletB to neck: artifactAssembled for crownC
    const first = equip(state, hero.id, { backpack: 0 }, "head");
    expect(first).toEqual({ ok: true, events: [{ type: "artifactEquipped", heroId: hero.id, artifact: "helmA", slot: "head" }] });
    const second = equip(state, hero.id, { backpack: 0 }, "neck");
    expect(second).toEqual({
      ok: true,
      events: [
        { type: "artifactEquipped", heroId: hero.id, artifact: "amuletB", slot: "neck" },
        { type: "artifactAssembled", heroId: hero.id, artifact: "crownC", slot: "head" },
      ],
    });
    expect(hero.artifacts.equipped).toEqual({ head: "crownC" });
    expect(hero.artifacts.locked).toEqual(["neck"]);
    // Parts and combination together: knowledge 1 + 1, spell power 1 + 1, attack 2 + 2.
    const hb = heroBonuses(state, hero.id);
    expect(total(hb, "knowledge")).toBe(2);
    expect(total(hb, "spellPower")).toBe(2);
    expect(total(hb, "attack")).toBe(4);
    // A locked slot takes nothing.
    hero.artifacts.backpack = ["amuletB2"];
    expect(equip(state, hero.id, { backpack: 0 }, "neck").ok).toBe(false);
  });

  it("locks the first free slots of a combination with interchangeable parts", () => {
    const { state, hero } = world();
    hero.artifacts.equipped = { misc2: "trinket1", misc4: "trinket2" };
    hero.artifacts.backpack = ["trinket3"];
    const r = equip(state, hero.id, { backpack: 0 }, "misc5");
    expect(r.ok && r.events.map((e) => e.type)).toEqual(["artifactEquipped", "artifactAssembled"]);
    // The main part is the first part: its slot (misc2) takes the combination; the other two parts lock the first free miscellaneous slots.
    expect(hero.artifacts.equipped).toEqual({ misc2: "setM" });
    expect(hero.artifacts.locked).toEqual(["misc1", "misc3"]);
  });

  it("taking the combination off releases its locks, and equipping it again locks them", () => {
    const { state, hero } = world();
    hero.artifacts.backpack = ["helmA", "amuletB"];
    equip(state, hero.id, { backpack: 0 }, "head");
    equip(state, hero.id, { backpack: 0 }, "neck");
    // brief: docs/mechanics/artifacts.md#tests — unequip crownC: backpack [crownC], head and neck free and unlocked
    expect(unequip(state, hero.id, "head").ok).toBe(true);
    expect(hero.artifacts.backpack).toEqual(["crownC"]);
    expect(hero.artifacts.equipped).toEqual({});
    expect(hero.artifacts.locked).toEqual([]);
    // With the neck taken by another artifact the combination cannot be equipped; with it free, the neck is locked again.
    hero.artifacts.equipped = { neck: "amuletB2" };
    const before = JSON.stringify(state);
    expect(equip(state, hero.id, { backpack: 0 }, "head").ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
    delete hero.artifacts.equipped.neck;
    expect(equip(state, hero.id, { backpack: 0 }, "head").ok).toBe(true);
    expect(hero.artifacts.equipped).toEqual({ head: "crownC" });
    expect(hero.artifacts.locked).toEqual(["neck"]);
  });

  it("refuses a swap that involves the combination, with the state unchanged", () => {
    const { state, hero } = world();
    hero.artifacts.backpack = ["helmA", "amuletB"];
    equip(state, hero.id, { backpack: 0 }, "head");
    equip(state, hero.id, { backpack: 0 }, "neck");
    hero.artifacts.backpack = ["hoodG", "crownC2"];
    inject("crownC2", { slot: "head", parts: ["hoodG", "amuletB2"] });
    const before = JSON.stringify(state);
    // A plain head artifact onto the combination, and a combination onto an occupied slot.
    expect(equip(state, hero.id, { backpack: 0 }, "head").ok).toBe(false);
    expect(equip(state, hero.id, { backpack: 1 }, "head").ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });

  it("disassembleArtifact puts each part back and unlocks", () => {
    const { state, hero } = world();
    hero.artifacts.backpack = ["helmA", "amuletB"];
    equip(state, hero.id, { backpack: 0 }, "head");
    equip(state, hero.id, { backpack: 0 }, "neck");
    // brief: docs/mechanics/artifacts.md#tests — helmA in head, amuletB in neck, nothing locked; attack back to 2
    expect(disassembleArtifact(state, hero.id, "head")).toEqual({ ok: true, events: [{ type: "artifactDisassembled", heroId: hero.id, artifact: "crownC", slot: "head" }] });
    expect(hero.artifacts.equipped).toEqual({ head: "helmA", neck: "amuletB" });
    expect(hero.artifacts.locked).toEqual([]);
    expect(attack(state, hero)).toBe(2);
    // Taking off a part and equipping it again assembles again.
    unequip(state, hero.id, "neck");
    const r = equip(state, hero.id, { backpack: 0 }, "neck");
    expect(r.ok && r.events.map((e) => e.type)).toEqual(["artifactEquipped", "artifactAssembled"]);
    const before = JSON.stringify(state);
    expect(disassembleArtifact(state, hero.id, "neck").ok).toBe(false);
    expect(disassembleArtifact(state, hero.id, "ring1").ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("transfer", () => {
  it("moves an artifact between two adjacent own heroes, slot to backpack and backpack to slot", () => {
    const { state, hero, other } = world();
    hero.artifacts.equipped = { ring1: "ringD" };
    hero.artifacts.backpack = ["charmE"];
    other.artifacts.backpack = ["swordF"];
    // brief: docs/mechanics/artifacts.md#tests — charmE from A's backpack to B's backpack
    expect(transferArtifact(state, hero.id, other.id, { backpack: 0 }, { backpack: 0 })).toEqual({
      ok: true,
      events: [{ type: "artifactTransferred", fromHeroId: hero.id, toHeroId: other.id, artifact: "charmE", to: { backpack: 1 } }],
    });
    expect(other.artifacts.backpack).toEqual(["swordF", "charmE"]);
    expect(hero.artifacts.backpack).toEqual([]);
    expect(transferArtifact(state, hero.id, other.id, { slot: "ring1" }, { backpack: 99 }).ok).toBe(true);
    expect(other.artifacts.backpack).toEqual(["swordF", "charmE", "ringD"]);
    expect(hero.artifacts.equipped).toEqual({});
    expect(transferArtifact(state, other.id, hero.id, { backpack: 0 }, { slot: "leftHand" }).ok).toBe(true);
    expect(hero.artifacts.equipped).toEqual({ leftHand: "swordF" });
  });

  it("a transfer onto the receiver's doll never assembles", () => {
    const { state, hero, other } = world();
    other.artifacts.equipped = { head: "helmA" };
    hero.artifacts.backpack = ["amuletB"];
    const r = transferArtifact(state, hero.id, other.id, { backpack: 0 }, { slot: "neck" });
    expect(r.ok && r.events.map((e) => e.type)).toEqual(["artifactTransferred"]);
    expect(other.artifacts.equipped).toEqual({ head: "helmA", neck: "amuletB" });
  });

  it("moves an artifact between the garrison hero and the visiting hero of one town, both ways", () => {
    // brief: docs/mechanics/garrison.md#what-we-adopt (artifacts between the two heroes of one town)
    injectExamples();
    const state = flatWorld(16, 16);
    const town = addTown(state, "order", ["villageHall"], { x: 6, y: 6, owner: 0 });
    const inside = addHero(state, { x: town.x, y: town.y });
    const visitor = addHero(state, { x: town.x, y: town.y });
    town.garrisonHeroId = inside.id;
    town.visitingHeroId = visitor.id;
    inside.artifacts.equipped = { ring1: "ringD" };
    expect(transferArtifact(state, inside.id, visitor.id, { slot: "ring1" }, { slot: "ring2" })).toEqual({
      ok: true,
      events: [{ type: "artifactTransferred", fromHeroId: inside.id, toHeroId: visitor.id, artifact: "ringD", to: { slot: "ring2" } }],
    });
    expect(visitor.artifacts.equipped).toEqual({ ring2: "ringD" });
    expect(attack(state, visitor)).toBe(attack(state, inside));
    expect(transferArtifact(state, visitor.id, inside.id, { slot: "ring2" }, { backpack: 0 }).ok).toBe(true);
    expect(inside.artifacts.backpack).toEqual(["ringD"]);
  });

  it("is refused between two heroes on one tile who are not the two heroes of a town", () => {
    const { state, hero } = world();
    const same = addHero(state, { x: hero.x, y: hero.y });
    hero.artifacts.backpack = ["charmE"];
    const before = JSON.stringify(state);
    expect(transferArtifact(state, hero.id, same.id, { backpack: 0 }, { backpack: 0 })).toEqual({ ok: false, reason: "invalid" });
    expect(JSON.stringify(state)).toBe(before);
  });

  it("is refused at distance 2, for another owner's hero and for the spell book, leaving the state unchanged", () => {
    const { state, hero, other } = world();
    hero.artifacts.backpack = ["charmE"];
    hero.artifacts.equipped = { spellbook: "spellbook" };
    const far = addHero(state, { x: 5, y: 8 });
    const foreign = addHero(state, { x: 3, y: 9, owner: 7 });
    const before = JSON.stringify(state);
    // brief: docs/mechanics/artifacts.md#tests — the same transfer with B two tiles away, and A's spell book, are refused
    expect(transferArtifact(state, hero.id, far.id, { backpack: 0 }, { backpack: 0 })).toEqual({ ok: false, reason: "invalid" });
    expect(transferArtifact(state, hero.id, foreign.id, { backpack: 0 }, { backpack: 0 }).ok).toBe(false);
    expect(transferArtifact(state, hero.id, other.id, { slot: "spellbook" }, { backpack: 0 }).ok).toBe(false);
    expect(transferArtifact(state, hero.id, other.id, { slot: "catapult" }, { backpack: 0 }).ok).toBe(false);
    expect(transferArtifact(state, hero.id, hero.id, { backpack: 0 }, { backpack: 0 }).ok).toBe(false);
    expect(transferArtifact(state, hero.id, other.id, { backpack: 3 }, { backpack: 0 }).ok).toBe(false);
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("slots", () => {
  it("SLOT_IDS lists the 19 slots of the doll in order", () => {
    // fixed by the user (CL-76); brief: docs/mechanics/artifacts.md#shapes
    expect(SLOT_IDS).toEqual([
      "head", "neck", "shoulders", "torso", "rightHand", "leftHand", "ring1", "ring2", "feet",
      "misc1", "misc2", "misc3", "misc4", "misc5",
      "ballista", "ammoCart", "firstAidTent", "catapult", "spellbook",
    ]);
    expect(SLOT_IDS).toHaveLength(19);
  });

  it("a new hero has an empty backpack and nothing locked; a magic class starts with the spell book, a might class without", () => {
    const { state, hero } = world();
    expect(hero.artifacts).toEqual({ equipped: {}, locked: [], backpack: [] });
    const mage = addHero(state, { x: 8, y: 8, defId: "orderChaplainCrane" });
    expect(mage.artifacts).toEqual({ equipped: { spellbook: "spellbook" }, locked: [], backpack: [] });
  });

  it("SLOT_KIND_OF maps every slot to the kind it takes", () => {
    // brief: docs/mechanics/artifacts.md#slot-fits
    const expected: Record<SlotId, string> = {
      head: "head", neck: "neck", shoulders: "shoulders", torso: "torso", rightHand: "hand", leftHand: "hand",
      ring1: "ring", ring2: "ring", feet: "feet", misc1: "misc", misc2: "misc", misc3: "misc", misc4: "misc", misc5: "misc",
      ballista: "warMachine", ammoCart: "warMachine", firstAidTent: "warMachine", catapult: "warMachine", spellbook: "spellbook",
    };
    expect(SLOT_KIND_OF).toEqual(expected);
    expect(Object.keys(SLOT_KIND_OF)).toEqual(SLOT_IDS);
  });

  it("the spell book is the only artifact of stage 1, in the spell book slot", () => {
    expect(ARTIFACTS.spellbook.slot).toBe("spellbook");
  });
});

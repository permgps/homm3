// Artifacts on the map: lying and guarded artifacts, the chest holding an artifact, the chest's gold-or-experience
// choice and the combination that a pick-up completes. Oracle: docs/mechanics/map-artifacts.md (What we adopt, Edge
// cases, Formula, Content tables, Tests). Expected values are literals; inputs marked `example` are ours.
import { describe, expect, it } from "vitest";
import { autoResolve } from "../battle";
import type { ArtifactObject, ChestObject, GameState, Hero } from "../core";
import { COMMAND_TYPES } from "../core";
import { MAP_OBJECTS, TOWN_BUILDINGS } from "../content";
import { CHEST_ARTIFACT_WEIGHT, CHEST_CONTENTS } from "../config";
import { disassembleArtifact, equip, unequip } from "../hero";
import { addHero, flatWorld } from "../testing";
import { createWorld, refreshWorld } from "../world";
import { finishBattle, planRoute, resolveChest, startBattle, stepHero } from ".";

/** A 12×12 grass world with hero A (player 0) at (2, 2) with an empty paper doll and backpack. */
function world(): { state: GameState; hero: Hero } {
  const state = flatWorld(12, 12);
  const hero = addHero(state, { x: 2, y: 2, mp: 1500, maxMp: 1500, army: [{ creature: "militia", count: 10 }] });
  hero.effects = [];
  hero.artifacts = { equipped: {}, locked: [], backpack: [] };
  return { state, hero };
}

/** A lying artifact at (3, 2). */
function lying(state: GameState, artifact: string, data: Partial<ArtifactObject> = {}): ArtifactObject {
  const obj: ArtifactObject = { id: state.nextId++, kind: "artifact", x: 3, y: 2, artifact, ...data };
  state.objects.push(obj);
  return obj;
}

/** A chest at (3, 2). */
function chest(state: GameState, data: Partial<ChestObject> = {}): ChestObject {
  const obj: ChestObject = { id: state.nextId++, kind: "chest", x: 3, y: 2, gold: 1500, exp: 1000, ...data };
  state.objects.push(obj);
  return obj;
}

/** The hero steps onto (3, 2) through the movement step. */
function stepOnto(state: GameState, hero: Hero) {
  const w = createWorld(state);
  expect(planRoute(w, hero.id, { x: 3, y: 2 })).toBe(true);
  const r = stepHero(w, hero.id);
  refreshWorld(w);
  expect(r.ok).toBe(true);
  return r.ok ? r.events : [];
}

const names = (events: { type: string }[]) => events.map((e) => e.type);

describe("free artifact", () => {
  it("is equipped into a free fitting slot, the object is gone and artifactFound names the slot", () => {
    // brief: docs/mechanics/map-artifacts.md#tests — a hero with an empty head slot steps on a head artifact: equipped there, object gone
    const { state, hero } = world();
    const obj = lying(state, "scholarCap");
    const events = stepOnto(state, hero);
    expect(events).toContainEqual({ type: "artifactFound", heroId: hero.id, objectId: obj.id, artifact: "scholarCap", location: { slot: "head" } });
    expect(hero.artifacts.equipped.head).toBe("scholarCap");
    expect(state.objects.some((o) => o.id === obj.id)).toBe(false);
  });

  it("goes to the end of the backpack when its slot is taken", () => {
    // brief: docs/mechanics/map-artifacts.md#tests — the same with the head slot taken: the artifact is at the end of the backpack
    const { state, hero } = world();
    hero.artifacts.equipped.head = "sageHood";
    hero.artifacts.backpack = ["amberBead"];
    const obj = lying(state, "scholarCap");
    const events = stepOnto(state, hero);
    expect(events).toContainEqual({ type: "artifactFound", heroId: hero.id, objectId: obj.id, artifact: "scholarCap", location: { backpack: 1 } });
    expect(hero.artifacts.backpack).toEqual(["amberBead", "scholarCap"]);
    expect(hero.artifacts.equipped.head).toBe("sageHood");
  });
});

describe("combination", () => {
  /** Hero wearing two of the three parts of the one combination (robe: torso, mantle: shoulders), head free. */
  function wearing(): { state: GameState; hero: Hero } {
    const w = world();
    w.hero.artifacts.equipped = { torso: "starRobe", shoulders: "mossCloak" };
    return w;
  }

  it("picking up the third part (its slot free) gives artifactFound, then artifactAssembled: the combination in its slot, the parts' slots locked", () => {
    // brief: docs/mechanics/map-artifacts.md#tests — a hero wearing two parts picks up the third: artifactFound then artifactAssembled
    const { state, hero } = wearing();
    const obj = lying(state, "sageHood");
    const events = stepOnto(state, hero);
    const wanted = names(events).filter((t) => t === "artifactFound" || t === "artifactAssembled");
    expect(wanted).toEqual(["artifactFound", "artifactAssembled"]);
    expect(events).toContainEqual({ type: "artifactFound", heroId: hero.id, objectId: obj.id, artifact: "sageHood", location: { slot: "head" } });
    expect(events).toContainEqual({ type: "artifactAssembled", heroId: hero.id, artifact: "stargazerRegalia", slot: "torso" });
    expect(hero.artifacts.equipped).toEqual({ torso: "stargazerRegalia" });
    expect([...hero.artifacts.locked].sort()).toEqual(["head", "shoulders"]);
  });

  it("with the part's slot taken the part goes to the backpack and equip assembles it later", () => {
    // brief: docs/mechanics/map-artifacts.md#edge-cases — a part that lands in the backpack assembles when the hero later equips it
    const { state, hero } = wearing();
    hero.artifacts.equipped.head = "scholarCap";
    lying(state, "sageHood");
    const events = stepOnto(state, hero);
    expect(names(events)).not.toContain("artifactAssembled");
    expect(hero.artifacts.backpack).toEqual(["sageHood"]);
    // No assembly command exists: the hero equips the part itself.
    const r = equip(state, hero.id, { backpack: 0 }, "head");
    expect(r.ok && names(r.events)).toEqual(["artifactEquipped", "artifactAssembled"]);
    expect(hero.artifacts.equipped.torso).toBe("stargazerRegalia");
    expect(hero.artifacts.backpack).toEqual(["scholarCap"]);
    expect([...hero.artifacts.locked].sort()).toEqual(["head", "shoulders"]);
  });

  it("taken apart, the parts stay apart when an unrelated artifact is equipped or picked up; putting a part on again assembles", () => {
    // brief: docs/mechanics/artifacts.md#formula — only the combination that has the equipped artifact among its parts
    // assembles; disassembleArtifact's parts stay apart until one of them is put on (fixed by the user, CL-76)
    const { state, hero } = wearing();
    lying(state, "sageHood");
    expect(names(stepOnto(state, hero))).toContain("artifactAssembled");
    expect(disassembleArtifact(state, hero.id, "torso").ok).toBe(true);
    const apart = { torso: "starRobe", shoulders: "mossCloak", head: "sageHood" };
    expect(hero.artifacts.equipped).toEqual(apart);
    // An unrelated equip.
    hero.artifacts.backpack = ["oakCudgel"];
    const r = equip(state, hero.id, { backpack: 0 }, "rightHand");
    expect(r.ok && names(r.events)).toEqual(["artifactEquipped"]);
    // An unrelated pick-up from the map (the hero now stands at (3, 2); the next artifact lies at (4, 2)).
    const shield: ArtifactObject = { id: state.nextId++, kind: "artifact", x: 4, y: 2, artifact: "wickerShield" };
    state.objects.push(shield);
    const w = createWorld(state);
    expect(planRoute(w, hero.id, { x: 4, y: 2 })).toBe(true);
    const step = stepHero(w, hero.id);
    refreshWorld(w);
    expect(step.ok && step.events).toContainEqual({ type: "artifactFound", heroId: hero.id, objectId: shield.id, artifact: "wickerShield", location: { slot: "leftHand" } });
    expect(step.ok && names(step.events)).not.toContain("artifactAssembled");
    expect(hero.artifacts.equipped).toEqual({ ...apart, rightHand: "oakCudgel", leftHand: "wickerShield" });
    expect(hero.artifacts.locked).toEqual([]);
    // One of its own parts put on again: the combination assembles.
    expect(unequip(state, hero.id, "head").ok).toBe(true);
    const again = equip(state, hero.id, { backpack: hero.artifacts.backpack.indexOf("sageHood") }, "head");
    expect(again.ok && names(again.events)).toEqual(["artifactEquipped", "artifactAssembled"]);
    expect(hero.artifacts.equipped.torso).toBe("stargazerRegalia");
    expect([...hero.artifacts.locked].sort()).toEqual(["head", "shoulders"]);
  });
});

describe("chest with an artifact", () => {
  it("gives the artifact, offers no choice and leaves no pending visit", () => {
    // brief: docs/mechanics/map-artifacts.md#tests — a chest with an artifact gives it and asks nothing
    const { state, hero } = world();
    const c = chest(state, { artifact: "oakCudgel" });
    const events = stepOnto(state, hero);
    expect(events).toContainEqual({ type: "artifactFound", heroId: hero.id, objectId: c.id, artifact: "oakCudgel", location: { slot: "rightHand" } });
    expect(names(events)).not.toContain("chest");
    expect(hero.pendingVisit ?? null).toBeNull();
    expect(state.objects.some((o) => o.id === c.id)).toBe(false);
  });
});

describe("chest with gold or experience", () => {
  it("holds a row of the brief's table, with the brief's chances", () => {
    // brief: docs/mechanics/map-artifacts.md#configts-keys — 32 % 1000/500, 32 % 1500/1000, 31 % 2000/1500, 5 % an artifact
    expect(CHEST_CONTENTS).toEqual([
      { weight: 32, gold: 1000, exp: 500 },
      { weight: 32, gold: 1500, exp: 1000 },
      { weight: 31, gold: 2000, exp: 1500 },
    ]);
    expect(CHEST_ARTIFACT_WEIGHT).toBe(5);
  });

  it("choosing gold adds the row's gold, choosing experience adds its experience", () => {
    // brief: docs/mechanics/map-artifacts.md#tests — choosing gold adds 1500 (example pair), choosing experience adds 1000
    const gold = world();
    const c1 = chest(gold.state, { gold: 1500, exp: 1000 });
    stepOnto(gold.state, gold.hero);
    const before = gold.state.players[0].resources.gold;
    expect(resolveChest(gold.state, gold.hero.id, c1.id, "gold").ok).toBe(true);
    expect(gold.state.players[0].resources.gold).toBe(before + 1500);

    const exp = world();
    const c2 = chest(exp.state, { gold: 1500, exp: 1000 });
    stepOnto(exp.state, exp.hero);
    const e0 = exp.hero.exp;
    expect(resolveChest(exp.state, exp.hero.id, c2.id, "exp").ok).toBe(true);
    expect(exp.hero.exp).toBe(e0 + 1000);
  });

  it("visiting it sets a pending visit with 2 options; another object is refused, a valid choice applies and clears it", () => {
    const { state, hero } = world();
    const c = chest(state);
    const other = lying(state, "scholarCap", { x: 5, y: 5 });
    stepOnto(state, hero);
    expect(hero.pendingVisit).toEqual({ objectId: c.id, options: 2, declinable: false });
    const before = JSON.stringify(state);
    expect(resolveChest(state, hero.id, other.id, "gold")).toEqual({ ok: false, reason: "invalid" });
    expect(JSON.stringify(state)).toBe(before);
    expect(resolveChest(state, hero.id, c.id, "gold").ok).toBe(true);
    expect(hero.pendingVisit).toBeNull();
    expect(state.objects.some((o) => o.id === c.id)).toBe(false);
  });
});

describe("guard battles", () => {
  /** A guarded artifact at (3, 2); the battle is started through the module function. */
  function fight(): { state: GameState; hero: Hero; obj: ArtifactObject } {
    const { state, hero } = world();
    const obj = lying(state, "scholarCap", { guard: [{ creature: "militia", count: 10 }] });
    expect(startBattle(state, hero.id, { kind: "guard", id: obj.id }).ok).toBe(true);
    return { state, hero, obj };
  }

  it("stepping onto it asks for a fight: the guard target, the artifact stays", () => {
    // brief: docs/mechanics/map-artifacts.md#tests — stepping on a guarded artifact asks; the object stays until the guard is beaten
    const { state, hero } = world();
    const obj = lying(state, "scholarCap", { guard: [{ creature: "militia", count: 10 }] });
    const events = stepOnto(state, hero);
    expect(events).toEqual([{ type: "encounter", heroId: hero.id, target: { kind: "guard", id: obj.id }, reaction: null }]);
    expect(state.objects.some((o) => o.id === obj.id)).toBe(true);
    expect(hero.artifacts.equipped.head).toBeUndefined();
  });

  it("the defending side holds the object's id, side 0 none", () => {
    const { state, obj } = fight();
    expect(state.battle!.sides[1].guardObjectId).toBe(obj.id);
    expect(state.battle!.sides[0].guardObjectId).toBeNull();
  });

  it("a battle in progress survives a JSON round trip; on the copy an attacker win picks the artifact up after battleFinished", () => {
    const { state, hero, obj } = fight();
    const copy = JSON.parse(JSON.stringify(state)) as GameState;
    expect(copy).toEqual(state);
    const b = copy.battle!;
    for (const u of b.units) if (u.side === 1) u.count = 0;
    b.winner = 0;
    const events = finishBattle(copy, b);
    const order = names(events).filter((t) => t === "battleFinished" || t === "artifactFound");
    expect(order).toEqual(["battleFinished", "artifactFound"]);
    expect(events).toContainEqual({ type: "artifactFound", heroId: hero.id, objectId: obj.id, artifact: "scholarCap", location: { slot: "head" } });
    expect(copy.heroes.find((h) => h.id === hero.id)!.artifacts.equipped.head).toBe("scholarCap");
    expect(copy.objects.some((o) => o.id === obj.id)).toBe(false);
  });

  it("an attacker loss keeps the surviving guards and the artifact on the map", () => {
    // brief: docs/mechanics/map-artifacts.md#tests — after a lost battle with 3 of 10 guards killed (example) the guard holds 7
    const { state, obj } = fight();
    const b = state.battle!;
    for (const u of b.units) {
      if (u.side === 1) u.count = 7;
      else u.count = 0;
    }
    b.winner = 1;
    const events = finishBattle(state, b);
    expect(names(events)).not.toContain("artifactFound");
    const left = state.objects.find((o) => o.id === obj.id) as ArtifactObject;
    expect(left.guard).toEqual([{ creature: "militia", count: 7 }]);
  });

  it("a fought-out battle with a strong attacker gives the artifact", () => {
    const { state, hero } = world();
    hero.army = [{ creature: "militia", count: 400 }];
    const obj = lying(state, "scholarCap", { guard: [{ creature: "militia", count: 3 }] });
    expect(startBattle(state, hero.id, { kind: "guard", id: obj.id }).ok).toBe(true);
    autoResolve(state, state.battle!);
    const events = finishBattle(state, state.battle!);
    expect(names(events)).toContain("artifactFound");
    expect(hero.artifacts.equipped.head).toBe("scholarCap");
  });

  it("is refused for an artifact without a guard", () => {
    const { state, hero } = world();
    const obj = lying(state, "scholarCap");
    const before = JSON.stringify(state);
    expect(startBattle(state, hero.id, { kind: "guard", id: obj.id })).toEqual({ ok: false, reason: "invalid" });
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("no artifact merchant", () => {
  it("no map object type, building kind or command sells artifacts", () => {
    // brief: docs/mechanics/map-artifacts.md#tests — a scope check over TOWN_BUILDINGS and MAP_OBJECTS; fixed by the user (CL-169)
    const merchant = /merchant|artifactShop|buyArtifact|sellArtifact/i;
    for (const id of Object.keys(MAP_OBJECTS)) expect(id, `map object ${id}`).not.toMatch(merchant);
    for (const tree of Object.values(TOWN_BUILDINGS)) {
      for (const [id, def] of Object.entries(tree)) {
        expect(id, `building ${id}`).not.toMatch(merchant);
        expect(def.kind, `building kind of ${id}`).not.toMatch(merchant);
      }
    }
    for (const type of Object.keys(COMMAND_TYPES)) expect(type, `command ${type}`).not.toMatch(merchant);
  });
});

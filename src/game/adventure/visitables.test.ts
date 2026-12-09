// Visitable map objects: one group per object type, the repeat-visit rules,
// the choices that wait as Hero.pendingVisit, and the prison. Oracle:
// docs/mechanics/map-objects.md (What we adopt, Edge cases, config.ts keys,
// Content tables, Tests) and the user's fixed values (CL-162, CL-163; the
// fountain's +1 by the user's decision of 2026-12-08). Expected numbers are
// literals; inputs marked `example` are ours.
import { describe, expect, it } from "vitest";
import type { GameState, Hero, VisitableObject } from "../core";
import { HEROES, MAP_OBJECTS, SPELLS, spellDef } from "../content";
import { heroBonuses, total } from "../bonus";
import { maxMana } from "../hero";
import { addHero, addMonster, flatWorld } from "../testing";
import { createWorld, refreshWorld } from "../world";
import { startNewDay, hasVisited, planRoute, quickBattle, resolveVisit, stepHero, visitObject } from ".";

type Visit = ReturnType<typeof visitObject>;

/** A 12×12 grass world with hero A (player 0) at (2, 2) and 0 gold; day 0 (week 1 of month 1). */
function world(): { state: GameState; hero: Hero } {
  const state = flatWorld(12, 12);
  const hero = addHero(state, { x: 2, y: 2, mp: 1500, maxMp: 1500 });
  hero.effects = [];
  state.players[0].resources = { gold: 0, wood: 0, ore: 0, crystal: 0, gems: 0, sulfur: 0, mercury: 0 };
  return { state, hero };
}

/** Puts a visitable object of `type` at (3, 2) with extra data. */
function place(state: GameState, type: string, data: Partial<VisitableObject> = {}): VisitableObject {
  const obj: VisitableObject = { id: state.nextId++, kind: "visitable", x: 3, y: 2, type, visitedBy: [], ...data };
  state.objects.push(obj);
  return obj;
}

/** The hero visits the object. */
const visit = (state: GameState, hero: Hero, obj: VisitableObject): Visit => visitObject(state, hero, obj);

const types = (events: Visit) => events.map((e) => e.type);

/** Ends days until the start of the next week. */
function nextWeek(state: GameState): void {
  do startNewDay(state);
  while (state.day % 7 !== 0);
}

/** A second hero of player 0 at (4, 4). */
const second = (state: GameState) => {
  const h = addHero(state, { x: 4, y: 4, mp: 1500, maxMp: 1500 });
  h.effects = [];
  return h;
};

describe("windmill", () => {
  it("yields 3–6 of one of mercury, ore, sulfur, crystal, gems once a week; next week again", () => {
    const { state, hero } = world();
    const mill = place(state, "windmill");
    const events = visit(state, hero, mill);
    const pickup = events.find((e) => e.type === "pickup");
    // brief: docs/mechanics/map-objects.md#configts-keys — WINDMILL_RESOURCES, 3…6
    expect(pickup && ["mercury", "ore", "sulfur", "crystal", "gems"].includes(pickup.resource)).toBe(true);
    expect(pickup && pickup.amount >= 3 && pickup.amount <= 6).toBe(true);
    expect(types(events)[0]).toBe("objectVisited");
    // Any visitor the same week gets nothing.
    const other = second(state);
    const before = JSON.stringify(state);
    expect(visit(state, other, mill)).toEqual([{ type: "objectAlreadyVisited", heroId: other.id, objectId: mill.id }]);
    expect(JSON.stringify(state)).toBe(before);
    nextWeek(state);
    expect(types(visit(state, hero, mill))).toContain("pickup");
  });

  it("the same seed gives the same yield", () => {
    const a = world();
    const b = world();
    const first = visit(a.state, a.hero, place(a.state, "windmill"));
    // There is a yield to compare (two empty visits would agree without any yield).
    expect(types(first)).toContain("pickup");
    expect(first).toEqual(visit(b.state, b.hero, place(b.state, "windmill")));
  });
});

describe("waterWheel", () => {
  it("500 gold in week 1 of month 1, 1000 in week 2, once a week", () => {
    const { state, hero } = world();
    const wheel = place(state, "waterWheel");
    visit(state, hero, wheel);
    // brief: docs/mechanics/map-objects.md#configts-keys — WATER_WHEEL_GOLD_FIRST_WEEK 500
    expect(state.players[0].resources.gold).toBe(500);
    expect(types(visit(state, hero, wheel))).toEqual(["objectAlreadyVisited"]);
    nextWeek(state);
    const gold = state.players[0].resources.gold;
    visit(state, hero, wheel);
    // brief: docs/mechanics/map-objects.md#configts-keys — WATER_WHEEL_GOLD 1000
    expect(state.players[0].resources.gold - gold).toBe(1000);
  });
});

describe("learningStone", () => {
  it("1000 experience once per hero; another hero gets its 1000", () => {
    const { state, hero } = world();
    const stone = place(state, "learningStone");
    const events = visit(state, hero, stone);
    // brief: docs/mechanics/map-objects.md#configts-keys — LEARNING_STONE_EXP 1000
    expect(events.find((e) => e.type === "expGained")).toEqual({ type: "expGained", heroId: hero.id, amount: 1000 });
    expect(types(visit(state, hero, stone))).toEqual(["objectAlreadyVisited"]);
    const other = second(state);
    expect(visit(state, other, stone).find((e) => e.type === "expGained")).toEqual({ type: "expGained", heroId: other.id, amount: 1000 });
  });

  it("the learning skill raises the stone's experience", () => {
    const { state, hero } = world();
    hero.skills = [{ id: "learning", level: 1 }]; // example: basic learning
    const pct = total(heroBonuses(state, hero.id), "experiencePercent");
    const gained = visit(state, hero, place(state, "learningStone")).find((e) => e.type === "expGained");
    expect(pct).toBeGreaterThan(0);
    expect(gained?.amount ?? 0).toBeGreaterThan(1000);
  });
});

describe("treeOfKnowledge", () => {
  it("a free tree raises a level-3 hero (example) to exactly level 4's experience at once", () => {
    const { state, hero } = world();
    hero.level = 3;
    hero.exp = 2500; // example
    const tree = place(state, "treeOfKnowledge", { level: 1 });
    const events = visit(state, hero, tree);
    // brief: docs/mechanics/map-objects.md#formula — LEVEL_EXP[4] = 3200 (core-numbers)
    expect(hero.exp).toBe(3200);
    expect(hero.level).toBe(4);
    expect(types(events)).toContain("levelUp");
    expect(hero.pendingVisit).toBeNull();
    expect(hasVisited(state, tree.id, hero.id)).toBe(true);
    expect(types(visit(state, hero, tree))).toEqual(["objectAlreadyVisited"]);
  });

  it("a 2000-gold tree asks; paying gives the level, declining gives nothing and does not mark", () => {
    const { state, hero } = world();
    state.players[0].resources.gold = 2000;
    const tree = place(state, "treeOfKnowledge", { level: 2 });
    const events = visit(state, hero, tree);
    expect(types(events)).toEqual(["objectVisited", "visitChoiceOffered"]);
    expect(hero.pendingVisit).toEqual({ objectId: tree.id, options: 1, declinable: true });
    expect(resolveVisit(state, hero.id, tree.id, null)).toEqual({ ok: true, events: [] });
    expect(hero.pendingVisit).toBeNull();
    expect(hasVisited(state, tree.id, hero.id)).toBe(false);
    expect(state.players[0].resources.gold).toBe(2000);
    visit(state, hero, tree);
    const r = resolveVisit(state, hero.id, tree.id, 0);
    expect(r.ok).toBe(true);
    // brief: docs/mechanics/map-objects.md#configts-keys — fee 2000 gold
    expect(state.players[0].resources.gold).toBe(0);
    expect(hero.level).toBe(2);
    expect(hasVisited(state, tree.id, hero.id)).toBe(true);
  });

  it("a tree the player cannot pay (1999 gold, example) gives nothing and sets no pendingVisit", () => {
    const { state, hero } = world();
    state.players[0].resources.gold = 1999;
    const tree = place(state, "treeOfKnowledge", { level: 2 });
    expect(types(visit(state, hero, tree))).toEqual(["objectVisited"]);
    expect(hero.pendingVisit).toBeNull();
    expect(hasVisited(state, tree.id, hero.id)).toBe(false);
    expect(state.players[0].resources.gold).toBe(1999);
  });

  it("a 10-gem tree takes 10 gems; refused with resources when they are gone meanwhile", () => {
    const { state, hero } = world();
    state.players[0].resources.gems = 10;
    const tree = place(state, "treeOfKnowledge", { level: 3 });
    visit(state, hero, tree);
    state.players[0].resources.gems = 9;
    const before = JSON.stringify(state);
    expect(resolveVisit(state, hero.id, tree.id, 0)).toEqual({ ok: false, reason: "resources" });
    expect(JSON.stringify(state)).toBe(before);
    state.players[0].resources.gems = 10;
    expect(resolveVisit(state, hero.id, tree.id, 0).ok).toBe(true);
    // brief: docs/mechanics/map-objects.md#configts-keys — fee 10 gems
    expect(state.players[0].resources.gems).toBe(0);
  });

  it("at the level cap nothing is given", () => {
    const { state, hero } = world();
    hero.level = 74; // example: past the table's last level
    const before = hero.exp;
    expect(types(visit(state, hero, place(state, "treeOfKnowledge", { level: 1 })))).toEqual(["objectVisited"]);
    expect(hero.exp).toBe(before);
  });
});

describe("arena", () => {
  it("asks attack or defence (no decline); a second visit gives nothing", () => {
    const { state, hero } = world();
    const arena = place(state, "arena");
    const events = visit(state, hero, arena);
    expect(events).toEqual([
      { type: "objectVisited", heroId: hero.id, objectId: arena.id, objectType: "arena" },
      { type: "visitChoiceOffered", heroId: hero.id, objectId: arena.id, options: ["attack", "defense"] },
    ]);
    expect(hero.pendingVisit).toEqual({ objectId: arena.id, options: 2, declinable: false });
    const attack = hero.primary.attack;
    expect(resolveVisit(state, hero.id, arena.id, 0)).toEqual({ ok: true, events: [{ type: "primaryChanged", heroId: hero.id, skill: "attack", amount: 2 }] });
    expect(hero.primary.attack).toBe(attack + 2);
    expect(types(visit(state, hero, arena))).toEqual(["objectAlreadyVisited"]);
  });
});

describe("primary objects", () => {
  it("the arena with choice 0 raises attack by 2, with choice 1 defence by 2", () => {
    for (const [choice, skill] of [
      [0, "attack"],
      [1, "defense"],
    ] as const) {
      const { state, hero } = world();
      const arena = place(state, "arena");
      const before = { ...hero.primary };
      visit(state, hero, arena);
      expect(resolveVisit(state, hero.id, arena.id, choice).ok).toBe(true);
      // fixed by the user (CL-417): +2 к атаке или защите на выбор (арена)
      expect(hero.primary).toEqual({ ...before, [skill]: before[skill] + 2 });
    }
  });

  it("each of the four objects raises its skill by 1", () => {
    for (const [type, skill] of [
      ["attackShrine", "attack"],
      ["defenseShrine", "defense"],
      ["powerShrine", "power"],
      ["knowledgeShrine", "knowledge"],
    ] as const) {
      const { state, hero } = world();
      const before = { ...hero.primary };
      const events = visit(state, hero, place(state, type));
      // fixed by the user (CL-417): +1 атака, +1 защита, +1 сила магии, +1 знания (по объекту на каждый)
      expect(hero.primary).toEqual({ ...before, [skill]: before[skill] + 1 });
      expect(events.at(-1)).toEqual({ type: "primaryChanged", heroId: hero.id, skill, amount: 1 });
    }
  });

  it("a second visit of the same hero gives nothing and offers no choice; another hero gets the full effect", () => {
    for (const type of ["arena", "attackShrine", "defenseShrine", "powerShrine", "knowledgeShrine"]) {
      const { state, hero } = world();
      const obj = place(state, type);
      visit(state, hero, obj);
      if (hero.pendingVisit) expect(resolveVisit(state, hero.id, obj.id, 0).ok).toBe(true);
      const before = JSON.stringify(state);
      // fixed by the user (CL-163): «один раз на героя»
      expect(visit(state, hero, obj)).toEqual([{ type: "objectAlreadyVisited", heroId: hero.id, objectId: obj.id }]);
      expect(hero.pendingVisit).toBeNull();
      expect(JSON.stringify(state)).toBe(before);
      const other = second(state);
      const sum = () => other.primary.attack + other.primary.defense + other.primary.power + other.primary.knowledge;
      const start = sum();
      visit(state, other, obj);
      if (other.pendingVisit) expect(resolveVisit(state, other.id, obj.id, 1).ok).toBe(true);
      expect(sum() - start).toBe(type === "arena" ? 2 : 1);
    }
  });
});

for (const [type, skill] of [
  ["attackShrine", "attack"],
  ["defenseShrine", "defense"],
  ["powerShrine", "power"],
  ["knowledgeShrine", "knowledge"],
] as const) {
  describe(type, () => {
    it(`+1 ${skill} once per hero`, () => {
      const { state, hero } = world();
      const obj = place(state, type);
      const before = hero.primary[skill];
      visit(state, hero, obj);
      // fixed by the user (CL-162)
      expect(hero.primary[skill]).toBe(before + 1);
      expect(hasVisited(state, obj.id, hero.id)).toBe(true);
      visit(state, hero, obj);
      expect(hero.primary[skill]).toBe(before + 1);
    });
  });
}

describe("witchHut", () => {
  it("asks to learn its skill at basic; accepting teaches it, declining does not mark", () => {
    const { state, hero } = world();
    hero.skills = [];
    const hut = place(state, "witchHut", { skill: "archery" });
    expect(types(visit(state, hero, hut))).toEqual(["objectVisited", "visitChoiceOffered"]);
    expect(hero.pendingVisit).toEqual({ objectId: hut.id, options: 1, declinable: true });
    expect(resolveVisit(state, hero.id, hut.id, null).ok).toBe(true);
    expect(hasVisited(state, hut.id, hero.id)).toBe(false);
    visit(state, hero, hut);
    expect(resolveVisit(state, hero.id, hut.id, 0)).toEqual({ ok: true, events: [{ type: "skillLearned", heroId: hero.id, skill: "archery", level: 1 }] });
    expect(hero.skills).toEqual([{ id: "archery", level: 1 }]);
    expect(hasVisited(state, hut.id, hero.id)).toBe(true);
  });

  it("a hero who has the skill or 8 skills gets only objectVisited: no pendingVisit, no mark", () => {
    const { state, hero } = world();
    hero.skills = [{ id: "archery", level: 2 }];
    const hut = place(state, "witchHut", { skill: "archery" });
    expect(visit(state, hero, hut)).toEqual([{ type: "objectVisited", heroId: hero.id, objectId: hut.id, objectType: "witchHut" }]);
    expect(hero.pendingVisit).toBeNull();
    expect(hasVisited(state, hut.id, hero.id)).toBe(false);
    // brief: docs/mechanics/map-objects.md#edge-cases — MAX_SECONDARY_SKILLS 8
    hero.skills = ["logistics", "scouting", "luck", "wisdom", "estates", "learning", "offense", "armorer"].map((id) => ({ id, level: 1 as const }));
    expect(types(visit(state, hero, hut))).toEqual(["objectVisited"]);
    expect(hero.skills).toHaveLength(8);
  });

  it("can give Necromancy to any class", () => {
    const { state, hero } = world();
    hero.skills = [];
    const hut = place(state, "witchHut", { skill: "necromancy" });
    visit(state, hero, hut);
    // fixed by the user (CL-418): вторичный навык (хижина ведьмы, через неё же «Некромантия»)
    expect(resolveVisit(state, hero.id, hut.id, 0).ok).toBe(true);
    expect(hero.skills).toEqual([{ id: "necromancy", level: 1 }]);
  });

  it("a hut without a skill draws one the hero can learn, never leadership or navigation, and keeps it", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const { state, hero } = world();
      state.rngState = seed;
      hero.skills = [];
      const hut = place(state, "witchHut");
      visit(state, hero, hut);
      // brief: docs/mechanics/map-objects.md#configts-keys — WITCH_HUT_EXCLUDED_SKILLS
      expect(["leadership", "navigation"]).not.toContain(hut.skill);
      expect(hut.skill).toBeDefined();
      const stored = hut.skill;
      resolveVisit(state, hero.id, hut.id, null);
      visit(state, hero, hut);
      expect(hut.skill).toBe(stored);
    }
  });
});

describe("spellShrine", () => {
  const level = (n: number) => Object.keys(SPELLS).find((id) => spellDef(id)?.level === n && !spellDef(id)?.tags.includes("noGuild"))!;

  it("level 1 with a book teaches its spell; without a book nothing and no mark, and after getting a book it teaches", () => {
    const { state, hero } = world();
    hero.spells = [];
    delete hero.artifacts.equipped.spellbook;
    const shrine = place(state, "spellShrine", { level: 1, spell: level(1) });
    expect(types(visit(state, hero, shrine))).toEqual(["objectVisited"]);
    expect(hero.spells).toEqual([]);
    hero.artifacts.equipped.spellbook = "spellbook";
    expect(visit(state, hero, shrine).at(-1)).toEqual({ type: "spellsLearned", heroId: hero.id, spells: [level(1)] });
    // A known spell: nothing.
    expect(types(visit(state, hero, shrine))).toEqual(["objectVisited"]);
  });

  it("level 3 needs basic Wisdom", () => {
    const { state, hero } = world();
    hero.spells = [];
    hero.skills = [];
    hero.artifacts.equipped.spellbook = "spellbook";
    const shrine = place(state, "spellShrine", { level: 3, spell: level(3) });
    // brief: docs/mechanics/map-objects.md#what-we-adopt — level ≤ 2 without Wisdom, 3 with basic
    expect(types(visit(state, hero, shrine))).toEqual(["objectVisited"]);
    hero.skills = [{ id: "wisdom", level: 1 }];
    expect(types(visit(state, hero, shrine))).toContain("spellsLearned");
  });
});

describe("manaWell", () => {
  it("3 points (example) restored to the maximum; a second well the same day nothing; the next day again", () => {
    const { state, hero } = world();
    const max = maxMana(state, hero);
    hero.mana = 3;
    const well = place(state, "manaWell");
    const other = place(state, "manaWell", { x: 5 });
    expect(visit(state, hero, well).find((e) => e.type === "manaRestored")).toEqual({ type: "manaRestored", heroId: hero.id, amount: max - 3, full: true });
    expect(hero.mana).toBe(max);
    hero.mana = 3;
    expect(types(visit(state, hero, other))).toEqual(["objectAlreadyVisited"]);
    expect(hero.mana).toBe(3);
    startNewDay(state);
    hero.mana = 3;
    expect(types(visit(state, hero, well))).toContain("manaRestored");
  });

  it("at full points nothing, and a later drink the same day still works", () => {
    const { state, hero } = world();
    hero.mana = maxMana(state, hero);
    const well = place(state, "manaWell");
    expect(types(visit(state, hero, well))).toEqual(["objectVisited"]);
    hero.mana = 0;
    expect(types(visit(state, hero, well))).toContain("manaRestored");
  });
});

describe("stables", () => {
  it("+400 points at once and to the next day's maximum; gone after the week ends; a second stables adds nothing", () => {
    const { state, hero } = world();
    const stables = place(state, "stables");
    const mp = hero.mp;
    visit(state, hero, stables);
    // brief: docs/mechanics/map-objects.md#configts-keys — STABLES_MOVEMENT 400; until the end of the week (CL-421)
    expect(hero.mp).toBe(mp + 400);
    expect(hero.effects).toEqual([{ type: "movementLand", value: 400, mode: "add", duration: { kind: "untilEndOfWeek" }, source: { kind: "object", id: "stables" } }]);
    const other = place(state, "stables", { x: 6 });
    const before = JSON.stringify(state);
    expect(types(visit(state, hero, other))).toEqual(["objectAlreadyVisited"]);
    expect(JSON.stringify(state)).toBe(before);
    startNewDay(state);
    const base = hero.maxMp - 400;
    expect(total(heroBonuses(state, hero.id), "movementLand")).toBe(400);
    nextWeek(state);
    expect(hero.effects).toEqual([]);
    expect(hero.maxMp).toBe(base);
  });
});

describe("temple", () => {
  it("+1 morale on days 1–6, +2 on day 7, until the next battle; a second prayer nothing; again after a battle", () => {
    const { state, hero } = world();
    const temple = place(state, "temple");
    visit(state, hero, temple);
    // brief: docs/mechanics/map-objects.md#configts-keys — TEMPLE_MORALE 1; until the next battle (CL-422)
    expect(hero.effects).toEqual([{ type: "morale", value: 1, mode: "add", duration: { kind: "untilNextBattle" }, source: { kind: "object", id: "temple" } }]);
    expect(types(visit(state, hero, temple))).toEqual(["objectAlreadyVisited"]);
    hero.army = [{ creature: "swordsman", count: 50 }];
    const m = addMonster(state, { x: 2, y: 3, creature: "militia", count: 1 });
    expect(quickBattle(state, hero.id, { kind: "monster", id: m.id }).ok).toBe(true);
    expect(hero.effects).toEqual([]);
    for (let d = 0; d < 6; d++) startNewDay(state);
    expect(state.day % 7).toBe(6);
    visit(state, hero, temple);
    // brief: docs/mechanics/map-objects.md#configts-keys — TEMPLE_MORALE_LAST_DAY 2
    expect(hero.effects[0].value).toBe(2);
  });
});

describe("fountain", () => {
  it("always +1 luck until the next battle; a second visit nothing; cleared by the battle", () => {
    const { state, hero } = world();
    const fountain = place(state, "fountain");
    visit(state, hero, fountain);
    // user decision 2026-12-08 (docs/mechanics/map-objects.md#what-we-change-and-why): always +1, until the next battle (CL-422)
    expect(hero.effects).toEqual([{ type: "luck", value: 1, mode: "add", duration: { kind: "untilNextBattle" }, source: { kind: "object", id: "fountain" } }]);
    expect(types(visit(state, hero, fountain))).toEqual(["objectAlreadyVisited"]);
    hero.army = [{ creature: "swordsman", count: 50 }];
    const m = addMonster(state, { x: 2, y: 3, creature: "militia", count: 1 });
    expect(quickBattle(state, hero.id, { kind: "monster", id: m.id }).ok).toBe(true);
    expect(hero.effects).toEqual([]);
    nextWeek(state);
    visit(state, hero, fountain);
    expect(hero.effects.map((e) => e.value)).toEqual([1]);
  });
});

describe("prison", () => {
  /** A hero id of HEROES that no hero on the map has. */
  const freeHeroId = (state: GameState) => Object.keys(HEROES).find((id) => !state.heroes.some((h) => h.defId === id))!;

  it("frees its hero with 5000 experience (example) next to the prison and is removed", () => {
    const { state, hero } = world();
    const defId = freeHeroId(state);
    const prison = place(state, "prison", { prisonHero: defId, prisonExp: 5000 });
    const events = visit(state, hero, prison);
    const freed = state.heroes.find((h) => h.defId === defId)!;
    expect(freed).toBeDefined();
    expect(events).toContainEqual({ type: "heroFreed", heroId: freed.id, objectId: prison.id });
    expect(freed.owner).toBe(hero.owner);
    expect(Math.max(Math.abs(freed.x - prison.x), Math.abs(freed.y - prison.y))).toBe(1);
    // brief: docs/mechanics/map-objects.md#configts-keys — PRISON_HERO_EXPERIENCE 5000 (example)
    expect(freed.exp).toBe(5000);
    expect(freed.levelUps.length).toBeGreaterThan(0);
    expect(freed.army.length).toBeGreaterThan(0);
    expect(state.objects.some((o) => o.id === prison.id)).toBe(false);
    expect(state.heroPool.some((e) => e.defId === defId)).toBe(false);
  });

  it("the step onto the prison is refused with rule at 8 heroes; the state is unchanged and the prison stays", () => {
    const { state, hero } = world();
    // brief: docs/mechanics/map-objects.md#edge-cases — MAX_HEROES_PER_PLAYER 8
    for (let i = 0; i < 7; i++) addHero(state, { x: 8 + (i % 3), y: 6 + Math.floor(i / 3) });
    const prison = place(state, "prison", { prisonHero: freeHeroId(state), prisonExp: 0 });
    const w = createWorld(state);
    expect(planRoute(w, hero.id, { x: prison.x, y: prison.y })).toBe(true);
    const before = JSON.stringify(state);
    expect(stepHero(w, hero.id)).toEqual({ ok: false, reason: "rule" });
    expect(JSON.stringify(state)).toBe(before);
    expect(state.objects.some((o) => o.id === prison.id)).toBe(true);
    // With 7 heroes the step frees the prisoner.
    state.heroes.pop();
    refreshWorld(w);
    const r = stepHero(w, hero.id);
    expect(r.ok && r.events.some((e) => e.type === "heroFreed")).toBe(true);
  });
});

describe("visiting by walking", () => {
  it("the step onto an object visits it and ends the route", () => {
    const { state, hero } = world();
    place(state, "learningStone");
    // FOG_OF_WAR is on: the hero's player sees the whole map, so the step reveals nothing.
    state.players[hero.owner].explored.fill(1);
    const w = createWorld(state);
    expect(planRoute(w, hero.id, { x: 3, y: 2 })).toBe(true);
    const r = stepHero(w, hero.id);
    expect(r.ok && r.events.map((e) => e.type)).toEqual(["heroMoved", "objectVisited", "expGained", "levelUp"]);
    expect(hero.path).toEqual([]);
  });

  it("every MAP_OBJECTS type is one of the sixteen", () => {
    expect(Object.keys(MAP_OBJECTS).sort()).toEqual(
      [
        "windmill", "waterWheel", "learningStone", "treeOfKnowledge", "arena", "attackShrine", "defenseShrine", "powerShrine",
        "knowledgeShrine", "witchHut", "spellShrine", "manaWell", "stables", "temple", "fountain", "prison",
      ].sort(),
    );
  });
});

describe("pending visit", () => {
  it("resolveVisit refuses a wrong object, a pending chest's id, an out-of-range choice and null on the arena; state unchanged", () => {
    const { state, hero } = world();
    const arena = place(state, "arena");
    const stone = place(state, "learningStone", { x: 5 });
    visit(state, hero, arena);
    const before = JSON.stringify(state);
    for (const [objectId, choice] of [
      [stone.id, 0],
      [arena.id, 2],
      [arena.id, -1],
      [arena.id, 0.5],
      [arena.id, null],
    ] as const) {
      expect(resolveVisit(state, hero.id, objectId, choice)).toEqual({ ok: false, reason: "invalid" });
      expect(JSON.stringify(state)).toBe(before);
    }
    // Positive control: after the refusals the arena's own valid choice is still accepted (a resolveVisit that
    // refuses everything cannot pass this case).
    const attack = hero.primary.attack;
    expect(resolveVisit(state, hero.id, arena.id, 0).ok).toBe(true);
    expect(hero.primary.attack).toBe(attack + 2);
    // A chest's pending visit is resolved only by resolveChest.
    const chest = { id: state.nextId++, kind: "chest" as const, x: 2, y: 2, gold: 1000, exp: 500 };
    state.objects.push(chest);
    hero.pendingVisit = null;
    visitObject(state, hero, chest);
    expect(hero.pendingVisit).toEqual({ objectId: chest.id, options: 2, declinable: false });
    const withChest = JSON.stringify(state);
    expect(resolveVisit(state, hero.id, chest.id, 0)).toEqual({ ok: false, reason: "invalid" });
    expect(JSON.stringify(state)).toBe(withChest);
  });

  it("a valid choice applies and clears pendingVisit", () => {
    const { state, hero } = world();
    const arena = place(state, "arena");
    visit(state, hero, arena);
    const defense = hero.primary.defense;
    expect(resolveVisit(state, hero.id, arena.id, 1).ok).toBe(true);
    expect(hero.pendingVisit).toBeNull();
    expect(hero.primary.defense).toBe(defense + 2);
  });
});

// Content as data: rules select content by ability id, effect
// kind, building kind, FactionDef fields or bonus type, never by a content id.
// A source scan over every non-test rule file of src/game/ outside content/ and
// the test-only testing/ module. Tables are taken from the content index by
// name, so a table added later is scanned without editing this file.
import { describe, expect, it } from "vitest";
import * as content from ".";
import type { BattleReliefDef, ChallengeDef, CreatureDef, ErrandDef, RankTitleDef } from ".";
import { bestRank, nextAiCommand, rankWeight } from "../ai";
import { heroBonuses, total, unitBonuses } from "../bonus";
import { BONUS_TYPES, SLOT_IDS } from "../core";
import { chooseRank, pendingRank } from "../hero";
import { battleSetup, dropGoalParts, startNewDay } from "../adventure";
import { chooseAction, createBattle, damageRange, reachable, strikeTerms } from "../battle";
import { generateGame } from "../mapgen";
import { challengeProgress, checkSession } from "../session";
import { battleOf, captivityWorld, comeBack, flatWorld, gameOptions, placeHero, returnOf } from "../testing";
import { advanceCheck, advanceStack, errandChance, refreshErrands, replenishStack, sendOnErrand } from "../town";
import { createWorld } from "../world";

/** Every non-test rule file under src/game/ outside content/ and testing/, as raw text (path relative to this folder). */
const RULE_FILES = import.meta.glob(["../**/*.ts", "!../**/*.test.ts", "!./**", "!../testing/**"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const table = (name: string): Record<string, unknown> | undefined => (content as Record<string, unknown>)[name] as Record<string, unknown> | undefined;

/** Content tables whose keys no rule file may name, by table name; a table not exported yet is skipped. */
function contentIds(): Map<string, string> {
  const ids = new Map<string, string>();
  for (const name of ["CREATURES", "ARTIFACTS", "HEROES", "HERO_CLASSES", "FACTIONS", "SPELLS", "MAP_OBJECTS", "ERRANDS", "RANK_TITLES", "HERO_BONDS", "CHALLENGES", "BATTLE_RELIEF"]) {
    for (const id of Object.keys(table(name) ?? {})) if (!ids.has(id)) ids.set(id, name);
  }
  // TOWN_BUILDINGS[faction][building]: a faction-specific id occurs in exactly one faction's record; the generic skeleton ids occur in every tree.
  const buildings = table("TOWN_BUILDINGS") as Record<string, Record<string, unknown>> | undefined;
  if (buildings) {
    const seen = new Map<string, number>();
    for (const tree of Object.values(buildings)) for (const id of Object.keys(tree)) seen.set(id, (seen.get(id) ?? 0) + 1);
    for (const [id, n] of seen) if (n === 1 && !ids.has(id)) ids.set(id, "TOWN_BUILDINGS");
  }
  return ids;
}

/** Values of core closed vocabularies with a runtime list, which a rule may name although a content key spells the same. */
const ALLOWED = new Set<string>([
  ...Object.keys(BONUS_TYPES),
  ...content.TERRAIN_IDS,
  ...content.RESOURCE_IDS,
  ...SLOT_IDS,
  "neutral",
]);

/** The source with comments blanked out and the text of every string literal listed (template literals without `${}` included). */
function scan(src: string): { code: string; literals: string[] } {
  let code = "";
  const literals: string[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const next = src[i + 1];
    if (c === "/" && next === "/") {
      while (i < src.length && src[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && next === "*") {
      const end = src.indexOf("*/", i + 2);
      i = end < 0 ? src.length : end + 2;
      code += " ";
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      let text = "";
      let plain = true;
      while (j < src.length && src[j] !== c) {
        if (src[j] === "\\") {
          text += src[j + 1];
          j += 2;
          continue;
        }
        if (c === "`" && src[j] === "$" && src[j + 1] === "{") plain = false;
        if (c !== "`" && src[j] === "\n") break;
        text += src[j];
        j++;
      }
      if (plain) literals.push(text);
      code += src.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    code += c;
    i++;
  }
  return { code, literals };
}

const SCANNED = Object.entries(RULE_FILES).map(([file, src]) => ({ file: file.replace(/^\.\.\//, "src/game/"), ...scan(src) }));

describe("no content ids", () => {
  it("scans the rule files", () => {
    expect(SCANNED.length).toBeGreaterThan(20);
    expect(SCANNED.some((f) => f.file === "src/game/battle/rules.ts")).toBe(true);
    expect(SCANNED.some((f) => f.file.startsWith("src/game/content/") || f.file.startsWith("src/game/testing/"))).toBe(false);
  });

  it("no content-id literal in rule files", () => {
    const ids = contentIds();
    const found: string[] = [];
    for (const f of SCANNED) {
      for (const lit of new Set(f.literals)) {
        const owner = ids.get(lit);
        if (owner && !ALLOWED.has(lit)) found.push(`${f.file}: "${lit}" is a key of ${owner}`);
      }
    }
    expect(found).toEqual([]);
  });

  it("no faction-keyed union or Record", () => {
    const factions = Object.keys(table("FACTIONS") ?? {}).filter((f) => f !== "neutral");
    const found: string[] = [];
    for (const f of SCANNED) {
      for (const key of factions) {
        const q = `["']${key}["']`;
        const patterns = [new RegExp(`${q}\\s*\\|`), new RegExp(`\\|\\s*${q}`), new RegExp(`Record<\\s*${q}`)];
        if (patterns.some((p) => p.test(f.code))) found.push(`${f.file}: a union or Record keyed by the faction id "${key}" (table FACTIONS)`);
      }
    }
    expect(found).toEqual([]);
  });

  it("abilities read only through the lookups", () => {
    const found = SCANNED.filter((f) => /\.abilities\b/.test(f.code)).map(
      (f) => `${f.file}: reads ".abilities" directly (table CREATURES; use hasAbility / abilityParam)`,
    );
    expect(found).toEqual([]);
  });

  it("CreatureDef fields", () => {
    // A field missing from CreatureDef fails `npm run typecheck` here.
    const fields = ["faction", "tier", "line", "stage", "direction", "abilities", "trait", "size", "cost", "growth", "aiValue", "fightValue"] as const satisfies readonly (keyof CreatureDef)[];
    const missing: string[] = [];
    for (const [id, def] of Object.entries(content.CREATURES)) {
      for (const field of fields) if (def[field] === undefined) missing.push(`CREATURES.${id}: "${field}" is undefined`);
    }
    expect(missing).toEqual([]);
  });
});

describe("a new entry is data only", () => {
  it("an errand and a chain added to ERRANDS are offered, taken and paid by the rules as they are", () => {
    const table = content.ERRANDS as Record<string, ErrandDef>;
    const own = Object.entries(table);
    const step = (days: number, amount: number): ErrandDef["steps"][number] => ({ difficulty: "easy", days, reward: [{ kind: "gold", amount }] });
    const added: Record<string, ErrandDef> = {
      fixtureErrand: { fits: { classes: ["fixtureClass"], skills: ["scouting"] }, chain: false, steps: [step(4, 777)] },
      fixtureChain: { fits: { classes: [], skills: [] }, chain: true, steps: [step(1, 10), step(1, 20)] },
    };
    try {
      for (const [id] of own) delete table[id];
      Object.assign(table, added);
      const { state, towns } = captivityWorld();
      const player = state.players[0];
      towns[0].built = ["tavern"];
      refreshErrands(state, 0);
      // Only the two exist: both are on the board, the chain by its first step.
      expect([...player.errands].sort((a, b) => (a?.errand ?? "z").localeCompare(b?.errand ?? "z"))).toEqual([{ errand: "fixtureChain", step: 0 }, { errand: "fixtureErrand", step: null }, null]);

      const hero = placeHero(state, { defId: Object.keys(content.HEROES)[0], owner: 0, x: towns[0].x, y: towns[0].y });
      hero.skills = [{ id: "scouting", level: 1 }];
      towns[0].visitingHeroId = hero.id;
      expect([errandChance(hero, "fixtureErrand", null), errandChance(hero, "fixtureChain", 0)]).toEqual([85, 70]);
      const send = (errand: string) => sendOnErrand(state, 0, { type: "sendOnErrand", heroId: hero.id, townId: towns[0].id, slot: player.errands.findIndex((o) => o?.errand === errand) });
      const paid = () => returnOf(comeBack(state, hero.id, "success"), hero.id)?.reward.at(-1);
      const sent = send("fixtureErrand");
      expect(sent.ok && sent.events).toEqual([{ type: "heroSentOnErrand", heroId: hero.id, owner: 0, townId: towns[0].id, errand: "fixtureErrand", step: null, returnDay: 4 }]);
      expect(paid()).toEqual({ kind: "gold", amount: 777 });
      expect(send("fixtureChain").ok).toBe(true);
      expect(paid()).toEqual({ kind: "gold", amount: 10 });
      expect(player.errands).toContainEqual({ errand: "fixtureChain", step: 1 });
    } finally {
      for (const id of Object.keys(added)) delete table[id];
      Object.assign(table, Object.fromEntries(own));
    }
  });

  it("titles added to RANK_TITLES are offered, weighed, chosen and act by the rules as they are", () => {
    const table = content.RANK_TITLES as Record<string, RankTitleDef>;
    const own = Object.entries(table);
    const { state, towns } = captivityWorld();
    const hero = placeHero(state, { defId: Object.keys(content.HEROES)[0], owner: 0, x: towns[0].x, y: towns[0].y });
    hero.level = 5;
    hero.skills = [{ id: "scouting", level: 1 }];
    const luck = (value: number) => [{ type: "luck", value, mode: "add", duration: { kind: "permanent" } }] as RankTitleDef["bonuses"];
    const added: Record<string, RankTitleDef> = {
      fixturePlain: { classId: hero.classId as RankTitleDef["classId"], level: 5, bonuses: luck(1), weight: { base: 3, more: [] } },
      fixtureScout: { classId: hero.classId as RankTitleDef["classId"], level: 5, bonuses: luck(2), weight: { base: 1, more: [{ add: 4, when: { kind: "skill", anyOf: ["scouting"] } }] } },
    };
    try {
      for (const [id] of own) delete table[id];
      expect(pendingRank(hero)).toBeNull();
      Object.assign(table, added);
      expect(pendingRank(hero)).toEqual({ level: 5, titles: ["fixturePlain", "fixtureScout"] });
      expect([rankWeight(state, hero, "fixturePlain"), rankWeight(state, hero, "fixtureScout")]).toEqual([3, 5]);
      expect(bestRank(state, hero, ["fixturePlain", "fixtureScout"])).toBe("fixtureScout");
      const before = total(heroBonuses(state, hero.id), "luck");
      expect(chooseRank(state, hero.id, "fixtureScout").ok).toBe(true);
      expect(total(heroBonuses(state, hero.id), "luck") - before).toBe(2);
      expect(pendingRank(hero)).toBeNull();
    } finally {
      for (const id of Object.keys(added)) delete table[id];
      Object.assign(table, Object.fromEntries(own));
    }
  });
});

describe("a form of a stage put in as data alone", () => {
  it("is advanced into, replenished and strengthened by the specialist by the rules as they are; the computer player hires the base creature", () => {
    const creatures = content.CREATURES as Record<string, CreatureDef>;
    const { state, towns } = captivityWorld();
    const [town] = towns;
    const line = content.FACTIONS[town.faction].creatures[1];
    const own = line.stages[0];
    // Every direction is taken: the fixture stands in the place of the last one.
    const free = content.DIRECTIONS.at(-1)!;
    const first = own[content.DIRECTIONS[0]]!;
    const forms = () => content.stageForms(line, 1);
    const specialist = Object.keys(content.HEROES)[0];
    const specialty = content.HEROES[specialist].specialty;
    creatures.fixtureVariant = { ...creatures[first], direction: free, cost: { gold: 77 }, aiValue: creatures[first].aiValue * 2, abilities: [{ id: "retaliations", params: { count: 2 } }] };
    line.stages[0] = { ...own, [free]: "fixtureVariant" };
    content.HEROES[specialist].specialty = { kind: "creature", creature: line.base };
    try {
      town.built.push("dwelling1", "dwelling1Upgrade1");
      town.available = [20, 0, 0, 0, 0, 0, 0];
      const hero = placeHero(state, { defId: specialist, owner: 0, x: town.x, y: town.y, army: [{ creature: line.base, count: 5, exp: 60 }] });
      town.visitingHeroId = hero.id;
      const ref = { kind: "hero" as const, heroId: hero.id };
      expect(advanceCheck(state, town.id, ref, 0).map((o) => o.to)).toEqual(forms());
      expect(forms().slice().sort()).toEqual([first, "fixtureVariant"].sort());
      expect(advanceStack(state, { type: "advanceStack", townId: town.id, ref, slot: 0, to: "fixtureVariant" }).ok).toBe(true);
      expect(replenishStack(state, { type: "replenishStack", townId: town.id, ref, slot: 0, count: 3, source: "stock" }).ok).toBe(true);
      expect(hero.army).toEqual([{ creature: "fixtureVariant", count: 8, exp: 37 }]);
      expect(town.available[0]).toBe(17);
      const b = battleOf([{ side: 0, creature: "fixtureVariant", count: 8, x: 1, y: 5 }]);
      const speed = () => total(unitBonuses(state, b, 1), "speed");
      const plain = speed();
      b.sides[0].heroId = hero.id;
      expect(speed()).toBe(plain + 1);

      state.players[0].isHuman = false;
      town.builtToday = true;
      expect(nextAiCommand(createWorld(state), 0)).toMatchObject({ type: "recruit", creature: line.base, count: 17 });
    } finally {
      line.stages[0] = own;
      content.HEROES[specialist].specialty = specialty;
      delete creatures.fixtureVariant;
    }
  });
});

describe("a challenge added as data alone", () => {
  it("another combination as the goal: its parts are guarded on the map, fall and win by the rules as they are", () => {
    const table = content.CHALLENGES as Record<string, ChallengeDef>;
    const artifacts = content.ARTIFACTS as Record<string, content.ArtifactDef>;
    const parts = ["steelMace", "sunBlade"];
    try {
      artifacts.fixtureCombination = { slot: "hand", class: "relic", value: 1, bonuses: [], parts };
      table.fixtureGoal = { kind: "assemble", artifact: "fixtureCombination", lands: false };
      const map = generateGame({ ...gameOptions(1), challenge: "fixtureGoal" });
      const lying = map.objects.flatMap((o) => ((o.kind === "artifact" || o.kind === "chest") && parts.includes(o.artifact ?? "") ? [o] : []));
      expect(lying.map((o) => o.kind === "artifact" && [parts.includes(o.artifact), (o.guard?.length ?? 0) > 0])).toEqual([[true, true], [true, true]]);

      const { state } = captivityWorld();
      state.session.challenge.id = "fixtureGoal";
      const hero = placeHero(state, { defId: Object.keys(content.HEROES)[0], owner: 0, x: 10, y: 10 });
      hero.artifacts.backpack = [...parts];
      expect(challengeProgress(state)).toMatchObject({ id: "fixtureGoal", done: 2, goal: 2 });
      expect(dropGoalParts(state, [hero]).filter((e) => e.type === "regaliaPartFell").map((e) => "artifact" in e && e.artifact)).toEqual(parts);
      hero.artifacts.equipped.rightHand = "fixtureCombination";
      placeHero(state, { defId: Object.keys(content.HEROES)[1], owner: 1, x: 12, y: 10 });
      expect(checkSession(state)).toEqual([{ type: "gameOver", winner: 0 }]);
      expect(state.session.outcome).toEqual({ reason: "challenge", winner: 0 });
    } finally {
      delete table.fixtureGoal;
      delete artifacts.fixtureCombination;
    }
  });
});

describe("a bond added as data alone", () => {
  const { HERO_BONDS } = content;

  it("acts in a battle of its rivals and at the meeting of its kin in a town", () => {
    const { state, towns } = captivityWorld();
    const [a, b] = ["orderMarshalHolt", "forestSeerWren"].map((defId, i) => placeHero(state, { defId, owner: i, x: 10 + i, y: 10 }));
    const [c, d] = ["orderMarshalVane", "forestSeerWren"].map((defId) => placeHero(state, { defId, owner: 0, x: towns[0].x, y: towns[0].y }));
    towns[0].visitingHeroId = c.id;
    towns[0].garrisonHeroId = d.id;
    HERO_BONDS.fixtureRivals = { kind: "rivals", heroes: ["orderMarshalHolt", "forestSeerWren"] };
    HERO_BONDS.fixtureKin = { kind: "kin", heroes: ["orderMarshalVane", "forestSeerWren"] };
    try {
      const battle = createBattle(state, battleSetup(state, a.id, { kind: "hero", id: b.id }));
      expect(battle.sides[0].bonuses.map((x) => x.source.id)).toEqual(["fixtureRivals"]);
      const before = c.primary.knowledge;
      startNewDay(state);
      expect(c.primary.knowledge).toBe(before + 1);
      expect(state.bondsMet).toEqual(["fixtureKin"]);
    } finally {
      delete HERO_BONDS.fixtureRivals;
      delete HERO_BONDS.fixtureKin;
    }
  });
});

describe("a kind of relief added as data alone", () => {
  it("is laid on its terrain, changes damage and movement, is named and chosen by the computer player", () => {
    const table = content.BATTLE_RELIEF as Record<string, BattleReliefDef>;
    const kinds = content.BATTLE_RELIEF_KINDS as Record<string, readonly string[]>;
    const own = kinds.grass;
    const creatures = content.CREATURES as Record<string, CreatureDef>;
    const shooter = Object.keys(creatures).find((id) => creatures[id].shots > 0 && creatures[id].size === 1)!;
    creatures.fixtureShooter = { ...creatures[shooter], faction: "neutral", minDamage: 10, maxDamage: 10, attack: 5, defense: 5, speed: 10, shots: 9 };
    table.fixtureCrag = { shotFromPercent: 50, shotAtPercent: 0, meleeAtPercent: 0, enterCost: 3 };
    kinds.grass = ["fixtureCrag"];
    try {
      const { state } = captivityWorld();
      const [a, b] = Object.keys(content.HEROES).slice(0, 2).map((defId, i) => placeHero(state, { defId, owner: i, x: 10 + i, y: 10 }));
      const laid = createBattle(state, battleSetup(state, a.id, { kind: "hero", id: b.id }));
      expect(laid.relief.length).toBeGreaterThanOrEqual(4);
      expect([...new Set(laid.relief.map((r) => r.kind))]).toEqual(["fixtureCrag"]);

      const world = flatWorld(4, 4);
      const field = battleOf([
        { side: 0, creature: "fixtureShooter", count: 10, x: 0, y: 5 },
        { side: 1, creature: "fixtureShooter", count: 10, x: 8, y: 5 },
      ]);
      const [me, foe] = field.units;
      const plain = damageRange(world, field, me, foe, true)[0];
      field.relief = Array.from({ length: 11 }, (_, y) => ({ x: 2, y, kind: "fixtureCrag" }));
      expect(damageRange(world, field, me, foe, true, false, { from: { x: 2, y: 5 } })[0]).toBe(plain * 1.5);
      expect(strikeTerms(world, field, me, foe, true, { x: 2, y: 5 })).toEqual([{ kind: "relief", percent: 50, id: "fixtureCrag" }]);
      // 1 + 3 + 1 + 1 of six points: as far as the fourth hex.
      expect([1, 2, 3, 4, 5].filter((x) => reachable(world, field, me).has(5 * field.width + x))).toEqual([1, 2, 3, 4]);
      field.phase = "tactics";
      field.sides[0].tacticsColumns = 3;
      expect(chooseAction(world, field)).toEqual({ type: "tacticsMove", unitId: me.id, to: { x: 2, y: 0 } });
    } finally {
      kinds.grass = own;
      delete table.fixtureCrag;
      delete creatures.fixtureShooter;
    }
  });
});

// The guard of Authority: a stack comes into a hero's army only where Authority was asked (hero/authority.ts) or where it
// weighs nothing. Every place of the core that puts a stack into an army, or gives a hero an army, is found here and must
// stand in the table with its reason. What the reasons claim is tried in authorityPlaces.test.ts.
// docs/mechanics/creature-growth-paths.md#formula
import { describe, expect, it } from "vitest";

const texts = import.meta.glob("./**/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
/** Path under src/game → text; without tests, test helpers, and the two files that hold the stacks and the check themselves. */
const SOURCES = Object.entries(texts)
  .map(([path, text]) => [path.slice(2), text] as const)
  .filter(([path]) => !path.endsWith(".test.ts") && !path.startsWith("testing/") && path !== "core/army.ts" && path !== "hero/authority.ts");

/** Comments and strings blanked out, so offsets and lines stay. */
const blank = (text: string): string => text.replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (all) => all.replace(/[^\n]/g, " "));

/** What puts a stack into an army, under its own name or handed on without a call. */
const PUTTERS = "addStack|appendStack|replaceStack|joinStack|giveStack";
/** The putters under any use but their import and export: a call, an alias, a reference. */
const PUT = new RegExp(`\\b(?:${PUTTERS})\\b`, "g");
/** `hero.army = …`, `hero["army"] = …`, `Object.assign(hero, { army })`, a hero copied with another army. */
const GIVEN = /\.army\s*=(?![=>])|\bObject\.assign\s*\([^;]*\barmy\b|\{\s*\.\.\.[^{}]*\barmy\s*[:,}]/g;
/** `hero["army"] = …`, `stack["creature"] = …`, `Reflect.set(stack, "creature", …)`: looked for with the strings in place. */
const INDEXED = /\[\s*["'`](?:army|creature)["'`]\s*\]\s*(?:\?\?|\|\||&&)?=(?![=>])|\bReflect\.set\s*\([^;"'`]*["'`](?:army|creature)["'`]/g;
/** `army.push(stack)`, `army.splice(0, 0, stack)`, `army[2] = stack`, `army[2].count += 5`: the array written by hand. */
const WRITTEN = /\b\w*[aA]rmy\??\.(?:(?:push|unshift|fill|copyWithin)\s*\(|splice\s*\([^(),]*,[^(),]*,)|\b\w*[aA]rmy\s*\[[^\]\n]*\]!?\s*=(?![=>])|\b\w*[aA]rmy\s*\[[^\]\n]*\]!?\.count\s*(?:[+*]?=(?![=>])|\+\+)/g;
/** `stack.creature = …`, `[stack.creature, stack.exp] = …`: a stack that becomes another creature where it stands, under any name. */
const TURNED = /\.creature\s*(?:\?\?|\|\||&&)?=(?![=>])|(?<![\w)\]!.]\s*)\[[^;[\]{}]*\.creature\b[^;[\]{}]*\]\s*=(?![=>])/g;
/** `Object.assign(stack, { creature })`, and with anything that is no literal, whose keys the text does not show. */
const ASSIGNED = /\bObject\.assign\s*\((?:[^;{]*\{(?:[^;{}]*,)?\s*creature\s*[:,}]|\s*[\w.!?]*[sS]tack\b!?\s*,\s*(?!\{))/g;
/** Text of one level of an object literal: what stands in brackets inside it is passed over whole. */
const LEVEL = String.raw`(?:[^()[\]{};]|\((?:[^()]|\([^()]*\))*\)|\[[^[\]]*\]|\{[^{}]*\})*`;
/** `{ ...stack, creature }`: a copy that is another creature. */
const COPIED = new RegExp(String.raw`\{${LEVEL}\.\.\.${LEVEL},\s*creature\s*[:,}]`, "g");
/** A new hero with an army that is not empty. */
const CREATED = /\bcreateHero\s*\((?!\s*spec\b)/g;

function findings(source: string): string[] {
  const text = blank(source);
  // An import and an export name the function and use it nowhere; an alias in them is a use.
  const code = text.replace(/\b(?:import|export)\s*\{[^}]*\}\s*from\b/g, (all) => (new RegExp(`\\b(?:${PUTTERS})\\s+as\\b`).test(all) ? all : all.replace(/[^\n]/g, " ")));
  const at = new Set<number>();
  for (const m of source.matchAll(INDEXED)) at.add(m.index);
  for (const pattern of [PUT, GIVEN, WRITTEN, TURNED, ASSIGNED, COPIED, CREATED])
    for (const m of code.matchAll(pattern)) {
      // Its own declaration.
      if (/\bfunction\s+$/.test(code.slice(0, m.index))) continue;
      at.add(m.index);
    }
  const lines = source.split("\n");
  return [...new Set([...at].map((offset) => source.slice(0, offset).split("\n").length - 1))].sort((a, b) => a - b).map((line) => lines[line].trim());
}

/** File → a piece of the line → why no stack comes past Authority there. Each must match exactly one line. */
const PLACES: Record<string, Record<string, string>> = {
  "adventure/battles.ts": {
    "hero.army = firstTierArmy(hero.defId, RETREAT_ARMY_COUNT);": "a beaten hero back in the tavern: base creatures",
    'if (exit.kind === "retreat") hero.army': "a hero that fled: base creatures",
    "hero.army = hero.army.filter": "the fallen leave the army",
  },
  "adventure/veterans.ts": { "replaceStack(army, unit.slot": "a stack returns from a battle to its own place, no larger than it left" },
  "adventure/visitables.ts": { "const freed = createHero(": "a freed prisoner: base creatures" },
  "hero/army.ts": {
    "replaceStack(changed, slot, stack);": "a copy the swap is asked about",
    "replaceStack(source, fromSlot, occupant);": "a swap, after authorityRefusal asked for both heroes",
    "replaceStack(target, toSlot, moving);": "a swap, after authorityRefusal asked for both heroes",
    "if (occupant) joinStack(occupant, going);": "a move, after authorityRefusal",
    "else appendStack(target, going);": "a move, after authorityRefusal",
    "appendStack(army, splitOff(stack, count));": "a split within one army: its weight stays",
  },
  "hero/levelLosses.ts": {
    "if (!addStack(merged, stack)) return [];": "a copy the losses are counted on",
    "if (mergeLosses(army, [stack]).length > 0 && appendStack": "a reward (town/errands.ts gives base creatures)",
    "return addStack(army, stack);": "a reward (town/errands.ts gives base creatures)",
  },
  "hero/necromancy.ts": { "addStack(hero.army, newStack(creature, count))": "raised creatures: of no faction" },
  "lands/setup.ts": { "return createHero(": "a starting hero: base creatures" },
  "mapgen/generate.ts": { "return createHero(": "a starting hero: base creatures" },
  "save.ts": {
    "=> ({ ...hero, army: hero.army.map(settleStack)": "the army of an older save, as it is",
    "return { ...stack, creature, ...(CREATURES[creature]": "a stack of an older save: the same creature, its experience set within its stage",
  },
  "sim.ts": {
    "const hero = createHero(": "the bench: an empty army",
    "replaceStack(army, i, newStack(": "the bench: armies of experiments, no game",
    "({ ...copyOf(hero)": "the bench: armies of experiments, no game",
    "return { ...copyOf(hero), ...own, x, y: 0, army };": "the bench: armies of experiments, no game",
  },
  "town/advance.ts": { "replaceStack(army, cmd.slot, newStack(option.to": "after advanceCheck" },
  "town/captivity.ts": {
    "const held: Hero = { ...hero, army: []": "a captive has no army",
    "hero.army = firstTierArmy(hero.defId, CAPTIVE_ARMY_COUNT);": "a hero that comes back from captivity: base creatures",
    "captive.hero.army = firstTierArmy(": "a captive that enters service: base creatures",
  },
  "town/errands.ts": { "if (!giveStack(army, newStack(creature, count))) continue;": "the reward of an errand: base creatures" },
  "town/recruit.ts": { "addStack(army, freshStack(creature, cmd.count));": "the hire in a town: base creatures" },
  "town/replenish.ts": { "joinStack(stack, newStack(": "after replenishCheck" },
  "town/tavern.ts": {
    "appendStack(army, newStack(row.creature": "the army of a new hero: base creatures",
    "hero = createHero(": "a hero for hire: base creatures",
  },
};

const known = (path: string, line: string): string[] => Object.keys(PLACES[path] ?? {}).filter((piece) => line.includes(piece));

describe("the guard of Authority", () => {
  it("no place of the core gives a hero a stack past the check", () => {
    const unknown = SOURCES.flatMap(([path, text]) => findings(text).filter((line) => known(path, line).length === 0).map((line) => `${path}: ${line}`));
    expect(unknown).toEqual([]);
  });

  it("every named place is still there", () => {
    const text = Object.fromEntries(SOURCES);
    for (const [path, pieces] of Object.entries(PLACES))
      for (const piece of Object.keys(pieces)) expect(findings(text[path] ?? "").filter((line) => line.includes(piece)).length, `${path}: ${piece}`).toBeGreaterThan(0);
  });

  it("a planted bypass is found in any file, a named one included", () => {
    const planted = [
      "addStack(hero.army, stack);",
      "appendStack(hero.army, newStack(creature, count));",
      "replaceStack(visitor.army, 0, stack);",
      "joinStack(hero.army[0], stack);",
      "giveStack(hero.army, stack);",
      "const put = addStack;",
      "stacks.forEach((s) => put(addStack, s));",
      "hero.army = joined;",
      "hero.army.push(stack);",
      "army.unshift(stack);",
      "visitor?.army.splice(0, 0, stack);",
      "hero.army[2] = stack;",
      "hero.army[slot].count += count;",
      'hero["army"] = joined;',
      "Object.assign(hero, { army: joined });",
      "const other = { ...hero, army: joined };",
      "const hired = createHero({ id, defId, owner, at, army });",
      'import { addStack as put } from "./core";',
    ];
    for (const line of planted) {
      expect(findings(`/* a comment */ const a = 1;\n${line}\n`), line).toHaveLength(1);
      for (const [path, text] of SOURCES) expect(findings(`${text}\n${line}\n`).filter((l) => l === line && known(path, l).length === 0).length, `${path}: ${line}`).toBe(1);
    }
  });

  it("the scan finds a stack turned into a heavier creature in place", () => {
    const planted = [
      'hero.army[0].creature = "paladin";',
      "hero.army[slot]!.creature = to;",
      "stack.creature = option.to;",
      "for (const s of hero.army) s.creature = stageForm(s.creature);",
      "stack.creature ??= to;",
      'stack["creature"] = to;',
      "[stack.creature, stack.exp] = [to, 30];",
      'Object.assign(stack, { creature: "paladin" });',
      "Object.assign(hero.army.find(sameOf(stack))!, { exp: 30, creature });",
      "Object.assign(stack, heavier);",
      'Reflect.set(stack, "creature", to);',
      'const grown = { ...stack, creature: "paladin" };',
      "army = army.map((s) => ({ ...s, exp: 30, creature }));",
      "return { ...stack, ...(exp > 0 && { exp }), creature: to };",
      "const heavier = {\n  ...stack,\n  creature: to,\n};",
    ];
    for (const line of planted) {
      expect(findings(`/* a comment */ const a = 1;\n${line}\n`), line).toHaveLength(1);
      for (const [path, text] of SOURCES) expect(findings(`${text}\n${line}\n`).filter((l) => known(path, l).length === 0), `${path}: ${line}`).toHaveLength(1);
    }
  });

  it("reading a creature, making a stack and naming a creature in an event are no change of a stack", () => {
    const innocent = [
      'if (stack.creature === "paladin" || a.creature !== b.creature) return stack.creature;',
      "const creature = stack.creature;",
      "const { creature, count } = stack;",
      "const grown = newStack(to, stack.count, stack.exp, [...path, stack.creature]);",
      "seen[stack.creature] = true;",
      "const total = { ...seen, [stack.creature]: 1 };",
      "const f = (creature: string = stack.creature) => creature;",
      "const g = stacks.map((s) => ({ ...freshStack(s.creature, s.count, s.path), slot }));",
      "const unit = { id: Math.max(0, ...units.map((u) => u.id)) + 1, creature, x, y };",
      "const seen = { path: [...path], creature, count };",
      "const cost = priceOf(...args, creature, count);",
      "Object.assign(unit, supplyOf(creature, path));",
      "Object.assign(unit, { x, y, facing });",
      'events.push({ type: "creaturesRecruited", creature, count });',
      "all.push(...stacks.map(({ creature, count }) => ({ creature, count })));",
      "// stack.creature = to;",
    ];
    for (const line of innocent) expect(findings(line), line).toEqual([]);
  });

  it("reading an army, imports, comments and the gate itself are no bypass", () => {
    const innocent = [
      'import { addStack, joinStack } from "./core";',
      "// addStack(hero.army, stack);",
      "if (hero.army === other.army) return;",
      "const army = hero.army.map((s) => ({ ...s }));",
      "leadArmy(hero, army);",
      "hero.army.splice(slot, 1);",
      "if (hero.army[0] === stack || army[1].count === 3) return;",
    ];
    for (const line of innocent) expect(findings(line), line).toEqual([]);
  });
});

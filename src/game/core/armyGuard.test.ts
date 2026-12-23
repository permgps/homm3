// The guard of stack experience: stacks are made, merged and split in core/army.ts and nowhere else, or a stack would
// lose its experience silently. Every other place of the core that changes a number of creatures is listed here with its
// reason. docs/mechanics/stack-experience.md#tests
import { describe, expect, it } from "vitest";

const texts = import.meta.glob("../**/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
/** Path under src/game → text; without tests, test helpers and the one place itself. */
const SOURCES = Object.entries(texts)
  .map(([path, text]) => [path.replace(/^\.\.\//, "").replace(/^\.\//, "core/"), text] as const)
  .filter(([path]) => !path.endsWith(".test.ts") && !path.startsWith("testing/") && path !== "core/army.ts");

/** Comments blanked out (a string keeps its text), so offsets and lines stay. */
const blank = (text: string): string =>
  text.replace(/("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (all, string: string | undefined) => string ?? all.replace(/[^\n]/g, " "));

/** The end of the bracket opened at `from`. */
function closing(text: string, from: number): number {
  for (let i = from, depth = 0; i < text.length; i++) {
    if ("{[(".includes(text[i])) depth++;
    else if ("}])".includes(text[i]) && --depth === 0) return i;
  }
  return text.length;
}

/** The entries of an object literal: the text between its braces cut at the commas of its own level. */
function entries(body: string): string[] {
  const out: string[] = [];
  let from = 0;
  for (let i = 0; i <= body.length; i++) {
    if ("{[(".includes(body[i] ?? " ")) i = closing(body, i);
    else if (i === body.length || body[i] === ",") {
      out.push(body.slice(from, i).trim());
      from = i + 1;
    }
  }
  return out.filter(Boolean);
}

/** A bracket pair in braces that is no object literal: a destructuring pattern. */
const isPattern = (text: string, end: number): boolean => /^\s*(?:=(?!=|>)|of\b|(?:,[^()]*)?\)\s*(?::[^=;]*)?=>|:\s*[A-Z{])/.test(text.slice(end + 1));

const WRITE = /\.count\s*(?:[-+*/%]?=(?![=>])|\+\+|--)|(?:\+\+|--)[\w.[\]]+\.count\b/g;
const PUT = /\b(?:army|garrison|merged)(?:!|\?)?(?:\.(?:push|unshift|splice)\((?![^,()]*,\s*1\s*\))|\[[^\]]+\]\s*=(?!=))/g;

/** The lines that make a stack or change its number: a written `.count`, a stack put into an army, a stack written as a literal without its experience, a copy with another count. */
function findings(source: string): string[] {
  const text = blank(source);
  const at = new Set<number>();
  for (const pattern of [WRITE, PUT]) for (const m of text.matchAll(pattern)) at.add(m.index);
  for (let i = text.indexOf("{"); i >= 0; i = text.indexOf("{", i + 1)) {
    const end = closing(text, i);
    const parts = entries(text.slice(i + 1, end));
    // `...(s.exp && { exp: s.exp })` carries the experience as well as a key does.
    const keys = parts.map((p) => (p.startsWith("...") && /\bexp\b/.test(p) ? "exp" : (/^(\.\.\.|\w+)/.exec(p)?.[1] ?? "")));
    if (!keys.includes("count") || keys.includes("exp") || isPattern(text, end)) continue;
    // An event, a map object or a reward names its kind; it is no stack.
    if (keys.includes("type") || keys.includes("kind")) continue;
    if (keys.includes("creature") || keys.includes("...")) at.add(i);
  }
  const lines = source.split("\n");
  return [...new Set([...at].map((offset) => source.slice(0, offset).split("\n").length - 1))].sort((a, b) => a - b).map((line) => lines[line].trim());
}

/** The named exceptions: file → a piece of the line → why it is no way round core/army.ts. Each must match exactly one line. */
const EXCEPTIONS: Record<string, Record<string, string>> = {
  "adventure/battles.ts": { "monster.count = b.units": "a wandering stack that won: neutrals have no experience" },
  "adventure/turn.ts": { "obj.count = Math.min(NEUTRAL_MAX_COUNT": "the weekly growth of wandering stacks" },
  "battle/abilities.ts": {
    "unit.count = count;": "in battle: a stack drains or regenerates its own fallen",
    "target.count -= kills;": "in battle: creatures killed by a stare",
    "unit.count = reborn;": "in battle: a stack rises again from its own fallen",
  },
  "battle/ai.ts": { "return { ...unit, count, hp:": "the battle AI's copy of a unit after damage: the spread keeps its experience" },
  "battle/rules.ts": { "target.count = Math.ceil(total / hp);": "in battle: creatures killed by a strike" },
  "battle/setup.ts": { "b.units.push({": "a war machine: no stack of an army" },
  "battle/siege.ts": { "target.count = Math.ceil(left / hp);": "in battle: creatures killed by a tower" },
  "battle/spells.ts": {
    "unit.count = 0;": "in battle: a copy vanishes or a stack is sacrificed",
    "unit.count = Math.ceil(left / hp);": "in battle: creatures killed by a spell",
    "unit.count += raised;": "in battle: a stack's own fallen rise",
    "same.count += count;": "in battle: a second summon joins the first, neither has experience nor outlives the battle",
    "u.count = u.lowestCount;": "in battle: creatures raised for its time only fall again",
  },
  "sim.ts": {
    "cheapest.count += 1;": "the bench evens out an army it has just drawn, of recruits",
    "cheapest.count -= 1;": "the bench takes that back",
  },
};

describe("stack experience guard", () => {
  it("no place outside core/army.ts makes, merges or splits a stack", () => {
    const bypasses = SOURCES.flatMap(([path, text]) =>
      findings(text)
        .filter((line) => !Object.keys(EXCEPTIONS[path] ?? {}).some((piece) => line.includes(piece)))
        .map((line) => `${path}: ${line}`),
    );
    expect(bypasses).toEqual([]);
  });

  it("every named exception is still there, once", () => {
    const sources = new Map(SOURCES);
    for (const [path, pieces] of Object.entries(EXCEPTIONS)) {
      const found = findings(sources.get(path) ?? "");
      for (const piece of Object.keys(pieces)) expect(found.filter((line) => line.includes(piece)), `${path}: ${piece}`).toHaveLength(1);
    }
  });

  it("a planted bypass is found", () => {
    const planted = [
      "if (same) same.count += stack.count;",
      "hero.army[0].count = 5;",
      "stack.count++;",
      "--hero.army[i].count;",
      "stack.count -= part;",
      "hero.army.push(stack);",
      "town.garrison.unshift(stack);",
      "hero.army.splice(1, 0, stack);",
      "hero.army[slot] = stack;",
      "hero.army = [{ creature: \"militia\", count: 10 }];",
      "const copy = army.map((s) => ({ creature: s.creature, count: s.count }));",
      "return { creature, count };",
      "const half = { ...stack, count: Math.floor(stack.count / 2) };",
      "const moved = {\n  creature: from.creature,\n  count,\n};",
    ];
    for (const line of planted) expect(findings(`/* a comment */ const a = 1;\n${line}\n`), line).toHaveLength(1);
  });

  it("reading, events, types, patterns and comments are no bypass", () => {
    const innocent = [
      "if (stack.count === 5 || a.count >= b.count) return stack.count;",
      "events.push({ type: \"creaturesRecruited\", creature, count });",
      "gen.add({ kind: \"monster\", creature: s.creature, count: s.count });",
      "type Stack = { creature: string; count: number };",
      "for (const { creature, count } of hero.army) sum += count;",
      "const value = ({ creature, count }: ArmySlot): number => count;",
      "const { creature, count } = stack;",
      "army.forEach(({ creature, count }, i) => seen(i, creature, count));",
      "// hero.army.push({ creature, count });",
      "hero.army.splice(slot, 1);",
      "const unit = { creature: s.creature, count: s.count, ...(s.exp && { exp: s.exp }) };",
      "const seen = { creature: s.creature, count: s.count, exp: s.exp };",
    ];
    for (const line of innocent) expect(findings(line), line).toEqual([]);
  });
});

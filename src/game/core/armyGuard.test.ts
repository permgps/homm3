// The guard of stacks: they are made, merged and split in core/army.ts and nowhere else, or a stack would lose its
// experience or its path through the stages silently. Every other place of the core that changes a number of creatures is listed here with its
// reason. docs/mechanics/creature-growth-paths.md#tests
import ts from "typescript";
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
/** `slot["count"] += n` and `Object.assign(slot, { count })`: a number written without the dot. */
const INDEXED = /\[\s*["'`]count["'`]\s*\]\s*(?:[-+*/%]?=(?![=>])|\+\+|--)/g;
const ASSIGNED = /\bObject\.assign\s*\([^{}]*\{[^{}]*\bcount\b/g;
const PUT = /\b(?:army|garrison|merged)(?:!|\?)?(?:\.(?:push|unshift|splice)\((?![^,()]*,\s*1\s*\))|\[[^\]]+\]\s*=(?!=))/g;

/** A call of newStack; with three arguments it hands on an experience and no path. */
const PATHLESS = /\bnewStack\s*\(/g;

/**
 * The lines that make a stack or change its number: a written `.count`, a stack put into an army, a stack written as a
 * literal without its experience or its path, a copy with another count, a new stack given an experience alone.
 */
function findings(source: string): string[] {
  const text = blank(source);
  const at = new Set<number>();
  for (const pattern of [WRITE, INDEXED, ASSIGNED, PUT]) for (const m of text.matchAll(pattern)) at.add(m.index);
  for (const m of text.matchAll(PATHLESS)) {
    const open = m.index + m[0].length - 1;
    const given = entries(text.slice(open + 1, closing(text, open)));
    if (given.length === 3) at.add(m.index);
  }
  for (let i = text.indexOf("{"); i >= 0; i = text.indexOf("{", i + 1)) {
    const end = closing(text, i);
    const parts = entries(text.slice(i + 1, end));
    // `...(s.exp && { exp: s.exp })` carries the experience as well as a key does, and so with the path.
    const keys = parts.map((p) => (/^\.\.\.[\s\S]*\b(exp|path)\s*[:}]/.exec(p)?.[1] ?? /^(\.\.\.|\w+)/.exec(p)?.[1] ?? ""));
    // A copy of a stack with another number is a change of the stack, whatever else the literal names.
    const copy = keys.includes("...");
    if (!keys.includes("count") || (keys.includes("exp") && keys.includes("path") && !copy) || isPattern(text, end)) continue;
    // An event, a map object or a reward names its kind; it is no stack.
    if (keys.includes("type") || keys.includes("kind")) continue;
    if (keys.includes("creature") || keys.includes("...")) at.add(i);
  }
  const lines = source.split("\n");
  return [...new Set([...at].map((offset) => source.slice(0, offset).split("\n").length - 1))].sort((a, b) => a - b).map((line) => lines[line].trim());
}

/** The folder of the pure core, as the compiler needs it. */
const GAME = decodeURIComponent(new URL("..", import.meta.url).pathname);

/** A stack by its type: a creature and a number, and no `type` or `kind` that would make it an event or a map object. */
function isStack(type: ts.Type): boolean {
  const members = type.isUnion() ? type.types : [type];
  return members.every((m) => m.getProperty("creature") && m.getProperty("count") && !m.getProperty("type") && !m.getProperty("kind"));
}

function isStackArray(checker: ts.TypeChecker, node: ts.Expression): boolean {
  const type = checker.getNonNullableType(checker.getTypeAtLocation(node));
  if (!checker.isArrayType(type) && !checker.isTupleType(type)) return false;
  const element = checker.getIndexTypeOfType(type, ts.IndexKind.Number);
  return !!element && (element.flags & (ts.TypeFlags.Any | ts.TypeFlags.Never)) === 0 && isStack(element);
}

/** A node that puts a stack into an array of stacks, or builds another such array out of one. */
function putsStack(checker: ts.TypeChecker, node: ts.Node): boolean {
  if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
    const { expression: army, name } = node.expression;
    const method = name.text;
    const puts = ["push", "unshift", "concat", "with"].includes(method) || (method === "splice" && node.arguments.length > 2);
    return puts && isStackArray(checker, army);
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isElementAccessExpression(node.left)) {
    return isStackArray(checker, node.left.expression);
  }
  if (ts.isArrayLiteralExpression(node) && node.elements.length > 1) {
    return node.elements.some((e) => ts.isSpreadElement(e) && isStackArray(checker, e.expression));
  }
  return false;
}

/**
 * What the textual scan cannot tell, an array of stacks under any name: the lines of each file of `names` (paths under
 * src/game) that put a stack into one. A file of `virtual` is compiled from its text beside the sources.
 */
function typedScan(names: string[], virtual = new Map<string, string>()): Map<string, string[]> {
  const options: ts.CompilerOptions = { target: ts.ScriptTarget.ES2022, lib: ["lib.es2023.d.ts"], module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, strict: true, noEmit: true, types: [] };
  const host = ts.createCompilerHost(options);
  const { fileExists, readFile, getSourceFile } = host;
  const textOf = (path: string) => (path.startsWith(GAME) ? virtual.get(path.slice(GAME.length)) : undefined);
  host.fileExists = (path) => textOf(path) !== undefined || fileExists(path);
  host.readFile = (path) => textOf(path) ?? readFile(path);
  host.getSourceFile = (path, version, ...rest) => {
    const text = textOf(path);
    return text === undefined ? getSourceFile(path, version, ...rest) : ts.createSourceFile(path, text, version);
  };
  const program = ts.createProgram(names.map((name) => GAME + name), options, host);
  const checker = program.getTypeChecker();
  const out = new Map<string, string[]>();
  for (const name of names) {
    const file = program.getSourceFile(GAME + name);
    if (!file) throw new Error(`not compiled: ${name}`);
    const rows = new Set<number>();
    const visit = (node: ts.Node): void => {
      if (putsStack(checker, node)) rows.add(file.getLineAndCharacterOfPosition(node.getStart(file)).line);
      node.forEachChild(visit);
    };
    visit(file);
    const lines = file.text.split("\n");
    out.set(name, [...rows].sort((a, b) => a - b).map((row) => lines[row].trim()));
  }
  return out;
}

const typedFindings = (planted: [string, string][]): Map<string, string[]> =>
  typedScan(planted.map(([name]) => name), new Map(planted));

/** Every line of the sources that either scan finds. */
let scanned: Map<string, string[]> | null = null;
function allFindings(): Map<string, string[]> {
  if (scanned) return scanned;
  const typed = typedScan(SOURCES.map(([path]) => path));
  scanned = new Map(SOURCES.map(([path, text]) => [path, [...new Set([...findings(text), ...(typed.get(path) ?? [])])]]));
  return scanned;
}

/** The named exceptions: file → a piece of the line → why it is no way round core/army.ts. Each must match exactly one line. */
const EXCEPTIONS: Record<string, Record<string, string>> = {
  "adventure/battles.ts": { "monster.count = b.units": "a wandering stack that won: neutrals have no experience" },
  "adventure/turn.ts": { "obj.count = Math.min(NEUTRAL_MAX_COUNT": "the weekly growth of wandering stacks" },
  "adventure/weeklyPacks.ts": { "monster.count = countOnPath(": "a new wandering stack pays with its number for the path drawn after it" },
  "battle/abilities.ts": {
    "unit.count = count;": "in battle: a stack drains or regenerates its own fallen",
    "target.count -= kills;": "in battle: creatures killed by a stare",
    "unit.count = reborn;": "in battle: a stack rises again from its own fallen",
  },
  "bench/armies.ts": { "return [...stacks(": "the bench draws an army of recruits, one stack a line" },
  "battle/aiScore.ts": { "return { ...unit, count, hp:": "the battle AI's copy of a unit after damage: the spread keeps its experience" },
  "battle/damage.ts": { "unit.count = Math.ceil(left / hp);": "in battle: creatures killed by a strike, a spell or a breath" },
  "battle/rules.ts": {
    "out.push(...next);": "the forecast of the turn order: a list of the units already on the field",
  },
  "battle/setup.ts": {
    "b.units.push({": "a war machine: no stack of an army",
    "right = [...garrison,": "the defender's line-up: garrison and hero's stacks side by side, each as it is, none merged",
  },
  "battle/siege.ts": { "target.count = Math.ceil(left / hp);": "in battle: creatures killed by a tower" },
  "battle/spells.ts": {
    "unit.count = 0;": "in battle: a copy vanishes or a stack is sacrificed",
    "unit.count += raised;": "in battle: a stack's own fallen rise",
    "same.count += count;": "in battle: a second summon joins the first, neither has experience, nor a path, nor outlives the battle",
    "u.count = u.lowestCount;": "in battle: creatures raised for its time only fall again",
    "b.units.push(unit);": "a summoned creature or a copy joins the field; neither outlives the battle",
  },
  "magic/targets.ts": { "hit.push(pool.splice": "the targets a spell picks among the units on the field" },
  "sim.ts": {
    "cheapest.count += 1;": "the bench evens out an army it has just drawn, of recruits",
    "cheapest.count -= 1;": "the bench takes that back",
  },
};

describe("the guard of stacks", () => {
  it("no place outside core/army.ts makes, merges or splits a stack", () => {
    const bypasses = [...allFindings()].flatMap(([path, lines]) =>
      lines
        .filter((line) => !Object.keys(EXCEPTIONS[path] ?? {}).some((piece) => line.includes(piece)))
        .map((line) => `${path}: ${line}`),
    );
    expect(bypasses).toEqual([]);
  }, 60_000);

  it("every named exception is still there, once", () => {
    for (const [path, pieces] of Object.entries(EXCEPTIONS)) {
      const found = allFindings().get(path) ?? [];
      for (const piece of Object.keys(pieces)) expect(found.filter((line) => line.includes(piece)), `${path}: ${piece}`).toHaveLength(1);
    }
  }, 60_000);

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

  it("a planted bypass of the newer forms is found, each once", () => {
    const planted = [
      "Object.assign(slot, { count: 5 });",
      "Object.assign(hero.army[0], { exp: 0, count });",
      'slot["count"] += n;',
      "const more = { ...stack, exp: 0, count: 5 };",
    ];
    for (const line of planted) expect(findings(`/* a comment */ const a = 1;\n${line}\n`), line).toHaveLength(1);
  });

  it("a stack that keeps its experience and loses its path is found", () => {
    const planted = [
      "const unit = { creature: s.creature, count: s.count, ...(s.exp && { exp: s.exp }) };",
      "const seen = { creature: s.creature, count: s.count, exp: s.exp };",
      "const own = newStack(u.creature, u.count, u.exp);",
      "const back = newStack(\n  came.creature,\n  Math.max(1, count),\n  exp,\n);",
    ];
    for (const line of planted) expect(findings(`/* a comment */ const a = 1;\n${line}\n`), line).toHaveLength(1);
  });

  const DECLARED = [
    "type Stack = { creature: string; count: number; exp?: number; path?: string[] };",
    "declare const source: Stack[];",
    "declare const target: Stack[];",
    "declare const stack: Stack;",
    "declare const names: string[];",
    'declare const events: { type: "recruited"; creature: string; count: number }[];',
    'declare const monsters: { kind: "monster"; creature: string; count: number }[];',
  ].join("\n");
  const typed = (lines: string[]) => typedFindings(lines.map((line, i) => [`planted${i}.ts`, `${DECLARED}\n${line}\nexport {};\n`]));

  it("an array of stacks is known by its type, whatever its name", () => {
    const planted = [
      "source.push(stack);",
      "target.unshift(stack);",
      "target.splice(1, 0, stack);",
      "target[0] = stack;",
      "export const more = [...source, stack];",
      "export const joined = source.concat(stack);",
      "export const changed = source.with(0, stack);",
    ];
    const found = typed(planted);
    planted.forEach((line, i) => expect(found.get(`planted${i}.ts`), line).toEqual([line]));
  }, 60_000);

  it("removing, copying as it is and arrays of other things are no bypass", () => {
    const innocent = [
      "source.splice(0, 1);",
      "export const copy = [...source];",
      "names.push(stack.creature);",
      'events.push({ type: "recruited", creature: "militia", count: 1 });',
      "monsters.push(monsters[0]);",
      "export const count = source[0].count;",
    ];
    const found = typed(innocent);
    innocent.forEach((line, i) => expect(found.get(`planted${i}.ts`) ?? [], line).toEqual([]));
  }, 60_000);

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
      "const unit = { creature: s.creature, count: s.count, ...(s.exp && { exp: s.exp }), ...(s.path && { path: [...s.path] }) };",
      "const seen = { creature: s.creature, count: s.count, exp: s.exp, path: s.path };",
      "const recruits = newStack(creature, count);",
      "const own = newStack(u.creature, u.count, u.exp, u.path);",
    ];
    for (const line of innocent) expect(findings(line), line).toEqual([]);
  });
});

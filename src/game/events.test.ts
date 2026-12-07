// Event ownership, driven by EVENT_REGISTRIES: a module that adds its event
// registry there is covered here without editing this file.
import { describe, expect, it } from "vitest";
import { BATTLE_ACTION_TYPES, BONUS_TYPES, COMMAND_TYPES } from "./core";
import { MAP_OBJECTS } from "./content";
import { EVENT_REGISTRIES, GAME_EVENT_TYPES } from "./events";

/** Non-test sources of src/game, keyed "./<path>". */
const SOURCES = Object.entries(
  import.meta.glob("./**/*.ts", { query: "?raw", import: "default", eager: true }) as Record<string, string>,
).filter(([path]) => !path.endsWith(".test.ts"));

function stripComments(code: string): string {
  return code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const overlap = (a: Record<string, unknown>, b: Record<string, unknown>) => Object.keys(a).filter((k) => k in b);

describe("event registries", () => {
  it("found the sources and the registries", () => {
    expect(SOURCES.length).toBeGreaterThan(20);
    expect(EVENT_REGISTRIES.length).toBeGreaterThan(0);
  });

  it("registries are pairwise disjoint and together equal GAME_EVENT_TYPES", () => {
    const problems: string[] = [];
    const seen = new Map<string, string>();
    for (const { module, types } of EVENT_REGISTRIES) {
      for (const type of Object.keys(types)) {
        const owner = seen.get(type);
        if (owner) problems.push(`event "${type}" is registered by both ${owner} and ${module}`);
        else seen.set(type, module);
      }
    }
    expect(problems).toEqual([]);
    expect([...seen.keys()].sort()).toEqual(Object.keys(GAME_EVENT_TYPES).sort());
  });

  it("an event literal occurs only in its owner module, never in a root file", () => {
    const problems: string[] = [];
    for (const { module, types } of EVENT_REGISTRIES) {
      for (const type of Object.keys(types)) {
        const literal = new RegExp(`\\btype:\\s*"${escape(type)}"`);
        for (const [path, text] of SOURCES) {
          if (!literal.test(stripComments(text))) continue;
          if (!path.startsWith(`./${module}/`)) problems.push(`event "${type}" (owner ${module}) is constructed in src/game/${path.slice(2)}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it("type literals", () => {
    // Event names, command types and battle-action types never share a name.
    expect(overlap(GAME_EVENT_TYPES, COMMAND_TYPES)).toEqual([]);
    expect(overlap(GAME_EVENT_TYPES, BATTLE_ACTION_TYPES)).toEqual([]);
    expect(overlap(COMMAND_TYPES, BATTLE_ACTION_TYPES)).toEqual([]);
    // Event names never share a name with a bonus type either.
    expect(overlap(GAME_EVENT_TYPES, BONUS_TYPES)).toEqual([]);
    // Nor with a map-object type (an event carries the object's type in `objectType`, never in `type`).
    expect(overlap(GAME_EVENT_TYPES, MAP_OBJECTS)).toEqual([]);
  });
});

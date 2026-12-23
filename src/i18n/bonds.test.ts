// The texts of the bonds: every pair has its lines for both occasions, short enough to read at a glance.
import { describe, expect, it } from "vitest";
import { HERO_BONDS } from "../game";
import { ru } from "./ru";

describe("texts of bonds", () => {
  const texts = () => (ru as unknown as { bonds: { scenes: Record<string, Record<string, string[]>> } }).bonds.scenes;

  it("every bond has one line per side before a battle and in a town", () => {
    expect(Object.keys(HERO_BONDS)).toHaveLength(10);
    expect(Object.keys(texts())).toEqual(Object.keys(HERO_BONDS));
    for (const id of Object.keys(HERO_BONDS)) {
      for (const occasion of ["battle", "town"]) {
        const lines = texts()[id][occasion];
        expect(lines, `${id} ${occasion}`).toHaveLength(2);
        for (const line of lines) expect(line, `${id} ${occasion}`).toMatch(/[а-яё]/i);
      }
    }
  });

  it("every line has at most 120 characters and at most two sentences, and no two are alike", () => {
    const lines = Object.values(texts()).flatMap((s) => [...s.battle, ...s.town]);
    expect(lines).toHaveLength(40);
    expect(new Set(lines).size).toBe(40);
    for (const line of lines) {
      expect(line.length, line).toBeLessThanOrEqual(120);
      expect(line.split(/(?<=[.!?…])\s+/).length, line).toBeLessThanOrEqual(2);
    }
  });
});

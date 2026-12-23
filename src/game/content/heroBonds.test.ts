import { describe, expect, it } from "vitest";
import { bondsOf } from "../hero";
import { HERO_BONDS, HEROES } from ".";

/** The ten pairs as the content tables name them: kind, then the two heroes (of a mentor bond the mentor first). */
const PAIRS = [
  ["kin", "orderMarshalVane", "forestSeerVane"],
  ["kin", "orderChaplainCrane", "forestHunterCrane"],
  ["mentor", "orderMarshalCole", "orderMarshalBrand"],
  ["mentor", "orderChaplainCrane", "orderChaplainLark"],
  ["mentor", "forestSeerWren", "forestSeerRowan"],
  ["rivals", "orderMarshalHolt", "forestHunterThorn"],
  ["rivals", "orderChaplainReed", "forestSeerMoss"],
  ["rivals", "orderChaplainLark", "forestSeerRowan"],
  ["rivals", "forestHunterFen", "forestHunterCrane"],
  ["friends", "orderChaplainHale", "forestHunterBriar"],
];

describe("bonds of heroes", () => {
  it("the table holds the ten pairs", () => {
    expect(Object.values(HERO_BONDS).map((b) => [b.kind, ...b.heroes])).toEqual(PAIRS);
  });

  it("every one of the 16 heroes is in at least one bond", () => {
    const bonded = new Set(Object.values(HERO_BONDS).flatMap((b) => b.heroes));
    expect([...bonded].sort()).toEqual(Object.keys(HEROES).sort());
  });

  it("bondsOf tells the bonds of a hero with the other one", () => {
    expect(bondsOf("orderChaplainCrane").map((b) => [b.kind, b.other])).toEqual([
      ["kin", "forestHunterCrane"],
      ["mentor", "orderChaplainLark"],
    ]);
    expect(bondsOf("forestHunterCrane").map((b) => [b.kind, b.other])).toEqual([
      ["kin", "orderChaplainCrane"],
      ["rivals", "forestHunterFen"],
    ]);
    expect(bondsOf("nobody")).toEqual([]);
  });
});

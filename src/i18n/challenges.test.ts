// The texts of the challenges: a name and a short rule for each, and the messages about them.
import { describe, expect, it } from "vitest";
import { ARTIFACTS, CHALLENGES, HERO_DEF_NAMES, goalParts } from "../game";
import { ru } from "./ru";

describe("texts of challenges", () => {
  const { entries, huntGone, huntTarget, partFell } = ru.challenges;

  it("every challenge has a name and a description of one or two sentences, at most 120 characters, no two alike", () => {
    expect(Object.keys(entries)).toEqual(Object.keys(CHALLENGES));
    expect(Object.values(entries).map((e) => e.name)).toEqual(["Последний правитель", "Земли короны", "Собиратель", "Казна", "Охота на правителя"]);
    const descriptions = Object.values(entries).map((e) => e.description);
    expect(new Set(descriptions).size).toBe(descriptions.length);
    for (const text of descriptions) {
      expect(text, text).toMatch(/[а-яё]/i);
      expect(text.length, text).toBeLessThanOrEqual(120);
      expect(text.split(/(?<=[.!?…])\s+/).length, text).toBeLessThanOrEqual(2);
    }
  });

  it("the messages are at most 120 characters for every hero, player and part", () => {
    const colors = Object.values(ru.playerColors);
    const place = ru.places.fromTown(1, "Речной Порог");
    const texts = [
      ...colors.map(huntGone),
      ...Object.values(HERO_DEF_NAMES).flatMap((name) => colors.map((color) => huntTarget(name, color))),
      ...goalParts("collector").flatMap((id) => [null, place].map((at) => partFell(ru.artifacts[id as keyof typeof ARTIFACTS].name, at))),
    ];
    for (const text of texts) expect(text.length, text).toBeLessThanOrEqual(120);
  });
});

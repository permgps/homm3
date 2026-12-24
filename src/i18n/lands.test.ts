// The texts of the regions mode: its name, the mark that it is on trial, its goals and its messages.
import { describe, expect, it } from "vitest";
import { CHALLENGES } from "../game";
import { ru } from "./ru";

describe("texts of the regions mode", () => {
  const { lands } = ru;

  it("the mode is named and marked as a trial", () => {
    expect(lands.name).toBe("Война земель");
    expect(lands.trial).toBe("пробный режим");
  });

  it("each of its goals has a name and a description of one or two sentences, at most 120 characters", () => {
    expect(Object.keys(lands.goals).sort()).toEqual(Object.keys(CHALLENGES).filter((id) => CHALLENGES[id].lands).sort());
    expect(lands.goals.lastRuler.name).toBe("Все области");
    expect(lands.goals.crownLands.name).toBe("Земли короны");
    for (const { description } of Object.values(lands.goals)) {
      expect(description).toMatch(/област/);
      expect(description.length, description).toBeLessThanOrEqual(120);
      expect(description.split(/(?<=[.!?…])\s+/).length, description).toBeLessThanOrEqual(2);
    }
  });

  it("the messages and the reasons of a refusal are Russian and brief", () => {
    const { wrongPhase, noWay, regionFull, notNeighbour, alreadyAttacked } = ru.town.rejection;
    const texts = [lands.moved("Эльдра Вейн", "Рассветная Гавань"), lands.campaignBegun(12), lands.taken("Эльдра Вейн", "Рассветная Гавань"), wrongPhase, noWay, regionFull, notNeighbour, alreadyAttacked];
    expect(new Set(texts).size).toBe(texts.length);
    for (const text of texts) {
      expect(text, text).toMatch(/^[А-ЯЁ«]/);
      expect(text, text).toMatch(/[а-яё]{3}/);
      expect(text.length, text).toBeLessThanOrEqual(120);
    }
    expect(lands.moved("Эльдра Вейн", "Рассветная Гавань")).toContain("Рассветная Гавань");
    expect(lands.campaignBegun(12)).toContain("12");
  });
});

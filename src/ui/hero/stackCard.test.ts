// The card of a stack on the hero screen and in the exchange of heroes: what it says of the abilities of the stack.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ArmySlot } from "../../game";
import { t } from "../../i18n";

vi.mock("../../app/audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../../app/haptics", () => ({ haptic: () => {} }));

const { stackCard } = await import("./ArmyRow");
const { InfoCard } = await import("./InfoCard");

const html = (stack: ArmySlot, more = {}) => renderToStaticMarkup(createElement(InfoCard, { card: { ...stackCard(stack), ...more }, onClose: () => {} }));

describe("the card of a stack", () => {
  it("names the traits of all stages the stack went through", () => {
    const markup = html({ creature: "fireHurler", count: 5, exp: 150, path: ["hurler", "watchSlinger"] });
    expect(markup).toContain(t.battle.card.abilities);
    for (const name of ["Стрельба", "Зоркий глаз", "Ответные удары", "Взрывной выстрел"]) expect(markup).toContain(name);
  });

  it("names what a base stack has by itself, and has no empty heading", () => {
    const base = { creature: "slinger", count: 5 };
    expect(html(base)).toContain("Стрельба");
    expect(html(base, { traits: [] })).not.toContain(t.battle.card.abilities);
  });
});

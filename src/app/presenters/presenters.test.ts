// Every presenter handles exactly the events of its owner's registry.
import { describe, expect, it } from "vitest";
import { ADVENTURE_EVENT_TYPES, BATTLE_EVENT_TYPES, HERO_EVENT_TYPES, MAGIC_EVENT_TYPES, SESSION_EVENT_TYPES, TOWN_EVENT_TYPES } from "../../game";
import { HANDLERS } from "./adventure";
import { BATTLE_HANDLERS } from "./battle";
import { HERO_HANDLERS } from "./hero";
import { MAGIC_HANDLERS } from "./magic";
import { HANDLERS as SESSION_HANDLERS } from "./session";
import { TOWN_HANDLERS } from "./town";

const keys = (o: object) => Object.keys(o).sort();

describe("presenters", () => {
  it("the adventure presenter handles exactly the adventure events", () => {
    expect(keys(HANDLERS)).toEqual(keys(ADVENTURE_EVENT_TYPES));
  });

  it("the battle presenter handles exactly the battle events", () => {
    expect(keys(BATTLE_HANDLERS)).toEqual(keys(BATTLE_EVENT_TYPES));
  });

  it("the hero presenter handles exactly the hero events", () => {
    expect(keys(HERO_HANDLERS)).toEqual(keys(HERO_EVENT_TYPES));
  });

  it("town handler keys equal TOWN_EVENT_TYPES", () => {
    expect(keys(TOWN_HANDLERS)).toEqual(keys(TOWN_EVENT_TYPES));
  });

  it("magic handler keys equal MAGIC_EVENT_TYPES", () => {
    expect(keys(MAGIC_HANDLERS)).toEqual(keys(MAGIC_EVENT_TYPES));
  });

  it("session handler keys equal SESSION_EVENT_TYPES", () => {
    expect(keys(SESSION_HANDLERS)).toEqual(keys(SESSION_EVENT_TYPES));
  });
});

// Every presenter handles exactly the events of its owner's registry.
import { describe, expect, it } from "vitest";
import { ADVENTURE_EVENT_TYPES, BATTLE_EVENT_TYPES } from "../../game";
import { HANDLERS } from "./adventure";
import { BATTLE_HANDLERS } from "./battle";

const keys = (o: object) => Object.keys(o).sort();

describe("presenters", () => {
  it("the adventure presenter handles exactly the adventure events", () => {
    expect(keys(HANDLERS)).toEqual(keys(ADVENTURE_EVENT_TYPES));
  });

  it("the battle presenter handles exactly the battle events", () => {
    expect(keys(BATTLE_HANDLERS)).toEqual(keys(BATTLE_EVENT_TYPES));
  });
});

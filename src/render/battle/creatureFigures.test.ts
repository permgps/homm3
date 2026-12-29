// What a creature is shown by until its own figure is painted: its line, stage and direction choose it, not a list of ids.
// docs/mechanics/creature-growth-paths.md#pictures-until-the-figures-exist
import { afterEach, describe, expect, it } from "vitest";
import { CREATURES, FACTIONS } from "../../game";
import { CREATURE_ATLASES } from "../creatureAtlases";
import { CREATURE_ANIMATIONS, MONSTER_SPRITES, PORTRAITS, creatureFigures } from "../sprites";

const LINES = Object.values(FACTIONS).flatMap((faction) => Object.values(faction.creatures));
const portrait = (id: string) => PORTRAITS.creatures[id].frame.replace("portrait_creature_", "");
const paintedItself = (id: string) => portrait(id) === id;

describe("the pictures of the 111 creatures", () => {
  it("every one has a figure, a portrait and, when it stands on the map, a map figure", () => {
    expect(Object.keys(CREATURES)).toHaveLength(111);
    for (const [id, def] of Object.entries(CREATURES)) {
      expect(CREATURE_ANIMATIONS[id]?.idle, id).toMatch(/_idle$/);
      expect(PORTRAITS.creatures[id]?.frame, id).toMatch(/^portrait_creature_/);
      if (!def.summonOnly) expect(MONSTER_SPRITES[id], id).toBe(`monster_${portrait(id)}_idle`);
    }
  });

  it("one that is not painted is shown by stage I of its own direction, or by the base of its line", () => {
    for (const line of LINES) {
      expect(paintedItself(line.base), line.base).toBe(true);
      line.stages.forEach((forms, i) => {
        for (const [direction, id] of Object.entries(forms)) {
          if (paintedItself(id)) continue;
          const first = line.stages[0][direction as keyof typeof forms];
          const shownBy = i > 0 && first && paintedItself(first) ? first : line.base;
          expect(portrait(id), id).toBe(shownBy);
          // A figure of its own is on the field before its portrait is painted.
          expect(CREATURE_ANIMATIONS[id].idle, id).toBe(CREATURE_ATLASES[id] ? `${id}_idle` : CREATURE_ANIMATIONS[shownBy].idle);
        }
      });
    }
  });

  it("a shooter has a shot and what flies from it, whoever's figure it wears", () => {
    for (const [id, def] of Object.entries(CREATURES)) {
      if (def.shots === 0) continue;
      expect(CREATURE_ANIMATIONS[id].shoot, id).toBeDefined();
      expect(CREATURE_ANIMATIONS[id].projectile, id).toBeDefined();
    }
  });
});

describe("a figure that arrives", () => {
  afterEach(() => void delete CREATURE_ATLASES.unbreakable);

  it("goes before the one that stood in for it, which stays behind it for a load that fails", () => {
    const before = creatureFigures("unbreakable").map((f) => f.idle);
    CREATURE_ATLASES.unbreakable = { ...(Object.values(CREATURE_ATLASES)[0] ?? {}) } as (typeof CREATURE_ATLASES)[string];
    const after = creatureFigures("unbreakable");
    expect(after[0]).toMatchObject({ idle: "unbreakable_idle", atlas: "creatures/unbreakable" });
    expect(after.slice(1).map((f) => f.idle)).toEqual(before);
  });
});

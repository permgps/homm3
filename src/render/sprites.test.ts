// Every content id resolves to a frame: its semantic sprite name is a key of
// SPRITES with a non-empty frame. The tests iterate the tables through the
// game's public API, so an id added later is checked without editing this
// file; atlas-frame checks come with the painted atlases (stage 9).
import { describe, expect, it } from "vitest";
import { ARTIFACTS, CREATURES, HERO_CLASSES, HEROES, SKILLS, SLOT_IDS } from "../game";
import { PLACEHOLDER_FRAMES, SPRITES } from "./sprites";

const hasFrame = (name: string) => typeof SPRITES[name] === "string" && SPRITES[name].length > 0;

describe("sprites", () => {
  it("every creature has a frame", () => {
    for (const [id, def] of Object.entries(CREATURES)) expect(hasFrame(def.sprite), `creature ${id}: ${def.sprite}`).toBe(true);
  });

  it("every hero has a portrait frame", () => {
    for (const [id, def] of Object.entries(HEROES)) expect(hasFrame(def.portrait), `hero ${id}: ${def.portrait}`).toBe(true);
  });

  it("every hero class, skill and artifact has a frame under its own id", () => {
    for (const id of Object.keys(HERO_CLASSES)) expect(hasFrame(id), `hero class ${id}`).toBe(true);
    for (const id of Object.keys(SKILLS)) expect(hasFrame(id), `skill ${id}`).toBe(true);
    for (const id of Object.keys(ARTIFACTS)) expect(hasFrame(id), `artifact ${id}`).toBe(true);
  });

  it("every paper-doll slot has a frame", () => {
    for (const slot of SLOT_IDS) expect(hasFrame(`slot${slot[0].toUpperCase()}${slot.slice(1)}`), `slot ${slot}`).toBe(true);
  });

  it("every placeholder is a key of SPRITES", () => {
    for (const name of PLACEHOLDER_FRAMES) expect(hasFrame(name), `placeholder ${name}`).toBe(true);
  });
});

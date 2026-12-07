// Every content id resolves to a frame: its semantic sprite name is a key of
// SPRITES with a non-empty frame. The tests iterate the tables through the
// game's public API, so an id added later is checked without editing this
// file; atlas-frame checks come with the painted atlases (stage 9).
import { describe, expect, it } from "vitest";
import { ARTIFACTS, CREATURES, FACTIONS, HERO_CLASSES, HEROES, MAP_OBJECTS, SKILLS, SLOT_IDS, SPELLS, TOWN_BUILDINGS, WAR_MACHINES, type School } from "../game";
import { BUILDING_SPRITES, FACTION_COLORS, PLACEHOLDER_FRAMES, SCHOOL_COLORS, SPRITES, TOWN_ART } from "./sprites";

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

  it("every war machine has a frame under its own id", () => {
    for (const id of Object.keys(WAR_MACHINES)) expect(hasFrame(id), `war machine ${id}`).toBe(true);
  });

  it("every paper-doll slot has a frame", () => {
    for (const slot of SLOT_IDS) expect(hasFrame(`slot${slot[0].toUpperCase()}${slot.slice(1)}`), `slot ${slot}`).toBe(true);
  });

  it("every building of every faction's tree has a frame", () => {
    for (const [faction, tree] of Object.entries(TOWN_BUILDINGS)) {
      for (const id of Object.keys(tree)) {
        const name = BUILDING_SPRITES[faction]?.[id];
        expect(name !== undefined && hasFrame(name), `building ${faction} ${id}: ${name}`).toBe(true);
      }
    }
  });

  it("every faction has town art and a color", () => {
    for (const faction of Object.keys(FACTIONS)) {
      expect(hasFrame(TOWN_ART[faction]?.panorama ?? ""), `panorama ${faction}`).toBe(true);
      expect(hasFrame(TOWN_ART[faction]?.mapFrame ?? ""), `map frame ${faction}`).toBe(true);
      expect(typeof FACTION_COLORS[faction], `color ${faction}`).toBe("number");
    }
  });

  it("every spell has a frame under its own id, still a placeholder", () => {
    for (const id of Object.keys(SPELLS)) {
      expect(hasFrame(id), `spell ${id}`).toBe(true);
      expect(PLACEHOLDER_FRAMES, `spell ${id}`).toContain(id);
    }
  });

  it("every map object type resolves to a frame, still a placeholder", () => {
    for (const [id, def] of Object.entries(MAP_OBJECTS)) {
      expect(hasFrame(def.sprite), `map object ${id}: ${def.sprite}`).toBe(true);
      expect(PLACEHOLDER_FRAMES, `map object ${id}`).toContain(def.sprite);
    }
  });

  it("every school has a color", () => {
    const schools: School[] = ["air", "earth", "fire", "water"];
    for (const school of schools) expect(typeof SCHOOL_COLORS[school], `school ${school}`).toBe("number");
  });

  it("every placeholder is a key of SPRITES", () => {
    for (const name of PLACEHOLDER_FRAMES) expect(hasFrame(name), `placeholder ${name}`).toBe(true);
  });
});

describe("factions", () => {
  it("every faction has its town art, a frame for each building of its tree and a color", () => {
    for (const faction of Object.keys(FACTIONS)) {
      expect(hasFrame(TOWN_ART[faction]?.panorama ?? ""), `panorama ${faction}`).toBe(true);
      expect(hasFrame(TOWN_ART[faction]?.mapFrame ?? ""), `map frame ${faction}`).toBe(true);
      expect(typeof FACTION_COLORS[faction], `color ${faction}`).toBe("number");
      for (const id of Object.keys(TOWN_BUILDINGS[faction])) {
        const name = BUILDING_SPRITES[faction]?.[id];
        expect(name !== undefined && hasFrame(name), `building ${faction} ${id}: ${name}`).toBe(true);
      }
    }
  });

  it("every creature, hero, class, artifact, spell, skill and war-machine id resolves to a frame", () => {
    for (const [id, def] of Object.entries(CREATURES)) expect(hasFrame(def.sprite), `creature ${id}`).toBe(true);
    for (const [id, def] of Object.entries(HEROES)) expect(hasFrame(def.portrait), `hero ${id}`).toBe(true);
    for (const table of [HERO_CLASSES, ARTIFACTS, SPELLS, SKILLS, WAR_MACHINES]) {
      for (const id of Object.keys(table)) expect(hasFrame(id), id).toBe(true);
    }
  });
});

// Every content id resolves to a frame: a map or battlefield sprite name is a
// key of SPRITES with a non-empty frame, and every interface portrait and icon
// is a frame of our painted atlases (PORTRAITS, CLASS_ICONS, ICONS). The tests
// iterate the tables through the game's public API, so an id added later is
// checked without editing this file. The painted battle animations, portraits
// and icons are checked against the atlas json under public/assets (read with
// node:fs; the project has no Node type declarations, so the one signature
// used is declared here).
import { describe, expect, it } from "vitest";
import { ARTIFACTS, CREATURES, FACTIONS, HERO_CLASSES, HEROES, MAP_OBJECTS, SKILLS, SLOT_IDS, SPELLS, TOWN_BUILDINGS, WAR_MACHINES, type School } from "../game";
import {
  BATTLEFIELD_ATLAS,
  BUILDING_SPRITES,
  CLASS_ICONS,
  CREATURE_ANIMATIONS,
  type CreatureAnimations,
  FACTION_COLORS,
  ICONS,
  MACHINE_ANIMATIONS,
  PLACEHOLDER_FRAMES,
  PORTRAITS,
  PROJECTILES,
  SCHOOL_COLORS,
  SIEGE_FRAMES,
  SPELL_OBSTACLE_FRAMES,
  SPRITES,
  TOWER_PROJECTILE,
  TOWN_ART,
  type AtlasRef,
} from "./sprites";

const hasFrame = (name: string) => typeof SPRITES[name] === "string" && SPRITES[name].length > 0;

describe("sprites", () => {
  it("every creature has a frame", () => {
    for (const [id, def] of Object.entries(CREATURES)) expect(hasFrame(def.sprite), `creature ${id}: ${def.sprite}`).toBe(true);
  });

  it("every hero has a portrait frame", () => {
    for (const [id, def] of Object.entries(HEROES)) expect(hasFrame(def.portrait), `hero ${id}: ${def.portrait}`).toBe(true);
  });

  it("every hero class, skill and artifact has its painted image", () => {
    for (const id of Object.keys(HERO_CLASSES)) expect(CLASS_ICONS[id], `hero class ${id}`).toBeDefined();
    for (const id of Object.keys(SKILLS)) expect(ICONS.skills[id], `skill ${id}`).toBeDefined();
    for (const id of Object.keys(ARTIFACTS)) expect(ICONS.artifacts[id], `artifact ${id}`).toBeDefined();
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

  it("every spell has its painted image, no placeholder", () => {
    for (const id of Object.keys(SPELLS)) {
      expect(ICONS.spells[id], `spell ${id}`).toBeDefined();
      expect(PLACEHOLDER_FRAMES, `spell ${id}`).not.toContain(id);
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
    const painted: [Record<string, unknown>, Record<string, AtlasRef>][] = [
      [HERO_CLASSES, CLASS_ICONS],
      [ARTIFACTS, ICONS.artifacts],
      [SPELLS, ICONS.spells],
      [SKILLS, ICONS.skills],
      [WAR_MACHINES, ICONS.machines],
    ];
    for (const [table, images] of painted) {
      for (const id of Object.keys(table)) expect(images[id], id).toBeDefined();
    }
  });
});

interface NodeFs {
  existsSync(path: string): boolean;
  readFileSync(path: string, encoding: "utf8"): string;
}
const fs = (await import(/* @vite-ignore */ "node:fs" as string)) as NodeFs;
const CWD = (globalThis as unknown as { process: { cwd(): string } }).process.cwd();

interface SheetJson {
  frames: Record<string, unknown>;
  animations?: Record<string, string[]>;
  meta: { related_multi_packs?: string[] };
}
/** An atlas: the pages of a spritesheet (page 0 lists the others in meta.related_multi_packs). */
type Atlas = SheetJson[];

const atlases = new Map<string, Atlas | null>();
function loadAtlas(atlas: string): Atlas | null {
  if (!atlases.has(atlas)) {
    const file = `${CWD}/public/assets/${atlas}.json`;
    if (!fs.existsSync(file)) atlases.set(atlas, null);
    else {
      const page0 = JSON.parse(fs.readFileSync(file, "utf8")) as SheetJson;
      const dir = file.slice(0, file.lastIndexOf("/") + 1);
      const rest = (page0.meta.related_multi_packs ?? []).map((name) => JSON.parse(fs.readFileSync(dir + name, "utf8")) as SheetJson);
      atlases.set(atlas, [page0, ...rest]);
    }
  }
  return atlases.get(atlas) ?? null;
}

const hasAtlasFrame = (atlas: Atlas, name: string) => atlas.some((page) => name in page.frames);

/** Checks one animation: 4–8 frames, all on the page that lists it; returns its frame count. */
function checkAnimation(atlas: Atlas, name: string, label: string): number {
  const page = atlas.find((p) => p.animations?.[name]);
  expect(page, `${label}: animation ${name}`).toBeDefined();
  const frames = page?.animations?.[name] ?? [];
  expect(frames.length, `${label}: ${name} frame count`).toBeGreaterThanOrEqual(4);
  expect(frames.length, `${label}: ${name} frame count`).toBeLessThanOrEqual(8);
  for (const f of frames) expect(page?.frames[f], `${label}: ${name} frame ${f} on its page`).toBeDefined();
  return frames.length;
}

/** The checks shared by creatures and war machines. */
function checkUnit(id: string, a: CreatureAnimations | undefined, shoots: boolean, label: string) {
  expect(a, `${label}: has animations`).toBeDefined();
  if (!a) return;
  const atlas = loadAtlas(a.atlas);
  expect(atlas, `${label}: atlas ${a.atlas}.json exists`).not.toBeNull();
  if (!atlas) return;
  const names = [a.idle, a.move, a.attack, a.hit, a.death];
  expect(a.shoot !== undefined, `${label}: shoot set exactly when it shoots`).toBe(shoots);
  expect(a.projectile !== undefined, `${label}: projectile set exactly when it shoots`).toBe(shoots);
  if (a.shoot) names.push(a.shoot);
  for (const name of names) {
    const n = checkAnimation(atlas, name, label);
    const left = atlas.find((p) => p.animations?.[`${name}_l`])?.animations?.[`${name}_l`];
    expect(left?.length, `${label}: ${name}_l has the same frame count`).toBe(n);
  }
  if (a.projectile) {
    const battlefield = loadAtlas(BATTLEFIELD_ATLAS);
    expect(battlefield !== null && hasAtlasFrame(battlefield, a.projectile), `${label}: projectile ${a.projectile} in ${BATTLEFIELD_ATLAS}`).toBe(true);
  }
  for (const shadow of [`${id}_shadow`, `${id}_shadow_l`]) expect(hasAtlasFrame(atlas, shadow), `${label}: ${shadow}`).toBe(true);
}

describe("animations", () => {
  it("every CREATURES id has a CREATURE_ANIMATIONS entry", () => {
    for (const id of Object.keys(CREATURES)) expect(CREATURE_ANIMATIONS[id], `creature ${id}`).toBeDefined();
  });

  it("every creature's animations are painted: 4–8 frames, both facings, shadows, shoot and projectile exactly for shooters", () => {
    for (const [id, def] of Object.entries(CREATURES)) checkUnit(id, CREATURE_ANIMATIONS[id], def.shots > 0, `creature ${id}`);
  });

  it("every war machine's animations are painted; shoot and projectile exactly for the two ranged-shot machines", () => {
    for (const [id, def] of Object.entries(WAR_MACHINES)) {
      const shoots = def.action === "shoot" || def.action === "siegeShot";
      checkUnit(id, MACHINE_ANIMATIONS[id as keyof typeof MACHINE_ANIMATIONS], shoots, `war machine ${id}`);
    }
  });

  it("siege pieces, spell obstacles and projectiles are frames of the battlefield atlas", () => {
    const atlas = loadAtlas(BATTLEFIELD_ATLAS);
    expect(atlas).not.toBeNull();
    if (!atlas) return;
    for (const frame of Object.values(SIEGE_FRAMES)) {
      expect(hasAtlasFrame(atlas, frame), frame).toBe(true);
      expect(hasAtlasFrame(atlas, `${frame}_shadow`), `${frame}_shadow`).toBe(true);
    }
    for (const [kind, o] of Object.entries(SPELL_OBSTACLE_FRAMES)) {
      if (o.animated) checkAnimation(atlas, o.frame, `obstacle ${kind}`);
      else expect(hasAtlasFrame(atlas, o.frame), `obstacle ${kind}`).toBe(true);
      if (o.shadow) expect(hasAtlasFrame(atlas, o.shadow), `obstacle ${kind} shadow`).toBe(true);
    }
    for (const frame of [...Object.values(PROJECTILES), TOWER_PROJECTILE]) expect(hasAtlasFrame(atlas, frame), frame).toBe(true);
  });

  it("no creature, war machine or siege frame is left a placeholder", () => {
    for (const id of [...Object.keys(CREATURES), ...Object.keys(WAR_MACHINES)]) expect(PLACEHOLDER_FRAMES, id).not.toContain(id);
    for (const name of PLACEHOLDER_FRAMES) expect(name.startsWith("siege"), name).toBe(false);
  });
});

/** Expects every id to have an image in `images` that names a frame of `atlas` (any page). */
function expectPainted(ids: string[], images: Record<string, AtlasRef>, atlas: string, label: string) {
  const sheet = loadAtlas(atlas);
  expect(sheet, `${atlas}.json exists`).not.toBeNull();
  for (const id of ids) {
    const image = images[id];
    expect(image, `${label} ${id}: has an image`).toBeDefined();
    if (!image || !sheet) continue;
    expect(image.atlas, `${label} ${id}: atlas`).toBe(atlas);
    expect(hasAtlasFrame(sheet, image.frame), `${label} ${id}: frame ${image.frame} in ${atlas}.json`).toBe(true);
  }
}

describe("portraits", () => {
  it("every CREATURES id has PORTRAITS.creatures[id]", () => {
    expectPainted(Object.keys(CREATURES), PORTRAITS.creatures, "portraits/portraits", "creature");
  });

  it("every HEROES id has PORTRAITS.heroes[id]", () => {
    expectPainted(Object.keys(HEROES), PORTRAITS.heroes, "portraits/portraits", "hero");
  });

  it("every HERO_CLASSES id has CLASS_ICONS[id]", () => {
    expectPainted(Object.keys(HERO_CLASSES), CLASS_ICONS, "portraits/portraits", "hero class");
  });
});

describe("icons", () => {
  it("every SPELLS id has ICONS.spells[id]", () => {
    expectPainted(Object.keys(SPELLS), ICONS.spells, "icons/game", "spell");
  });

  it("every SKILLS id has ICONS.skills[id]", () => {
    expectPainted(Object.keys(SKILLS), ICONS.skills, "icons/game", "skill");
  });

  it("every ARTIFACTS id, the spell book included, has ICONS.artifacts[id]", () => {
    expect(Object.keys(ARTIFACTS)).toContain("spellbook");
    expectPainted(Object.keys(ARTIFACTS), ICONS.artifacts, "icons/game", "artifact");
  });

  it("every WAR_MACHINES id has ICONS.machines[id]", () => {
    expectPainted(Object.keys(WAR_MACHINES), ICONS.machines, "icons/game", "war machine");
  });

  it("every MAP_OBJECTS key, the dwelling and the chest have ICONS.objects[key]", () => {
    expectPainted([...Object.keys(MAP_OBJECTS), "dwelling", "chest"], ICONS.objects, "icons/game", "map object");
  });

  it("every FACTIONS id has ICONS.towns[id]", () => {
    expectPainted(Object.keys(FACTIONS), ICONS.towns, "icons/game", "town");
  });
});

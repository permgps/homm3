// Every content id resolves to a frame: a map or battlefield sprite name is a
// key of SPRITES with a non-empty frame, and every interface portrait and icon
// is a frame of our painted atlases (PORTRAITS, CLASS_ICONS, ICONS). The tests
// iterate the tables through the game's public API, so an id added later is
// checked without editing this file. The painted battle animations, portraits
// and icons are checked against the atlas json under public/assets (read with
// node:fs; the project has no Node type declarations, so the one signature
// used is declared here).
import { describe, expect, it } from "vitest";
import { ARTIFACTS, CREATURES, FACTIONS, HERO_CLASSES, HEROES, MAP_OBJECTS, SKILLS, SLOT_IDS, SPELLS, TOWN_BUILDINGS, WAR_MACHINES, type School, type SpellDef } from "../game";
import type { EffectId } from "./effects/spellEffects";
import {
  BATTLEFIELD_ATLAS,
  BUILDING_ICONS,
  BUILDING_SPRITES,
  CHEST_SPRITE,
  CLASS_ICONS,
  CREATURE_ANIMATIONS,
  type CreatureAnimations,
  DIRS8,
  DWELLING_SPRITES,
  FACTION_COLORS,
  HERO_WALK,
  ICONS,
  MACHINE_ANIMATIONS,
  MAP_ARTIFACT_SPRITES,
  MAP_FLAG,
  MAP_OBJECT_SPRITES,
  MAP_PAINTED_ATLAS,
  MAP_OBJECTS_ATLAS,
  MONSTER_SPRITES,
  PLACEHOLDER_FRAMES,
  PORTRAITS,
  PROJECTILES,
  SCHOOL_COLORS,
  SIEGE_FRAMES,
  SPELL_OBSTACLE_FRAMES,
  SPELL_EFFECTS,
  SPRITES,
  TOWER_PROJECTILE,
  TOWN_ART,
  TOWN_LIST_PICS,
  TOWN_PANORAMA_FRAME,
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
        const sprite = BUILDING_SPRITES[faction]?.[id];
        expect(sprite !== undefined && sprite.frame.length > 0, `building ${faction} ${id}`).toBe(true);
      }
    }
  });

  it("every faction has town art and a color", () => {
    for (const faction of Object.keys(FACTIONS)) {
      expect(TOWN_ART[faction]?.panorama, `panorama ${faction}`).toBeTruthy();
      expect(TOWN_ART[faction]?.mapFrame, `map frame ${faction}`).toBeTruthy();
      expect(typeof FACTION_COLORS[faction], `color ${faction}`).toBe("number");
    }
  });

  it("every spell has its painted image, no placeholder", () => {
    for (const id of Object.keys(SPELLS)) {
      expect(ICONS.spells[id], `spell ${id}`).toBeDefined();
      expect(PLACEHOLDER_FRAMES, `spell ${id}`).not.toContain(id);
    }
  });

  it("every map object type resolves to its painted frame, no placeholder", () => {
    for (const [id, def] of Object.entries(MAP_OBJECTS)) {
      expect(hasFrame(def.sprite), `map object ${id}: ${def.sprite}`).toBe(true);
      expect(PLACEHOLDER_FRAMES, `map object ${id}`).not.toContain(def.sprite);
      expect(SPRITES[def.sprite], `map object ${id}`).toBe(MAP_OBJECT_SPRITES[id]);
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
      expect(TOWN_ART[faction]?.panorama, `panorama ${faction}`).toBeTruthy();
      expect(TOWN_ART[faction]?.mapFrame, `map frame ${faction}`).toBeTruthy();
      expect(typeof FACTION_COLORS[faction], `color ${faction}`).toBe("number");
      for (const id of Object.keys(TOWN_BUILDINGS[faction])) {
        const sprite = BUILDING_SPRITES[faction]?.[id];
        expect(sprite !== undefined && sprite.frame.length > 0, `building ${faction} ${id}`).toBe(true);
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

  it("the portraits atlas holds only portraits and class emblems, at the sizes the display table assumes", () => {
    const sheet = loadAtlas("portraits/portraits") ?? [];
    const frames = sheet.flatMap((page) => Object.entries(page.frames as Record<string, { sourceSize: { w: number; h: number } }>));
    expect(frames.length).toBe(Object.keys(CREATURES).length + Object.keys(HEROES).length + Object.keys(HERO_CLASSES).length);
    for (const [name, frame] of frames) {
      // Portraits 192 output px (96 CSS px), emblems 96 (48 CSS px), all square (scale 2).
      const size = name.startsWith("class_") ? 96 : 192;
      expect(name, "a portrait or a class emblem").toMatch(/^(portrait_creature_|portrait_hero_|class_)/);
      expect(frame.sourceSize, `${name} size`).toEqual({ w: size, h: size });
    }
  });
});

describe("icons", () => {
  it("every SPELLS id has ICONS.spells[id]", () => {
    expectPainted(Object.keys(SPELLS), ICONS.spells, "icons/painted", "spell");
  });

  it("every SKILLS id has ICONS.skills[id]", () => {
    expectPainted(Object.keys(SKILLS), ICONS.skills, "icons/painted", "skill");
  });

  it("every ARTIFACTS id, the spell book included, has ICONS.artifacts[id]", () => {
    expect(Object.keys(ARTIFACTS)).toContain("spellbook");
    expectPainted(Object.keys(ARTIFACTS), ICONS.artifacts, "icons/painted", "artifact");
  });

  it("every WAR_MACHINES id has ICONS.machines[id]", () => {
    expectPainted(Object.keys(WAR_MACHINES), ICONS.machines, "icons/painted", "war machine");
  });

  it("every MAP_OBJECTS key, the dwelling and the chest have ICONS.objects[key]", () => {
    expectPainted([...Object.keys(MAP_OBJECTS), "dwelling", "chest"], ICONS.objects, "icons/painted", "map object");
  });

  it("every FACTIONS id has ICONS.towns[id]", () => {
    expectPainted(Object.keys(FACTIONS), ICONS.towns, "icons/painted", "town");
  });

  it("icons/game holds only the hero screen marks and icons/painted none of them", () => {
    // A family served from the wrong atlas would draw a stale or empty picture.
    const names = (atlas: string) => (loadAtlas(atlas) ?? []).flatMap((page) => Object.keys(page.frames as Record<string, unknown>));
    const isMark = (name: string) => /^icon_(primary|slot|specialty)_/.test(name);
    const marks = names("icons/game");
    expect(marks.length).toBeGreaterThan(0);
    expect(marks.filter((name) => !isMark(name)), "non-mark frames in icons/game").toEqual([]);
    expect(names("icons/painted").filter(isMark), "mark frames in icons/painted").toEqual([]);
  });

  it("every painted icon is a 96 px square (48 CSS px), the town list pictures 288 × 144", () => {
    const frames = (loadAtlas("icons/painted") ?? []).flatMap((page) => Object.entries(page.frames as Record<string, { sourceSize: { w: number; h: number } }>));
    expect(frames.length).toBeGreaterThan(0);
    for (const [name, frame] of frames) {
      if (name.startsWith("list_town_")) continue;
      expect(name, "a painted icon").toMatch(/^icon_(spell|skill|artifact|machine|object|town)_/);
      expect(frame.sourceSize, `${name} size`).toEqual({ w: 96, h: 96 });
    }
  });

  it("every FACTIONS id has its 2:1 town list picture (it covers the list slot)", () => {
    expectPainted(Object.keys(FACTIONS), TOWN_LIST_PICS, "icons/painted", "town list picture");
    const frames = (loadAtlas("icons/painted") ?? []).flatMap((page) => Object.entries(page.frames as Record<string, { frame: { w: number; h: number } }>));
    for (const faction of Object.keys(FACTIONS)) {
      const frame = frames.find(([name]) => name === `list_town_${faction}`)?.[1].frame;
      expect(frame, `list_town_${faction}`).toEqual(expect.objectContaining({ w: 288, h: 144 }));
    }
  });
});

describe("buildings", () => {
  it("the panorama of every faction is a frame of its town atlas", () => {
    for (const faction of Object.keys(FACTIONS)) {
      const atlas = loadAtlas(TOWN_ART[faction]?.panorama ?? "");
      expect(atlas, `town atlas of ${faction}`).not.toBeNull();
      if (atlas) expect(hasAtlasFrame(atlas, TOWN_PANORAMA_FRAME), `panorama of ${faction}`).toBe(true);
    }
  });

  it("every building of both trees has its sprite in the town atlas, and its loop is a 4–8-frame animation", () => {
    for (const [faction, tree] of Object.entries(TOWN_BUILDINGS)) {
      const atlas = loadAtlas(TOWN_ART[faction]?.panorama ?? "");
      expect(atlas, `town atlas of ${faction}`).not.toBeNull();
      if (!atlas) continue;
      for (const id of Object.keys(tree)) {
        const sprite = BUILDING_SPRITES[faction]?.[id];
        expect(sprite, `building ${faction} ${id}: sprite`).toBeDefined();
        if (!sprite) continue;
        expect(hasAtlasFrame(atlas, sprite.frame), `building ${faction} ${id}: frame ${sprite.frame}`).toBe(true);
        if (sprite.anim) checkAnimation(atlas, sprite.anim, `building ${faction} ${id}`);
      }
    }
  });

  it("every building of both trees has its construction-grid icon in the town atlas", () => {
    for (const [faction, tree] of Object.entries(TOWN_BUILDINGS)) {
      expectPainted(Object.keys(tree), BUILDING_ICONS[faction] ?? {}, TOWN_ART[faction]?.panorama ?? "", `building icon ${faction}`);
    }
  });
});

describe("map", () => {
  const atlasOf = (name: string): Atlas => {
    const atlas = loadAtlas(name);
    expect(atlas, `${name}.json exists`).not.toBeNull();
    return atlas ?? [];
  };

  it("every hero class walks in 8 directions: a 4–8-frame walk, a flag of the same length and a shadow", () => {
    for (const id of Object.keys(HERO_CLASSES)) {
      const hero = HERO_WALK[id];
      expect(hero, `hero class ${id}: HERO_WALK entry`).toBeDefined();
      if (!hero) continue;
      const atlas = atlasOf(hero.atlas);
      for (const dir of DIRS8) {
        const walk = checkAnimation(atlas, hero.walk[dir], `hero ${id} ${dir} walk`);
        expect(checkAnimation(atlas, hero.flag[dir], `hero ${id} ${dir} flag`), `hero ${id} ${dir}: flag frames = walk frames`).toBe(walk);
        expect(hasAtlasFrame(atlas, hero.shadow[dir]), `hero ${id} ${dir}: shadow`).toBe(true);
      }
    }
  });

  it("every MAP_OBJECTS type has its own painted frame and shadow, none a placeholder", () => {
    const atlas = atlasOf(MAP_PAINTED_ATLAS);
    for (const [id, def] of Object.entries(MAP_OBJECTS)) {
      const sprite = MAP_OBJECT_SPRITES[id];
      expect(sprite, `map object ${id}: sprite`).toBeDefined();
      if (!sprite) continue;
      expect(hasAtlasFrame(atlas, sprite), `map object ${id}: frame ${sprite}`).toBe(true);
      expect(hasAtlasFrame(atlas, `${sprite}_shadow`), `map object ${id}: shadow`).toBe(true);
      expect(PLACEHOLDER_FRAMES, `map object ${id}`).not.toContain(def.sprite);
    }
  });

  it("every creature not summoned only has a dwelling of its faction and tier and a 4–8-frame wandering idle with a shadow", () => {
    const atlas = atlasOf(MAP_OBJECTS_ATLAS);
    const stills = atlasOf(MAP_PAINTED_ATLAS);
    for (const [id, c] of Object.entries(CREATURES)) {
      if (c.summonOnly) continue;
      const dwelling = DWELLING_SPRITES[c.faction]?.[c.tier];
      expect(dwelling, `creature ${id}: dwelling ${c.faction} ${c.tier}`).toBeDefined();
      if (dwelling) {
        expect(hasAtlasFrame(stills, dwelling), `creature ${id}: frame ${dwelling}`).toBe(true);
        expect(hasAtlasFrame(stills, `${dwelling}_shadow`), `creature ${id}: dwelling shadow`).toBe(true);
      }
      const monster = MONSTER_SPRITES[id];
      expect(monster, `creature ${id}: monster`).toBeDefined();
      if (monster) {
        checkAnimation(atlas, monster, `monster ${id}`);
        expect(hasAtlasFrame(atlas, `monster_${id}_shadow`), `monster ${id}: shadow`).toBe(true);
      }
    }
  });

  it("every artifact class lies on the map in its own frame, and the chest has one", () => {
    const atlas = atlasOf(MAP_PAINTED_ATLAS);
    for (const cls of new Set(Object.values(ARTIFACTS).map((a) => a.class))) {
      const name = MAP_ARTIFACT_SPRITES[cls];
      expect(name !== undefined && hasAtlasFrame(atlas, name) && hasAtlasFrame(atlas, `${name}_shadow`), `artifact class ${cls}: ${name}`).toBe(true);
    }
    expect(hasAtlasFrame(atlas, CHEST_SPRITE) && hasAtlasFrame(atlas, `${CHEST_SPRITE}_shadow`), "chest").toBe(true);
  });

  it("every faction's town has its painted map frame and a shadow; the owner flag is the shared 4–8-frame pole flag", () => {
    const atlas = atlasOf(MAP_PAINTED_ATLAS);
    for (const faction of Object.keys(FACTIONS)) {
      const name = TOWN_ART[faction]?.mapFrame ?? "";
      expect(hasAtlasFrame(atlas, name), `town ${faction}: map frame ${name}`).toBe(true);
      expect(hasAtlasFrame(atlas, `${name}_shadow`), `town ${faction}: shadow`).toBe(true);
    }
    const figures = atlasOf(MAP_OBJECTS_ATLAS);
    expect(hasAtlasFrame(figures, MAP_FLAG.pole), "flag pole").toBe(true);
    checkAnimation(figures, MAP_FLAG.anim, "owner flag");
  });
});

describe("effects", () => {
  const EFFECT_IDS: EffectId[] = ["air", "earth", "fire", "water", "area", "chain", "summon", "resurrect"];
  const battleSpells = Object.entries(SPELLS).filter(([, def]) => def.kind === "battle");

  /** The five rules of the spell-effect mapping, applied to a spell's own data. */
  function expected(def: SpellDef): EffectId {
    const kinds = def.effects.flatMap((level) => level.map((effect) => effect.kind));
    if (kinds.includes("chain")) return "chain";
    if (kinds.includes("summon")) return "summon";
    if (kinds.includes("resurrect")) return "resurrect";
    const single = def.target.area.every((a) => a === "single");
    if (kinds.includes("damage") && !single) return "area";
    return def.schools[0];
  }

  it("every battle spell maps to an effect", () => {
    expect(battleSpells.length).toBeGreaterThan(0);
    for (const [id, def] of battleSpells) {
      expect(EFFECT_IDS, `spell ${id}`).toContain(SPELL_EFFECTS[id]);
      expect(SPELL_EFFECTS[id], `spell ${id}`).toBe(expected(def));
    }
  });

  it("has an entry for battle spells only", () => {
    expect(Object.keys(SPELL_EFFECTS).sort()).toEqual(battleSpells.map(([id]) => id).sort());
  });

  it("the large spells and each school have their own effect", () => {
    expect(SPELL_EFFECTS.chainLightning).toBe("chain");
    expect(SPELL_EFFECTS.summonFireSpirit).toBe("summon");
    expect(SPELL_EFFECTS.resurrection).toBe("resurrect");
    expect(SPELL_EFFECTS.fireball).toBe("area");
    expect(SPELL_EFFECTS.armageddon).toBe("area");
    expect(SPELL_EFFECTS.lightningBolt).toBe("air");
    expect(SPELL_EFFECTS.fireWall).toBe("fire");
    expect(SPELL_EFFECTS.slow).toBe("earth");
    expect(SPELL_EFFECTS.iceBolt).toBe("water");
    expect(new Set(Object.values(SPELL_EFFECTS))).toEqual(new Set(EFFECT_IDS));
  });
});

describe("no placeholders", () => {
  /** Every string inside a table value: atlas paths and frame names alike. */
  function strings(value: unknown, out: string[] = []): string[] {
    if (typeof value === "string") out.push(value);
    else if (Array.isArray(value)) for (const v of value) strings(v, out);
    else if (value && typeof value === "object") for (const v of Object.values(value)) strings(v, out);
    return out;
  }
  const isKenney = (name: string) => name.includes("atlas/medieval@2x") || name.startsWith("medieval");
  const kenneyIn = (value: unknown) => strings(value).filter(isKenney);

  it("PLACEHOLDER_FRAMES is empty", () => {
    expect(PLACEHOLDER_FRAMES.length).toBe(0);
  });

  it("every creature and war machine plays painted animations", () => {
    for (const id of Object.keys(CREATURES)) {
      expect(CREATURE_ANIMATIONS[id], `creature ${id}`).toBeDefined();
      expect(kenneyIn(CREATURE_ANIMATIONS[id]), `creature ${id}`).toEqual([]);
    }
    for (const id of Object.keys(WAR_MACHINES)) {
      expect(kenneyIn(MACHINE_ANIMATIONS[id as keyof typeof MACHINE_ANIMATIONS]), `machine ${id}`).toEqual([]);
      expect(kenneyIn(ICONS.machines[id]), `machine icon ${id}`).toEqual([]);
    }
  });

  it("every hero, class, spell, skill and artifact has painted images", () => {
    for (const id of Object.keys(HEROES)) expect(kenneyIn(PORTRAITS.heroes[id]), `hero ${id}`).toEqual([]);
    for (const id of Object.keys(CREATURES)) expect(kenneyIn(PORTRAITS.creatures[id]), `portrait ${id}`).toEqual([]);
    for (const id of Object.keys(HERO_CLASSES)) {
      expect(kenneyIn(CLASS_ICONS[id]), `class ${id}`).toEqual([]);
      expect(kenneyIn(HERO_WALK[id]), `class walk ${id}`).toEqual([]);
    }
    for (const id of Object.keys(SPELLS)) expect(kenneyIn(ICONS.spells[id]), `spell ${id}`).toEqual([]);
    for (const id of Object.keys(SKILLS)) expect(kenneyIn(ICONS.skills[id]), `skill ${id}`).toEqual([]);
    for (const id of Object.keys(ARTIFACTS)) expect(kenneyIn(ICONS.artifacts[id]), `artifact ${id}`).toEqual([]);
  });

  it("every building, faction town and map object is painted", () => {
    for (const [faction, tree] of Object.entries(TOWN_BUILDINGS)) {
      for (const id of Object.keys(tree)) {
        expect(kenneyIn(BUILDING_SPRITES[faction]?.[id]), `building ${faction} ${id}`).toEqual([]);
        expect(kenneyIn(BUILDING_ICONS[faction]?.[id]), `building icon ${faction} ${id}`).toEqual([]);
      }
    }
    for (const id of Object.keys(FACTIONS)) {
      expect(kenneyIn(TOWN_ART[id]), `town ${id}`).toEqual([]);
      expect(kenneyIn(ICONS.towns[id]), `town icon ${id}`).toEqual([]);
    }
    for (const id of Object.keys(MAP_OBJECTS)) {
      expect(kenneyIn(MAP_OBJECT_SPRITES[id]), `map object ${id}`).toEqual([]);
      expect(kenneyIn(ICONS.objects[id]), `map object icon ${id}`).toEqual([]);
    }
    expect(kenneyIn([DWELLING_SPRITES, MAP_ARTIFACT_SPRITES, CHEST_SPRITE, MONSTER_SPRITES])).toEqual([]);
  });

  // The strict case, split per family: together the same oracle as one list of
  // the 45 SPRITES keys, plus the painted frame each key now names.
  it("the heroes' battlefield figures are not Kenney frames either", () => {
    const names = Object.values(HEROES).map((h) => h.portrait);
    const kenney = names.filter((name) => isKenney(SPRITES[name] ?? ""));
    expect(kenney, "hero figure SPRITES keys that still resolve to a Kenney frame").toEqual([]);
    const atlas = loadAtlas(BATTLEFIELD_ATLAS);
    expect(atlas, `${BATTLEFIELD_ATLAS}.json exists`).not.toBeNull();
    if (!atlas) return;
    for (const name of names) {
      const f = SPRITES[name] ?? "";
      for (const piece of [f, `${f}_l`, `${f}_flag`, `${f}_flag_l`, `${f}_shadow`, `${f}_shadow_l`]) expect(hasAtlasFrame(atlas, piece), `hero ${name}: ${piece} in ${BATTLEFIELD_ATLAS}`).toBe(true);
    }
  });

  it("the interface marks (primary skills, empty paper-doll slots, specialties) are not Kenney frames either", () => {
    const names = [
      ...["Attack", "Defense", "Power", "Knowledge"].map((k) => `primary${k}`),
      ...SLOT_IDS.map((slot) => `slot${slot[0].toUpperCase()}${slot.slice(1)}`),
      ...["Creature", "Resource", "Skill", "Spell", "Speed", "WarMachine"].map((k) => `specialty${k}`),
    ];
    const kenney = names.filter((name) => isKenney(SPRITES[name] ?? ""));
    expect(kenney, "interface mark SPRITES keys that still resolve to a Kenney frame").toEqual([]);
    const atlas = loadAtlas("icons/game");
    expect(atlas, "icons/game.json exists").not.toBeNull();
    if (!atlas) return;
    for (const name of names) expect(hasAtlasFrame(atlas, SPRITES[name] ?? ""), `mark ${name}: ${SPRITES[name]} in icons/game.json`).toBe(true);
  });
});

// Every content id resolves to a frame of our painted atlases: battle animations,
// map figures and stills, the heroes' battlefield figures and hero screen marks
// (SPRITES), every interface portrait and icon (PORTRAITS, CLASS_ICONS, ICONS),
// and every scenery name the map generator and the battlefield use. The tests
// iterate the tables through the game's public API, so an id added later is
// checked without editing this file. The painted battle animations, portraits
// and icons are checked against the atlas json under public/assets (read with
// node:fs; the project has no Node type declarations, so the one signature
// used is declared here).
import { describe, expect, it } from "vitest";
import { ARTIFACTS, BATTLE_RELIEF_KINDS, CREATURES, FACTIONS, HERO_CLASSES, HEROES, MAP_OBJECTS, RANK_TITLES, RELIEF, RESOURCE_IDS, SKILLS, SLOT_IDS, SPELLS, TOWN_BUILDINGS, WAR_MACHINES, generateGame, type School, type SpellDef, type TerrainId } from "../game";
import { CREATURE_ATLASES } from "./creatureAtlases";
import type { EffectId } from "./effects/spellEffects";
import {
  BATTLEFIELD_ATLAS,
  BATTLE_PAINTED_ATLAS,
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
  markIcon,
  MAP_ARTIFACT_SPRITES,
  MAP_FLAG,
  MAP_OBJECT_SPRITES,
  MAP_PAINTED_ATLAS,
  MAP_OBJECTS_ATLAS,
  MONSTER_SPRITES,
  mapStance,
  NATURE_ATLAS,
  PORTRAITS,
  PROJECTILES,
  RELIEF_ATLAS,
  RELIEF_VARIANTS,
  MEDAL_ICONS,
  BANNER_FRAMES,
  BANNER_ICON,
  BATTLE_BANNER_ATLAS,
  BATTLE_RELIEF_ATLAS,
  battleReliefImage,
  RANK_ICONS,
  RESOURCE_ICONS,
  ROCK_VARIANTS,
  SCHOOL_COLORS,
  SIEGE_FRAMES,
  SPELL_OBSTACLE_FRAMES,
  SPELL_EFFECTS,
  SPRITES,
  TERRAIN_ROCKS,
  TERRAIN_TREES,
  TOWER_PROJECTILE,
  TOWN_ART,
  TOWN_LIST_PICS,
  TOWN_PANORAMA_FRAME,
  TREE_VARIANTS,
  isPainted,
  paintedFrame,
  type AtlasRef,
} from "./sprites";
import { STAND_INS } from "./map/standIns";

const hasFrame = (name: string) => typeof SPRITES[name] === "string" && SPRITES[name].length > 0;

describe("sprites", () => {
  it("every hero has a portrait frame", () => {
    for (const [id, def] of Object.entries(HEROES)) expect(hasFrame(def.portrait), `hero ${id}: ${def.portrait}`).toBe(true);
  });

  it("every hero class, skill and artifact has its painted image", () => {
    for (const id of Object.keys(HERO_CLASSES)) expect(CLASS_ICONS[id], `hero class ${id}`).toBeDefined();
    for (const id of Object.keys(SKILLS)) expect(ICONS.skills[id], `skill ${id}`).toBeDefined();
    for (const id of Object.keys(ARTIFACTS)) expect(ICONS.artifacts[id], `artifact ${id}`).toBeDefined();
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

  it("every spell has its painted image", () => {
    for (const id of Object.keys(SPELLS)) expect(ICONS.spells[id], `spell ${id}`).toBeDefined();
  });

  it("every school has a color", () => {
    const schools: School[] = ["air", "earth", "fire", "water"];
    for (const school of schools) expect(typeof SCHOOL_COLORS[school], `school ${school}`).toBe("number");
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
    for (const id of Object.keys(CREATURES)) expect(CREATURE_ANIMATIONS[id], `creature ${id}`).toBeDefined();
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
  meta: { related_multi_packs?: string[]; marks?: Record<string, number>; fps?: Record<string, number>; stride?: number };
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

/** Checks one animation: 4–8 frames (or exactly `count`), all on the page that lists it; returns its frame count. */
function checkAnimation(atlas: Atlas, name: string, label: string, count?: number): number {
  const page = atlas.find((p) => p.animations?.[name]);
  expect(page, `${label}: animation ${name}`).toBeDefined();
  const frames = page?.animations?.[name] ?? [];
  expect(frames.length, `${label}: ${name} frame count`).toBeGreaterThanOrEqual(count ?? 4);
  expect(frames.length, `${label}: ${name} frame count`).toBeLessThanOrEqual(count ?? 8);
  for (const f of frames) expect(page?.frames[f], `${label}: ${name} frame ${f} on its page`).toBeDefined();
  return frames.length;
}

/** The checks of a war machine. */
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

  it("no creature shows the figure, the portrait or the stance of another", () => {
    const ids = Object.keys(CREATURES);
    expect(ids).toHaveLength(111);
    expect(new Set(ids.map((id) => CREATURE_ANIMATIONS[id].atlas)).size).toBe(ids.length);
    expect(new Set(ids.map((id) => PORTRAITS.creatures[id].frame)).size).toBe(ids.length);
    expect(new Set(ids.map((id) => mapStance(id).atlas)).size).toBe(ids.length);
  });

  it("the atlas of every creature has the frames, marks and paces of the pipeline", () => {
    // docs/mechanics/visual-study.md#frame-counts-our-value-48-per-animation
    const counts = { idle: 8, move: 10, attack: 10, hit: 5, defend: 4, death: 10 };
    for (const id of Object.keys(CREATURE_ATLASES)) {
      const atlas = loadAtlas(`creatures/${id}`);
      expect(atlas, `creatures/${id}.json exists`).not.toBeNull();
      if (!atlas) continue;
      const { marks, fps, stride } = atlas[0].meta;
      const more = ["shoot", "breath", "cast"].filter((action) => atlas.some((p) => p.animations?.[`${id}_${action}`]));
      for (const [action, count] of [...Object.entries(counts), ...more.map((a) => [a, 10] as const)]) {
        for (const side of ["", "_l"]) checkAnimation(atlas, `${id}_${action}${side}`, id, count);
        expect(fps?.[action], `${id}: pace of ${action}`).toBeGreaterThan(0);
      }
      for (const action of ["attack", ...more]) expect(marks?.[action], `${id}: mark of ${action}`).toBeGreaterThan(0);
      expect(stride, `${id}: stride`).toBeGreaterThan(0);
      for (const shadow of [`${id}_shadow`, `${id}_shadow_l`]) expect(hasAtlasFrame(atlas, shadow), shadow).toBe(true);
      expect(CREATURE_ANIMATIONS[id].atlas, id).toBe(`creatures/${id}`);
      expect(more.includes("shoot"), `${id}: has a shot exactly when it shoots`).toBe(CREATURES[id].shots > 0);
      const projectile = CREATURE_ANIMATIONS[id].projectile;
      expect(projectile !== undefined, `${id}: projectile`).toBe(CREATURES[id].shots > 0);
      if (projectile) expect(hasAtlasFrame(loadAtlas(BATTLEFIELD_ATLAS) ?? [], projectile), `${id}: ${projectile} in ${BATTLEFIELD_ATLAS}`).toBe(true);
    }
  });

  it("every war machine's animations are painted; shoot and projectile exactly for the two ranged-shot machines", () => {
    for (const [id, def] of Object.entries(WAR_MACHINES)) {
      const shoots = def.action === "shoot" || def.action === "siegeShot";
      checkUnit(id, MACHINE_ANIMATIONS[id as keyof typeof MACHINE_ANIMATIONS], shoots, `war machine ${id}`);
    }
  });

  it("siege pieces and still obstacles are painted stills with shadows; the burning loop and projectiles are battlefield frames", () => {
    const atlas = loadAtlas(BATTLEFIELD_ATLAS);
    const stills = loadAtlas(BATTLE_PAINTED_ATLAS);
    expect(atlas).not.toBeNull();
    expect(stills).not.toBeNull();
    if (!atlas || !stills) return;
    for (const frame of Object.values(SIEGE_FRAMES)) {
      expect(hasAtlasFrame(stills, frame), frame).toBe(true);
      expect(hasAtlasFrame(stills, `${frame}_shadow`), `${frame}_shadow`).toBe(true);
      expect(hasAtlasFrame(atlas, frame), `${frame} left in ${BATTLEFIELD_ATLAS}`).toBe(false);
    }
    for (const [kind, o] of Object.entries(SPELL_OBSTACLE_FRAMES)) {
      if (o.animated) checkAnimation(atlas, o.frame, `obstacle ${kind}`);
      else expect(hasAtlasFrame(stills, o.frame), `obstacle ${kind}`).toBe(true);
      if (o.shadow) expect(hasAtlasFrame(o.animated ? atlas : stills, o.shadow), `obstacle ${kind} shadow`).toBe(true);
    }
    for (const frame of [...Object.values(PROJECTILES), TOWER_PROJECTILE]) expect(hasAtlasFrame(atlas, frame), frame).toBe(true);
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
    expect(frames.length).toBe(new Set(Object.values(PORTRAITS.creatures).map((p) => p.frame)).size + Object.keys(HEROES).length + Object.keys(HERO_CLASSES).length);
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

  it("every RANK_TITLES id has RANK_ICONS[id], sixteen pictures of 144 px (72 CSS px) in an atlas of their own", () => {
    expect(Object.keys(RANK_TITLES)).toHaveLength(16);
    expectPainted(Object.keys(RANK_TITLES), RANK_ICONS, "icons/ranks", "title");
    const frames = (loadAtlas("icons/ranks") ?? []).flatMap((page) => Object.entries(page.frames as Record<string, { sourceSize: { w: number; h: number } }>));
    expect(frames.map(([, f]) => [f.sourceSize.w, f.sourceSize.h])).toEqual(Array.from({ length: 16 }, () => [144, 144]));
  });

  it("the three medals are painted, 144 px each, in an atlas of their own", () => {
    expectPainted(["bronze", "silver", "gold"], MEDAL_ICONS, "icons/medals", "medal");
    const frames = (loadAtlas("icons/medals") ?? []).flatMap((page) => Object.entries(page.frames as Record<string, { sourceSize: { w: number; h: number } }>));
    expect(frames.map(([, f]) => [f.sourceSize.w, f.sourceSize.h])).toEqual(Array.from({ length: 3 }, () => [144, 144]));
  });

  it("every kind of battlefield relief has its painted hexes on every ground it occurs on, 168 px each", () => {
    const sheet = loadAtlas(BATTLE_RELIEF_ATLAS);
    expect(sheet).not.toBeNull();
    const used = new Set<string>();
    for (const [terrain, kinds] of Object.entries(BATTLE_RELIEF_KINDS))
      for (const kind of kinds)
        for (const k of [0, 1]) {
          const image = battleReliefImage(kind, terrain as TerrainId, k);
          expect(hasAtlasFrame(sheet!, image.frame), `${kind} on ${terrain}: ${image.frame}`).toBe(true);
          used.add(image.frame);
        }
    const frames = sheet!.flatMap((page) => Object.entries(page.frames as Record<string, { sourceSize: { w: number; h: number } }>));
    expect(new Set(frames.map(([name]) => name)), "no frame that nothing shows").toEqual(used);
    for (const [name, f] of frames) expect(f.sourceSize, name).toEqual({ w: 168, h: 168 });
  });

  it("the hero's banner has its two layers of one size and its icon, and no frame that nothing shows", () => {
    const sheet = loadAtlas(BATTLE_BANNER_ATLAS);
    expect(sheet).not.toBeNull();
    const frames = Object.fromEntries(sheet!.flatMap((page) => Object.entries(page.frames as Record<string, { sourceSize: { w: number; h: number } }>)));
    expect(Object.keys(frames).sort()).toEqual([BANNER_FRAMES.cloth, BANNER_FRAMES.pole, BANNER_ICON.frame].sort());
    expect(frames[BANNER_FRAMES.cloth].sourceSize).toEqual(frames[BANNER_FRAMES.pole].sourceSize);
    expect(BANNER_ICON.atlas).toBe(BATTLE_BANNER_ATLAS);
  });

  it("every FACTIONS id has ICONS.towns[id]", () => {
    expectPainted(Object.keys(FACTIONS), ICONS.towns, "icons/painted", "town");
  });

  it("every resource has its painted picture (RESOURCE_ICONS)", () => {
    expectPainted([...RESOURCE_IDS], RESOURCE_ICONS, "icons/painted", "resource");
  });

  it("every painted icon is a 96 px square (48 CSS px), the town list pictures 288 × 144", () => {
    const frames = (loadAtlas("icons/painted") ?? []).flatMap((page) => Object.entries(page.frames as Record<string, { sourceSize: { w: number; h: number } }>));
    expect(frames.length).toBeGreaterThan(0);
    for (const [name, frame] of frames) {
      if (name.startsWith("list_town_")) continue;
      expect(name, "a painted icon").toMatch(/^icon_(spell|skill|artifact|machine|object|town|resource|primary|slot|specialty)_/);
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

  it("every MAP_OBJECTS type has its own painted frame and shadow", () => {
    const atlas = atlasOf(MAP_PAINTED_ATLAS);
    for (const id of Object.keys(MAP_OBJECTS)) {
      const sprite = MAP_OBJECT_SPRITES[id];
      expect(sprite, `map object ${id}: sprite`).toBeDefined();
      if (!sprite) continue;
      expect(hasAtlasFrame(atlas, sprite), `map object ${id}: frame ${sprite}`).toBe(true);
      expect(hasAtlasFrame(atlas, `${sprite}_shadow`), `map object ${id}: shadow`).toBe(true);
    }
  });

  it("every creature not summoned only has a dwelling of its faction and tier, a stance of 8 frames with a shadow in a small atlas of its own, and a stand-in", () => {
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
        expect(hasAtlasFrame(atlas, monster.replace(/_idle$/, "_shadow")), `monster ${id}: shadow`).toBe(true);
      }
      const stance = mapStance(id);
      const own = atlasOf(stance.atlas);
      checkAnimation(own, stance.idle, `stance ${id}`, 8);
      expect(hasAtlasFrame(own, stance.shadow), `stance ${id}: shadow`).toBe(true);
      expect(own[0].meta.fps?.idle, `stance ${id}: pace`).toBeGreaterThan(0);
    }
  });

  it("every stance takes the place of its stand-in on the same foot and without a jump of size", () => {
    // A tile of the map is 64 px, shown at zoom 1 on a desktop and 0.75 on a phone; a pack is drawn at 0.75. The feet may not move by more than a
    // twentieth of a tile. An upright figure keeps its height; to a side a stance may reach by three tenths of a tile with a staff, a flag or a
    // weapon that the base does not hold. A beast was painted long and low, its stance is high: no edge of it moves by more than a fifth of a tile.
    interface Placed { anchor: { x: number; y: number }; sourceSize: { w: number; h: number }; spriteSourceSize: { x: number; y: number; w: number; h: number } }
    const edges = (atlas: Atlas, loop: string, pixels: number, fit: { x: number; y: number; foot: number }) => {
      const names = atlas.flatMap((page) => page.animations?.[loop] ?? []);
      const sums = names.reduce(
        (sum, name) => {
          const { anchor: a, sourceSize: z, spriteSourceSize: s } = atlas.map((page) => page.frames[name] as Placed | undefined).find(Boolean)!;
          return { left: sum.left + s.x - a.x * z.w, right: sum.right + s.x + s.w - a.x * z.w, top: sum.top + s.y - a.y * z.h, bottom: sum.bottom + s.y + s.h - a.y * z.h };
        },
        { left: 0, right: 0, top: 0, bottom: 0 },
      );
      const [across, up] = [fit.x, fit.y].map((k) => (0.75 * k) / pixels / names.length);
      return { left: sums.left * across, right: sums.right * across, top: sums.top * up + 0.75 * fit.foot, bottom: sums.bottom * up + 0.75 * fit.foot };
    };
    const jumps: string[] = [];
    for (const [id, loop] of Object.entries(MONSTER_SPRITES)) {
      // The atlas of the stand-ins has two pixels for one of the map, the stances one.
      const [one, two] = [edges(atlasOf(MAP_OBJECTS_ATLAS), loop, 2, STAND_INS[id]), edges(atlasOf(mapStance(id).atlas), mapStance(id).idle, 1, { x: 1, y: 1, foot: 0 })];
      const upright = one.right - one.left <= one.bottom - one.top;
      const [foot, height] = [two.bottom - one.bottom, two.bottom - two.top - (one.bottom - one.top)];
      const side = Math.max(Math.abs(two.left - one.left), Math.abs(two.right - one.right));
      if (Math.abs(foot) > 3 || Math.abs(height) > (upright ? 2 : 12.8) || side > (upright ? 19.2 : 12.8)) jumps.push(`${id}: foot ${foot.toFixed(1)}, height ${height.toFixed(1)}, side ${side.toFixed(1)}`);
    }
    expect(jumps).toEqual([]);
  });

  it("the table of the stand-ins is the one its script makes from the present atlases", () => {
    const { process } = globalThis as unknown as { process: { getBuiltinModule(id: "node:child_process"): { spawnSync(cmd: string, args: string[], options: { encoding: "utf8" }): { status: number | null; stderr: string } } } };
    const { status, stderr } = process.getBuiltinModule("node:child_process").spawnSync("node", ["scripts/stand-ins.mjs", "--check"], { encoding: "utf8" });
    expect([status, stderr]).toEqual([0, ""]);
  });

  it("the map's own atlas holds the stand-ins and the flag, and no figure that nothing shows", () => {
    const names = atlasOf(MAP_OBJECTS_ATLAS).flatMap((page) => Object.keys(page.animations ?? {}));
    expect(names.sort()).toEqual([MAP_FLAG.anim, ...new Set(Object.values(MONSTER_SPRITES))].sort());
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

  it("every painted kind has each variant and its shadow in its atlas", () => {
    const nature = atlasOf(NATURE_ATLAS);
    const relief = atlasOf(RELIEF_ATLAS);
    const kinds: [Record<string, number>, Atlas][] = [
      [TREE_VARIANTS, nature],
      [ROCK_VARIANTS, nature],
      [RELIEF_VARIANTS, relief],
    ];
    for (const [variants, atlas] of kinds) {
      for (const [kind, n] of Object.entries(variants)) {
        for (let k = 0; k < n; k++) {
          const f = paintedFrame(kind, (k + 0.5) / n);
          expect(hasAtlasFrame(atlas, f) && hasAtlasFrame(atlas, `${f}_shadow`), `${kind}: ${f}`).toBe(true);
        }
      }
    }
  });

  it("every scenery name the generator lays and the battlefield draws is a painted kind", () => {
    for (const kind of Object.keys(RELIEF)) expect(isPainted(kind), `relief ${kind}`).toBe(true);
    for (const trees of Object.values(TERRAIN_TREES)) for (const kind of trees) expect(isPainted(kind), `battlefield tree ${kind}`).toBe(true);
    for (const { big, small } of Object.values(TERRAIN_ROCKS)) for (const kind of [big, small]) expect(isPainted(kind), `battlefield rock ${kind}`).toBe(true);
    for (let seed = 1; seed <= 4; seed++) {
      const state = generateGame({ seed, size: "S", players: [{ color: "blue", faction: "order", isHuman: true }, { color: "red", faction: "forest", isHuman: false }], difficulty: 1 });
      for (const o of state.objects) {
        const names = o.kind === "obstacle" ? o.sprites : o.kind === "decor" ? [o.sprite] : [];
        for (const name of names) expect(isPainted(name), `seed ${seed}: ${o.kind} ${name}`).toBe(true);
      }
    }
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

// The third-party Kenney "Medieval RTS" atlas (public/assets/atlas/medieval@2x.*, frames
// `medievalEnvironment_NN`, `medievalStructure_NN`, `medievalUnit_NN`) was removed: no table may name it again.
describe("no third-party atlas", () => {
  /** Every string inside a table value: atlas paths and frame names alike. */
  function strings(value: unknown, out: string[] = []): string[] {
    if (typeof value === "string") out.push(value);
    else if (Array.isArray(value)) for (const v of value) strings(v, out);
    else if (value && typeof value === "object") for (const v of Object.values(value)) strings(v, out);
    return out;
  }
  const isKenney = (name: string) => name.includes("atlas/medieval@2x") || name.startsWith("medieval");
  const kenneyIn = (value: unknown) => strings(value).filter(isKenney);

  it("no SPRITES value is a Kenney frame: each is a battlefield hero figure or a hero screen mark", () => {
    expect(Object.values(SPRITES).filter((name) => name.startsWith("medieval"))).toEqual([]);
    for (const [key, name] of Object.entries(SPRITES)) expect(name, key).toMatch(/^(battlehero_|icon_)/);
  });

  it("no source file under src refers to the removed atlas or its frames", () => {
    const sources = import.meta.glob(["../**/*.ts", "../**/*.tsx"], { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    expect(Object.keys(sources).length).toBeGreaterThan(50);
    const offending = Object.entries(sources)
      .filter(([path]) => !path.endsWith("/sprites.test.ts"))
      .filter(([, code]) => /atlas\/medieval|medieval(Environment|Structure|Unit)_/.test(code))
      .map(([path]) => path);
    expect(offending).toEqual([]);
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

  // The SPRITES keys, split per family, with the painted frame each key names.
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
    const atlas = loadAtlas("icons/painted");
    expect(atlas, "icons/painted.json exists").not.toBeNull();
    if (!atlas) return;
    for (const name of names) {
      expect(hasAtlasFrame(atlas, SPRITES[name] ?? ""), `mark ${name}: ${SPRITES[name]} in icons/painted.json`).toBe(true);
      expect(markIcon(name).atlas, `mark ${name} atlas`).toBe("icons/painted");
    }
  });
});

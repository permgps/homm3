// The table of commands and phases of the regions mode, every cell of it through dispatch.
// Oracle: docs/mechanics/war-of-lands.md#what-we-adopt.
import { beforeEach, describe, expect, it } from "vitest";
// The public entry, as code outside the core imports it: this file belongs to no module of the core.
import { COMMAND_TYPES, createWorld, dispatch, pendingRank, type Command, type CommandType, type GameState, type Hero, type LandsSetup, type Rejection, type TownObject, type World } from "../game";
import { FOREST_HEROES, ORDER_HEROES, addRegionHero, holdHero, openLands, regionTown } from "./testing";

const ME = 0;
const FOE = 1;

let world: World;
let state: GameState;
/** The human's two regions: the grass one with its hero at the gates, and the dirt one below it. */
let upper: TownObject;
let lower: TownObject;
let hero: Hero;

function open(extra: Partial<LandsSetup> = {}): void {
  world = createWorld(openLands(extra));
  state = world.state;
  upper = regionTown(state, 0, 0);
  lower = regionTown(state, 0, 1);
  hero = state.heroes.find((h) => h.owner === ME)!;
}
beforeEach(() => open());

function play(cmd: Command): void {
  expect(dispatch(world, cmd), JSON.stringify(cmd)).toMatchObject({ ok: true });
}
function refused(cmd: Command, reason: Rejection): void {
  const before = JSON.stringify(state);
  expect(dispatch(world, cmd), JSON.stringify(cmd)).toEqual({ ok: false, reason });
  expect(JSON.stringify(state)).toBe(before);
}

/** What the table says of a command: the phases it belongs to, or none in this mode. */
type Phases = "gathering" | "campaign" | "both" | "never" | "battle";
interface Row {
  phases: Phases;
  /** A command the present rules accept in the state of `ready`, after what it changes there. */
  cmd: () => Command;
}
const garrison = () => ({ kind: "garrison" as const, townId: lower.id });
const army = () => ({ kind: "hero" as const, heroId: hero.id });
const monster = { kind: "monster" as const, id: 1 };

/** Every command of the game. */
const TABLE: Record<CommandType, Row> = {
  build: { phases: "gathering", cmd: () => ({ type: "build", townId: upper.id, building: "marketplace" }) },
  recruit: { phases: "gathering", cmd: () => ({ type: "recruit", townId: upper.id, creature: "slinger", count: 1, to: "garrison" }) },
  advanceStack: { phases: "gathering", cmd: () => ({ type: "advanceStack", townId: lower.id, ref: garrison(), slot: 0, to: "hurler" }) },
  replenishStack: { phases: "gathering", cmd: () => ({ type: "replenishStack", townId: lower.id, ref: garrison(), slot: 1, count: 1, source: "stock" }) },
  trade: { phases: "gathering", cmd: () => ({ type: "trade", townId: lower.id, give: "wood", take: "gold", amount: 1 }) },
  hireHero: { phases: "gathering", cmd: () => ({ type: "hireHero", townId: lower.id, slot: 0 }) },
  buyWarMachine: { phases: "gathering", cmd: () => ({ type: "buyWarMachine", townId: upper.id, heroId: hero.id, machine: "ballista" }) },
  buySpellBook: { phases: "gathering", cmd: () => ({ type: "buySpellBook", townId: upper.id, heroId: hero.id }) },
  sendOnErrand: { phases: "gathering", cmd: () => ({ type: "sendOnErrand", heroId: hero.id, townId: upper.id, slot: 0 }) },
  ransomHero: { phases: "gathering", cmd: () => ({ type: "ransomHero", heroId: heldByFoe().id, townId: lower.id }) },
  recruitCaptive: { phases: "gathering", cmd: () => ({ type: "recruitCaptive", heroId: heldByMe().id }) },
  moveStack: { phases: "gathering", cmd: () => ({ type: "moveStack", from: army(), fromSlot: 0, to: army(), toSlot: 6 }) },
  splitArmyStack: { phases: "gathering", cmd: () => ({ type: "splitArmyStack", ref: army(), fromSlot: 0, toSlot: 6, count: 1 }) },
  swapTownHeroes: { phases: "gathering", cmd: () => ({ type: "swapTownHeroes", townId: upper.id }) },
  equipArtifact: { phases: "gathering", cmd: () => ({ type: "equipArtifact", heroId: hero.id, from: { backpack: 0 }, to: "feet" }) },
  unequipArtifact: { phases: "gathering", cmd: () => ({ type: "unequipArtifact", heroId: hero.id, slot: "neck" }) },
  disassembleArtifact: { phases: "gathering", cmd: () => ({ type: "disassembleArtifact", heroId: hero.id, slot: "torso" }) },
  transferArtifact: { phases: "gathering", cmd: () => ({ type: "transferArtifact", fromHeroId: hero.id, toHeroId: addRegionHero(state, upper, "garrison").id, from: { backpack: 0 }, to: { backpack: 0 } }) },
  moveHeroToRegion: { phases: "gathering", cmd: () => ({ type: "moveHeroToRegion", heroId: hero.id, regionId: lower.id }) },
  beginCampaign: { phases: "gathering", cmd: () => ({ type: "beginCampaign" }) },
  // Its other refusals: lands.battle.test.ts.
  attackRegion: { phases: "campaign", cmd: () => ({ type: "attackRegion", heroId: hero.id, regionId: regionTown(state, 1, 0).id, quick: true }) },
  chooseLevelUpSkill: {
    phases: "both",
    cmd: () => {
      hero.level = 2;
      hero.levelUps = [{ level: 2, primary: "attack", skills: [] }];
      return { type: "chooseLevelUpSkill", heroId: hero.id, choice: null };
    },
  },
  chooseRank: {
    phases: "both",
    cmd: () => {
      hero.level = 5;
      return { type: "chooseRank", heroId: hero.id, rank: pendingRank(hero)!.titles[0] };
    },
  },
  releaseCaptive: { phases: "both", cmd: () => ({ type: "releaseCaptive", heroId: heldByMe().id }) },
  setRansomAllowed: { phases: "both", cmd: () => ({ type: "setRansomAllowed", heroId: heldByMe().id, allowed: false }) },
  dismissHero: { phases: "both", cmd: () => ({ type: "dismissHero", heroId: hero.id }) },
  endTurn: { phases: "both", cmd: () => ({ type: "endTurn" }) },
  cheatGrantResources: { phases: "both", cmd: () => ({ type: "cheatGrantResources", resources: { gold: 1 } }) },
  cheatGrantExperience: { phases: "both", cmd: () => ({ type: "cheatGrantExperience", heroId: hero.id, amount: 1 }) },
  cheatGrantStackExperience: { phases: "both", cmd: () => ({ type: "cheatGrantStackExperience", ref: army(), slot: 0, amount: 1 }) },
  cheatEliminatePlayer: { phases: "both", cmd: () => ({ type: "cheatEliminatePlayer", playerId: FOE }) },
  battleAction: { phases: "battle", cmd: () => ({ type: "battleAction", action: { type: "defend" } }) },
  planRoute: { phases: "never", cmd: () => ({ type: "planRoute", heroId: hero.id, target: { x: hero.x, y: hero.y + 1 } }) },
  moveStep: {
    phases: "never",
    cmd: () => {
      hero.path = [{ x: hero.x, y: hero.y + 1 }];
      return { type: "moveStep", heroId: hero.id };
    },
  },
  setAsleep: { phases: "never", cmd: () => ({ type: "setAsleep", heroId: hero.id, asleep: true }) },
  resolveChest: { phases: "never", cmd: () => ({ type: "resolveChest", heroId: hero.id, objectId: upper.id, choice: "gold" }) },
  resolveVisit: { phases: "never", cmd: () => ({ type: "resolveVisit", heroId: hero.id, objectId: upper.id, choice: null }) },
  startBattle: { phases: "never", cmd: () => ({ type: "startBattle", heroId: hero.id, target: { kind: "town", id: regionTown(state, 1, 0).id } }) },
  quickBattle: { phases: "never", cmd: () => ({ type: "quickBattle", heroId: hero.id, target: monster }) },
  castAdventureSpell: {
    phases: "never",
    cmd: () => {
      // A hero that could cast it on a walked map.
      hero.artifacts.equipped.spellbook = "spellbook";
      hero.spells = ["viewAir"];
      hero.mana = 99;
      return { type: "castAdventureSpell", heroId: hero.id, spell: "viewAir" };
    },
  },
  recruitAtDwelling: { phases: "never", cmd: () => ({ type: "recruitAtDwelling", heroId: hero.id, objectId: upper.id, count: 1 }) },
  acceptJoin: { phases: "never", cmd: () => ({ type: "acceptJoin", heroId: hero.id, monsterId: upper.id, pay: false }) },
  declineJoin: { phases: "never", cmd: () => ({ type: "declineJoin", heroId: hero.id, monsterId: upper.id }) },
  letFlee: { phases: "never", cmd: () => ({ type: "letFlee", heroId: hero.id, monsterId: upper.id }) },
  cheatRevealMap: { phases: "never", cmd: () => ({ type: "cheatRevealMap" }) },
};
/** My hero held by the foe, open to a ransom; a hero of the foe held by me, ready to serve. */
const heldByFoe = () => holdHero(state, { defId: spareOf(ORDER_HEROES), owner: ME, town: regionTown(state, 3, 2) }).hero;
const heldByMe = () => holdHero(state, { defId: spareOf(FOREST_HEROES), owner: FOE, town: lower, day: state.day - 14 }).hero;
const spareOf = (ids: string[]) => ids.find((id) => state.heroPool.some((e) => e.defId === id) && !state.players.some((p) => p.tavern.includes(id)))!;

/** Everything the commands of the table need: money, buildings, artifacts, a stack in the lower region. */
function ready(): void {
  open({ cheats: true });
  state.players[ME].resources = { gold: 90_000, wood: 90, ore: 90, crystal: 90, gems: 90, sulfur: 90, mercury: 90 };
  upper.built = ["villageHall", "tavern", "fort", "dwelling1", "blacksmith", "mageGuild1"];
  lower.built = ["villageHall", "tavern", "fort", "dwelling1", "dwelling1Upgrade1", "marketplace"];
  upper.available[0] = 10;
  lower.available[0] = 10;
  lower.garrison = [{ creature: "slinger", count: 4, exp: 30 }, { creature: "hurler", count: 4, exp: 60 }];
  hero.artifacts = { equipped: { neck: "dawnAmulet", torso: "stargazerRegalia" }, locked: ["head", "shoulders"], backpack: ["courierBoots"] };
  hero.army = [{ creature: "slinger", count: 9 }];
}

describe("the table of commands and phases", () => {
  it("names every command of the game", () => {
    expect(Object.keys(TABLE).sort()).toEqual(Object.keys(COMMAND_TYPES).sort());
  });

  for (const [type, { phases, cmd }] of Object.entries(TABLE)) {
    it(`${type}: ${{ gathering: "the gathering only", campaign: "the campaign only", both: "both phases", never: "no command of this mode", battle: "only in a battle" }[phases]}`, () => {
      ready();
      const gathering = cmd();
      if (phases === "never") refused(gathering, "rule");
      else if (phases === "battle") refused(gathering, "battleState");
      else if (phases === "campaign") refused(gathering, "wrongPhase");
      else play(gathering);

      ready();
      const campaign = cmd();
      state.lands!.phase = "campaign";
      if (phases === "both" || phases === "campaign") play(campaign);
      else refused(campaign, { gathering: "wrongPhase", never: "rule", battle: "battleState" }[phases as "gathering" | "never" | "battle"] as Rejection);
    });
  }

  it("battleAction: in a battle for a region, in the campaign that began it", () => {
    ready();
    regionTown(state, 1, 0).garrison = [{ creature: "boneWarrior", count: 60 }];
    state.lands!.phase = "campaign";
    play({ type: "attackRegion", heroId: hero.id, regionId: regionTown(state, 1, 0).id, quick: false });
    expect(state.battle).not.toBeNull();
    play({ type: "battleAction", action: { type: "defend" } });
    // Every other command waits for the end of the battle.
    refused({ type: "endTurn" }, "battleState");
  });

  it("a cheat stays unknown to a game without cheats", () => {
    refused({ type: "cheatRevealMap" }, "invalid");
  });
});

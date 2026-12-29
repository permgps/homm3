// The magic controller casts for the human's side of the battle, which is not
// always side 0: a human hero who is attacked (or defends a town) stands on
// side 1, and its spells must aim from side 1 with that side's hero.
// The quake spell's card (wallDamage) is enabled exactly when the core accepts
// the cast: a siege with a wall segment standing (castRefusal).
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  FACTIONS,
  battleSetup,
  castRefusal,
  createBattle,
  createWorld,
  dispatch,
  generateGame,
  newGame,
  type BattleState,
  type GameState,
  type Hex,
  type World,
} from "../../game";
import { t } from "../../i18n";

vi.mock("../feedback", () => ({ toast: () => {}, setStatus: () => {} }));
vi.mock("../audio", () => ({ audio: { play: () => {} } }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

import { MagicController, cardRefusal, useMagicUI, type BookState, type MagicControllerHost, type SpellAction } from "./magicController";

/** An AI hero (side 0) attacks the human's hero (side 1); the human hero knows the ally spell `bless`. */
function humanDefends(): { state: GameState; humanHeroId: number } {
  const state = generateGame({ seed: 7, size: "S", players: [{ color: "blue", faction: "order", isHuman: true, heroDefId: "orderMarshalVane" }, { color: "red", faction: "forest", isHuman: false }], difficulty: 1 });
  const human = state.players[0];
  state.players.push({ ...human, id: 1, color: "red", isHuman: false, explored: [...human.explored], revealed: [] });
  const humanHero = state.heroes[0];
  humanHero.artifacts.equipped.spellbook = "spellbook";
  humanHero.spells = ["bless"];
  humanHero.mana = 50;
  const aiHero = structuredClone(humanHero);
  aiHero.id = 99;
  aiHero.owner = 1;
  aiHero.spells = [];
  state.heroes.push(aiHero);
  const battle = createBattle(state, { attacker: { heroId: aiHero.id }, defender: { kind: "hero", heroId: humanHero.id } });
  // The human's turn: one of side 1's stacks acts.
  battle.phase = "fight";
  battle.activeId = battle.units.find((u) => u.side === 1)!.id;
  state.battle = battle;
  return { state, humanHeroId: humanHero.id };
}

function hostFor(state: GameState) {
  const sent: SpellAction[] = [];
  const shown: { valid: Hex[] }[] = [];
  const host: MagicControllerHost = {
    state,
    runResult: () => Promise.resolve({ ok: true, events: [] }),
    battleCommand: (action) => {
      sent.push(action);
      return true;
    },
    battlePlayerTurn: true,
    showBattleSpell: (p) => {
      if (p) shown.push({ valid: p.valid });
    },
    showMapSpell: () => {},
    centerOnTile: () => {},
    closeHeroScreen: () => {},
  };
  return { host, sent, shown };
}

describe("controller.magic when the human is side 1", () => {
  beforeEach(() => useMagicUI.setState({ book: null, targeting: null, townList: null, info: null }));

  it("a hero cast aims from side 1 with side 1's hero", async () => {
    const { state, humanHeroId } = humanDefends();
    const battle = state.battle!;
    const { host, sent, shown } = hostFor(state);
    const magic = new MagicController(host);
    magic.openBook(humanHeroId, "battle");
    magic.selectSpell("bless");
    await magic.castSelected();
    // bless (basic) targets one ally: the valid hexes are side 1's stacks, none of side 0's.
    const valid = shown[0]?.valid ?? [];
    const sideAt = (h: Hex) => battle.units.find((u) => u.count > 0 && u.x === h.x && u.y === h.y)?.side;
    expect(valid.length, "side-1 allies are the targets").toBeGreaterThan(0);
    expect(valid.map(sideAt), "side-1 allies are the targets").toEqual(valid.map(() => 1));
    // Two taps on an own stack cast it.
    magic.onBattleHexTap(valid[0]);
    magic.onBattleHexTap(valid[0]);
    expect(sent).toEqual([{ type: "cast", spell: "bless", target: valid[0] }]);
  });

  it("a creature book belongs to side 1's hero", () => {
    const { state, humanHeroId } = humanDefends();
    const { host } = hostFor(state);
    const magic = new MagicController(host);
    magic.openCreatureBook(state.battle!.activeId);
    expect(useMagicUI.getState().book?.heroId, "creature book hero is side 1's").toBe(humanHeroId);
  });
});

const [FIRST, SECOND] = Object.keys(FACTIONS);
const QUAKE = "earthquake";
/** The placeholder reason the quake card showed before the siege existed; its text is gone from the i18n table. */
const LATER_KEY = "later";

/**
 * The human hero (side 0, book, the quake spell, mana for it) in a battle whose own unit acts: `siege` — against
 * an enemy town with a fort (a wall standing), `razed` — the same with every wall segment down, `field` — against
 * the enemy hero in the open.
 */
function quakeBattle(where: "siege" | "razed" | "field"): { world: World; state: GameState; battle: BattleState; heroId: number } {
  const world = createWorld(
    newGame({
      size: "S",
      players: [
        { color: "blue", faction: FIRST, isHuman: true },
        { color: "red", faction: SECOND ?? FIRST, isHuman: false },
      ],
      difficulty: 1,
      seed: 59,
      cheats: true,
    }),
  );
  const state = world.state;
  const hero = state.heroes.find((h) => state.players.find((p) => p.id === h.owner)?.isHuman)!;
  hero.artifacts.equipped.spellbook = "spellbook";
  hero.spells = [QUAKE];
  hero.mana = 100;
  const enemy = state.heroes.find((h) => h.owner !== hero.owner)!;
  const town = state.objects.find((o) => o.kind === "town" && o.owner !== hero.owner)!;
  if (town.kind !== "town") throw new Error("no enemy town");
  town.built = [...new Set([...town.built, "fort"])];
  town.visitingHeroId = null;
  town.garrisonHeroId = null;
  town.garrison = [{ creature: FACTIONS[town.faction].creatures[1].base, count: 3 }];
  const target = where === "field" ? { kind: "hero" as const, id: enemy.id } : { kind: "town" as const, id: town.id };
  const battle = createBattle(state, battleSetup(state, hero.id, target));
  if (where === "razed") for (const w of battle.siege!.walls) w.hp = 0;
  // The human's turn: one of side 0's own stacks acts.
  battle.phase = "fight";
  battle.activeId = battle.units.find((u) => u.side === 0 && u.machine === null && u.count > 0)!.id;
  state.battle = battle;
  return { world, state, battle, heroId: hero.id };
}

const battleBook = (heroId: number): BookState => ({ heroId, mode: "battle", view: "battle", school: "all", selected: null, unitId: null, castDone: false });
const coreRefusal = (state: GameState, battle: BattleState) => castRefusal(state, battle, { type: "cast", spell: QUAKE, target: null });

describe("the quake card agrees with the core's castRefusal", () => {
  beforeEach(() => useMagicUI.setState({ book: null, targeting: null, townList: null, info: null }));

  it("siege with a wall standing: the card is enabled and the core accepts the cast", () => {
    const { state, battle, heroId } = quakeBattle("siege");
    expect(battle.siege, "a siege battle").not.toBeNull();
    expect(battle.siege!.walls.some((w) => w.hp > 0), "a wall segment stands").toBe(true);
    expect(coreRefusal(state, battle), "core castRefusal").toBeNull();
    expect(cardRefusal(state, battleBook(heroId), QUAKE, true), "book card refusal").toBeNull();
  });

  it("outside a siege: the core refuses and the card shows the rule text, never «later»", () => {
    const { state, battle, heroId } = quakeBattle("field");
    expect(battle.siege, "no siege").toBeNull();
    expect(coreRefusal(state, battle), "core castRefusal").toBe("illegal");
    const card = cardRefusal(state, battleBook(heroId), QUAKE, true);
    expect(card, "book card refusal").toBe(t.magic.reason.rule);
    expect(Object.keys(t.magic.reason), "the refusal reasons have no placeholder").not.toContain(LATER_KEY);
  });

  it("siege with every wall segment down: the core refuses and the card shows the rule text", () => {
    const { state, battle, heroId } = quakeBattle("razed");
    expect(battle.siege, "a siege battle").not.toBeNull();
    expect(coreRefusal(state, battle), "core castRefusal").toBe("illegal");
    const card = cardRefusal(state, battleBook(heroId), QUAKE, true);
    expect(card, "book card refusal").toBe(t.magic.reason.rule);
    expect(Object.keys(t.magic.reason), "the refusal reasons have no placeholder").not.toContain(LATER_KEY);
  });

  it("the quake cast from the book (two card taps, a field tap) reaches the core: wall segments lose points", async () => {
    const { world, state, battle, heroId } = quakeBattle("siege");
    const { host, sent } = hostFor(state);
    // The battle command goes to the core, as the controller's battle session sends it.
    host.battleCommand = (action) => {
      sent.push(action);
      return dispatch(world, { type: "battleAction", action }).ok;
    };
    const wallHp = () => battle.siege!.walls.reduce((sum, w) => sum + w.hp, 0) + battle.siege!.gate.hp + battle.siege!.towers.reduce((sum, w) => sum + w.hp, 0);
    const before = wallHp();
    const magic = new MagicController(host);
    magic.openBook(heroId, "battle");
    magic.selectSpell(QUAKE);
    magic.selectSpell(QUAKE);
    await Promise.resolve();
    expect(useMagicUI.getState().targeting, "the cast waits for the field tap").toMatchObject({ spell: QUAKE, ok: true });
    magic.onBattleHexTap({ x: 7, y: 5 });
    expect(sent, "the cast sent to the core").toEqual([{ type: "cast", spell: QUAKE, target: null }]);
    expect(battle.sides[0].castThisRound, "the round's cast is spent").toBe(true);
    expect(wallHp(), "the walls took damage").toBeLessThan(before);
  });
});

describe("raising the fallen from the list of a creature", () => {
  beforeEach(() => useMagicUI.setState({ book: null, targeting: null, townList: null, info: null }));

  /** The human's speaker with the spells of its way acts; ten boars of its side lie on the field. */
  function speakerActs(fallen = true) {
    const { state } = humanDefends();
    const battle = state.battle!;
    const [speaker, boars] = battle.units.filter((u) => u.side === 1);
    Object.assign(speaker, { creature: "forestSpeaker", path: ["archdruid", "groveKeeper"], castsLeft: 2, count: 10, initialCount: 10, size: 1 });
    Object.assign(boars, { creature: "boar", count: fallen ? 0 : 10, hp: fallen ? 0 : 26, initialCount: 10, size: 1 });
    battle.obstacles = [];
    battle.activeId = speaker.id;
    const { host, sent, shown } = hostFor(state);
    const magic = new MagicController(host);
    magic.openCreatureBook(speaker.id);
    return { state, battle, speaker, boars, magic, sent, shown };
  }
  const book = () => useMagicUI.getState().book!;
  const refusal = (state: GameState, spell: string) => cardRefusal(state, book(), spell, true);

  it("a card, the place of the fallen stack, a second touch: the action goes to the core", async () => {
    const { state, boars, magic, sent, shown } = speakerActs();
    expect(refusal(state, "reviveAlly")).toBeNull();
    magic.selectSpell("reviveAlly");
    await magic.castSelected();
    expect(useMagicUI.getState().targeting).toMatchObject({ spell: "reviveAlly", preview: null });
    expect(shown.at(-1)!.valid).toEqual([{ x: boars.x, y: boars.y }]);
    // A miss sends nothing and leaves the aiming on.
    magic.onBattleHexTap({ x: boars.x, y: (boars.y + 1) % state.battle!.height });
    expect(useMagicUI.getState().targeting).toMatchObject({ ok: false });
    magic.onBattleHexTap({ x: boars.x, y: boars.y });
    expect(useMagicUI.getState().targeting).toMatchObject({ ok: true });
    expect(sent).toEqual([]);
    magic.onBattleHexTap({ x: boars.x, y: boars.y });
    expect(sent).toEqual([{ type: "reviveAlly", targetId: boars.id }]);
    expect(useMagicUI.getState().targeting).toBeNull();
  });

  it("the two supplies are apart: spells used up leave the raising open and the other way round", () => {
    const { state, speaker } = speakerActs();
    speaker.castsLeft = 0;
    expect([refusal(state, "bless"), refusal(state, "reviveAlly")]).toEqual([t.magic.reason.noUses, null]);
    speaker.castsLeft = 2;
    speaker.revivesLeft = 0;
    expect([refusal(state, "bless"), refusal(state, "reviveAlly")]).toEqual([null, t.magic.reason.noUses]);
  });

  it("with nobody to raise the card says so", () => {
    const { state } = speakerActs(false);
    expect(refusal(state, "reviveAlly")).toBe(t.magic.revive.noOne);
  });
});

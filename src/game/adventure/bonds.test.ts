import { describe, expect, it } from "vitest";
import type { GameState, Hero, TownObject } from "../core";
import { heroBonuses, total } from "../bonus";
import { createBattle, luckOf, moraleOf } from "../battle";
import { captivityWorld, decideBattle, holdHero, placeHero } from "../testing";
import { captiveCommand, ransomPrice } from "../town";
import { battleSetup, finishBattle, quickBattle, startBattle } from "./battles";
import { startNewDay } from "./turn";

const HOLT = "orderMarshalHolt";
const THORN = "forestHunterThorn";
const ELDRA = "orderMarshalVane";
const VELIMIR = "forestSeerVane";
const COLE = "orderMarshalCole";
const BRAND = "orderMarshalBrand";
const HALE = "orderChaplainHale";
const BRIAR = "forestHunterBriar";
const KNIGHT = "orderChaplainReed";
const UNBONDED = "forestSeerWren";

/** A hero of player 0 and one of player 1, side by side. */
function duel(mine: string, theirs: string) {
  const world = captivityWorld();
  const a = placeHero(world.state, { defId: mine, owner: 0, x: 10, y: 10 });
  const b = placeHero(world.state, { defId: theirs, owner: 1, x: 11, y: 10 });
  return { ...world, a, b };
}

const against = (b: Hero) => ({ kind: "hero" as const, id: b.id });
const scenes = (events: { type: string }[]) => events.filter((e) => e.type === "bondScene");
const bondEvents = (events: { type: string }[]) => events.filter((e) => e.type === "bondScene" || e.type === "bondMet");

/** The two heroes in the town: one at its gates, one leading its garrison. */
function gather(state: GameState, town: TownObject, visitor: string, inside: string, owner = town.owner!): [Hero, Hero] {
  const a = placeHero(state, { defId: visitor, owner, x: town.x, y: town.y });
  const b = placeHero(state, { defId: inside, owner, x: town.x, y: town.y });
  town.visitingHeroId = a.id;
  town.garrisonHeroId = b.id;
  return [a, b];
}

describe("rivals against each other in battle", () => {
  const bonus = { type: "luck", value: 1, mode: "add", source: { kind: "bond", id: "holtThorn" }, duration: { kind: "untilEndOfBattle" } };

  it("both sides get +1 luck from a side bonus of the source bond", () => {
    const { state, a, b } = duel(HOLT, THORN);
    const battle = createBattle(state, battleSetup(state, a.id, against(b)));
    expect(battle.sides.map((s) => s.bonuses)).toEqual([[bonus], [bonus]]);
    expect(battle.units.map((u) => luckOf(state, battle, u))).toEqual([1, 1]);
  });

  it("every time the two meet", () => {
    const { state, a, b } = duel(HOLT, THORN);
    for (let i = 0; i < 3; i++) expect(createBattle(state, battleSetup(state, a.id, against(b))).sides[1].bonuses).toEqual([bonus]);
  });

  it("the defender of a town gives its garrison the luck beside the town's own bonuses", () => {
    const { state, towns } = captivityWorld();
    const a = placeHero(state, { defId: HOLT, owner: 0, x: 23, y: 5 });
    const inside = placeHero(state, { defId: THORN, owner: 1, x: towns[1].x, y: towns[1].y });
    towns[1].garrisonHeroId = inside.id;
    const battle = createBattle(state, battleSetup(state, a.id, { kind: "town", id: towns[1].id }));
    expect(battle.sides[1].bonuses).toContainEqual(bonus);
    expect(battle.sides[0].bonuses).toEqual([bonus]);
  });

  it("kin, friends, mentor and pupil, and strangers get no luck", () => {
    for (const [x, y] of [[ELDRA, VELIMIR], [HALE, BRIAR], [HOLT, UNBONDED]]) {
      const { state, a, b } = duel(x, y);
      expect(createBattle(state, battleSetup(state, a.id, against(b))).sides.map((s) => s.bonuses)).toEqual([[], []]);
    }
  });
});

describe("the scene before a battle", () => {
  it("comes once per game for a pair, its heroes in the order of the table", () => {
    const { state, a, b } = duel(THORN, HOLT);
    state.players[0].isHuman = true;
    const first = startBattle(state, a.id, against(b));
    expect(first.ok && scenes(first.events)).toEqual([{ type: "bondScene", bond: "holtThorn", occasion: "battle", heroIds: [b.id, a.id] }]);
    expect(state.scenesShown).toEqual(["holtThorn:battle"]);
    state.battle = null;
    const second = startBattle(state, a.id, against(b));
    expect(second.ok && scenes(second.events)).toEqual([]);
    expect(state.scenesShown).toEqual(["holtThorn:battle"]);
  });

  it("comes with a quick battle too, also when the human defends, and for every kind of bond", () => {
    for (const [mine, theirs, id] of [[ELDRA, VELIMIR, "vaneKin"], [HALE, BRIAR, "haleBriar"], [COLE, BRAND, "coleBrand"]]) {
      const { state, a, b } = duel(mine, theirs);
      // The human is the defender.
      state.players[0].isHuman = false;
      state.players[1].isHuman = true;
      const r = quickBattle(state, a.id, against(b));
      expect(r.ok && scenes(r.events)).toEqual([{ type: "bondScene", bond: id, occasion: "battle", heroIds: [a.id, b.id] }]);
      expect(state.scenesShown).toEqual([`${id}:battle`]);
    }
  });

  it("between computer players rivals have the luck, no scene and no record", () => {
    const { state, a, b } = duel(HOLT, THORN);
    state.players[0].isHuman = false;
    const battle = createBattle(state, battleSetup(state, a.id, against(b)));
    expect(battle.sides[0].bonuses).toHaveLength(1);
    const r = quickBattle(state, a.id, against(b));
    expect(r.ok && scenes(r.events)).toEqual([]);
    expect(state.scenesShown).toEqual([]);
  });

  it("is not told for strangers or for a stack without a hero", () => {
    const { state, a, b } = duel(HOLT, UNBONDED);
    const r = quickBattle(state, a.id, against(b));
    expect(r.ok && scenes(r.events)).toEqual([]);
    expect(state.scenesShown).toEqual([]);
  });
});

describe("together in one town at a day start", () => {
  it("kin get +1 knowledge both, once, with the scene before the effect", () => {
    const { state, towns } = captivityWorld();
    const [a, b] = gather(state, towns[0], VELIMIR, ELDRA);
    const before = [a.primary.knowledge, b.primary.knowledge];
    const events = startNewDay(state);
    // The order of the table: Eldra first, whoever stands at the gates.
    expect(bondEvents(events)).toEqual([
      { type: "bondScene", bond: "vaneKin", occasion: "town", heroIds: [b.id, a.id] },
      { type: "bondMet", bond: "vaneKin", townId: towns[0].id, heroIds: [b.id, a.id] },
    ]);
    expect([a.primary.knowledge, b.primary.knowledge]).toEqual([before[0] + 1, before[1] + 1]);
    expect(state.bondsMet).toEqual(["vaneKin"]);
    expect(state.scenesShown).toEqual(["vaneKin:town"]);

    expect(bondEvents(startNewDay(state))).toEqual([]);
    expect([a.primary.knowledge, b.primary.knowledge]).toEqual([before[0] + 1, before[1] + 1]);
  });

  it("friends get +1 morale until their next battle", () => {
    const { state, towns } = captivityWorld();
    const [a, b] = gather(state, towns[0], HALE, BRIAR);
    const morale = () => [a, b].map((h) => total(heroBonuses(state, h.id), "morale"));
    const before = morale();
    startNewDay(state);
    const boost = { type: "morale", value: 1, mode: "add", duration: { kind: "untilNextBattle" }, source: { kind: "bond", id: "haleBriar" } };
    expect([a.effects, b.effects]).toEqual([[boost], [boost]]);
    expect(morale()).toEqual([before[0] + 1, before[1] + 1]);
    // It does not end with the day.
    startNewDay(state);
    expect(a.effects).toEqual([boost]);

    // It acts in the next battle and is over after it.
    towns[0].visitingHeroId = null;
    const foe = placeHero(state, { defId: UNBONDED, owner: 1, x: 5, y: 4 });
    const battle = createBattle(state, battleSetup(state, a.id, against(foe)));
    const unit = battle.units[0];
    const plain = structuredClone(state);
    plain.heroes.find((h) => h.id === a.id)!.effects = [];
    expect(moraleOf(state, battle, unit)).toBe(moraleOf(plain, battle, unit) + 1);
    battle.winner = 0;
    finishBattle(state, battle);
    expect(a.effects).toEqual([]);
  });

  it("the pupil gets 500 experience, the mentor none", () => {
    const { state, towns } = captivityWorld();
    const [pupil, mentor] = gather(state, towns[0], BRAND, COLE);
    const events = startNewDay(state);
    expect([mentor.exp, pupil.exp]).toEqual([0, 500]);
    expect(bondEvents(events)[1]).toEqual({ type: "bondMet", bond: "coleBrand", townId: towns[0].id, heroIds: [mentor.id, pupil.id] });
    expect(events).toContainEqual({ type: "expGained", heroId: pupil.id, amount: 500 });
    startNewDay(state);
    expect(pupil.exp).toBe(500);
  });

  it("rivals get nothing and no bondMet, and their scene once", () => {
    const { state, towns } = captivityWorld();
    const [a, b] = gather(state, towns[0], HOLT, THORN);
    const before = structuredClone([a.primary, b.primary]);
    expect(bondEvents(startNewDay(state))).toEqual([{ type: "bondScene", bond: "holtThorn", occasion: "town", heroIds: [a.id, b.id] }]);
    expect([a.primary, b.primary]).toEqual(before);
    expect([a.effects, b.effects, a.exp, b.exp]).toEqual([[], [], 0, 0]);
    expect(state.bondsMet).toEqual([]);
    expect(bondEvents(startNewDay(state))).toEqual([]);
  });

  it("computer players get the effect without a scene; the first day in a human's town has the scene without a second effect", () => {
    const { state, towns } = captivityWorld();
    const [a, b] = gather(state, towns[1], ELDRA, VELIMIR);
    const before = a.primary.knowledge;
    expect(bondEvents(startNewDay(state))).toEqual([{ type: "bondMet", bond: "vaneKin", townId: towns[1].id, heroIds: [a.id, b.id] }]);
    expect(a.primary.knowledge).toBe(before + 1);
    expect(state.scenesShown).toEqual([]);

    towns[1].owner = a.owner = b.owner = 0;
    expect(bondEvents(startNewDay(state))).toEqual([{ type: "bondScene", bond: "vaneKin", occasion: "town", heroIds: [a.id, b.id] }]);
    expect(a.primary.knowledge).toBe(before + 1);
    expect(state.scenesShown).toEqual(["vaneKin:town"]);
    expect(bondEvents(startNewDay(state))).toEqual([]);
  });

  it("needs one visiting and one in the garrison, of one owner", () => {
    const { state, towns } = captivityWorld();
    const [, b] = gather(state, towns[0], ELDRA, VELIMIR);
    b.owner = 1;
    expect(bondEvents(startNewDay(state))).toEqual([]);
    b.owner = 0;
    towns[0].garrisonHeroId = null;
    expect(bondEvents(startNewDay(state))).toEqual([]);
    towns[0].garrisonHeroId = b.id;
    towns[0].visitingHeroId = null;
    expect(bondEvents(startNewDay(state))).toEqual([]);
    expect(state.bondsMet).toEqual([]);
    expect(state.scenesShown).toEqual([]);
  });

  it("towns are taken by id", () => {
    const { state, towns } = captivityWorld();
    state.players[1].isHuman = true;
    gather(state, towns[1], ELDRA, VELIMIR);
    gather(state, towns[0], HALE, BRIAR);
    state.objects.reverse();
    expect(startNewDay(state).flatMap((e) => (e.type === "bondMet" ? [e.bond] : []))).toEqual(["haleBriar", "vaneKin"]);
  });

  it("a hero back from an errand meets the same day", () => {
    const { state, towns } = captivityWorld();
    const [, b] = gather(state, towns[0], ELDRA, VELIMIR);
    towns[0].garrisonHeroId = null;
    state.heroes = state.heroes.filter((h) => h !== b);
    state.absences = [{ hero: b, owner: 0, errand: "trackBeast", step: null, townId: towns[0].id, returnDay: state.day + 1 }];
    const events = startNewDay(state);
    expect(events.findIndex((e) => e.type === "heroReturned")).toBeLessThan(events.findIndex((e) => e.type === "bondMet"));
    expect(state.bondsMet).toEqual(["vaneKin"]);
  });
});

describe("a hero in two bonds", () => {
  const CRANE = "orderChaplainCrane";
  const HUNTER = "forestHunterCrane";
  const LARK = "orderChaplainLark";
  const FEN = "forestHunterFen";

  it("each bond acts on its own: the kin's knowledge, then the pupil's experience, each once", () => {
    const { state, towns } = captivityWorld();
    const [mentor, kin] = gather(state, towns[0], CRANE, HUNTER);
    const knowledge = [mentor.primary.knowledge, kin.primary.knowledge];
    startNewDay(state);
    expect(state.bondsMet).toEqual(["craneKin"]);
    // The kinsman leaves the garrison to the pupil.
    const pupil = placeHero(state, { defId: LARK, owner: 0, x: towns[0].x, y: towns[0].y });
    towns[0].garrisonHeroId = pupil.id;
    startNewDay(state);
    startNewDay(state);
    expect(state.bondsMet).toEqual(["craneKin", "craneLark"]);
    expect(state.scenesShown).toEqual(["craneKin:town", "craneLark:town"]);
    expect([mentor.primary.knowledge, kin.primary.knowledge]).toEqual(knowledge.map((k) => k + 1));
    expect([mentor.exp, pupil.exp]).toEqual([0, 500]);
  });

  it("a rival met after the kin was met in a town: the luck comes from the rivals' bond alone", () => {
    const { state, towns } = captivityWorld();
    const [kin] = gather(state, towns[0], HUNTER, CRANE);
    startNewDay(state);
    expect(state.bondsMet).toEqual(["craneKin"]);
    const bonuses = (theirs: string) => {
      const foe = placeHero(state, { defId: theirs, owner: 1, x: 11, y: 10 });
      return createBattle(state, battleSetup(state, kin.id, against(foe))).sides.map((s) => s.bonuses.map((b) => [b.type, b.value, b.source.id]));
    };
    expect(bonuses(FEN)).toEqual([[["luck", 1, "fenCrane"]], [["luck", 1, "fenCrane"]]]);
    // Her kin's pupil is a stranger to her.
    expect(bonuses(LARK)).toEqual([[], []]);
  });
});

describe("the ransom between bonded heroes", () => {
  /** A captive of player 1's hero `defId`, level 3, taken by `capturedBy`: the full price is 2200. */
  function held(defId: string, capturedBy: string | null) {
    const { state, towns } = captivityWorld();
    const captive = holdHero(state, { defId, owner: 0, town: towns[1], level: 3 });
    captive.capturedBy = capturedBy;
    return { state, towns, captive };
  }

  it("is half for kin, friends, mentor and pupil, whoever took whom", () => {
    for (const [defId, by] of [[ELDRA, VELIMIR], [VELIMIR, ELDRA], [HALE, BRIAR], [COLE, BRAND], [BRAND, COLE]]) {
      const { state, captive } = held(defId, by);
      expect(ransomPrice(state, captive)).toBe(1100);
    }
  });

  it("is full for rivals, strangers, another's hero and a captive nobody's hero took", () => {
    for (const [defId, by] of [[HOLT, THORN], [ELDRA, BRIAR], [KNIGHT, BRAND], [ELDRA, null]] as const) {
      const { state, captive } = held(defId, by);
      expect(ransomPrice(state, captive)).toBe(2200);
    }
  });

  it("is what the ransom charges", () => {
    const { state, towns, captive } = held(ELDRA, VELIMIR);
    const r = captiveCommand(state, 0, { type: "ransomHero", heroId: captive.hero.id, townId: towns[0].id });
    expect(r.ok).toBe(true);
    expect([state.players[0].resources.gold, state.players[1].resources.gold]).toEqual([48_900, 51_100]);
  });

  it("is half for the captive a battle of the two has made", () => {
    const { state, a, b } = duel(ELDRA, VELIMIR);
    decideBattle(state, a, against(b), 0);
    expect(state.captives.map((c) => [c.hero.defId, c.capturedBy, ransomPrice(state, c)])).toEqual([[VELIMIR, ELDRA, 700]]);
  });
});

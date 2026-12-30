// A fallen stack lies until it is really raised: the events of the core, one by one, through the handlers, the session and
// the scene, and at every tick the field against what those events have said so far. A stack that an answer has killed in
// the middle of its own blow still strikes the others around it: it does so lying, and its strikes are told.
// Oracle: docs/mechanics/visual-study.md#the-bodies-of-the-fallen.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CREATURES, SIEGE_LAYOUTS, applyAction, buildSiege, chooseAction, type BattleAction, type BattleEvent, type BattleState, type BattleUnit, type GameEvent } from "../../game";
import { creatureName, t } from "../../i18n";
import type { AtlasArt } from "../../render/figureLoader";
import { atlas, field, settle } from "../../render/battle/testField";
import { EVENT_STACKS, type StackRow } from "./eventStacks";

const heard: string[] = [];
vi.mock("../audio", async (original) => ({ ...(await original<object>()), audio: new Proxy({}, { get: (_t, name) => (id: string) => void (name === "play" && heard.push(id)) }) }));
vi.mock("../haptics", () => ({ haptic: () => {} }));
// The effects run by the shared ticker, which does not start without a browser.
vi.mock("../../render/effects/spellEffects", async (original) => ({ ...(await original<object>()), playSpellEffect: async () => {}, playRunning: async () => {} }));

const { BATTLE_HANDLERS } = await import("../presenters/battle");
const { useUI } = await import("../store");
const { BattleSession } = await import("./session");

type Stack = Partial<BattleUnit> & Pick<BattleUnit, "id" | "side" | "creature" | "count" | "x" | "y">;
interface View {
  badge: { visible: boolean; number: { text: string } };
  figure: { action: string | null; body: { x: number } };
}

const art = new Map<string, AtlasArt>();
const load = async (name: string) => art.get(name) ?? art.set(name, atlas(name.split("/")[1] ?? name, {})).get(name)!;

/** These stacks on an empty field; the first acts, the others follow in their order. */
async function stage(stacks: Stack[], set: (b: BattleState) => void = () => {}) {
  const f = await field(4, load, (b) => {
    const [proto] = b.units;
    b.units = stacks.map((s) => {
      const { size, hp, shots } = CREATURES[s.creature];
      return { ...structuredClone(proto), slot: -1, facing: s.side === 0 ? (1 as const) : (0 as const), size, hp, shots, initialCount: Math.max(1, s.count), ...s };
    });
    b.sides.forEach((side) => (side.banner = null));
    Object.assign(b, { phase: "fight", activeId: stacks[0].id, queue: stacks.slice(1).map((s) => s.id), waitQueue: [], spellObstacles: [] });
    set(b);
  });
  const { state, b, scene } = f;
  state.battle = b;
  useUI.setState({ game: state });
  const session = new BattleSession(b, scene, { act: () => null, setCursor: () => {}, changed: () => {}, pace: () => 4, tactic: () => "guard" });
  const inner = scene as unknown as { views: Map<number, View>; fallen: { spotOf(id: number): object | undefined } };
  const unit = (id: number) => b.units.find((u) => u.id === id)!;
  const stands = (id: number) => inner.views.has(id);
  const lies = (id: number) => inner.fallen.spotOf(id) !== undefined;
  const badge = (id: number) => { const v = inner.views.get(id); return v?.badge.visible ? v.badge.number.text : null; };
  /** The stacks that have fallen by what was told so far. */
  const down = new Set(b.units.filter((u) => u.count <= 0).map((u) => u.id));
  const wrong = new Set<string>();
  const strikes: { by: number; at: number; byFallen: boolean; number: boolean; recoil: boolean; sound: boolean; line: boolean; left: string | null }[] = [];
  const look = (e: BattleEvent | null, rising: number | null) => {
    const during = e ? ` during ${e.type}` : " after the action";
    for (const [id, v] of inner.views) {
      if (down.has(id) && id !== rising) wrong.add(`the fallen ${id} stands${during}`);
      if (v.badge.visible && v.badge.number.text === "0") wrong.add(`${id} stands with a badge of 0${during}`);
    }
    for (const id of down) {
      const u = unit(id);
      if (id !== rising && u.machine === null && !u.noCorpse && !lies(id)) wrong.add(`the body of ${id} is gone${during}`);
    }
  };
  const tell = async (events: GameEvent[]) => {
    for (const e of events as BattleEvent[]) {
      const rising = e.type === "unitHealed" && e.resurrected > 0 ? e.unitId : null;
      const hurt = e.type === "strike" ? inner.views.get(e.targetId) : undefined;
      const [sounds, lines] = [heard.length, session.log.length];
      let [number, recoil] = [false, false];
      await f.play(Promise.resolve(BATTLE_HANDLERS[e.type](e as never, session)), () => {
        look(e, rising);
        if (e.type !== "strike") return;
        number ||= f.numbers().some((n) => n.startsWith(`−${e.damage}`));
        recoil ||= hurt?.figure.action === "hit" || (hurt?.figure.body.x ?? 0) !== 0;
      });
      if (e.type === "strike") strikes.push({ by: e.attackerId, at: e.targetId, byFallen: down.has(e.attackerId), number, recoil, sound: heard.length > sounds, line: session.log.length > lines, left: badge(e.targetId) });
      if (e.type === "unitDied") down.add(e.unitId);
      if (rising !== null && down.delete(rising)) {
        if (!stands(rising) || lies(rising)) wrong.add(`the raised ${rising} does not get up from its body`);
        if (e.type === "unitHealed" && badge(rising) !== String(e.resurrected)) wrong.add(`the raised ${rising} has a badge of ${badge(rising)}, not ${e.resurrected}`);
      }
      look(e, null);
    }
  };
  const end = async () => {
    await f.play(session["play"]([]));
    look(null, null);
  };
  const act = async (action: BattleAction) => {
    const events = applyAction(state, b, action) as BattleEvent[];
    await tell(events);
    await end();
    return events;
  };
  return { ...f, session, unit, stands, lies, badge, down, wrong, strikes, tell, end, act };
}
type Stage = Awaited<ReturnType<typeof stage>>;

const told = { byFallen: true, number: true, recoil: true, sound: true, line: true };
/** The strikes of a fallen stack: each was shown and told. */
const ofFallen = (s: Stage) => s.strikes.filter((x) => x.byFallen).map(({ byFallen, number, recoil, sound, line }) => ({ byFallen, number, recoil, sound, line }));

const [ME, FOE] = [1, 50];
const having = (...ids: string[]) => Object.keys(CREATURES).filter((c) => CREATURES[c].abilities.some((a) => ids.includes(a.id)));
const SPIKED = ["bristleback", "scalySerpent"];
/** So strong that a share of its blow kills it, however weak the creature is. */
const strong = { type: "attack", value: 60, mode: "add", source: { kind: "spell", id: "bloodlust" }, duration: { kind: "rounds", rounds: 3 } } as BattleUnit["effects"][number];
const shield = { type: "meleeDamageReflectPercent", value: 100, mode: "add", source: { kind: "spell", id: "fireShield" }, duration: { kind: "rounds", rounds: 3 } } as BattleUnit["effects"][number];
/** A breath through a stack of two hexes goes past it only on a slant: such a striker stands above it. */
const place = (creature: string, foe: string) => (CREATURES[foe].size === 2 && having("breath").includes(creature) ? { x: 7, y: 4 } : { x: 6, y: 5 });
/** A last weak creature beside a stack that gives damage back, with others around both. */
const around = (creature: string, foe: string, more: Partial<BattleUnit> = {}, shielded: Partial<BattleUnit> = {}): Stack[] => {
  const behind = 7 + CREATURES[foe].size;
  const { x: mx, y: my } = place(creature, foe);
  return [
    { id: ME, side: 0, creature, count: 1, x: mx, y: my, hp: 1, effects: [strong], ...more },
    { id: FOE, side: 1, creature: foe, count: 90, x: 7, y: 5, ...shielded },
    ...(my === 5 ? [[7, 4], [7, 6], [behind, 5]] : [[8, 6], [6, 5], [behind, 5]]).map(([x, y], i): Stack => ({ id: 51 + i, side: 1, creature: "sentinel", count: 90, x, y })),
    { id: 2, side: 0, creature: "militia", count: 9, x: 0, y: 0 },
  ];
};
const blowFrom = (from: { x: number; y: number }): BattleAction => ({ type: "attack", targetId: FOE, from });
const blow = blowFrom({ x: 6, y: 5 });

beforeEach(() => void (heard.length = 0));

const WIDE = having("attackAllAdjacent", "frontArcAttack", "breath");

describe("a stack that falls in the middle of its own blow", () => {
  it("every creature that strikes several is tried", () => {
    expect(WIDE).toEqual(expect.arrayContaining(["sunLion", "skyLion", "bulwarkLion", "commander", "halberdier", "giantBoar", "emeraldSerpent", "eternitySerpent"]));
    expect(having("damageReflect").sort()).toEqual(SPIKED);
  });

  for (const creature of WIDE)
    it(`${creature} stays lying and its other strikes are told, against damage given back by a creature or by a spell`, async () => {
      for (const foe of [...SPIKED, "militia"]) {
        const s = await stage(around(creature, foe, {}, foe === "militia" ? { effects: [shield], count: 900 } : {}));
        const events = await s.act(blowFrom(place(creature, foe)));
        const died = events.findIndex((e) => e.type === "unitDied" && e.unitId === ME);
        // Immune to the school of the damage given back: it lives through its blow.
        const immune = CREATURES[creature].abilities.some((a) => a.id === "spellImmunity" && JSON.stringify(a).includes("fire"));
        if (!immune) expect([foe, died >= 0, events.slice(died).some((e) => e.type === "strike" && e.attackerId === ME)]).toEqual([foe, true, true]);
        expect([foe, ...s.wrong]).toEqual([foe]);
        expect(ofFallen(s)).toEqual(ofFallen(s).map(() => told));
        if (!immune) expect(ofFallen(s).length).toBeGreaterThan(0);
        s.scene.destroy();
      }
    });

  it("a copy that vanishes in the middle of its blow does not come back, leaves no body, and its other strikes are told", async () => {
    const s = await stage([...around("sunLion", "bristleback", { cloneOf: 3 }), { id: 3, side: 0, creature: "sunLion", count: 2, x: 3, y: 9 }]);
    const events = await s.act(blow);
    expect(events.some((e) => e.type === "unitDied" && e.unitId === ME)).toBe(true);
    expect(ofFallen(s).length).toBeGreaterThan(0);
    expect(ofFallen(s)).toEqual(ofFallen(s).map(() => told));
    expect([[...s.wrong], s.stands(ME), s.lies(ME)]).toEqual([[], false, false]);
    s.scene.destroy();
  });

  it("killed by the answer between its two blows, it stays lying", async () => {
    const s = await stage([{ id: ME, side: 0, creature: "duellist", count: 1, x: 6, y: 5, hp: 1 }, { id: FOE, side: 1, creature: "sentinel", count: 90, x: 7, y: 5 }, { id: 2, side: 0, creature: "militia", count: 9, x: 0, y: 0 }]);
    await s.act(blow);
    expect([[...s.wrong], s.stands(ME), s.lies(ME)]).toEqual([[], false, true]);
    s.scene.destroy();
  });

  it("several killed by one blow all lie, and a stack struck twice has after each blow the number that is left", async () => {
    const s = await stage([
      { id: ME, side: 0, creature: "sunLion", count: 9, x: 6, y: 5 },
      ...[[7, 5], [7, 4], [7, 6]].map(([x, y], i): Stack => ({ id: FOE + i, side: 1, creature: "militia", count: 1, x, y })),
      { id: 60, side: 1, creature: "militia", count: 9, x: 14, y: 0 },
    ]);
    await s.act(blow);
    expect([[...s.wrong], [50, 51, 52].map(s.lies)]).toEqual([[], [true, true, true]]);
    s.scene.destroy();

    // Two blows wipe it out; between them it stands, answers and says how many are left.
    let seen = false;
    for (let count = 10; count < 80 && !seen; count += 3) {
      const two = await stage([{ id: ME, side: 0, creature: "duellist", count: 40, x: 6, y: 5 }, { id: FOE, side: 1, creature: "militia", count, x: 7, y: 5 }, { id: 60, side: 1, creature: "militia", count: 9, x: 14, y: 0 }]);
      const events = await two.act(blow);
      const first = events.find((e) => e.type === "strike" && e.targetId === FOE);
      if (first?.type === "strike" && first.killed < count && two.down.has(FOE)) {
        seen = true;
        expect([...two.wrong]).toEqual([]);
        expect(two.strikes[0].left).toBe(String(count - first.killed));
      }
      two.scene.destroy();
    }
    expect(seen).toBe(true);
  });
});

describe("a stack that is really raised", () => {
  const swarm = (count: number): Stack[] => [
    { id: ME, side: 0, creature: "duellist", count, x: 6, y: 5 },
    { id: FOE, side: 1, creature: "eternalSwarm", count: 40, x: 7, y: 5 },
    { id: 60, side: 1, creature: "militia", count: 9, x: 14, y: 0 },
  ];

  it("by its own ability: it gets up from its body with the number of the risen", async () => {
    const s = await stage([{ id: ME, side: 0, creature: "crossbowman", count: 200, x: 1, y: 5 }, ...swarm(1).slice(1)]);
    const events = await s.act({ type: "shoot", targetId: FOE });
    expect(events.some((e) => e.type === "unitHealed" && e.resurrected > 0)).toBe(true);
    expect([[...s.wrong], s.stands(FOE), s.lies(FOE), s.badge(FOE)]).toEqual([[], true, false, String(s.unit(FOE).count)]);
    s.scene.destroy();
  });

  it("raised and fallen again in one action: it stands in between with the number of the risen, and lies at the end", async () => {
    const s = await stage(swarm(900));
    const events = await s.act(blow);
    expect(events.flatMap((e) => (e.type === "unitDied" && e.unitId === FOE ? ["died"] : e.type === "unitHealed" && e.unitId === FOE ? ["rose"] : []))).toEqual(["died", "rose", "died"]);
    expect([[...s.wrong], s.stands(FOE), s.lies(FOE)]).toEqual([[], false, true]);
    s.scene.destroy();
  });

  const hero = (s: Stage) => {
    const h = s.state.heroes.find((x) => x.id === s.b.sides[0].heroId)!;
    Object.assign(h, { spells: ["resurrection", "sacrifice"], mana: 500, primary: { attack: 0, defense: 0, power: 60, knowledge: 50 } });
    h.artifacts.equipped.spellbook = "spellbook";
  };
  const fallen = (more: Partial<BattleUnit> = {}): Stack => ({ id: 3, side: 0, creature: "boar", count: 0, initialCount: 3, x: 5, y: 8, ...more });
  const others: Stack[] = [{ id: FOE, side: 1, creature: "sentinel", count: 90, x: 13, y: 5 }, { id: 4, side: 0, creature: "militia", count: 5, x: 2, y: 2 }];

  it("by a spell, for the battle only: it gets up from its body", async () => {
    const s = await stage([{ id: ME, side: 0, creature: "crossbowman", count: 9, x: 1, y: 5 }, fallen(), ...others]);
    hero(s);
    expect([s.stands(3), s.lies(3)]).toEqual([false, true]);
    await s.act({ type: "cast", spell: "resurrection", target: { x: 5, y: 8 } });
    expect([[...s.wrong], s.stands(3), s.lies(3), s.unit(3).count > 0]).toEqual([[], true, false, true]);
    s.scene.destroy();
  });

  it("by a sacrifice: it gets up, and the sacrificed stack leaves no body", async () => {
    const s = await stage([{ id: ME, side: 0, creature: "crossbowman", count: 9, x: 1, y: 5 }, fallen(), ...others]);
    hero(s);
    await s.act({ type: "cast", spell: "sacrifice", target: { x: 2, y: 2 }, to: { x: 5, y: 8 } });
    expect([[...s.wrong], s.stands(3), s.lies(3), s.stands(4), s.lies(4)]).toEqual([[], true, false, false, false]);
    s.scene.destroy();
  });

  it("by a creature: it gets up from its body", async () => {
    const s = await stage([{ id: ME, side: 0, creature: "lightbearer", count: 30, x: 1, y: 5 }, fallen(), ...others]);
    const events = await s.act({ type: "reviveAlly", targetId: 3 });
    expect(events.some((e) => e.type === "abilityTriggered" && e.ability === "reviveAlly")).toBe(true);
    expect([[...s.wrong], s.stands(3), s.lies(3)]).toEqual([[], true, false]);
    s.scene.destroy();
  });

  it("for the battle only, when the battle ends: it stands as the player saw it until the window closes", async () => {
    for (const lowestCount of [0, 2]) {
      const s = await stage([
        { id: 3, side: 0, creature: "templar", count: 5, initialCount: 5, x: 6, y: 5, lowestCount },
        { id: FOE, side: 1, creature: "militia", count: 1, x: 7, y: 5 },
      ]);
      await s.act(blow);
      expect([s.b.winner, s.unit(3).count]).toEqual([0, lowestCount]);
      expect([[...s.wrong], s.stands(3), s.lies(3), s.badge(3), s.lies(FOE)]).toEqual([[], true, false, "5", true]);
      s.scene.destroy();
    }
  });
});

describe("a battle that opens", () => {
  it("with bodies: a blow beside them and over them raises none", async () => {
    const s = await stage([...around("sunLion", "sentinel", { count: 5, hp: 190 }), { id: 70, side: 1, creature: "boar", count: 0, initialCount: 4, x: 7, y: 5 }, { id: 71, side: 0, creature: "archer", count: 0, initialCount: 4, x: 5, y: 4 }]);
    await s.act(blow);
    expect([[...s.wrong], s.lies(70), s.lies(71)]).toEqual([[], true, true]);
    s.scene.destroy();
  });

  it("with the volley of a tower: whom it kills stands until its arrow has come", async () => {
    const s = await stage([{ id: ME, side: 0, creature: "archer", count: 0, initialCount: 2, x: 1, y: 5 }, { id: 2, side: 0, creature: "militia", count: 9, x: 0, y: 0 }, { id: FOE, side: 1, creature: "sentinel", count: 90, x: 13, y: 5 }], (b) => {
      Object.assign(b, { siege: buildSiege(SIEGE_LAYOUTS.standard, 2), winner: 0 });
    });
    const shot = s.scene.animateTowerShot.bind(s.scene);
    let before: unknown = null;
    s.scene.animateTowerShot = (...args) => ((before = [s.stands(ME), s.lies(ME), s.badge(ME)]), shot(...args));
    const volley: BattleEvent[] = [{ type: "towerShot", tower: "keep", targetId: ME, damage: 90, killed: 2 }, { type: "unitDied", unitId: ME }];
    await s.play(s.session.run(volley).then(() => {}));
    expect(before).toEqual([true, false, "2"]);
    expect([s.stands(ME), s.lies(ME)]).toEqual([false, true]);
    s.scene.destroy();
  });
});

describe("every event that names a stack", () => {
  const rows = Object.entries(EVENT_STACKS).flatMap(([type, fields]) => Object.entries(fields as Record<string, StackRow<never>>).map(([name, row]) => ({ type, name, row })));
  /** Two stacks; one of them has fallen in this action. */
  const pair = async () => {
    const s = await stage([{ id: ME, side: 0, creature: "crossbowman", count: 9, x: 5, y: 5 }, { id: 2, side: 0, creature: "skyLion", count: 5, x: 3, y: 8 }, { id: FOE, side: 1, creature: "sentinel", count: 90, x: 9, y: 5 }]);
    s.unit(2).count = 0;
    await s.tell([{ type: "unitDied", unitId: 2 }]);
    return s;
  };

  for (const { type, name, row } of rows) {
    it(`${type}, ${name}: a fallen stack ${row.fallen === "rises" ? "gets up" : "goes on lying"}`, async () => {
      const s = await pair();
      if (row.fallen === "rises") s.unit(2).count = 5;
      await s.tell([row.event(2, FOE)]);
      expect([[...s.wrong], s.stands(2), s.lies(2)]).toEqual([[], row.fallen === "rises", row.fallen === "lies"]);
      s.scene.destroy();
    });

    it(`${type}, ${name}: a stack raised in this action ${type === "unitDied" ? "falls again" : "goes on standing"}`, async () => {
      const s = await pair();
      s.unit(2).count = 5;
      await s.tell([{ type: "unitHealed", unitId: 2, hp: 50, resurrected: 5 }]);
      if (type === "unitDied") s.unit(2).count = 0;
      await s.tell([row.event(2, FOE)]);
      expect([[...s.wrong], s.stands(2), s.lies(2)]).toEqual([[], type !== "unitDied", type === "unitDied"]);
      s.scene.destroy();
    });
  }
});

describe("whole battles", () => {
  for (const seed of [1, 2, 3])
    it(`played by the computer, ${seed}: nobody stands who has fallen, and nobody lies who was raised`, async () => {
      const [own, foes] = [["sunLion", "halberdier", "duellist", "lightbearer", "commander"], ["bristleback", "scalySerpent", "eternalSwarm", "giantBoar", "cursedLeader"]];
      const s = await stage([own, foes].flatMap((names, side) => names.map((creature, i): Stack => ({ id: side * 50 + i + 1, side: side as 0 | 1, creature, count: Math.max(1, Math.round((30 + seed * 7) / CREATURES[creature].tier)), x: side === 0 ? 5 : 8, y: 1 + i * 2 }))));
      let falls = 0;
      for (let i = 0; i < 80 && s.b.winner === null; i++) falls += (await s.act(chooseAction(s.state, s.b))).filter((e) => e.type === "unitDied").length;
      await settle();
      expect(falls).toBeGreaterThan(3);
      expect([...s.wrong]).toEqual([]);
      s.scene.destroy();
    });
});

it("the words for a strike name both, also when the striker lies", async () => {
  const s = await stage(around("sunLion", "bristleback"));
  const events = await s.act(blow);
  const last = events.filter((e) => e.type === "strike").at(-1)!;
  if (last.type !== "strike") return;
  expect(s.down.has(last.attackerId)).toBe(true);
  expect(s.session.log.map((l) => l.text)).toContain(t.battle.strike(creatureName("sunLion"), "attack", creatureName("sentinel"), last.damage, last.killed, 0));
  s.scene.destroy();
});

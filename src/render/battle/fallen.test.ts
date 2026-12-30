// The bodies of the fallen stacks: who leaves one, where it lies, which lies above, and that it goes when its stack stands
// again. Oracle: docs/mechanics/visual-study.md#the-bodies-of-the-fallen.
import { describe, expect, it } from "vitest";
import { CREATURES, SIEGE_LAYOUTS, applyAction, buildSiege, chooseAction, type BattleState } from "../../game";
import type { AtlasArt } from "../figureLoader";
import { bodyDepth, leavesBody, onStones } from "./fallen";
import { ATLASES, TICK, atlas, field, settle } from "./testField";

type Field = Awaited<ReturnType<typeof field>>;
/** The bodies drawn, from the undermost up: the place and the picture of each. */
const bodies = ({ scene }: Field) => {
  const { ground, stones } = (scene as unknown as { fallen: Record<"ground" | "stones", { children: { x: number; y: number; zIndex: number; children: { visible: boolean; children: { currentFrame?: number; textures?: unknown[] }[] }[] }[] }> }).fallen;
  return [...ground.children, ...stones.children]
    .sort((a, b) => a.zIndex - b.zIndex)
    .filter((spot) => spot.children[0].visible)
    .map((spot) => ({ x: spot.x, y: spot.y, anim: spot.children[0].children.find((c) => c.textures)! }));
};
const stands = ({ scene }: Field, id: number) => (scene as unknown as { views: Map<number, unknown> }).views.has(id);
const death = (id: string, look = "") => ATLASES[`creatures/${id}`].animations[`${id}_death${look}`];
/** The stack has lost its last creature, and its death is played. */
const fell = async (f: Field, unit: Field["foe"]) => {
  unit.count = 0;
  await f.play(f.scene.animateDeath(unit.id));
};

describe("who leaves a body and how bodies lie", () => {
  it("a creature stack does; a war machine, a copy and a sacrificed stack do not", () => {
    expect(leavesBody({ machine: null })).toBe(true);
    expect(leavesBody({ machine: "ballista" })).toBe(false);
    expect(leavesBody({ machine: null, noCorpse: true })).toBe(false);
  });

  it("a nearer row lies above a farther one whatever fell first, and on one row the later fall lies above", () => {
    expect(bodyDepth(48, 0)).toBeGreaterThan(bodyDepth(0, 500));
    expect(bodyDepth(48, 1)).toBeGreaterThan(bodyDepth(48, 0));
  });

  it("on the stones of a siege: the gate and the pieces of the walls, with either hex of the stack", () => {
    const siege = buildSiege(SIEGE_LAYOUTS.standard, 1);
    expect(onStones(siege, [{ x: 9, y: 5 }], 15)).toBe(true);
    expect(onStones(siege, [{ x: 8, y: 7 }, { x: 9, y: 7 }], 15)).toBe(true);
    expect(onStones(siege, [{ x: 8, y: 5 }], 15)).toBe(false);
    expect(onStones(null, [{ x: 9, y: 5 }], 15)).toBe(false);
  });
});

describe("a fallen stack", () => {
  for (const speed of [1, 2.5]) {
    it(`lies in the last frame of its death where it fell, looking as it fell, for the rest of the battle, at speed ${speed}`, async () => {
      const f = await field(speed);
      const { x, y } = f.view(f.foe.id).root;
      await fell(f, f.foe);
      const check = () => {
        const [body, ...others] = bodies(f);
        expect(others).toEqual([]);
        expect([body.x, body.y]).toEqual([x, y]);
        expect(body.anim.textures).toEqual(death("militia", "_l"));
        expect(body.anim.currentFrame).toBe(9);
        expect(stands(f, f.foe.id)).toBe(false);
      };
      check();
      f.scene.sync(f.b);
      f.scene.sync(f.b);
      for (let i = 0; i < 200; i++) f.scene.tick(TICK);
      await settle();
      check();
      f.scene.destroy();
    });
  }

  it("a stack without a shown death lies too when the state is drawn", async () => {
    const f = await field();
    f.serpent.count = 0;
    f.scene.sync(f.b);
    await settle();
    expect(bodies(f).map((b) => b.anim.textures)).toEqual([death("ancientSerpent")]);
    f.scene.destroy();
  });

  it("gets up from its body, and falls again", async () => {
    const f = await field();
    await fell(f, f.foe);
    f.foe.count = 7;
    f.scene.sync(f.b);
    await settle();
    expect(bodies(f)).toEqual([]);
    expect(f.view(f.foe.id).figure.action).toBe("idle");
    await fell(f, f.foe);
    expect(bodies(f)).toHaveLength(1);
    f.scene.destroy();
  });

  it("named in a blow, as the one who strikes or is struck, it goes on lying", async () => {
    const f = await field();
    await fell(f, f.foe);
    const seen = new Set<boolean>();
    await f.play(f.scene.animateStrike(f.foe.id, f.bow, false, 5, 1), () => seen.add(stands(f, f.foe.id)));
    expect(f.numbers()).toContain("−5  (−1)");
    await f.play(f.scene.animateStrike(f.bow.id, f.foe, false, 7, 0), () => seen.add(stands(f, f.foe.id)));
    expect(f.numbers()).toContain("−7");
    expect([...seen]).toEqual([false]);
    expect(bodies(f)).toHaveLength(1);
    f.scene.destroy();
  });

  it("raised within the action in which it fell, it stands when the next blow comes", async () => {
    const f = await field();
    await fell(f, f.foe);
    f.foe.count = 3;
    await f.play(f.scene.rise(f.foe.id, 3));
    const seen = new Set<string | null>();
    await f.play(f.scene.animateStrike(f.bow.id, f.foe, false, 5, 1), () => stands(f, f.foe.id) && seen.add(f.view(f.foe.id).figure.action));
    expect([...seen]).toContain("hit");
    expect(bodies(f)).toEqual([]);
    f.scene.destroy();
  });

  it("a war machine, a sacrificed stack and a copy leave nothing", async () => {
    for (const gone of [{ machine: "ballista" }, { noCorpse: true }]) {
      const f = await field();
      Object.assign(f.foe, gone);
      await fell(f, f.foe);
      f.scene.sync(f.b);
      await settle();
      expect(bodies(f)).toEqual([]);
      expect(stands(f, f.foe.id)).toBe(false);
      f.scene.destroy();
    }
  });

  it("a battle taken up again shows the bodies from the start, each in its own figure", async () => {
    const f = await field(1, undefined, (b) => b.units.forEach((u, i) => i > 0 && (u.count = 0)));
    expect(bodies(f).map((b) => b.anim.textures)).toEqual([death("ancientSerpent"), death("militia", "_l")]);
    expect(f.asked).toContain("creatures/militia");
    f.scene.destroy();
  });

  it("fallen while a token stood in for its figure: the token goes, and the body lies when the figure comes", async () => {
    let come: (art: AtlasArt) => void = () => {};
    const f = await field(1, async (name) => (name === "creatures/giantLion" ? new Promise<AtlasArt>((r) => (come = r)) : ATLASES[name]));
    const lion = { ...structuredClone(f.foe), id: 77, side: 0 as const, creature: "giantLion", size: 2 as const, x: 6, y: 8, facing: 1 as const };
    f.b.units.push(lion);
    await f.play(f.scene.animateSummon(lion.id));
    await fell(f, lion);
    f.scene.sync(f.b);
    expect(stands(f, 77)).toBe(false);
    expect(bodies(f)).toEqual([]);
    const art = atlas("giantLion", {});
    come(art);
    await settle();
    expect(bodies(f).map((b) => b.anim.textures)).toEqual([art.animations.giantLion_death]);
    f.scene.destroy();
  });

  it("no body is left when the scene is destroyed while one falls", async () => {
    const f = await field();
    f.foe.count = 0;
    const over = f.scene.animateDeath(f.foe.id);
    await settle();
    for (let i = 0; i < 5; i++) f.scene.tick(TICK);
    f.scene.destroy();
    await over;
  });
});

describe("whole battles", () => {
  it("every stack lies where and as the state says, from its fall on", async () => {
    const [own, foes] = [["skyLion", "watchdog", "progenitorSerpent"], ["watchdog", "eternalSwarm", "sunHound"]];
    const f = await field(40, async (name) => (ATLASES[name] ??= atlas(name.split("/")[1], { stride: 40 })), (b: BattleState) => {
      const [proto] = b.units;
      b.units = [own, foes].flatMap((names, side) =>
        names.map((creature, i) => {
          const { size, hp } = CREATURES[creature];
          return { ...structuredClone(proto), id: side * 10 + i + 1, side: side as 0 | 1, creature, size, hp, count: 8, initialCount: 8, x: side === 0 ? 2 : 12, y: 2 + i * 3, facing: side === 0 ? (1 as const) : (0 as const) };
        }),
      );
      Object.assign(b, { phase: "fight", activeId: 1, queue: [11, 2, 12, 3, 13], waitQueue: [] });
    });
    const { state, b, scene } = f;
    state.battle = b;
    const leaps: string[] = [];
    let falls = 0;
    for (let i = 0; i < 120 && b.winner === null; i++) {
      for (const e of applyAction(state, b, chooseAction(state, b))) {
        if (e.type === "unitMoved") await f.play(scene.animateMove(e.unitId, e.path));
        else if (e.type === "strike") await f.play(scene.animateStrike(e.attackerId, b.units.find((u) => u.id === e.targetId)!, e.ranged, e.damage, e.killed));
        else if (e.type === "unitDied") {
          const { root } = f.view(e.unitId);
          const [x, y] = [root.x, root.y];
          await f.play(scene.animateDeath(e.unitId));
          falls++;
          const at = bodies(f).find((body) => Math.hypot(body.x - x, body.y - y) < 0.01);
          if (!at) leaps.push(`${b.units.find((u) => u.id === e.unitId)!.creature} at ${x}, ${y}`);
        }
      }
      scene.sync(b);
      await settle();
      expect(bodies(f)).toHaveLength(b.units.filter((u) => u.count <= 0).length);
      for (const u of b.units) expect(stands(f, u.id)).toBe(u.count > 0);
    }
    expect(falls).toBeGreaterThan(2);
    expect(leaps).toEqual([]);
    scene.destroy();
  });
});

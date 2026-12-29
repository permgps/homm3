// When a blow lands, how a defence is held, how a figure walks and flies and where a stack of two hexes stands meanwhile, played on a battle scene tick by tick. Oracle:
// docs/mechanics/visual-study.md#marked-frames-and-the-walk: the number and the sound come at the frame the atlas marks,
// at any speed; a shot leaves there and lands later; the last frame of a defence is held until the stack's next turn.
import { DOMAdapter, Texture } from "pixi.js";
import { describe, expect, it } from "vitest";
import { CREATURES, TERRAIN_IDS, applyAction, chooseAction, createBattle, newGame, newStack, type BattleState } from "../../game";
import { BattleScene } from "../BattleScene";
import { FigureLease, FigureStore, type AtlasArt } from "../figureLoader";
import type { GroundTextures } from "../TerrainLayer";

const FRAMES: Record<string, number> = { idle: 8, move: 10, attack: 10, shoot: 10, breath: 10, hit: 5, defend: 4, death: 10 };
const TICK = 1000 / 60;
// No browser here: letters are measured by a stand-in, and the shared ticker of the jets never starts.
const measure = { font: "", letterSpacing: "0px", measureText: (text: string) => ({ width: text.length * 8, actualBoundingBoxLeft: 0, actualBoundingBoxRight: text.length * 8, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }), getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), fillText: () => {}, fillRect: () => {}, clearRect: () => {} };
DOMAdapter.set({ ...DOMAdapter.get(), createCanvas: (width = 1, height = 1) => ({ width, height, getContext: () => measure }) as never, getCanvasRenderingContext2D: () => class {} as never });
Object.assign(globalThis, { requestAnimationFrame: () => 0, cancelAnimationFrame: () => {} });
const settle = () => new Promise((r) => setTimeout(r, 0));

/** An atlas of one creature with the marks the packer writes; every frame is a texture of its own. */
function atlas(id: string, meta: Partial<AtlasArt>): AtlasArt {
  const animations = Object.fromEntries(Object.entries(FRAMES).flatMap(([name, n]) => ["", "_l"].map((side) => [`${id}_${name}${side}`, Array.from({ length: n }, () => new Texture({ source: Texture.WHITE.source }))])));
  return { textures: {}, animations, marks: {}, fps: {}, stride: null, ...meta };
}

const ATLASES: Record<string, AtlasArt> = {
  "creatures/crossbowman": atlas("crossbowman", { marks: { attack: 5, shoot: 4 }, fps: { attack: 14, shoot: 14, defend: 14, move: 14 }, stride: 30 }),
  "creatures/ancientSerpent": atlas("ancientSerpent", { marks: { attack: 5, breath: 5 }, fps: { breath: 12 }, stride: 32 }),
  "creatures/militia": atlas("militia", {}),
  "creatures/skyLion": atlas("skyLion", { marks: { attack: 5 }, fps: { move: 14 }, stride: 45.5 }),
};

/** Own crossbowmen (id 1) and a serpent (2) against militia (3), nobody loaded by hand: the scene asks for what it needs. */
async function field(speed = 1, load: (name: string) => Promise<AtlasArt> = async (name) => ATLASES[name], set: (b: BattleState) => void = () => {}) {
  const state = newGame({ size: "S", players: [{ color: "blue", faction: "order", isHuman: true }, { color: "red", faction: "forest", isHuman: false }], difficulty: 1, seed: 7, cheats: false });
  const hero = state.heroes.find((h) => h.owner === 0)!;
  hero.army = [newStack("crossbowman", 10), newStack("ancientSerpent", 3)];
  hero.artifacts.equipped = {};
  state.objects.push({ id: 99001, kind: "monster", x: hero.x, y: hero.y, creature: "militia", count: 40 } as never);
  const b: BattleState = createBattle(state, { attacker: { heroId: hero.id }, defender: { kind: "monster", monsterId: 99001 } });
  const foe = b.units.find((u) => u.side === 1)!;
  const [bow, serpent] = b.units.filter((u) => u.side === 0);
  Object.assign(bow, { x: 3, y: 5 });
  Object.assign(serpent, { x: 6, y: 5 });
  Object.assign(foe, { x: 9, y: 5 });
  b.units = [bow, serpent, foe];
  Object.assign(b, { obstacles: [], relief: [] });
  set(b);
  const white = Object.fromEntries([...TERRAIN_IDS, "road"].map((id) => [id, Texture.WHITE])) as unknown as GroundTextures;
  const asked: string[] = [];
  const store = new FigureStore({ load: async (name) => (asked.push(name), (await load(name)) ?? Promise.reject(new Error("no file"))), unload: async () => {} });
  const scene = new BattleScene(() => Texture.WHITE, white, b, new FigureLease(store));
  await scene.ready;
  scene.speed = speed;
  const inner = scene as unknown as { views: Map<number, { root: { x: number; y: number }; figure: { look: 1 | -1; anim: { currentFrame: number; textures: Texture[] } | null; action: string | null } }>; fxLayer: { children: { text?: string }[] } };
  const view = (id: number) => inner.views.get(id)!;
  const numbers = () => inner.fxLayer.children.filter((c) => c.text !== undefined).map((c) => c.text!);
  /** Ticks until `done` settles, noting each tick. */
  const play = async (done: Promise<void>, note: () => void = () => {}) => {
    let over = false;
    void done.then(() => (over = true));
    await settle();
    for (let i = 0; i < 2000 && !over; i++) {
      scene.tick(TICK);
      await settle();
      note();
    }
    expect(over).toBe(true);
  };
  return { scene, state, b, bow, serpent, foe, view, numbers, play, asked };
}

describe("the marked frame", () => {
  for (const speed of [1, 2.5]) {
    it(`the sound and the number of a blow come at its frame 5, at speed ${speed}`, async () => {
      const { scene, bow, foe, view, numbers, play } = await field(speed);
      const heard: number[] = [];
      let shown: number | null = null;
      const frame = () => view(bow.id).figure.anim!.currentFrame;
      await play(scene.animateStrike(bow.id, foe, false, 12, 1, { release: () => heard.push(-1), hit: () => heard.push(frame()) }), () => {
        if (shown === null && numbers().length > 0) shown = frame();
      });
      expect(heard).toEqual([5]);
      expect(shown).toBe(5);
    });

    it(`a bolt leaves at frame 4 with its sound and the number comes when it lands, at speed ${speed}`, async () => {
      const { scene, bow, foe, view, numbers, play } = await field(speed);
      const log: string[] = [];
      let ticks = 0;
      const at: Record<string, number> = {};
      const cue = (name: string) => () => {
        log.push(`${name} ${name === "release" ? view(bow.id).figure.anim!.currentFrame : numbers().length}`);
        at[name] = ticks;
      };
      await play(scene.animateStrike(bow.id, foe, true, 12, 1, { release: cue("release"), hit: cue("hit") }), () => ticks++);
      expect(log).toEqual(["release 4", "hit 0"]);
      expect(at.hit).toBeGreaterThan(at.release);
    });

    it(`a breath is heard at frame 5 of its own movement, at speed ${speed}`, async () => {
      const { scene, serpent, view } = await field(speed);
      const heard: [string | null, number][] = [];
      const { figure } = view(serpent.id);
      void scene.animateBreath(serpent.id, "acid", [{ x: 7, y: 5 }, { x: 8, y: 5 }, { x: 9, y: 5 }], { release: () => heard.push([figure.action, figure.anim!.currentFrame]) });
      for (let i = 0; i < 60; i++) {
        await settle();
        scene.tick(TICK);
      }
      expect(heard).toEqual([["breath", 5]]);
      scene.destroy();
    });
  }

  it("an atlas without marks: the sound at once, the number half way through the blow, as before", async () => {
    const { scene, bow, foe, view, numbers, play } = await field();
    const heard: (string | null)[] = [];
    let shown: number | null = null;
    await play(scene.animateStrike(foe.id, bow, false, 5, 0, { hit: () => heard.push(view(foe.id).figure.action) }), () => {
      if (shown === null && numbers().length > 0) shown = view(foe.id).figure.anim!.currentFrame;
    });
    expect(shown).toBe(5);
    // It still stands when the sound comes.
    expect(heard).toEqual(["idle"]);
  });
});

describe("the defence", () => {
  it("its last frame is held, also after a blow, until the stack's next turn", async () => {
    const { scene, b, bow, foe, view, play } = await field();
    const { figure } = view(bow.id);
    const held = () => [figure.action, figure.anim!.currentFrame];
    scene.animateDefend(bow.id);
    bow.defending = true;
    for (let i = 0; i < 60; i++) scene.tick(TICK);
    expect(held()).toEqual(["defend", 3]);
    scene.sync(b);
    for (let i = 0; i < 60; i++) scene.tick(TICK);
    expect(held()).toEqual(["defend", 3]);
    const seen = new Set<string | null>();
    await play(scene.animateStrike(foe.id, bow, false, 5, 0), () => seen.add(figure.action));
    expect([...seen]).toContain("hit");
    expect([...seen]).not.toContain("idle");
    expect(held()).toEqual(["defend", 3]);
    bow.defending = false;
    scene.sync(b);
    expect(figure.action).toBe("idle");
  });
});

describe("the walk", () => {
  for (const speed of [1, 2.5]) {
    it(`the frame of the walk follows the ground covered, a cycle for each stride, at speed ${speed}`, async () => {
      const { scene, bow, view, play } = await field(speed);
      const { root, figure } = view(bow.id);
      const from = root.x;
      const wrong: [number, number][] = [];
      await play(scene.animateMove(bow.id, [{ x: 4, y: 5 }, { x: 5, y: 5 }]), () => {
        const gone = root.x - from;
        const frame = Math.floor((gone % 30) / 3);
        // A frame changes at a whole number of thirds of a hundredth of the way: leave the edges out.
        if (figure.action === "move" && Math.abs((gone % 3) - 1.5) < 1.4 && figure.anim!.currentFrame !== frame) wrong.push([gone, figure.anim!.currentFrame]);
      });
      expect(root.x - from).toBeCloseTo(2 * Math.sqrt(3) * 32, 3);
      expect(wrong).toEqual([]);
      expect(figure.action).toBe("idle");
    });
  }
});

/** The middle of the hexes on the field. */
const middle = (...hexes: [number, number][]) => hexes.reduce((sum, [x, y]) => sum + BattleScene.center({ x, y }).x, 0) / hexes.length;

describe("a stack of two hexes", () => {
  // The rules have carried out the whole action before it is played: the serpent has walked, turned round and struck.
  const turned = (serpent: object, foe: object) => {
    Object.assign(serpent, { x: 7, y: 5, facing: 0 });
    Object.assign(foe, { x: 6, y: 5 });
  };

  it("walks on the hexes it walked on and does not move when it strikes, is struck and the action is over", async () => {
    const { scene, b, serpent, foe, view, play } = await field();
    const { root } = view(serpent.id);
    turned(serpent, foe);
    const seen: number[] = [];
    // Its head goes from 6 to 8, its tail behind it on the left; then it looks to the left, its head on 7.
    await play(scene.animateMove(serpent.id, [{ x: 7, y: 5 }, { x: 8, y: 5 }]), () => seen.push(root.x));
    expect(Math.min(...seen)).toBeGreaterThanOrEqual(middle([5, 5], [6, 5]) - 0.001);
    expect(root.x).toBeCloseTo(middle([7, 5], [8, 5]), 3);
    await play(scene.animateStrike(serpent.id, foe, false, 12, 1));
    await play(scene.animateStrike(foe.id, serpent, false, 12, 0));
    expect(root.x).toBeCloseTo(middle([7, 5], [8, 5]), 3);
    scene.sync(b);
    expect(root.x).toBeCloseTo(middle([7, 5], [8, 5]), 3);
  });

  it("goes back after a strike as it looks by then", async () => {
    const { scene, b, serpent, foe, view, play } = await field();
    const { root } = view(serpent.id);
    turned(serpent, foe);
    await play(scene.animateMove(serpent.id, [{ x: 7, y: 5 }, { x: 8, y: 5 }]));
    await play(scene.animateStrike(serpent.id, foe, false, 12, 1));
    serpent.x = 6;
    await play(scene.animateMove(serpent.id, [{ x: 6, y: 5 }]));
    expect(root.x).toBeCloseTo(middle([6, 5], [7, 5]), 3);
    scene.sync(b);
    expect(root.x).toBeCloseTo(middle([6, 5], [7, 5]), 3);
  });

  it("struck from behind it turns round on its hexes before the blow lands", async () => {
    const { scene, b, bow, serpent, view, play } = await field();
    const { root, figure } = view(serpent.id);
    Object.assign(serpent, { x: 5, y: 5, facing: 0 });
    let look: number | null = null;
    await play(scene.animateStrike(bow.id, serpent, false, 5, 0), () => {
      if (figure.action === "hit") look ??= figure.look;
      expect(root.x).toBeCloseTo(middle([5, 5], [6, 5]), 0);
    });
    expect(look).toBe(-1);
    scene.sync(b);
    expect(root.x).toBeCloseTo(middle([5, 5], [6, 5]), 3);
  });
});

describe("whole battles", () => {
  // Stacks of two hexes on both sides, among them flyers and breathers, and hounds that go back after a strike.
  const armies: [string[], string[]][] = [
    [["skyLion", "watchdog", "progenitorSerpent"], ["watchdog", "skyLion", "sunHound"]],
    [["progenitorSerpent", "giantBoar", "houndLeader"], ["skyLion", "bulwarkLion", "stormSwarm"]],
  ];
  it.each(armies)("no stack moves when an action is over: %j against %j", async (own, foes) => {
    const { scene, state, b, view, play } = await field(40, async (name) => ATLASES[name] ?? atlas(name.split("/")[1], { stride: 40 }), (b) => {
      const [proto] = b.units;
      b.units = [own, foes].flatMap((names, side) =>
        names.map((creature, i) => {
          const { size, hp } = CREATURES[creature];
          return { ...structuredClone(proto), id: side * 10 + i + 1, side: side as 0 | 1, creature, size, hp, count: 60, initialCount: 60, x: side === 0 ? 2 : 12, y: 2 + i * 3, facing: side === 0 ? 1 as const : 0 as const };
        }),
      );
      Object.assign(b, { phase: "fight", activeId: 1, queue: [11, 2, 12, 3, 13], waitQueue: [] });
    });
    state.battle = b;
    const leaps: string[] = [];
    let turns = 0;
    let moves = 0;
    for (let i = 0; i < 80 && b.winner === null; i++) {
      const before = new Map(b.units.map((u) => [u.id, u.facing]));
      const events = applyAction(state, b, chooseAction(state, b));
      turns += b.units.filter((u) => u.size === 2 && u.facing !== before.get(u.id)).length;
      for (const e of events) {
        if (e.type === "unitMoved") await play(scene.animateMove(e.unitId, e.path)).then(() => moves++);
        else if (e.type === "strike") await play(scene.animateStrike(e.attackerId, b.units.find((u) => u.id === e.targetId)!, e.ranged, e.damage, e.killed));
      }
      const alive = b.units.filter((u) => u.count > 0);
      const drawn = alive.map((u) => ({ x: view(u.id).root.x, y: view(u.id).root.y }));
      scene.sync(b);
      alive.forEach((u, k) => {
        const { x, y } = view(u.id).root;
        if (Math.hypot(x - drawn[k].x, y - drawn[k].y) > 0.01) leaps.push(`${u.creature} ${Math.hypot(x - drawn[k].x, y - drawn[k].y)} px`);
      });
    }
    expect(moves).toBeGreaterThan(5);
    expect(turns).toBeGreaterThan(0);
    expect(leaps).toEqual([]);
    scene.destroy();
  });
});

describe("the flight", () => {
  /** How long the first stack takes to a hex so far away, in ms, and the frames of its movement drawn meanwhile. */
  const way = async (creature: string, hexes: number, speed = 1, path?: { x: number; y: number }[]) => {
    const { scene, bow, view, play } = await field(speed, undefined, (b) => Object.assign(b.units[0], { creature, size: creature === "skyLion" ? 2 : 1 }));
    const frames: number[] = [];
    let ticks = 0;
    await play(scene.animateMove(bow.id, path ?? [{ x: 3 + hexes, y: 5 }]), () => {
      ticks++;
      if (view(bow.id).figure.action === "move") frames.push(view(bow.id).figure.anim!.currentFrame);
    });
    return { ms: ticks * TICK, frames };
  };

  it("takes longer the farther it goes, each hex adding less, and never longer than the longest walk", async () => {
    const ms = [];
    for (const hexes of [1, 2, 4, 6, 9]) ms.push((await way("skyLion", hexes)).ms);
    for (let i = 1; i < ms.length; i++) expect(ms[i]).toBeGreaterThan(ms[i - 1] * 1.1);
    expect(ms[3]).toBeLessThan(ms[0] * 6);
    expect(ms[4]).toBeLessThanOrEqual(1500 + 2 * TICK);
    expect((await way("skyLion", 6, 2.5)).ms).toBeCloseTo(ms[3] / 2.5, -2);
  });

  it("shows every frame of the wings however far it goes", async () => {
    const { frames } = await way("skyLion", 6);
    expect(new Set(frames).size).toBe(10);
    expect(frames.slice(1).filter((k, i) => (k - frames[i] + 10) % 10 > 1)).toEqual([]);
  });

  it("a walker that goes over several hexes in one step takes the time of walking them", async () => {
    const walked = await way("crossbowman", 0, 1, [4, 5, 6, 7, 8].map((x) => ({ x, y: 5 })));
    const back = await way("crossbowman", 5);
    expect(Math.abs(back.ms - walked.ms)).toBeLessThan(6 * TICK);
  });
});

describe("a figure that does not come", () => {
  it("the battle asks for its participants' atlases only, and one that cannot be loaded has a stand-in and is told of", async () => {
    const { scene, view, bow, serpent, asked } = await field(1, async (name) => {
      if (name === "creatures/crossbowman" || name === "creatures/ancientSerpent") throw new Error("no file");
      return name === "creatures/emeraldSerpent" ? atlas("emeraldSerpent", {}) : ATLASES[name];
    });
    expect(asked.filter((name) => name.startsWith("creatures/")).sort()).toEqual(["creatures/ancientSerpent", "creatures/battlefield", "creatures/crossbowman", "creatures/emeraldSerpent", "creatures/militia"]);
    // The base of the serpent's line stands in; the crossbowman is a base himself: a token, so no place is empty.
    expect(view(serpent.id).figure.anim).not.toBeNull();
    expect(view(bow.id).figure.anim).toBeNull();
    expect((view(bow.id).figure as unknown as { body: { children: unknown[] } }).body.children).toHaveLength(1);
    scene.destroy();
  });

  it("a stack summoned in battle waits a second for its figure, then shows a token, and gets the figure when it comes", async () => {
    let come: (art: AtlasArt) => void = () => {};
    const { scene, b, foe, view } = await field(1, async (name) => (name === "creatures/giantLion" ? new Promise<AtlasArt>((r) => (come = r)) : ATLASES[name]));
    const lion = { ...structuredClone(foe), id: 77, side: 0 as const, creature: "giantLion", size: 2 as const, x: 6, y: 8 };
    b.units.push(lion);
    let ms = 0;
    let went: number | null = null;
    void scene.animateSummon(lion.id).then(() => (went = ms));
    for (let i = 0; i < 90; i++) {
      await settle();
      scene.tick(TICK);
      ms += TICK;
    }
    expect(went).toBeGreaterThan(950);
    expect(went).toBeLessThan(1100);
    expect(view(lion.id).figure.anim).toBeNull();
    come(atlas("giantLion", {}));
    await settle();
    expect(view(lion.id).figure.anim).not.toBeNull();
    scene.destroy();
  });
});

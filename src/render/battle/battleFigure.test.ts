// When a blow lands, how a defence is held and how a figure walks, played on a battle scene tick by tick. Oracle:
// docs/mechanics/visual-study.md#marked-frames-and-the-walk: the number and the sound come at the frame the atlas marks,
// at any speed; a shot leaves there and lands later; the last frame of a defence is held until the stack's next turn.
import { DOMAdapter, Texture } from "pixi.js";
import { describe, expect, it } from "vitest";
import { TERRAIN_IDS, createBattle, newGame, newStack, type BattleState } from "../../game";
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
  "creatures/neutral": atlas("militia", {}),
};

/** Own crossbowmen (id 1) and a serpent (2) against militia (3), nobody loaded by hand: the scene asks for what it needs. */
async function field(speed = 1, load: (name: string) => Promise<AtlasArt> = async (name) => ATLASES[name]) {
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
  const white = Object.fromEntries([...TERRAIN_IDS, "road"].map((id) => [id, Texture.WHITE])) as unknown as GroundTextures;
  const asked: string[] = [];
  const store = new FigureStore({ load: async (name) => (asked.push(name), (await load(name)) ?? Promise.reject(new Error("no file"))), unload: async () => {} });
  const scene = new BattleScene(() => Texture.WHITE, white, b, new FigureLease(store));
  await scene.ready;
  scene.speed = speed;
  const inner = scene as unknown as { views: Map<number, { root: { x: number }; figure: { anim: { currentFrame: number; textures: Texture[] } | null; action: string | null } }>; fxLayer: { children: { text?: string }[] } };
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
  return { scene, b, bow, serpent, foe, view, numbers, play, asked };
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

describe("a figure that does not come", () => {
  it("the battle asks for its participants' atlases only, and one that cannot be loaded has a stand-in and is told of", async () => {
    const { scene, view, bow, serpent, asked } = await field(1, async (name) => {
      if (name === "creatures/crossbowman" || name === "creatures/order" || name === "creatures/ancientSerpent") throw new Error("no file");
      return name === "creatures/forest" ? atlas("ancientSerpent", {}) : ATLASES[name];
    });
    expect(asked.filter((name) => name.startsWith("creatures/")).sort()).toEqual(["creatures/ancientSerpent", "creatures/battlefield", "creatures/crossbowman", "creatures/forest", "creatures/neutral", "creatures/order"]);
    // The present figure of the serpent; the crossbowman has none left: a token, so no place is empty.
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

// A battle scene without a browser for the tests: three stacks, atlases whose every frame is a texture of its own, and ticks by hand.
import { DOMAdapter, Texture } from "pixi.js";
import { expect } from "vitest";
import { TERRAIN_IDS, createBattle, newGame, newStack, type BattleState } from "../../game";
import { BattleScene } from "../BattleScene";
import { FigureLease, FigureStore, type AtlasArt } from "../figureLoader";
import type { GroundTextures } from "../TerrainLayer";

const FRAMES: Record<string, number> = { idle: 8, move: 10, attack: 10, shoot: 10, breath: 10, hit: 5, defend: 4, death: 10 };
export const TICK = 1000 / 60;
// No browser here: letters are measured by a stand-in, and the shared ticker of the jets never starts.
const measure = { font: "", letterSpacing: "0px", measureText: (text: string) => ({ width: text.length * 8, actualBoundingBoxLeft: 0, actualBoundingBoxRight: text.length * 8, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }), getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }), fillText: () => {}, fillRect: () => {}, clearRect: () => {} };
DOMAdapter.set({ ...DOMAdapter.get(), createCanvas: (width = 1, height = 1) => ({ width, height, getContext: () => measure }) as never, getCanvasRenderingContext2D: () => class {} as never });
Object.assign(globalThis, { requestAnimationFrame: () => 0, cancelAnimationFrame: () => {} });
export const settle = () => new Promise((r) => setTimeout(r, 0));

/** An atlas of one creature with the marks the packer writes; every frame is a texture of its own. */
export function atlas(id: string, meta: Partial<AtlasArt>): AtlasArt {
  const animations = Object.fromEntries(Object.entries(FRAMES).flatMap(([name, n]) => ["", "_l"].map((side) => [`${id}_${name}${side}`, Array.from({ length: n }, () => new Texture({ source: Texture.WHITE.source }))])));
  return { textures: {}, animations, marks: {}, fps: {}, stride: null, ...meta };
}

export const ATLASES: Record<string, AtlasArt> = {
  "creatures/crossbowman": atlas("crossbowman", { marks: { attack: 5, shoot: 4 }, fps: { attack: 14, shoot: 14, defend: 14, move: 14 }, stride: 30 }),
  "creatures/ancientSerpent": atlas("ancientSerpent", { marks: { attack: 5, breath: 5 }, fps: { breath: 12 }, stride: 32 }),
  "creatures/militia": atlas("militia", {}),
  "creatures/skyLion": atlas("skyLion", { marks: { attack: 5 }, fps: { move: 14 }, stride: 45.5 }),
};

/** A scene of the battle whose atlases come from `load`; `asked`: the names it has asked for. */
export function sceneOf(b: BattleState, load: (name: string) => Promise<AtlasArt>) {
  const white = Object.fromEntries([...TERRAIN_IDS, "road"].map((id) => [id, Texture.WHITE])) as unknown as GroundTextures;
  const asked: string[] = [];
  const store = new FigureStore({ load: async (name) => (asked.push(name), (await load(name)) ?? Promise.reject(new Error("no file"))), unload: async () => {} });
  return { scene: new BattleScene(() => Texture.WHITE, white, b, new FigureLease(store)), asked };
}

/** Own crossbowmen (id 1) and a serpent (2) against militia (3), nobody loaded by hand: the scene asks for what it needs. */
export async function field(speed = 1, load: (name: string) => Promise<AtlasArt> = async (name) => ATLASES[name], set: (b: BattleState) => void = () => {}) {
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
  const { scene, asked } = sceneOf(b, load);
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

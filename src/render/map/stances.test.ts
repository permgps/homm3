// The packs of the map: only the stances in use are loaded, a pack is never empty, and the change of its picture moves
// nothing. Oracle: docs/mechanics/visual-study.md#loading-per-screen-our-value.
import { Container, Texture, type Sprite } from "pixi.js";
import { describe, expect, it } from "vitest";
import { FigureStore, type AtlasArt } from "../figureLoader";
import { STAND_INS as FITS } from "./standIns";
import { PackStances } from "./stances";

Object.assign(globalThis, { requestAnimationFrame: () => 0, cancelAnimationFrame: () => {} });
const settle = () => new Promise((r) => setTimeout(r, 0));
const FOOT = { x: 0.5, y: 0.82 };
const picture = () => new Texture({ source: Texture.WHITE.source, defaultAnchor: FOOT });
const loop = (n: number) => Array.from({ length: n }, picture);

/** The map's own atlas: the stand-ins of the boar and of the crossbowman. */
const STAND_INS = {
  animations: { monster_boar_idle: loop(6), monster_crossbowman_idle: loop(6) },
  textures: { monster_boar_shadow: picture(), monster_crossbowman_shadow: picture() },
};
const stance = (id: string): AtlasArt => ({ textures: { [`${id}_shadow`]: picture() }, animations: { [`${id}_idle`]: loop(8) }, marks: {}, fps: { idle: 7 }, stride: null });

/** A map whose files come when `come` says so; `held` is what is in memory. */
function map(broken: string[] = []) {
  const log: string[] = [];
  const held = new Set<string>();
  const waiting: (() => void)[] = [];
  const store = new FigureStore({
    load: async (atlas) => {
      log.push(atlas);
      await new Promise<void>((r) => waiting.push(r));
      if (broken.includes(atlas)) throw new Error("no file");
      held.add(atlas);
      return stance(atlas.slice(atlas.lastIndexOf("/") + 1));
    },
    unload: async (atlas) => void held.delete(atlas),
  });
  const packs = new PackStances(store);
  const pack = (id: number, creature: string, n = 1) => {
    const [root, shade] = [new Container(), new Container()];
    packs.build(id, creature, n, root, shade, STAND_INS, (i) => (i + 0.5) / 6);
    return { bodies: root.children as (Sprite & { totalFrames: number; currentFrame: number })[], shadows: shade.children as Sprite[] };
  };
  const come = async () => {
    await settle();
    waiting.splice(0).forEach((go) => go());
    await settle();
  };
  return { log, held, packs, pack, come };
}

describe("the packs of the map", () => {
  it("each stance in use is loaded once from its small atlas, and no other", async () => {
    const m = map();
    m.pack(1, "tusker");
    m.pack(2, "tusker", 3);
    m.pack(3, "dawnCrossbowman");
    m.packs.sync();
    m.packs.sync();
    expect(m.log).toEqual(["creatures/map/tusker", "creatures/map/dawnCrossbowman"]);
  });

  it("a pack stands there at once as the base of its line, then as itself: the same places and phase, the stand-in fitted to the stance of its own creature", async () => {
    const m = map();
    const { bodies, shadows } = m.pack(1, "ironBoar", 3);
    m.packs.sync();
    const places = () => [...bodies, ...shadows].map((s) => [s.x, s.y]);
    const before = places();
    expect(before.slice(0, 3)).toEqual([[-16, -16], [16, -16], [0, -4]]);
    expect(bodies.map((b) => (STAND_INS.animations.monster_boar_idle as Texture[]).includes(b.texture))).toEqual([true, true, true]);
    // Body and shadow in the fit of the iron boar, not of the base: its scales (a shadow does not grow with the height), and drawn lower by `foot`.
    const { x, y, foot } = FITS.ironBoar;
    for (const s of [...bodies, ...shadows]) {
      expect([s.scale.x, s.scale.y]).toEqual([0.75 * x, 0.75 * (bodies.includes(s as (typeof bodies)[number]) ? y : x)]);
      expect((FOOT.y - s.anchor.y) * s.texture.orig.height * s.scale.y).toBeCloseTo(0.75 * foot, 5);
    }
    await m.come();
    expect(places()).toEqual(before);
    expect(bodies.map((b) => b.totalFrames)).toEqual([8, 8, 8]);
    expect(bodies.map((b) => b.currentFrame)).toEqual([0, 2, 3]);
    expect([...bodies, ...shadows].map((s) => [s.scale.x, s.scale.y, s.anchor.x, s.anchor.y])).toEqual(Array(6).fill([0.75, 0.75, FOOT.x, FOOT.y]));
    expect(shadows.every((s) => s.texture !== STAND_INS.textures.monster_boar_shadow)).toBe(true);
    // A pack that comes later finds the stance in memory.
    expect(m.pack(2, "ironBoar").bodies[0].totalFrames).toBe(8);
  });

  it("when the file fails the stand-in stays, and the file is not asked for again and again", async () => {
    const m = map(["creatures/map/ironBoar"]);
    const { bodies } = m.pack(1, "ironBoar");
    m.packs.sync();
    await m.come();
    m.packs.sync();
    expect(bodies[0].totalFrames).toBe(6);
    expect(m.log).toEqual(["creatures/map/ironBoar"]);
  });

  it("a stance is let go with the last pack that shows it, and everything with the map", async () => {
    const m = map();
    m.pack(1, "tusker");
    m.pack(2, "tusker");
    m.pack(3, "dawnCrossbowman");
    m.packs.sync();
    await m.come();
    m.packs.drop(1);
    m.packs.sync();
    await settle();
    expect([...m.held].sort()).toEqual(["creatures/map/dawnCrossbowman", "creatures/map/tusker"]);
    m.packs.drop(2);
    m.packs.sync();
    await settle();
    expect([...m.held]).toEqual(["creatures/map/dawnCrossbowman"]);
    m.packs.release();
    await settle();
    expect([...m.held]).toEqual([]);
  });

  it("a pack that goes and comes back while its file is on the way is not dressed in pictures about to be destroyed", async () => {
    const m = map();
    m.pack(1, "tusker");
    m.packs.sync();
    m.packs.drop(1);
    m.packs.sync();
    const { bodies } = m.pack(2, "tusker");
    m.packs.sync();
    await m.come();
    expect(bodies[0].totalFrames).toBe(6);
    await m.come();
    expect(bodies[0].totalFrames).toBe(8);
    expect([...m.held]).toEqual(["creatures/map/tusker"]);
  });
});

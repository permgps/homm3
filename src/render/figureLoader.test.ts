// The loading of battle figures: one load for all who need an atlas, only what is asked for, and nothing left in memory
// afterwards. Oracle: docs/mechanics/visual-study.md#loading-per-screen-our-value.
import { describe, expect, it } from "vitest";
import { FigureLease, FigureStore, loadFigure, readyFigure, type AtlasArt } from "./figureLoader";
import { creatureFigures, type CreatureAnimations } from "./sprites";

/** A source that writes down what it is asked and what it holds; the atlases of `broken` cannot be loaded. */
function source(broken: string[] = []) {
  const log: string[] = [];
  const held = new Set<string>();
  const art = (atlas: string): AtlasArt => {
    const id = atlas.slice(atlas.lastIndexOf("/") + 1);
    return { textures: {}, animations: { [`${id}_idle`]: [{} as never], present_idle: [{} as never] }, marks: {}, fps: {}, stride: null };
  };
  return {
    log,
    held,
    async load(atlas: string) {
      log.push(`load ${atlas}`);
      await Promise.resolve();
      if (broken.includes(atlas)) throw new Error("no file");
      // A second copy of an atlas in memory would never be let go.
      if (held.has(atlas)) throw new Error(`${atlas} is in memory already`);
      held.add(atlas);
      return art(atlas);
    },
    async unload(atlas: string) {
      await Promise.resolve();
      log.push(`unload ${atlas}`);
      held.delete(atlas);
    },
  };
}
const settle = () => new Promise((r) => setTimeout(r, 0));
const figure = (atlas: string, id: string) => ({ atlas, idle: `${id}_idle` }) as CreatureAnimations;

describe("the loading of figures", () => {
  it("a battle loads each atlas once however many stacks need it, and only those it asks for", async () => {
    const files = source();
    const battle = new FigureLease(new FigureStore(files));
    const [a, b] = await Promise.all([battle.load("creatures/giantLion"), battle.load("creatures/giantLion"), battle.load("creatures/crossbowman")]);
    expect(a).not.toBeNull();
    expect(a).toBe(b);
    expect(files.log).toEqual(["load creatures/giantLion", "load creatures/crossbowman"]);
  });

  it("after the battle nothing it loaded is in memory", async () => {
    const files = source();
    const battle = new FigureLease(new FigureStore(files));
    await Promise.all(["giantLion", "crossbowman", "giantLion"].map((id) => battle.load(`creatures/${id}`)));
    expect([...files.held]).toEqual(["creatures/giantLion", "creatures/crossbowman"]);
    battle.release();
    await settle();
    expect([...files.held]).toEqual([]);
    expect(battle.ready("creatures/giantLion")).toBeNull();
  });

  it("a battle left while its files are still on the way lets them go too", async () => {
    const files = source();
    const battle = new FigureLease(new FigureStore(files));
    void battle.load("creatures/giantLion");
    battle.release();
    await settle();
    expect(files.log).toEqual(["load creatures/giantLion", "unload creatures/giantLion"]);
    expect([...files.held]).toEqual([]);
  });

  it("an atlas another screen still holds stays; the next battle waits for the unloading of the last one", async () => {
    const files = source();
    const store = new FigureStore(files);
    const [first, second] = [new FigureLease(store), new FigureLease(store)];
    await Promise.all([first.load("creatures/giantLion"), second.load("creatures/giantLion")]);
    first.release();
    await settle();
    expect([...files.held]).toEqual(["creatures/giantLion"]);
    second.release();
    const third = new FigureLease(store);
    expect(await third.load("creatures/giantLion")).not.toBeNull();
    expect(files.log).toEqual(["load creatures/giantLion", "unload creatures/giantLion", "load creatures/giantLion"]);
    expect([...files.held]).toEqual(["creatures/giantLion"]);
  });

  it("a figure that cannot be loaded gives way to the next one of its list, which is not asked for before", async () => {
    const chain = [figure("creatures/own", "own"), figure("creatures/present", "present"), figure("creatures/base", "base")];
    const good = source();
    const lease = new FigureLease(new FigureStore(good));
    expect(readyFigure(lease, chain)).toBeNull();
    expect((await loadFigure(lease, chain))?.art.idle).toBe("own_idle");
    expect(readyFigure(lease, chain)?.art.idle).toBe("own_idle");
    expect(good.log).toEqual(["load creatures/own"]);
    const worn = async (broken: string[]) => (await loadFigure(new FigureLease(new FigureStore(source(broken))), chain))?.art.idle ?? null;
    expect(await worn(["creatures/own"])).toBe("present_idle");
    expect(await worn(["creatures/own", "creatures/present"])).toBe("base_idle");
    expect(await worn(chain.map((f) => f.atlas))).toBeNull();
  });
});

describe("the figures of a creature", () => {
  it("its own atlas first, then its present figure, then the figures of the base of its line", () => {
    const names = (id: string) => creatureFigures(id).map((f) => `${f.atlas} ${f.idle}`);
    expect(names("siegeCrossbowman")).toEqual(["creatures/siegeCrossbowman siegeCrossbowman_idle", "creatures/order siegeCrossbowman_idle", "creatures/crossbowman crossbowman_idle", "creatures/order crossbowman_idle"]);
    expect(names("giantLion")).toEqual(["creatures/giantLion giantLion_idle", "creatures/order giantLion_idle", "creatures/order sunLion_idle"]);
    expect(names("militia")).toEqual(["creatures/neutral militia_idle"]);
    expect(names("noSuchCreature")).toEqual([]);
  });

  it("a figure of its own shoots what the base of its line shoots", () => {
    expect(creatureFigures("siegeCrossbowman")[0]).toMatchObject({ shoot: "siegeCrossbowman_shoot", projectile: "projectile_bolt" });
    expect(creatureFigures("giantLion")[0].shoot).toBeUndefined();
  });
});

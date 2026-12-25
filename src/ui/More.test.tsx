// The sign «▾» of a box that goes on below. The box is a stand-in: there is no page to lay it out.
import { afterEach, describe, expect, it, vi } from "vitest";
import { More } from "./More";

/** The one call of node:fs used here: Vitest gives every stylesheet out empty, so it is read from disk. */
const { readFileSync } = (globalThis as unknown as { process: { getBuiltinModule(id: "node:fs"): { readFileSync(path: string, encoding: "utf8"): string } } }).process.getBuiltinModule("node:fs");

describe("the sign of more below", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("«▾» is shown while some of the box lies below its edge, and no longer at its end", () => {
    const Watcher = class {
      observe() {}
      disconnect() {}
    };
    vi.stubGlobal("ResizeObserver", Watcher);
    vi.stubGlobal("MutationObserver", Watcher);
    vi.stubGlobal("requestAnimationFrame", () => 0);
    vi.stubGlobal("cancelAnimationFrame", () => {});
    vi.stubGlobal("getComputedStyle", () => ({ paddingLeft: "0px", paddingRight: "0px", paddingBottom: "0px" }));
    const marks = new Set<string>();
    let scrolled = () => {};
    const box = {
      scrollHeight: 300,
      clientHeight: 100,
      scrollTop: 0,
      children: [],
      toggleAttribute: (name: string, on: boolean) => (on ? marks.add(name) : marks.delete(name), on),
      addEventListener: (_: string, listener: () => void) => (scrolled = listener),
      removeEventListener: () => {},
    };
    const sign = More({});
    expect([sign.props.className, sign.props.children]).toEqual(["ts-more", "▾"]);
    (sign.props as { ref: (el: unknown) => void }).ref({ parentElement: box, style: { cssText: "" } });
    expect([...marks]).toEqual(["data-more"]);
    box.scrollTop = 200;
    scrolled();
    expect([...marks]).toEqual([]);
    // The mark is what shows the sign on a phone and under a finger.
    expect(readFileSync("src/ui/styles.css", "utf8")).toMatch(/\[data-input="touch"\]\) \[data-more\] > \.ts-more \{\s*display: block;/);
  });

  it("follows the box when its size or its content changes, without a scroll", () => {
    const watchers: { made: "size" | "content"; seen: unknown[]; tell: () => void }[] = [];
    const watcher = (made: "size" | "content") =>
      class {
        seen: unknown[] = [];
        constructor(tell: () => void) {
          watchers.push({ made, seen: this.seen, tell });
        }
        observe(el: unknown) {
          this.seen.push(el);
        }
        disconnect() {
          this.seen.length = 0;
        }
      };
    vi.stubGlobal("ResizeObserver", watcher("size"));
    vi.stubGlobal("MutationObserver", watcher("content"));
    vi.stubGlobal("requestAnimationFrame", (look: () => void) => (look(), 1));
    vi.stubGlobal("cancelAnimationFrame", () => {});
    vi.stubGlobal("getComputedStyle", () => ({ paddingLeft: "0px", paddingRight: "0px", paddingBottom: "0px" }));
    let marked = false;
    const sign = { style: { cssText: "" } };
    const [row, late] = [{}, {}];
    const box = {
      scrollHeight: 100,
      clientHeight: 100,
      scrollTop: 0,
      children: [row, sign] as unknown[],
      toggleAttribute: (_: string, on: boolean) => (marked = on),
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    const stop = (More({}).props as { ref: (el: unknown) => () => void }).ref(Object.assign(sign, { parentElement: box }));
    const [size, content] = ["size", "content"].map((made) => watchers.find((w) => w.made === made)!);
    expect(marked).toBe(false);
    // The box or a row of it grows or shrinks; the sign itself is not watched.
    expect(size.seen).toEqual([box, row]);
    box.clientHeight = 50;
    size.tell();
    expect(marked).toBe(true);
    // Another tab in the same box: shorter, then longer with a new row, whose size is watched from then on.
    expect(content.seen).toEqual([box]);
    box.scrollHeight = 40;
    content.tell();
    expect(marked).toBe(false);
    box.scrollHeight = 400;
    box.children = [row, late, sign];
    content.tell();
    expect(marked).toBe(true);
    expect(size.seen).toEqual([box, row, late]);
    expect(size.seen[2]).toBe(late);
    stop();
    expect([size.seen, content.seen]).toEqual([[], []]);
  });
});

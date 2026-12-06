import { describe, expect, it } from "vitest";
import { GestureTracker, LONG_PRESS_MS, MOUSE_SLOP_PX, TAP_SLOP_PX, type GestureEvent, type PointerKind } from "./gestures";

function finger(g: GestureTracker, id: number, kind: PointerKind = "touch") {
  return {
    down: (x: number, y: number, t = 0, button = 0) => g.feed({ id, type: "down", x, y, t, pointerType: kind, button }),
    move: (x: number, y: number, t = 0) => g.feed({ id, type: "move", x, y, t, pointerType: kind }),
    up: (x: number, y: number, t = 0, button = 0) => g.feed({ id, type: "up", x, y, t, pointerType: kind, button }),
    cancel: (t = 0) => g.feed({ id, type: "cancel", x: 0, y: 0, t, pointerType: kind }),
  };
}

const types = (events: GestureEvent[]) => events.map((e) => e.type);

describe("GestureTracker: one finger", () => {
  it("a quick press and release is a tap at the release point", () => {
    const g = new GestureTracker();
    const f = finger(g, 1);
    expect(f.down(100, 100, 0)).toEqual([]);
    expect(f.up(100, 100, 120)).toEqual([{ type: "tap", x: 100, y: 100, button: 0, pointerType: "touch" }]);
    expect(g.pressed).toBe(false);
  });

  it("small jitter within the slop is still a tap", () => {
    const g = new GestureTracker();
    const f = finger(g, 1);
    f.down(100, 100, 0);
    expect(f.move(100 + TAP_SLOP_PX - 2, 103, 40)).toEqual([]);
    expect(types(f.up(104, 103, 80))).toEqual(["tap"]);
  });

  it("moving beyond the slop pans and produces no tap", () => {
    const g = new GestureTracker();
    const f = finger(g, 1);
    f.down(100, 100, 0);
    f.move(105, 100, 10);
    const start = f.move(100 + TAP_SLOP_PX + 5, 100, 20);
    expect(types(start)).toEqual(["panStart", "pan"]);
    expect(start[1]).toMatchObject({ dx: TAP_SLOP_PX, dy: 0 });
    expect(f.move(130, 90, 30)).toEqual([{ type: "pan", dx: 15, dy: -10, pointerType: "touch" }]);
    expect(types(f.up(130, 90, 40))).toEqual(["panEnd"]);
  });

  it("a resting finger fires a long-press info once (one frame after the delay), then no tap", () => {
    const g = new GestureTracker();
    const f = finger(g, 1);
    f.down(50, 60, 0);
    expect(g.poll(LONG_PRESS_MS - 1)).toEqual([]);
    expect(g.poll(LONG_PRESS_MS)).toEqual([]);
    expect(g.poll(LONG_PRESS_MS + 16)).toEqual([{ type: "info", x: 50, y: 60, via: "longPress", pointerType: "touch" }]);
    expect(g.poll(LONG_PRESS_MS + 100)).toEqual([]);
    expect(f.move(90, 60, LONG_PRESS_MS + 150)).toEqual([]);
    expect(f.up(90, 60, LONG_PRESS_MS + 200)).toEqual([]);
  });

  it("a quick tap whose release is queued behind slow frames stays a tap", () => {
    const g = new GestureTracker();
    const f = finger(g, 1);
    g.poll(-100);
    f.down(10, 10, 0);
    expect(g.poll(200)).toEqual([]);
    expect(g.poll(LONG_PRESS_MS + 50)).toEqual([]);
    expect(types(f.up(10, 10, 60))).toEqual(["tap"]);
  });

  it("a long hold released before any poll still counts as a long-press", () => {
    const g = new GestureTracker();
    const f = finger(g, 1);
    f.down(10, 10, 0);
    expect(types(f.up(10, 10, LONG_PRESS_MS + 10))).toEqual(["info"]);
  });

  it("moving before the long-press delay cancels it", () => {
    const g = new GestureTracker();
    const f = finger(g, 1);
    f.down(100, 100, 0);
    f.move(130, 100, 100);
    expect(g.poll(LONG_PRESS_MS + 50)).toEqual([]);
    expect(types(f.up(130, 100, LONG_PRESS_MS + 60))).toEqual(["panEnd"]);
  });

  it("pointer cancel ends a pan and reports cancel", () => {
    const g = new GestureTracker();
    const f = finger(g, 1);
    f.down(0, 0, 0);
    f.move(40, 0, 10);
    expect(types(f.cancel(20))).toEqual(["panEnd", "cancel"]);
    expect(g.pressed).toBe(false);
    expect(f.up(40, 0, 30)).toEqual([]);
  });
});

describe("GestureTracker: two fingers", () => {
  it("spreading two fingers zooms in around their midpoint", () => {
    const g = new GestureTracker();
    const a = finger(g, 1);
    const b = finger(g, 2);
    a.down(100, 100, 0);
    b.down(200, 100, 10);
    const [e] = b.move(300, 100, 20);
    expect(e).toMatchObject({ type: "pinch", scale: 2, x: 200, y: 100, dx: 50, dy: 0 });
  });

  it("pinching fingers together zooms out", () => {
    const g = new GestureTracker();
    const a = finger(g, 1);
    const b = finger(g, 2);
    a.down(0, 0, 0);
    b.down(200, 0, 0);
    a.move(50, 0, 10);
    const [e] = b.move(150, 0, 20);
    expect(e.type).toBe("pinch");
    if (e.type === "pinch") {
      expect(e.scale).toBeCloseTo(100 / 150);
      expect(e.x).toBe(100);
    }
  });

  it("moving two fingers together pans without zooming", () => {
    const g = new GestureTracker();
    const a = finger(g, 1);
    const b = finger(g, 2);
    a.down(0, 0, 0);
    b.down(100, 0, 0);
    const steps = [...a.move(0, 40, 10), ...b.move(100, 40, 20)];
    let scale = 1;
    let dy = 0;
    for (const e of steps) {
      if (e.type !== "pinch") throw new Error("expected pinch");
      scale *= e.scale;
      dy += e.dy;
    }
    expect(scale).toBeCloseTo(1);
    expect(dy).toBe(40);
  });

  it("a second finger cancels the pending tap and long-press of the first", () => {
    const g = new GestureTracker();
    const a = finger(g, 1);
    const b = finger(g, 2);
    a.down(0, 0, 0);
    b.down(100, 0, 50);
    expect(g.poll(LONG_PRESS_MS + 100)).toEqual([]);
    expect(b.up(100, 0, 120)).toEqual([]);
    expect(a.up(0, 0, 130)).toEqual([]);
  });

  it("a second finger during a drag ends the pan first", () => {
    const g = new GestureTracker();
    const a = finger(g, 1);
    const b = finger(g, 2);
    a.down(0, 0, 0);
    a.move(50, 0, 10);
    expect(types(b.down(200, 0, 20))).toEqual(["panEnd"]);
  });

  it("lifting one finger ends the pinch; the other pans on without a tap", () => {
    const g = new GestureTracker();
    const a = finger(g, 1);
    const b = finger(g, 2);
    a.down(0, 0, 0);
    b.down(100, 0, 0);
    expect(b.up(100, 0, 10)).toEqual([]);
    expect(types(a.move(3, 0, 20))).toEqual(["panStart", "pan"]);
    expect(types(a.up(3, 0, 30))).toEqual(["panEnd"]);
  });

  it("a third finger is ignored", () => {
    const g = new GestureTracker();
    finger(g, 1).down(0, 0, 0);
    finger(g, 2).down(100, 0, 0);
    expect(finger(g, 3).down(50, 50, 0)).toEqual([]);
    expect(finger(g, 3).move(80, 50, 10)).toEqual([]);
  });
});

describe("GestureTracker: mouse", () => {
  it("left click is a tap, right click is an info request", () => {
    const g = new GestureTracker();
    const m = finger(g, 1, "mouse");
    m.down(10, 10, 0, 0);
    expect(m.up(10, 10, 50, 0)).toEqual([{ type: "tap", x: 10, y: 10, button: 0, pointerType: "mouse" }]);
    m.down(10, 10, 100, 2);
    expect(m.up(10, 10, 150, 2)).toEqual([{ type: "info", x: 10, y: 10, via: "rightButton", pointerType: "mouse" }]);
  });

  it("holding the mouse never fires a long-press", () => {
    const g = new GestureTracker();
    const m = finger(g, 1, "mouse");
    m.down(10, 10, 0);
    expect(g.poll(LONG_PRESS_MS * 3)).toEqual([]);
    expect(types(m.up(10, 10, LONG_PRESS_MS * 3))).toEqual(["tap"]);
  });

  it("uses the tighter mouse slop for dragging", () => {
    const g = new GestureTracker();
    const m = finger(g, 1, "mouse");
    m.down(0, 0, 0);
    expect(types(m.move(MOUSE_SLOP_PX + 1, 0, 10))).toEqual(["panStart", "pan"]);
  });

  it("hover moves without a pressed button produce nothing", () => {
    const g = new GestureTracker();
    expect(finger(g, 1, "mouse").move(10, 10, 0)).toEqual([]);
  });
});

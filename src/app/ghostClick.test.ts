// A tap on the map may open a window at once, and the browser then sends the tap's click to whatever lies under the
// finger. A click whose press began on the map and not on the thing clicked does not act.
import { beforeEach, describe, expect, it } from "vitest";
import { guardGhostClicks, swallowPresses } from "./ghostClick";

/** The events as the guard reads them: the thing pressed or clicked, and the click count (0 for the keyboard). */
let window_: EventTarget;
let stop: () => void;
const canvas = { tagName: "CANVAS" };
const button = { tagName: "BUTTON" };

function send(type: string, on: object, detail = 1): boolean {
  const e = new Event(type, { cancelable: true });
  Object.defineProperties(e, { target: { value: on }, detail: { value: detail } });
  window_.dispatchEvent(e);
  return !e.defaultPrevented;
}

beforeEach(() => {
  stop?.();
  window_ = new EventTarget();
  stop = guardGhostClicks(window_);
});

describe("the click that follows a tap on the map", () => {
  it("does not act on what the tap has opened", () => {
    send("pointerdown", canvas);
    expect(send("click", button)).toBe(false);
  });

  it("a deliberate tap on the same button acts at once", () => {
    send("pointerdown", canvas);
    send("click", button);
    send("pointerdown", button);
    expect(send("click", button)).toBe(true);
  });

  it("the keyboard acts at once", () => {
    send("pointerdown", canvas);
    expect(send("click", button, 0)).toBe(true);
  });

  it("a click on the map itself and a press begun elsewhere are left alone", () => {
    send("pointerdown", canvas);
    expect(send("click", canvas)).toBe(true);
    send("pointerdown", button);
    expect(send("click", button)).toBe(true);
  });

  it("is left alone again once the guard is taken off", () => {
    stop();
    send("pointerdown", canvas);
    expect(send("click", button)).toBe(true);
  });
});

describe("the presses that follow one that has closed a window", () => {
  /** A press at time `at`, with the events the browser makes of it; which of them came through. */
  function press(at: number, count = 1): string[] {
    const through: string[] = [];
    for (const type of ["pointerdown", "pointerup", "click"]) {
      const e = new Event(type, { cancelable: true });
      Object.defineProperties(e, { target: { value: canvas }, timeStamp: { value: at }, detail: { value: count } });
      const heard = () => through.push(type);
      window_.addEventListener(type, heard);
      window_.dispatchEvent(e);
      window_.removeEventListener(type, heard);
    }
    return through;
  }
  const WHOLE = ["pointerdown", "pointerup", "click"];

  it("the second and the third press of an impatient click act on nothing, a later one does", () => {
    swallowPresses(window_, 1000);
    expect(press(1080, 2)).toEqual([]);
    expect(press(1420, 3)).toEqual([]);
    expect(press(1900)).toEqual(WHOLE);
    expect(press(1950, 2)).toEqual(WHOLE);
  });

  it("the first press after the burst takes the guard off for good", () => {
    swallowPresses(window_, 1000);
    expect(press(1080, 2)).toEqual([]);
    expect(press(1900)).toEqual(WHOLE);
    // The time of the burst again: a guard still listening would take this press.
    expect(press(1200)).toEqual(WHOLE);
  });

  it("a press that comes later is an ordinary one, and so is the keyboard", () => {
    swallowPresses(window_, 1000);
    expect(send("click", button, 0)).toBe(true);
    expect(press(1500)).toEqual(WHOLE);
  });
});

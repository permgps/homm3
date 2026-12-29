// What the new-game screen starts the game with. The screen is called by itself, its state kept from one call to the
// next, and pressed through the handlers of its elements.
import * as React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sessionController } from "../../app/session/sessionController";
import { t } from "../../i18n";
import { DensityScale, NewGameScreen } from "./NewGameScreen";

vi.mock("../../app/audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));

/** The slot React's hooks are asked through; a test that calls a component by itself fills it. */
const hooks = (React as unknown as { __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE: { H: unknown } }).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;

type Element = React.ReactElement<Record<string, unknown> & { children?: React.ReactNode }>;

function all(node: React.ReactNode): Element[] {
  if (Array.isArray(node)) return node.flatMap(all);
  if (!React.isValidElement(node)) return [];
  const element = node as Element;
  return [element, ...all(element.props.children)];
}

function screen() {
  const cells: unknown[] = [];
  return () => {
    let at = 0;
    const before = hooks.H;
    hooks.H = {
      useState: (first: unknown) => {
        const i = at++;
        if (!(i in cells)) cells[i] = typeof first === "function" ? (first as () => unknown)() : first;
        return [cells[i], (next: unknown) => (cells[i] = typeof next === "function" ? (next as (old: unknown) => unknown)(cells[i]) : next)];
      },
    };
    try {
      return all(NewGameScreen());
    } finally {
      hooks.H = before;
    }
  };
}

describe("the new-game screen starts the game with the heroes chosen on it", () => {
  afterEach(() => vi.restoreAllMocks());

  const HUMAN = "orderChaplainCrane";
  const COMPUTER = "forestSeerMoss";
  const rows = (tree: Element[]) => tree.filter((e) => "onPickHero" in e.props);
  const choose = (tree: Element[], seat: number, patch: object) => (rows(tree)[seat].props.onChange as (p: object) => void)(patch);
  const start = (tree: Element[]) => (tree.find((e) => e.type === "button" && e.props.children === t.setup.start)!.props.onClick as () => void)();

  it("an ordinary game", () => {
    const started = vi.spyOn(sessionController, "startNewGame").mockImplementation(() => {});
    const draw = screen();
    choose(draw(), 0, { hero: HUMAN });
    choose(draw(), 1, { faction: "forest", hero: COMPUTER });
    start(draw());
    expect(started.mock.calls[0][0].players.slice(0, 2).map((p) => p.heroDefId)).toEqual([HUMAN, COMPUTER]);
  });

  it("the density chosen on the scale, the default until then", () => {
    const started = vi.spyOn(sessionController, "startNewGame").mockImplementation(() => {});
    const draw = screen();
    const scale = (tree: Element[]) => tree.find((e) => e.type === DensityScale);
    start(draw());
    (scale(draw())!.props.onChange as (v: string) => void)("veryOften");
    start(draw());
    expect(started.mock.calls.map(([setup]) => setup.density)).toEqual(["normal", "veryOften"]);
    // A game of regions has no such map.
    (draw().find((e) => e.props.label === t.lands.mode)!.props.onChange as (v: string) => void)("lands");
    expect(scale(draw())).toBeUndefined();
  });

  it("a game of regions, which also keeps who was chosen", () => {
    const started = vi.spyOn(sessionController, "startLandsGame").mockImplementation(() => {});
    const draw = screen();
    (draw().find((e) => e.props.label === t.lands.mode)!.props.onChange as (v: string) => void)("lands");
    choose(draw(), 0, { hero: HUMAN });
    choose(draw(), 1, { faction: "forest", hero: COMPUTER });
    start(draw());
    const [setup, starters] = started.mock.calls[0];
    expect(setup.players.map((p) => p.heroDefId)).toEqual([HUMAN, COMPUTER]);
    expect(starters).toEqual([HUMAN, COMPUTER]);
  });
});

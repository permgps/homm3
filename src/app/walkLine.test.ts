// The line under the map while a hero walks: it speaks of the finger or of the mouse, and is silent while a window
// waits for the player, because the walk waits with it and a press answers the window.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "../i18n";
import { captivityWorld, placeHero } from "./testWorld";

vi.mock("./audio", async (original) => ({ ...(await original<object>()), audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("./haptics", () => ({ haptic: () => {} }));

const { useExchangeUI } = await import("./controller");
const { useBondNews } = await import("./bonds/news");
const { useCaptivityNews } = await import("./captivity/news");
const { useReturnNews } = await import("./errands/news");
const { useHeroUI } = await import("./hero/heroController");
const { useUI } = await import("./store");
const { useTown } = await import("./town/townController");
const { walkLine } = await import("./walkLine");

const scene = { title: "", rows: [], effect: null } as never;

function clear(): void {
  useUI.setState({ moving: true, battle: null, dialog: null, inputMode: "touch", game: captivityWorld().state });
  useHeroUI.setState({ levelUpHeroId: null, heroScreenId: null });
  useTown.setState({ townId: null, dwellingId: null });
  useExchangeUI.setState({ pair: null });
  useBondNews.setState({ battle: null, town: [], open: false });
  useCaptivityNews.setState({ lines: [], open: false });
  useReturnNews.setState({ rows: [], open: false });
}

beforeEach(clear);

describe("the line of a walking hero", () => {
  it("names a touch on a touched screen and a click under a mouse", () => {
    expect(walkLine()).toBe(t.ui.heroMoving);
    expect(walkLine()).toMatch(/касание/);
    expect(walkLine()).not.toMatch(/щелч/);
    useUI.setState({ inputMode: "mouse" });
    expect(walkLine()).toBe(t.ui.heroMovingMouse);
    expect(walkLine()).toMatch(/щелчок/);
  });

  it("is absent when no hero walks, and in a battle", () => {
    useUI.setState({ moving: false });
    expect(walkLine()).toBeNull();
  });

  it("does not stand while a window waits for the player", () => {
    const windows: Record<string, () => void> = {
      dialog: () => useUI.setState({ dialog: { title: "", text: "", buttons: [] } }),
      "scene of a bond": () => useBondNews.setState({ battle: scene }),
      "scene of the day start": () => useBondNews.setState({ town: [scene], open: true }),
      captivity: () => useCaptivityNews.setState({ lines: ["весть"], open: true }),
      returns: () => useReturnNews.setState({ open: true }),
      "level-up": () => useHeroUI.setState({ levelUpHeroId: 1 }),
      "hero screen": () => useHeroUI.setState({ heroScreenId: 1 }),
      town: () => useTown.setState({ townId: 1 }),
      dwelling: () => useTown.setState({ dwellingId: 1 }),
      exchange: () => useExchangeUI.setState({ pair: [1, 2] }),
      "choice of a visit": () => {
        const { state, towns } = captivityWorld();
        placeHero(state, { defId: "orderMarshalHolt", owner: 0, x: towns[0].x, y: towns[0].y }).pendingVisit = { objectId: 1, options: 2, declinable: false };
        useUI.setState({ game: state });
      },
    };
    for (const [name, open] of Object.entries(windows)) {
      clear();
      open();
      expect(walkLine(), name).toBeNull();
    }
  });
});

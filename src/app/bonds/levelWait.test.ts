// A level-up or a title of any hero of the human waits while a scene of bonded heroes stands unread, and is offered
// once when the scene is closed. Real commands, presenters and controller; only the sounds are left out.
import { describe, expect, it, vi } from "vitest";
import { LEVEL_EXP, createWorld, rankTitlesOf } from "../../game";
import { answerLevels, captivityWorld, placeHero } from "../testWorld";

vi.mock("../audio", () => ({ audio: new Proxy({}, { get: () => () => {} }), playTownMusic: () => {} }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

const { GameController } = await import("../controller");
const { useUI } = await import("../store");
const { useHeroUI } = await import("../hero/heroController");
const { useReturnNews } = await import("../errands/news");
const { shownScene } = await import("./news");

describe("a level-up of a hero who is in no scene", () => {
  it("waits for the scene to be read and is offered once", async () => {
    const { state, towns } = captivityWorld();
    // Two bonded heroes meet in the human's town at the next day start; a third one comes back with a level.
    placeHero(state, { defId: "orderMarshalCole", owner: 0, x: towns[0].x, y: towns[0].y });
    const pupil = placeHero(state, { defId: "orderMarshalBrand", owner: 0, x: towns[0].x + 1, y: towns[0].y, level: 6 });
    pupil.ranks = [rankTitlesOf(pupil.classId, 5)[0]];
    towns[0].visitingHeroId = state.heroes[0].id;
    towns[0].garrisonHeroId = pupil.id;
    Object.assign(pupil, { x: towns[0].x, y: towns[0].y });
    const third = placeHero(state, { defId: "orderChaplainReed", owner: 0, x: 0, y: 0, level: 6 });
    third.ranks = [rankTitlesOf(third.classId, 5)[0]];
    third.skills = [{ id: "logistics", level: 1 }];
    third.exp = LEVEL_EXP[7] - 100;
    state.heroes.pop();
    // It returns to a second town of the human; the player that town was taken from plays on with a hero.
    towns[2].owner = 0;
    placeHero(state, { defId: "forestSeerWren", owner: 2, x: 20, y: 20 });
    state.absences.push({ hero: third, owner: 0, errand: "escortCaravan", step: null, townId: towns[2].id, returnDay: state.day + 1 });
    useUI.setState({ screen: "game", dialog: null });
    const controller = new GameController();
    controller.setWorld(createWorld(state));
    await controller.run({ type: "endTurn" });
    await vi.waitFor(() => expect([controller.state.currentPlayer, controller.aiBusy, controller.driverBusy]).toEqual([0, false, false]), { timeout: 20_000 });
    expect(useReturnNews.getState().open).toBe(true);

    controller.closeReturns();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(shownScene()).not.toBeNull();
    expect(useHeroUI.getState().levelUpHeroId).toBeNull();

    // The pupil's own level, from the meeting, waits too.
    while (shownScene()) controller.readBondScene();
    const offered: number[] = [];
    for (let i = 0; i < 4; i++) {
      await new Promise((resolve) => setTimeout(resolve, 50));
      const id = useHeroUI.getState().levelUpHeroId;
      if (id === null) break;
      offered.push(id);
      await answerLevels(controller, id);
    }
    expect(offered.filter((id) => id === third.id)).toEqual([third.id]);
    expect(new Set(offered).size).toBe(offered.length);
  }, 30_000);
});

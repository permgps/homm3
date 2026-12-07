// The magic controller casts for the human's side of the battle, which is not
// always side 0: a human hero who is attacked (or defends a town) stands on
// side 1, and its spells must aim from side 1 with that side's hero.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createBattle, generateGame, type GameState, type Hex } from "../../game";

vi.mock("../feedback", () => ({ toast: () => {}, setStatus: () => {} }));
vi.mock("../audio", () => ({ audio: { play: () => {} } }));
vi.mock("../haptics", () => ({ haptic: () => {} }));

import { MagicController, useMagicUI, type MagicControllerHost, type SpellAction } from "./magicController";

/** An AI hero (side 0) attacks the human's hero (side 1); the human hero knows the ally spell `bless`. */
function humanDefends(): { state: GameState; humanHeroId: number } {
  const state = generateGame({ seed: 7, size: "S", players: [{ color: "blue", faction: "order", isHuman: true, heroDefId: "orderMarshalVane" }, { color: "red", faction: "forest", isHuman: false }], difficulty: 1 });
  const human = state.players[0];
  state.players.push({ ...human, id: 1, color: "red", isHuman: false, explored: [...human.explored], revealed: [] });
  const humanHero = state.heroes[0];
  humanHero.artifacts.equipped.spellbook = "spellbook";
  humanHero.spells = ["bless"];
  humanHero.mana = 50;
  const aiHero = structuredClone(humanHero);
  aiHero.id = 99;
  aiHero.owner = 1;
  aiHero.spells = [];
  state.heroes.push(aiHero);
  const battle = createBattle(state, { attacker: { heroId: aiHero.id }, defender: { kind: "hero", heroId: humanHero.id } });
  // The human's turn: one of side 1's stacks acts.
  battle.phase = "fight";
  battle.activeId = battle.units.find((u) => u.side === 1)!.id;
  state.battle = battle;
  return { state, humanHeroId: humanHero.id };
}

function hostFor(state: GameState) {
  const sent: SpellAction[] = [];
  const shown: { valid: Hex[] }[] = [];
  const host: MagicControllerHost = {
    state,
    runResult: () => Promise.resolve({ ok: true, events: [] }),
    battleCommand: (action) => {
      sent.push(action);
      return true;
    },
    battlePlayerTurn: true,
    showBattleSpell: (p) => {
      if (p) shown.push({ valid: p.valid });
    },
    showMapSpell: () => {},
    centerOnTile: () => {},
    closeHeroScreen: () => {},
  };
  return { host, sent, shown };
}

describe("controller.magic when the human is side 1", () => {
  beforeEach(() => useMagicUI.setState({ book: null, targeting: null, townList: null, info: null }));

  it("a hero cast aims from side 1 with side 1's hero", async () => {
    const { state, humanHeroId } = humanDefends();
    const battle = state.battle!;
    const { host, sent, shown } = hostFor(state);
    const magic = new MagicController(host);
    magic.openBook(humanHeroId, "battle");
    magic.selectSpell("bless");
    await magic.castSelected();
    // bless (basic) targets one ally: the valid hexes are side 1's stacks, none of side 0's.
    const valid = shown[0]?.valid ?? [];
    const sideAt = (h: Hex) => battle.units.find((u) => u.count > 0 && u.x === h.x && u.y === h.y)?.side;
    expect(valid.length, "side-1 allies are the targets").toBeGreaterThan(0);
    expect(valid.map(sideAt), "side-1 allies are the targets").toEqual(valid.map(() => 1));
    // Two taps on an own stack cast it.
    magic.onBattleHexTap(valid[0]);
    magic.onBattleHexTap(valid[0]);
    expect(sent).toEqual([{ type: "cast", spell: "bless", target: valid[0] }]);
  });

  it("a creature book belongs to side 1's hero", () => {
    const { state, humanHeroId } = humanDefends();
    const { host } = hostFor(state);
    const magic = new MagicController(host);
    magic.openCreatureBook(state.battle!.activeId);
    expect(useMagicUI.getState().book?.heroId, "creature book hero is side 1's").toBe(humanHeroId);
  });
});

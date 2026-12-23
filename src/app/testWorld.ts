// A small world for the tests of the shell's view models, built through the core's public API (the core's own
// fixtures are for its tests only): three players with a tavern town each and no hero on the map. Test-only.
import { HEROES, createHero, generateGame, hasLevelChoice, pendingRank, type Captive, type GameState, type Hero, type PlayerColor, type TownObject } from "../game";

/** Heroes of the order and of the forest, in the order of HEROES. */
export const ORDER_HEROES = Object.keys(HEROES).filter((id) => HEROES[id].faction === "order");
export const FOREST_HEROES = Object.keys(HEROES).filter((id) => HEROES[id].faction === "forest");

/** Player 0 is the human; every player has 50 000 gold, empty tavern places and one town with a tavern, ids ascending. */
export function captivityWorld(): { state: GameState; towns: [TownObject, TownObject, TownObject] } {
  const computers = (["red", "green"] as PlayerColor[]).map((color) => ({ color, faction: "forest" as const, isHuman: false }));
  const state = generateGame({ seed: 7, size: "S", players: [{ color: "blue", faction: "order", isHuman: true }, ...computers], difficulty: 1 });
  const towns = state.objects.filter((o): o is TownObject => o.kind === "town" && o.owner !== null).sort((a, b) => a.id - b.id) as [TownObject, TownObject, TownObject];
  towns.forEach((town, owner) => {
    Object.assign(town, { owner, faction: state.players[owner].faction, built: ["villageHall", "tavern"], garrison: [], garrisonHeroId: null, visitingHeroId: null });
  });
  for (const p of state.players) Object.assign(p, { resources: { ...p.resources, gold: 50_000 }, tavern: [null, null], tavernMarks: [null, null] });
  state.heroes = [];
  state.captives = [];
  state.heroPool = Object.keys(HEROES).map((defId) => ({ defId }));
  return { state, towns };
}

/** A hero of player `owner` on the map: the definition leaves the pool. */
export function placeHero(state: GameState, opts: { defId: string; owner: number; x: number; y: number; level?: number; army?: Hero["army"] }): Hero {
  const hero = createHero({ id: state.nextId++, defId: opts.defId, owner: opts.owner, at: { x: opts.x, y: opts.y }, army: opts.army ?? [{ creature: "militia", count: 10 }] });
  hero.level = opts.level ?? 1;
  state.heroPool = state.heroPool.filter((e) => e.defId !== opts.defId);
  state.heroes.push(hero);
  return hero;
}

/** A hero of player `owner` held by the owner of `town` since today. */
export function holdHero(state: GameState, opts: { defId: string; owner: number; town: TownObject; level?: number }): Captive {
  const hero = placeHero(state, { defId: opts.defId, owner: opts.owner, x: 0, y: 0, level: opts.level, army: [] });
  state.heroes.pop();
  const day = state.day;
  const captive: Captive = { hero, holder: opts.town.owner!, townId: opts.town.id, capturedDay: day, serviceDay: day + 14, escapeDay: day + 28, ransomAllowed: true, capturedBy: null };
  state.captives.push(captive);
  return captive;
}

/**
 * Answers the level-up dialog open for the hero, the first choice of each step, and tells the steps in order
 * ("skill 5", "title 5"). Refused choices end it: the dialog would ask the same again.
 */
export async function answerLevels(controller: { state: GameState; hero: { choose(choice: 0 | null): Promise<void>; chooseRank(rank: string): Promise<void> } }, heroId: number): Promise<string[]> {
  const steps: string[] = [];
  for (;;) {
    const hero = controller.state.heroes.find((h) => h.id === heroId);
    if (!hero || !hasLevelChoice(hero)) return steps;
    const rank = pendingRank(hero);
    const step = rank ? `title ${rank.level}` : `skill ${hero.levelUps[0].level}`;
    if (steps[steps.length - 1] === step) throw new Error(`the choice "${step}" was refused`);
    steps.push(step);
    await (rank ? controller.hero.chooseRank(rank.titles[0]) : controller.hero.choose(hero.levelUps[0].skills.length > 0 ? 0 : null));
  }
}

// Games of regions for tests: a fixed graph whose cells are named by column and row. Test-only.
import { newStack, type GameState, type Hero, type TownObject } from "../core";
import { HEROES } from "../content";
import { createHero } from "../hero";
import { newLandsGame, type LandsSetup } from "../lands";

/** The choices of a game of the human (order, seat 0) against the computer (forest, seat 1). */
export function landsSetup(extra: Partial<LandsSetup> = {}): LandsSetup {
  return {
    players: [
      { color: "blue", faction: "order", isHuman: true },
      { color: "red", faction: "forest", isHuman: false },
    ],
    difficulty: 1,
    goal: "lastRuler",
    seed: 1,
    cheats: false,
    ...extra,
  };
}

/** The town of the cell. */
export function regionTown(state: GameState, column: number, row: number): TownObject {
  const region = state.lands!.regions.find((r) => r.cell.column === column && r.cell.row === row)!;
  return state.objects.find((o): o is TownObject => o.kind === "town" && o.id === region.townId)!;
}

/**
 * A game of regions made even for tests: every border is open, seat 0 has the two upper cells of the left column and
 * seat 1 the two lower ones of the right column, whatever the seed says.
 */
export function openLands(extra: Partial<LandsSetup> = {}): GameState {
  const state = newLandsGame(landsSetup(extra));
  const { regions } = state.lands!;
  for (const r of regions) {
    r.neighbours = regions.filter((n) => Math.abs(n.cell.column - r.cell.column) + Math.abs(n.cell.row - r.cell.row) === 1).map((n) => n.townId);
  }
  if (regionTown(state, 0, 0).owner === 0) return state;
  // The seed put seat 0 on the right: the towns of the two sides change owners and heroes.
  for (const [left, right] of [[regionTown(state, 0, 0), regionTown(state, 3, 2)], [regionTown(state, 0, 1), regionTown(state, 3, 1)]]) {
    [left.owner, right.owner] = [right.owner, left.owner];
    [left.faction, right.faction] = [right.faction, left.faction];
    [left.visitingHeroId, right.visitingHeroId] = [right.visitingHeroId, left.visitingHeroId];
    for (const town of [left, right]) {
      const hero = state.heroes.find((h) => h.id === town.visitingHeroId);
      if (hero) Object.assign(hero, { x: town.x, y: town.y });
    }
  }
  return state;
}

/** A further hero of the player in the region, at its gates or leading its garrison (its army then takes the garrison's place). The definition leaves the pool. */
export function addRegionHero(state: GameState, town: TownObject, place: "visiting" | "garrison", opts: { defId?: string; army?: Hero["army"] } = {}): Hero {
  const free = state.heroPool.filter((e) => !state.players.some((p) => p.tavern.includes(e.defId))).map((e) => e.defId);
  const defId = opts.defId ?? free.find((id) => HEROES[id].faction === state.players[town.owner!].faction) ?? free[0];
  const hero = createHero({ id: state.nextId++, defId, owner: town.owner!, at: { x: town.x, y: town.y }, army: opts.army ?? [newStack("militia", 5)] });
  hero.mp = hero.maxMp = 1500;
  state.heroPool = state.heroPool.filter((e) => e.defId !== defId);
  state.heroes.push(hero);
  if (place === "visiting") town.visitingHeroId = hero.id;
  else {
    town.garrisonHeroId = hero.id;
    town.garrison = [];
  }
  return hero;
}

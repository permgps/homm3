// Where the map looks when the game, and not the player, decides it: after a load or a new game, at the start of the
// human's turn, and for the buttons that show a hero when no hero of the player is on the map. The player's only hero
// may be away on an errand or held by another player, and even the last town may be gone while the game goes on.
import { hasCapitol, isExplored, type GameState, type Point, type TownObject } from "../game";

/** The explored tile nearest to the middle of all the player has explored; null when nothing is. */
function middleOfExplored(state: GameState, playerId: number): Point | null {
  const { map } = state;
  const player = state.players[playerId];
  const seen: Point[] = [];
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) if (isExplored(map, player, x, y)) seen.push({ x, y });
  if (seen.length === 0) return null;
  const middle = { x: seen.reduce((sum, p) => sum + p.x, 0) / seen.length, y: seen.reduce((sum, p) => sum + p.y, 0) / seen.length };
  const off = (p: Point) => (p.x - middle.x) ** 2 + (p.y - middle.y) ** 2;
  return seen.reduce((best, p) => (off(p) < off(best) ? p : best));
}

/**
 * The tile the map is centred on for the player: the selected hero, else the first of its heroes on the map; without
 * one its capital (the town with a capitol), else its first town; without either the middle of the land it has
 * explored, which is never a black tile. Null only when the player has explored nothing.
 */
export function mapFocus(state: GameState, playerId: number, selectedHeroId: number | null = null): Point | null {
  const heroes = state.heroes.filter((h) => h.owner === playerId);
  const hero = heroes.find((h) => h.id === selectedHeroId) ?? heroes[0];
  if (hero) return { x: hero.x, y: hero.y };
  const towns = state.objects.filter((o): o is TownObject => o.kind === "town" && o.owner === playerId);
  const town = towns.find(hasCapitol) ?? towns[0];
  return town ? { x: town.x, y: town.y } : middleOfExplored(state, playerId);
}

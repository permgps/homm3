// Player-facing names and descriptions of what is on the map (hover status,
// right-click info). Reads the world, never changes it.
import {
  findPath,
  getHero,
  getObject,
  isExplored,
  planTurns,
  threatLevel,
  tileAt,
  tileIndex,
  type MapObject,
  type Point,
  type World,
} from "../game";
import { creatureName, stackSizeWord, t } from "../i18n";
import { isTree } from "../render/sprites";

export function objectAt(world: World, i: number): MapObject | undefined {
  const id = world.occ.objectAt[i];
  return id === -1 ? undefined : getObject(world.state, id);
}

/** True for the blocked (non-entrance) tiles of a town: clicking them opens the town. */
export function isTownBody(obj: MapObject | undefined, tile: Point): boolean {
  return obj?.kind === "town" && !(obj.x === tile.x && obj.y === tile.y);
}

export function objectName(world: World, obj: MapObject): string {
  switch (obj.kind) {
    case "town":
      return obj.name;
    case "mine":
      return t.mines[obj.resource];
    case "pile":
      return t.resources[obj.resource];
    case "chest":
      return t.objects.chest;
    case "campfire":
      return t.objects.campfire;
    case "monster":
      return creatureName(obj.creature);
    case "obstacle":
      return t.relief[obj.sprites[0]] ?? (obj.sprites.some(isTree) ? t.objects.forest : t.objects.rocks);
    case "decor":
      return t.terrain[tileAt(world.state.map, obj.x, obj.y).terrain];
  }
}

export function ownerName(world: World, owner: number | null): string {
  return owner === null ? t.map.neutralOwner : t.playerColors[world.state.players[owner].color];
}

/**
 * Status line for a tile; with `routeFrom`, also how many days the selected
 * hero needs to get there; with `threatFor` (the info card only), a line with
 * the threat a wandering stack poses to that hero of the current player.
 */
export function describeTile(world: World, x: number, y: number, routeFrom?: number | null, threatFor?: number | null): string {
  const { state, occ } = world;
  const player = state.players[state.currentPlayer];
  if (!isExplored(state.map, player, x, y)) return t.map.unexplored;
  const i = tileIndex(state.map, x, y);
  const tile = tileAt(state.map, x, y);
  const parts: string[] = [];
  const heroId = occ.heroAt[i];
  const obj = objectAt(world, i);
  if (heroId !== -1) {
    const h = getHero(state, heroId);
    parts.push(t.map.heroLevelShort(h.name, h.level));
  } else if (obj) {
    let name = objectName(world, obj);
    if (obj.kind === "mine" || obj.kind === "town") name += ` (${ownerName(world, obj.owner)})`;
    if (obj.kind === "monster") name += ` — ${stackSizeWord(obj.count).toLowerCase()}`;
    parts.push(name);
  } else {
    parts.push(t.terrain[tile.terrain] + (tile.road ? `, ${t.map.road}` : ""));
  }
  if (occ.guard[i] !== -1 && heroId === -1) parts.push(t.map.guarded);

  const hero = routeFrom == null ? undefined : state.heroes.find((h) => h.id === routeFrom);
  if (hero && heroId === -1 && !isTownBody(obj, { x, y })) {
    const path = findPath(state.map, occ, hero, { x, y });
    if (path) {
      const plan = planTurns(state.map, hero, path);
      const days = plan[plan.length - 1].turn;
      parts.push(days === 0 ? t.map.reachToday : t.map.daysOnRoute(days + 1));
    }
  }
  const text = parts.join(" · ");
  const leader = threatFor == null ? undefined : state.heroes.find((h) => h.id === threatFor && h.owner === state.currentPlayer);
  if (leader && heroId === -1 && obj?.kind === "monster") return `${text}\n${t.info.threat[threatLevel(state, leader.id, obj.id)]}`;
  return text;
}

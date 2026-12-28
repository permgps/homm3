// What a player sees of the map: the one place that decides it. Armies of
// heroes and wandering stacks (exact or only as a size word), and the map
// objects shown — on explored tiles, plus the kinds an adventure reveal shows
// beyond the fog. Pure queries; the shell, the minimap and the AI read through
// them. docs/mechanics/adventure-spells.md#what-we-adopt
import { type GameState, type MapObject, type MapObjectKind, type Point, type RevealKind } from "../core";
import { CREATURES, freshStack } from "../content";
import { heroBonuses, total } from "../bonus";
import { footprint, isExplored } from "../world";

/**
 * An army as a viewer sees it, one entry per stack. When `exact` is false the
 * `count` is the real count only so that the shell can name the size with
 * `stackSizeWord`; it is never displayed as a number. A disguised army may show
 * other creatures and a count of 0 (exact: the viewer sees that number).
 */
export type ArmyView = { creature: string; count: number; exp?: number; path?: string[]; exact: boolean }[];

/** The object kinds each reveal kind shows beyond the fog (the artifacts reveal shows the lying artifacts, docs/mechanics/adventure-spells.md; heroes and terrain are no objects). */
const REVEALED_OBJECTS: Record<RevealKind, readonly MapObjectKind[]> = {
  stackCounts: [],
  artifacts: ["artifact"],
  heroes: [],
  towns: ["town"],
  resources: ["pile"],
  mines: ["mine"],
  terrain: [],
};

/** The strongest creature among `ids`: the highest aiValue, the first in order on a tie (our value). */
function strongest(ids: string[]): string | null {
  let best: string | null = null;
  for (const id of ids) {
    const def = CREATURES[id];
    if (def && (best === null || def.aiValue > CREATURES[best].aiValue)) best = id;
  }
  return best;
}

/** Whether a stack-size reveal of the viewer (visions) covers the tile: its hero's current tile within its radius (column and row distance). */
function countsRevealed(state: GameState, viewerPlayerId: number, at: Point): boolean {
  const player = state.players[viewerPlayerId];
  if (!player) return false;
  return player.revealed.some((r) => {
    if (r.kind !== "stackCounts" || r.until < state.day || r.heroId === undefined) return false;
    const hero = state.heroes.find((h) => h.id === r.heroId);
    return !!hero && Math.max(Math.abs(hero.x - at.x), Math.abs(hero.y - at.y)) <= (r.radius ?? 0);
  });
}

/**
 * A hero's or a wandering stack's army as `viewerPlayerId` sees it. An own
 * hero: exact. An enemy hero: exact, unless it is disguised — degree 1: every
 * stack shown as the army's strongest creature with its true size; degree 2:
 * the same with sizes 0; degree 3: every stack as the strongest creature of its
 * owner's faction, sizes 0 (the disguise view wins over visions); a disguised army shows no experience of its own, only the least of the creature it seems to be. A wandering
 * stack: exact while a visions reveal of the viewer covers it, else not exact.
 * An unknown hero or stack: []. Pure. docs/mechanics/adventure-spells.md#what-we-adopt
 */
export function visibleArmy(state: GameState, viewerPlayerId: number, ref: { kind: "hero"; heroId: number } | { kind: "monster"; monsterId: number }): ArmyView {
  if (ref.kind === "monster") {
    const obj = state.objects.find((o) => o.id === ref.monsterId);
    if (obj?.kind !== "monster") return [];
    return [{ ...freshStack(obj.creature, obj.count, obj.path), exact: countsRevealed(state, viewerPlayerId, obj) }];
  }
  const hero = state.heroes.find((h) => h.id === ref.heroId);
  if (!hero) return [];
  const exact = hero.army.map((s) => ({ ...s, exact: true }));
  if (hero.owner === viewerPlayerId) return exact;
  const degree = total(heroBonuses(state, hero.id), "disguised");
  if (degree <= 0) return exact;
  const faction = state.players[hero.owner]?.faction;
  const shown =
    degree >= 3
      ? strongest(Object.keys(CREATURES).filter((id) => CREATURES[id].faction === faction))
      : strongest(hero.army.map((s) => s.creature));
  if (shown === null) return exact;
  return hero.army.map((s) => ({ ...freshStack(shown, degree >= 2 ? 0 : s.count), exact: true }));
}

/** Whether any tile of the object is explored by the player. */
function onExplored(state: GameState, viewerPlayerId: number, obj: MapObject): boolean {
  const player = state.players[viewerPlayerId];
  if (!player) return false;
  const fp = footprint(obj);
  const tiles: Point[] = [...fp.blocked, ...(fp.visit ? [fp.visit] : []), { x: obj.x, y: obj.y }];
  return tiles.some((t) => isExplored(state.map, player, t.x, t.y));
}

/**
 * Ids of the map objects `viewerPlayerId` sees, in object order: those with a
 * tile the player explored, plus — while a view air or view earth reveal of
 * that player lasts — every object of the revealed kinds beyond the fog
 * (towns; resource piles; mines). Pure. docs/mechanics/adventure-spells.md#content-tables
 */
export function visibleObjects(state: GameState, viewerPlayerId: number): number[] {
  const player = state.players[viewerPlayerId];
  if (!player) return [];
  const kinds = new Set<MapObjectKind>(player.revealed.filter((r) => r.until >= state.day).flatMap((r) => REVEALED_OBJECTS[r.kind]));
  return state.objects.filter((o) => kinds.has(o.kind) || onExplored(state, viewerPlayerId, o)).map((o) => o.id);
}


import { inBounds, type GameMap, type Player } from "../core";

/**
 * Marks tiles within a circle as explored. Returns true if anything changed.
 */
export function reveal(map: GameMap, player: Player, cx: number, cy: number, radius: number): boolean {
  let changed = false;
  const r2 = radius * radius + radius; // slightly rounder circle than r²
  for (let y = cy - radius; y <= cy + radius; y++) {
    for (let x = cx - radius; x <= cx + radius; x++) {
      if (!inBounds(map, x, y)) continue;
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy > r2) continue;
      const i = y * map.width + x;
      if (!player.explored[i]) {
        player.explored[i] = 1;
        changed = true;
      }
    }
  }
  return changed;
}

export function isExplored(map: GameMap, player: Player, x: number, y: number): boolean {
  return inBounds(map, x, y) && player.explored[y * map.width + x] === 1;
}

/** Explores the whole map for one player. Returns true if anything changed. */
export function revealAll(player: Player): boolean {
  const changed = player.explored.some((v) => v !== 1);
  player.explored.fill(1);
  return changed;
}

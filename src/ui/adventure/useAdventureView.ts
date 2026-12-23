import { absentHeroes, type AbsentHero } from "../../app/errands/models";
import { useUI } from "../../app/store";
import type { GameState, Hero, TownObject } from "../../game";

export interface AdventureView {
  game: GameState;
  heroes: Hero[];
  /** The heroes away on errands, listed after those on the map. */
  absent: AbsentHero[];
  towns: TownObject[];
  selected: Hero | null;
  moving: boolean;
  /** The selected hero has a route and is standing still. */
  canMove: boolean;
}

/** What the adventure panels show: the current player's heroes and towns and the selection. */
export function useAdventureView(): AdventureView | null {
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  const selectedId = useUI((s) => s.selectedHeroId);
  const moving = useUI((s) => s.moving);
  if (!game) return null;
  const heroes = game.heroes.filter((h) => h.owner === game.currentPlayer);
  const towns = game.objects.filter((o): o is TownObject => o.kind === "town" && o.owner === game.currentPlayer);
  const selected = heroes.find((h) => h.id === selectedId) ?? null;
  return { game, heroes, absent: absentHeroes(game, game.currentPlayer), towns, selected, moving, canMove: !!selected && selected.path.length > 0 && !moving };
}

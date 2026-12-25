// The line under the map while the player's hero walks.
import type { GameState, Hero } from "../game";
import { t } from "../i18n";
import { shownScene } from "./bonds/news";
import { useCaptivityNews } from "./captivity/news";
import { useExchangeUI } from "./controller";
import { useReturnNews } from "./errands/news";
import { useHeroUI } from "./hero/heroController";
import { useUI } from "./store";
import { useTown } from "./town/townController";

/** The first hero of the current human player with a pending visit, or undefined. */
export function pendingHero(game: GameState): Hero | undefined {
  if (!game.players[game.currentPlayer]?.isHuman || game.battle) return undefined;
  return game.heroes.find((h) => h.owner === game.currentPlayer && h.pendingVisit !== null);
}

/** Whether a window that a step of the walk has opened waits for the player: the walk stands until it is answered. */
function windowWaits(): boolean {
  const { dialog, game } = useUI.getState();
  const hero = useHeroUI.getState();
  const town = useTown.getState();
  return (
    dialog !== null ||
    shownScene() !== null ||
    useCaptivityNews.getState().open ||
    useReturnNews.getState().open ||
    hero.levelUpHeroId !== null ||
    hero.heroScreenId !== null ||
    town.townId !== null ||
    town.dwellingId !== null ||
    useExchangeUI.getState().pair !== null ||
    (game !== null && pendingHero(game) !== undefined)
  );
}

/** How to stop the hero, in the words of the finger or of the mouse; null when none walks or a window waits. */
export function walkLine(): string | null {
  const { moving, battle, inputMode } = useUI.getState();
  if (!moving || battle !== null || windowWaits()) return null;
  return inputMode === "touch" ? t.ui.heroMoving : t.ui.heroMovingMouse;
}

// Handing the hero's banner over (docs/mechanics/battle-banner.md): the button «Передать знамя» among the commands while
// the banner may still change hands, and, once it is pressed, the line that asks for a stack with the way out of it.
import { controller } from "../../app/controller";
import { bannerTargets } from "../../app/battle/banner";
import { useBattleUI } from "../../app/battle/battleUI";
import { useUI } from "../../app/store";
import type { BattleState, GameState } from "../../game";
import { t } from "../../i18n";
import { PaintedImage } from "../PaintedImage";
import { bannerPic } from "../pictures";

/** The player may hand the banner over now: it is their turn (or their placing), no automatic battle, and somebody can take it. */
function mayPass(game: GameState, battle: BattleState, auto: boolean): boolean {
  return controller.battlePlayerTurn && !auto && bannerTargets(game, battle).length > 0;
}

export function BannerButton({ game, battle, auto }: { game: GameState; battle: BattleState; auto: boolean }) {
  const passing = useBattleUI((s) => s.passing);
  if (passing || !mayPass(game, battle, auto)) return null;
  return (
    <button className="btn banner-pass" onClick={() => controller.battleCommand("passBanner")}>
      <PaintedImage image={bannerPic} size={28} />
      {t.battle.banner.pass}
    </button>
  );
}

/** While a stack is being chosen: what to do and the button that leaves the banner where it is. */
export function BannerChoice({ className = "" }: { className?: string }) {
  const passing = useBattleUI((s) => s.passing);
  const touch = useUI((s) => s.inputMode === "touch");
  if (!passing) return null;
  return (
    <div className={`banner-choice ${className}`} role="status">
      <PaintedImage image={bannerPic} size={36} />
      <span className="banner-choice-text">{touch ? t.battle.banner.choose : t.battle.banner.chooseMouse}</span>
      <button className="btn banner-cancel" onClick={() => controller.battleCommand("passBanner")}>
        {t.battle.banner.cancel}
      </button>
    </div>
  );
}

// Adventure panel, the classic right-hand column: minimap on top; hero
// list, a column of command buttons and the town list side by side; "next hero"
// and "end turn"; a status window with the selected hero at the bottom.
// Desktop layout only; phones use src/ui/mobile (action bar + drawer) built
// from the same parts in src/ui/adventure.
import { controller } from "../app/controller";
import { t } from "../i18n";
import { CommandButtons } from "./adventure/CommandButtons";
import { InfoWindow } from "./adventure/HeroInfo";
import { HeroList } from "./adventure/HeroList";
import { TownList } from "./adventure/TownList";
import { useAdventureView } from "./adventure/useAdventureView";
import { Icon } from "./Icon";
import { More } from "./More";
import { Minimap } from "./Minimap";

export function SidePanel() {
  const view = useAdventureView();
  if (!view) return null;
  const { game, heroes, absent, towns, selected, moving } = view;

  return (
    <aside className="side-panel adventure">
      <div className="frame minimap-frame">
        <Minimap />
      </div>

      <div className="command-area">
        <HeroList heroes={heroes} absent={absent} selectedId={selected?.id ?? null} variant="panel" />
        <CommandButtons view={view} labels={false} />
        <TownList towns={towns} variant="panel" />
      </div>

      <div className="turn-buttons">
        <button className="btn big" onClick={() => controller.nextHero()} title={t.ui.side.nextHeroTitle}>
          <Icon name="hero" size={18} /> {t.ui.side.nextHero}
        </button>
        <button className="btn big primary" onClick={() => controller.requestEndTurn()} disabled={moving} title={t.ui.side.endTurnTitle}>
          <Icon name="end-turn" size={18} /> {t.ui.side.endTurn}
        </button>
      </div>

      <InfoWindow hero={selected} game={game} />
      <More />
    </aside>
  );
}

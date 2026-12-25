// Slide-over adventure panel for phones: minimap, heroes, towns, commands and
// the selected hero. compact-landscape: slides in from the right; portrait:
// a bottom sheet. Closes on the backdrop, the close button, a swipe on its
// header, and after a hero or town is picked (the map stays visible behind).
import { useRef } from "react";
import { controller } from "../../app/controller";
import { useUI } from "../../app/store";
import { t } from "../../i18n";
import { CommandButtons } from "../adventure/CommandButtons";
import { InfoWindow } from "../adventure/HeroInfo";
import { HeroList } from "../adventure/HeroList";
import { TownList } from "../adventure/TownList";
import { useAdventureView } from "../adventure/useAdventureView";
import { Minimap } from "../Minimap";
import { More } from "../More";

/** Distance (CSS px) a swipe on the header must travel to close the drawer. */
const SWIPE_CLOSE_PX = 48;

export function Drawer() {
  const open = useUI((s) => s.drawerOpen);
  const portrait = useUI((s) => s.layout === "portrait");
  const view = useAdventureView();
  const swipe = useRef<{ x: number; y: number } | null>(null);
  if (!view) return null;
  const close = () => controller.closeDrawer();

  // Swipe towards the edge the drawer came from: right in landscape, down in portrait.
  const onDown = (e: React.PointerEvent) => {
    swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onUp = (e: React.PointerEvent) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const along = portrait ? e.clientY - start.y : e.clientX - start.x;
    const across = portrait ? e.clientX - start.x : e.clientY - start.y;
    if (along > SWIPE_CLOSE_PX && Math.abs(along) > Math.abs(across)) close();
  };

  return (
    <div className={`drawer-root ${open ? "open" : ""}`} aria-hidden={!open}>
      <div className="drawer-backdrop" onClick={close} />
      <aside className="drawer wood" role="dialog" aria-label={t.ui.mobile.panelTitle} inert={!open}>
        <header className="drawer-head" onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => (swipe.current = null)}>
          <span className="drawer-handle" />
          <span className="drawer-title">{t.ui.mobile.panelTitle}</span>
          <button className="btn drawer-close" onClick={close} aria-label={t.common.close}>
            ✕
          </button>
        </header>
        <div className="drawer-body">
          <div className="frame minimap-frame">
            <Minimap />
          </div>
          <HeroList heroes={view.heroes} absent={view.absent} selectedId={view.selected?.id ?? null} variant="drawer" onPick={close} />
          <TownList towns={view.towns} variant="drawer" onPick={close} />
          <CommandButtons view={view} labels />
          <InfoWindow hero={view.selected} game={view.game} />
          <More />
        </div>
      </aside>
    </div>
  );
}

// Touch HUD for phones: big labelled buttons for the most used commands.
// compact-landscape: a vertical rail on the right; portrait: a bar at the bottom.
import { controller } from "../../app/controller";
import { canFullscreen } from "../../app/fullscreen";
import { useUI } from "../../app/store";
import { t } from "../../i18n";
import { useAdventureView } from "../adventure/useAdventureView";
import { Icon } from "../Icon";
import { useFullscreen } from "../useFullscreen";

export function ActionBar() {
  const view = useAdventureView();
  const drawerOpen = useUI((s) => s.drawerOpen);
  const fullscreen = useFullscreen();
  if (!view) return null;
  const m = t.ui.mobile;
  return (
    <nav className="action-bar" aria-label={m.actions}>
      <BarButton icon="map" label={m.panel} title={m.panelTitle} active={drawerOpen} onClick={() => controller.toggleDrawer()} />
      <BarButton icon="move" label={m.move} title={t.ui.side.move} disabled={!view.canMove} onClick={() => void controller.moveSelected()} />
      <BarButton icon="hero" label={m.nextHero} title={t.ui.side.nextHeroTitle} onClick={() => controller.nextHero()} />
      <BarButton
        icon="spellbook"
        label={m.spellbook}
        title={t.ui.side.spellbook}
        disabled={!view.selected || view.moving}
        onClick={() => view.selected && controller.magic.openBook(view.selected.id, "map")}
      />
      <BarButton
        icon="end-turn"
        label={m.endTurn}
        title={t.ui.side.endTurnTitle}
        primary
        disabled={view.moving}
        onClick={() => controller.requestEndTurn()}
      />
      {canFullscreen() ? (
        <BarButton
          icon="fullscreen"
          label={m.fullscreen}
          title={fullscreen ? m.fullscreenOffTitle : m.fullscreenOnTitle}
          active={fullscreen}
          onClick={() => controller.toggleFullscreen()}
        />
      ) : null}
      <BarButton icon="settings" label={m.menu} title={t.ui.side.systemOptions} onClick={() => controller.openSettings("system")} />
    </nav>
  );
}

function BarButton(props: {
  icon: string;
  label: string;
  title: string;
  disabled?: boolean;
  active?: boolean;
  primary?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={`btn bar-btn ${props.active ? "on" : ""} ${props.primary ? "primary" : ""}`}
      aria-label={props.title}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      <Icon name={props.icon} size={22} />
      <span className="bar-label">{props.label}</span>
    </button>
  );
}

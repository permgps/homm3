import { controller } from "../../app/controller";
import { t } from "../../i18n";
import { Icon } from "../Icon";
import type { AdventureView } from "./useAdventureView";

/**
 * Adventure commands. The desktop panel shows the full HoMM-style column of
 * icon buttons (with placeholders for systems still to come); the touch drawer
 * shows only working commands, each with a text label.
 */
export function CommandButtons({ view, labels }: { view: AdventureView; labels: boolean }) {
  const { selected, moving, canMove } = view;
  const sleepTitle = selected?.asleep ? t.ui.side.wake : t.ui.side.sleep;
  const m = t.ui.mobile.cmd;
  if (labels) {
    return (
      <div className="commands labelled">
        <Cmd icon="kingdom" title={t.ui.side.kingdom} label={m.kingdom} onClick={() => controller.openKingdom()} />
        <Cmd
          icon="sleep"
          title={sleepTitle}
          label={selected?.asleep ? m.wake : m.sleep}
          active={!!selected?.asleep}
          disabled={!selected || moving}
          onClick={() => controller.toggleSleep()}
        />
        <Cmd
          icon="spellbook"
          title={t.ui.side.spellbook}
          label={m.spellbook}
          disabled={!selected || moving}
          onClick={() => selected && controller.magic.openBook(selected.id, "map")}
        />
        <Cmd icon="adventure" title={t.ui.side.adventureOptions} label={m.adventureOptions} onClick={() => controller.openSettings("adventure")} />
        <Cmd icon="settings" title={t.ui.side.systemOptions} label={m.systemOptions} onClick={() => controller.openSettings("system")} />
      </div>
    );
  }
  return (
    <div className="commands">
      <Cmd icon="kingdom" title={t.ui.side.kingdom} onClick={() => controller.openKingdom()} />
      <Cmd icon="underground" title={t.ui.side.underground} disabled />
      <Cmd icon="quest" title={t.ui.side.quests} disabled />
      <Cmd icon="sleep" title={sleepTitle} active={!!selected?.asleep} disabled={!selected || moving} onClick={() => controller.toggleSleep()} />
      <Cmd icon="move" title={t.ui.side.move} disabled={!canMove} onClick={() => void controller.moveSelected()} />
      <Cmd icon="spellbook" title={t.ui.side.spellbook} disabled={!selected || moving} onClick={() => selected && controller.magic.openBook(selected.id, "map")} />
      <Cmd icon="adventure" title={t.ui.side.adventureOptions} onClick={() => controller.openSettings("adventure")} />
      <Cmd icon="settings" title={t.ui.side.systemOptions} onClick={() => controller.openSettings("system")} />
    </div>
  );
}

function Cmd(props: { icon: string; title: string; label?: string; disabled?: boolean; active?: boolean; onClick?: () => void }) {
  return (
    <button
      className={`btn cmd ${props.active ? "on" : ""}`}
      title={props.title}
      aria-label={props.title}
      disabled={props.disabled}
      onClick={props.onClick}
    >
      <Icon name={props.icon} size={22} />
      {props.label ? <span className="cmd-label">{props.label}</span> : null}
    </button>
  );
}

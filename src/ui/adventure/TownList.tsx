import { controller } from "../../app/controller";
import { useUI } from "../../app/store";
import type { TownObject } from "../../game";
import { t } from "../../i18n";
import { Icon } from "../Icon";
import { PaintedCover } from "../PaintedImage";
import { townListPic } from "../pictures";
import { ScrollList, SlotRow } from "./ScrollList";

/** The current player's towns: a column with arrows (panel) or a scrolling row (drawer). */
export function TownList({ towns, variant, onPick }: { towns: TownObject[]; variant: "panel" | "drawer"; onPick?: () => void }) {
  const render = (town: TownObject) => <TownSlot key={town.id} town={town} onPick={onPick} />;
  if (variant === "panel") return <ScrollList label={t.ui.side.towns} items={towns} render={render} />;
  return <SlotRow label={t.ui.side.towns} items={towns} render={render} empty={t.ui.kingdom.noTowns} />;
}

function TownSlot({ town, onPick }: { town: TownObject; onPick?: () => void }) {
  const selected = useUI((s) => s.listTap?.kind === "town" && s.listTap.id === town.id);
  // A first tap selects the town and centres the map on it; a second tap on the selected town opens it.
  const pick = () => {
    if (controller.town.tapListTown(town.id)) {
      onPick?.();
      return;
    }
    controller.centerOnTile(town.x, town.y);
    onPick?.();
  };
  const label = t.ui.side.townSlot(town.name, town.builtToday);
  return (
    <button className={`slot town-slot ${selected ? "selected" : ""}`} data-built-today={town.builtToday || undefined} onClick={pick} title={label} aria-label={label} aria-pressed={selected}>
      <PaintedCover image={townListPic(town.faction)} />
      {/* Already built today: nothing more can be built here until tomorrow. */}
      {town.builtToday ? <Icon name="built" size={14} color="#e9c46a" /> : null}
    </button>
  );
}

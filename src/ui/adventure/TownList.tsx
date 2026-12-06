import { controller } from "../../app/controller";
import type { TownObject } from "../../game";
import { t } from "../../i18n";
import { AtlasImage } from "../AtlasImage";
import { ScrollList, SlotRow } from "./ScrollList";

/** The current player's towns: a column with arrows (panel) or a scrolling row (drawer). */
export function TownList({ towns, variant, onPick }: { towns: TownObject[]; variant: "panel" | "drawer"; onPick?: () => void }) {
  const render = (town: TownObject) => <TownSlot key={town.id} town={town} onPick={onPick} />;
  if (variant === "panel") return <ScrollList label={t.ui.side.towns} items={towns} render={render} />;
  return <SlotRow label={t.ui.side.towns} items={towns} render={render} empty={t.ui.kingdom.noTowns} />;
}

function TownSlot({ town, onPick }: { town: TownObject; onPick?: () => void }) {
  // Same choice as the map renderer: the player's own towns use the grey castle.
  const home = town.owner === 0;
  const pick = () => {
    controller.centerOnTile(town.x, town.y);
    onPick?.();
  };
  return (
    <button className="slot town-slot" onClick={pick} title={town.name} aria-label={town.name}>
      <AtlasImage name={home ? "castleGrey" : "castleRed"} size={38} />
    </button>
  );
}

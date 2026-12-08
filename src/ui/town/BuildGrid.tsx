// The construction grid: one cell per building to show, each with its
// picture, name and state (an icon and a word, never colour alone). A tap on a
// cell opens the building's card.
import { controller } from "../../app/controller";
import { canBuild, type GameState, type TownObject } from "../../game";
import { t } from "../../i18n";
import { BUILDING_ICONS } from "../../render/sprites";
import { PaintedImage } from "../PaintedImage";
import { useLongPress } from "../hero/useLongPress";
import { cellState, CELL_ICONS, gridBuildings } from "./gridState";
import { TownModal } from "./shared";

function Cell({ game, town, id }: { game: GameState; town: TownObject; id: string }) {
  const state = cellState(canBuild(game, town.id, id));
  const open = () => controller.town.openDialog("building", { building: id, fromGrid: true });
  const press = useLongPress(open, open);
  const name = t.buildings[town.faction]?.[id]?.name ?? id;
  return (
    <button type="button" className={`slot ts-cell ts-cell-${state}`} data-building={id} data-state={state} aria-label={`${name}: ${t.town.grid.states[state]}`} {...press}>
      {BUILDING_ICONS[town.faction]?.[id] ? <PaintedImage image={BUILDING_ICONS[town.faction][id]} size={40} /> : null}
      <span className="ts-cell-name">{name}</span>
      <span className="ts-badge" data-badge={state}>
        <span aria-hidden="true">{CELL_ICONS[state]}</span> {t.town.grid.states[state]}
      </span>
    </button>
  );
}

export function BuildGrid({ game, town }: { game: GameState; town: TownObject }) {
  const g = t.town.grid;
  return (
    <TownModal title={g.title} className="ts-grid-dialog" onClose={() => controller.town.closeDialog()}>
      <p className="muted ts-hint">{g.hint}</p>
      <div className="ts-grid" role="list">
        {gridBuildings(town.faction, town.built).map((id) => (
          <Cell key={id} game={game} town={town} id={id} />
        ))}
      </div>
    </TownModal>
  );
}

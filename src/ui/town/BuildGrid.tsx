// The construction grid: one cell per building to show, each with its
// picture, name and state (an icon and a word, never colour alone). A tap on a
// cell opens the building's card.
//
// On touch a tap on the town hall in the panorama opens this grid, and the browser's compatibility
// `click` that follows the tap lands on whatever is under the finger by then: a grid cell. The
// guard below swallows it (see GhostClickGuard).
import { useState } from "react";
import { controller } from "../../app/controller";
import { phaseReason } from "../../app/lands/shell";
import { canBuild, type GameState, type TownObject } from "../../game";
import { buildingLine, buildingName, t } from "../../i18n";
import { BUILDING_ICONS } from "../../render/sprites";
import { PaintedImage } from "../PaintedImage";
import { useLongPress } from "../hero/useLongPress";
import { cellState, CELL_ICONS, gridBuildings, type CellState } from "./gridState";
import { TownModal } from "./shared";

/** How long after the grid opens a click without its own pointerdown counts as the leftover of the opening tap (ms). */
export const GHOST_CLICK_MS = 400;

/**
 * Tells a real click from the compatibility click of the tap that opened the dialog. A real click
 * follows a pointerdown inside the dialog; the leftover of the opening tap does not (its pointerdown
 * was on the panorama), and arrives within a moment of the dialog opening.
 */
export class GhostClickGuard {
  private fresh = false;

  constructor(private readonly openedAt: number) {}

  /** A pointer went down inside the dialog: the clicks after it are the user's own. */
  pointerDown(): void {
    this.fresh = true;
  }

  /** Whether a click at time `now` (ms) is the user's own. */
  allowsClick(now: number): boolean {
    return this.fresh || now - this.openedAt >= GHOST_CLICK_MS;
  }
}

/** The word of a cell's state; a turn of the regions mode has one building where a day of an ordinary game has. */
function stateLabel(game: GameState, state: CellState): string {
  if (state === "phase") return t.lands.overBadge;
  return state === "today" && game.lands ? t.lands.builtBadge : t.town.grid.states[state];
}

function Cell({ game, town, id }: { game: GameState; town: TownObject; id: string }) {
  const state = cellState(canBuild(game, town.id, id), phaseReason(game, "build") !== null);
  const label = stateLabel(game, state);
  const open = () => controller.town.openDialog("building", { building: id, fromGrid: true });
  const press = useLongPress(open, open);
  const name = buildingName(town.faction, id);
  const line = buildingLine(town.faction, id);
  return (
    <button type="button" className={`slot ts-cell ts-cell-${state}`} data-building={id} data-state={state} aria-label={`${line ? `${name}, ${line}` : name}: ${label}`} {...press}>
      {BUILDING_ICONS[town.faction]?.[id] ? <PaintedImage image={BUILDING_ICONS[town.faction][id]} size={40} /> : null}
      <span className="ts-cell-name">{name}</span>
      {line ? <span className="ts-cell-line muted">{line}</span> : null}
      <span className="ts-badge" data-badge={state}>
        <span aria-hidden="true">{CELL_ICONS[state]}</span> {label}
      </span>
    </button>
  );
}

export function BuildGrid({ game, town }: { game: GameState; town: TownObject }) {
  const g = t.town.grid;
  const [guard] = useState(() => new GhostClickGuard(performance.now()));
  return (
    <div
      style={{ display: "contents" }}
      onPointerDownCapture={() => guard.pointerDown()}
      onClickCapture={(e) => {
        if (guard.allowsClick(performance.now())) return;
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      <TownModal title={g.title} className="ts-grid-dialog" onClose={() => controller.town.closeDialog()}>
        <p className="muted ts-hint">{g.hint}</p>
        <div className="ts-grid" role="list">
          {gridBuildings(town.faction, town.built).map((id) => (
            <Cell key={id} game={game} town={town} id={id} />
          ))}
        </div>
      </TownModal>
    </div>
  );
}

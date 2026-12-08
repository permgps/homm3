// The card of one building: what it gives, its price against what the kingdom
// has, its requirements with a built mark each, the reason it cannot be built
// now, and the build button (enabled only when the building is available).
import { controller } from "../../app/controller";
import { effectLines } from "../../app/describe";
import {
  TOWN_BUILDINGS,
  canBuild,
  type GameState,
  type TownObject,
} from "../../game";
import { t } from "../../i18n";
import { BUILDING_ICONS } from "../../render/sprites";
import { PaintedImage } from "../PaintedImage";
import { cellState, CELL_ICONS } from "./gridState";
import { CostChips, TownModal, ownerResources } from "./shared";

export function BuildingCard({ game, town, building }: { game: GameState; town: TownObject; building: string }) {
  const def = TOWN_BUILDINGS[town.faction]?.[building];
  const text = t.buildings[town.faction]?.[building];
  if (!def) return null;
  const check = canBuild(game, town.id, building);
  const state = cellState(check);
  const have = ownerResources(game, town);
  const g = t.town.grid;
  const walls = def.effects.find((e) => e.kind === "walls");
  return (
    <TownModal title={text?.name ?? building} className="ts-building-card" onClose={() => controller.town.closeDialog()}
      footer={
        <button type="button" className="btn primary ts-build" disabled={check !== "ok"} onClick={() => void controller.town.build(building).then((ok) => ok && controller.town.closeDialog())}>
          {g.build}
        </button>
      }
    >
      <div className="ts-card-head">
        <span className="slot ts-card-pic">
          {BUILDING_ICONS[town.faction]?.[building] ? <PaintedImage image={BUILDING_ICONS[town.faction][building]} size={64} /> : null}
        </span>
        <p className="ts-card-text">{text?.description}</p>
      </div>
      <div className={`ts-state ts-state-${state}`} data-state={state} data-check={check}>
        <span className="ts-state-icon" aria-hidden="true">
          {CELL_ICONS[state]}
        </span>
        <span>{t.town.buildCheck[check]}</span>
      </div>
      <h3 className="hs-h">{g.effects}</h3>
      <ul className="ts-lines">
        {effectLines(town.faction, building).map((l, i) => (
          <li key={i}>{l}</li>
        ))}
        {def.kind === "fort" && def.level !== undefined ? <li data-fort-level>{g.fortLevel(def.level)}</li> : null}
        {walls && walls.kind === "walls" && def.kind === "fort" ? <li data-walls-level>{g.wallsLevel(walls.level)}</li> : null}
      </ul>
      <h3 className="hs-h">{g.cost}</h3>
      <CostChips cost={def.cost} have={have} />
      <h3 className="hs-h">{g.requires}</h3>
      {def.requires.length === 0 ? (
        <p className="muted">{g.requiresNone}</p>
      ) : (
        <ul className="ts-lines ts-reqs">
          {def.requires.map((id) => {
            const met = town.built.includes(id);
            return (
              <li key={id} data-req={id} data-met={met || undefined}>
                <span aria-hidden="true">{met ? "✓" : "✕"}</span> {t.buildings[town.faction]?.[id]?.name ?? id} — {met ? g.reqMet : g.reqMissing}
              </li>
            );
          })}
        </ul>
      )}
    </TownModal>
  );
}

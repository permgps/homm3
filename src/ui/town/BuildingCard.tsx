// The card of one building: what it gives, its price against what the kingdom
// has, its requirements with a built mark each, the reason it cannot be built
// now, and the build button (enabled only when the building is available).
import { controller } from "../../app/controller";
import { effectLines } from "../../app/describe";
import { phaseReason } from "../../app/lands/shell";
import { STATE_ICONS, stepState } from "../../app/town/buildRows";
import {
  TOWN_BUILDINGS,
  canBuild,
  dwellingStage,
  stacksWaiting,
  turnDays,
  type GameState,
  type TownObject,
} from "../../game";
import { buildingDescription, buildingInline, buildingLine, buildingName, t } from "../../i18n";
import { BUILDING_ICONS } from "../../render/sprites";
import { PaintedImage } from "../PaintedImage";
import { CostChips, TownModal, ownerResources } from "./shared";

export function BuildingCard({ game, town, building }: { game: GameState; town: TownObject; building: string }) {
  const def = TOWN_BUILDINGS[town.faction]?.[building];
  if (!def) return null;
  const check = canBuild(game, town.id, building);
  const refused = phaseReason(game, "build");
  const state = stepState(check, refused !== null);
  const reason = state === "phase" ? refused : check === "builtToday" && game.lands ? t.lands.builtHere : t.town.buildCheck[check];
  const have = ownerResources(game, town);
  const line = buildingLine(town.faction, building);
  const stage = dwellingStage(def);
  const g = t.town.grid;
  return (
    <TownModal title={buildingName(town.faction, building)} className="ts-building-card" onClose={() => controller.town.closeDialog()}
      footer={
        <button type="button" className="btn primary ts-build" disabled={state !== "available"} onClick={() => void controller.town.build(building)}>
          {g.build}
        </button>
      }
    >
      <div className="ts-card-head">
        <span className="slot ts-card-pic">
          {BUILDING_ICONS[town.faction]?.[building] ? <PaintedImage image={BUILDING_ICONS[town.faction][building]} size={64} /> : null}
        </span>
        <div className="ts-card-text">
          {line ? <p className="ts-card-line muted">{line}</p> : null}
          <p>{buildingDescription(town.faction, building)}</p>
        </div>
      </div>
      <div className={`ts-state ts-state-${state}`} data-state={state} data-check={check}>
        <span className="ts-state-icon" aria-hidden="true">
          {STATE_ICONS[state]}
        </span>
        <span>{reason}</span>
      </div>
      <h3 className="hs-h">{g.effects}</h3>
      <ul className="ts-lines">
        {effectLines(town.faction, building, game.lands ? turnDays(game) : null).map((l, i) => (
          <li key={i}>{l}</li>
        ))}
      </ul>
      {stage > 0 && def.tier ? (
        <p className="ts-line ts-waiting" data-waiting>
          {t.town.dwelling.waiting(stacksWaiting(game, town.id, def.tier, stage))}
        </p>
      ) : null}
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
                <span aria-hidden="true">{met ? "✓" : "✕"}</span> {buildingInline(town.faction, id)} — {met ? g.reqMet : g.reqMissing}
              </li>
            );
          })}
        </ul>
      )}
    </TownModal>
  );
}

// Map spell targeting: a bar over the map with the hint and the cancel button (the
// status line alone is not reachable on every layout).
import { controller } from "../../app/controller";
import { useMagicUI } from "../../app/magic/magicController";
import { t } from "../../i18n";
import { spellName } from "./spellText";

export function MapSpellBar() {
  const targeting = useMagicUI((s) => (s.targeting?.kind === "map" ? s.targeting : null));
  if (!targeting) return null;
  const hint = targeting.preview === null ? t.magic.target.mapPick : targeting.ok ? t.magic.target.mapOk : t.magic.target.mapPick;
  return (
    <div className="map-spell-bar" role="status" data-spell={targeting.spell}>
      <span className="map-spell-text">
        <b>{spellName(targeting.spell)}</b>
        <span>{hint}</span>
      </span>
      <button type="button" className="btn map-spell-cancel" onClick={() => controller.magic.cancel()}>
        {t.magic.target.cancel}
      </button>
    </div>
  );
}

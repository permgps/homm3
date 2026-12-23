// The forecast window of an aimed strike: one line per named cause that changes
// the damage (the damage itself stands in the status bar). It lies over the
// field, lets every touch through, and shows nothing when no cause acts.
import { forecastLines } from "../../app/battle/forecast";
import { useBattleUI } from "../../app/battle/battleUI";
import { useUI } from "../../app/store";
import { t } from "../../i18n";

/** A target in this many bottom rows of the field moves the window to the top, off the stacks around it. */
const BOTTOM_ROWS = 3;

export function StrikeForecast() {
  const forecast = useBattleUI((s) => s.forecast);
  const battle = useUI((s) => s.battle);
  if (!forecast || !battle) return null;
  const lines = forecastLines(forecast);
  if (lines.length === 0) return null;
  const target = battle.units.find((u) => u.id === forecast.targetId);
  const low = target !== undefined && target.y >= battle.height - BOTTOM_ROWS;
  return (
    <div className={`strike-forecast${low ? " top" : ""}`} role="status" aria-label={t.battle.forecastLabel}>
      {lines.map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  );
}

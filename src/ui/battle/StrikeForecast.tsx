// The forecast window of an aimed strike: one line per named cause that changes
// the damage (the damage itself stands in the status bar). It lies over the
// field, lets every touch through, and shows nothing when no cause acts.
import { useLayoutEffect, useRef } from "react";
import { occupiedHexes, unitsAdjacent, type BattleState } from "../../game";
import { forecastLines } from "../../app/battle/forecast";
import { placeForecast, type Box } from "../../app/battle/forecastPlace";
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
  return lines.length === 0 ? null : <ForecastWindow lines={lines} battle={battle} targetId={forecast.targetId} />;
}

/** The box of an element on the screen; null when it is absent or empty. */
function boxOf(selector: string): Box | null {
  const box = document.querySelector(selector)?.getBoundingClientRect();
  return box && box.height > 0 ? box : null;
}

function ForecastWindow({ lines, battle, targetId }: { lines: string[]; battle: BattleState; targetId: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const portrait = useUI((s) => s.layout === "portrait");

  // Placed anew before every frame while the strike is aimed: the line grows, toasts come and go, the field is panned
  // and zoomed under the window. The place is written only when it changes.
  useLayoutEffect(() => {
    const target = battle.units.find((u) => u.id === targetId);
    const near = target ? battle.units.filter((u) => u.id !== targetId && u.count > 0 && unitsAdjacent(u, target)) : [];
    // An upright phone has free room under the field.
    const low = !portrait && target !== undefined && target.y >= battle.height - BOTTOM_ROWS;
    let written = "";
    let frame = 0;
    const place = () => {
      frame = requestAnimationFrame(place);
      const window = ref.current;
      const field = boxOf(".map-host");
      if (!window || !field) return;
      const { hexSpot } = useBattleUI.getState();
      const spots = (units: BattleState["units"]) =>
        units.flatMap((u) => occupiedHexes(u)).flatMap((hex) => {
          const spot = hexSpot?.(hex);
          return spot ? [{ x: field.left + spot.x, y: field.top + spot.y, r: spot.r }] : [];
        });
      const at = placeForecast({
        field,
        size: { width: window.offsetWidth, height: window.offsetHeight },
        line: boxOf(".status-bar"),
        others: [".toasts", ".rotate-hint"].flatMap((s) => boxOf(s) ?? []),
        target: spots(target ? [target] : []),
        near: spots(near),
        prefer: low ? "top" : "bottom",
      });
      const transform = `translate(${at.x - field.left}px, ${at.y - field.top}px)`;
      if (transform !== written) window.style.transform = written = transform;
    };
    place();
    return () => cancelAnimationFrame(frame);
  });

  return (
    <div className="strike-forecast" ref={ref} role="status" aria-label={t.battle.forecastLabel}>
      {lines.map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  );
}

// The forecast window of an aimed strike: the damage and the losses, the answer, a line per named cause that changes the
// damage, everyone else the strike hits and the other enemies whose zone the place lies in. It lies over the field and
// lets every touch through; the field makes room for it (AimFrame.tsx).
import { useLayoutEffect, useRef } from "react";
import { occupiedHexes, unitsAdjacent, type BattleState, type Hex } from "../../game";
import { forecastRows, type StrikeForecast as Forecast } from "../../app/battle/forecast";
import { placeForecast } from "../../app/battle/forecastPlace";
import { useBattleUI } from "../../app/battle/battleUI";
import { useUI } from "../../app/store";
import { t } from "../../i18n";
import { Ranges } from "../Ranges";
import { boxOf, lineBox, markSpots, spotsOf } from "./fieldBoxes";

/** A target in this many bottom rows of the field moves the window to the top, off the stacks around it. */
const BOTTOM_ROWS = 3;

export function StrikeForecast() {
  const forecast = useBattleUI((s) => s.forecast);
  const battle = useUI((s) => s.battle);
  if (!forecast || !battle) return null;
  return <ForecastWindow forecast={forecast} battle={battle} />;
}

function ForecastWindow({ forecast, battle }: { forecast: Forecast; battle: BattleState }) {
  const ref = useRef<HTMLDivElement>(null);
  const layout = useUI((s) => s.layout);
  const { targetId } = forecast;

  // Placed anew before every frame while the strike is aimed: the line grows, toasts come and go, the field is panned
  // and zoomed under the window. The place is written only when it changes.
  useLayoutEffect(() => {
    const target = battle.units.find((u) => u.id === targetId);
    const near = target ? battle.units.filter((u) => u.id !== targetId && u.count > 0 && unitsAdjacent(u, target)) : [];
    // An upright phone has free room under the field.
    const low = layout !== "portrait" && target !== undefined && target.y >= battle.height - BOTTOM_ROWS;
    let written = "";
    let frame = 0;
    const place = () => {
      frame = requestAnimationFrame(place);
      const window = ref.current;
      const field = boxOf(".map-host");
      if (!window || !field) return;
      const spots = (hexes: readonly Hex[]) => spotsOf(hexes).map((s) => ({ ...s, x: field.left + s.x, y: field.top + s.y }));
      const aim = useBattleUI.getState().aim;
      const at = placeForecast({
        field,
        size: { width: window.offsetWidth, height: window.offsetHeight },
        line: lineBox(),
        others: [".toasts", ".rotate-hint"].flatMap((s) => boxOf(s) ?? []),
        target: spots(target ? occupiedHexes(target) : []),
        places: spots(aim?.clash ?? []),
        marks: aim?.touch ? markSpots(aim.marks).map((s) => ({ ...s, x: field.left + s.x, y: field.top + s.y })) : [],
        near: spots(near.flatMap((u) => occupiedHexes(u))),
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
      {forecastRows(forecast, layout === "compact-landscape").map((row, i) => (
        <div key={i} className={`forecast-${row.kind}`}>
          {row.kind === "own" ? <b className="own-mark">!</b> : null}
          <Ranges text={row.text} />
        </div>
      ))}
    </div>
  );
}

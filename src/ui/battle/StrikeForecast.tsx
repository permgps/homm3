// The forecast window of an aimed strike: the damage and the losses, the answer, a line per named cause that changes the
// damage, everyone else the strike hits and the other enemies whose zone the place lies in. It lies over the field and
// lets every touch through. While a finger aims, it also brings a small field closer to the clash.
import { useLayoutEffect, useRef } from "react";
import { occupiedHexes, unitsAdjacent, type BattleState, type Hex } from "../../game";
import { frameClash } from "../../app/battle/aimFrame";
import { forecastRows, type StrikeForecast as Forecast } from "../../app/battle/forecast";
import { placeForecast, type Box, type HexSpot } from "../../app/battle/forecastPlace";
import { useBattleUI } from "../../app/battle/battleUI";
import { useUI } from "../../app/store";
import { t } from "../../i18n";
import { Ranges } from "../Ranges";

/** A target in this many bottom rows of the field moves the window to the top, off the stacks around it. */
const BOTTOM_ROWS = 3;
/** The row «Чем бить» where it lies over the field (portrait). */
const TYPES_ROW = ".app > .strike-types";

export function StrikeForecast() {
  const forecast = useBattleUI((s) => s.forecast);
  const battle = useUI((s) => s.battle);
  if (!forecast || !battle) return null;
  return <ForecastWindow forecast={forecast} battle={battle} />;
}

/** The box of an element on the screen; null when it is absent or empty. */
function boxOf(selector: string): Box | null {
  const box = document.querySelector(selector)?.getBoundingClientRect();
  return box && box.height > 0 ? box : null;
}

/** The status line together with the row of types over it: nothing may cover them. */
function lineBox(): Box | null {
  const [line, row] = [boxOf(".status-bar"), boxOf(TYPES_ROW)];
  if (!line || !row) return line ?? row;
  // A line at the top of the field is far from the row: each is kept clear by itself.
  if (row.top - line.bottom > row.bottom - row.top) return line;
  return { left: Math.min(line.left, row.left), top: Math.min(line.top, row.top), right: Math.max(line.right, row.right), bottom: Math.max(line.bottom, row.bottom) };
}

/** The hexes as they stand in the box of the field. */
function spotsOf(hexes: readonly Hex[]): HexSpot[] {
  const { hexSpot } = useBattleUI.getState();
  return hexSpot ? hexes.map(hexSpot) : [];
}

function ForecastWindow({ forecast, battle }: { forecast: Forecast; battle: BattleState }) {
  const ref = useRef<HTMLDivElement>(null);
  const layout = useUI((s) => s.layout);
  const touch = useBattleUI((s) => s.aim?.touch ?? false);
  const { type, targetId } = forecast;

  // A finger has aimed at another target or with another type (or the phone was turned): the field comes closer when the
  // clash is too small or out of sight. A new place does not move it, nor does a view the player has changed since.
  useLayoutEffect(() => {
    const { aim, field } = useBattleUI.getState();
    const [host, window] = [boxOf(".map-host"), ref.current];
    if (!touch || !aim || !field || !host || !window) return;
    const local = (b: Box): Box => ({ left: b.left - host.left, right: b.right - host.left, top: b.top - host.top, bottom: b.bottom - host.top });
    const line = lineBox();
    // On a phone held sideways the line stands at the top or at the bottom: room is left for it at both.
    const mirrored = line && layout === "compact-landscape" ? [{ ...line, top: host.top + host.bottom - line.bottom, bottom: host.top + host.bottom - line.top }] : [];
    const place = frameClash({
      screen: { width: host.right - host.left, height: host.bottom - host.top },
      bars: [...(line ? [line] : []), ...mirrored, ...[boxOf(".rotate-hint") ?? []].flat()].map(local),
      window: { width: window.offsetWidth, height: window.offsetHeight },
      now: field.now(),
      clash: spotsOf(aim.clash),
      wish: spotsOf(aim.shooter),
      clamp: field.clamp,
    });
    if (place) field.focus(place);
  }, [touch, type, targetId, layout]);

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

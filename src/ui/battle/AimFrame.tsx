// Keeps the field where everything aimed at by a finger is seen and can be touched: beside the forecast window and the bars
// over the field, large enough for a strike. It draws nothing. docs/mechanics/battle-interface.md#aiming-a-strike
import { useLayoutEffect } from "react";
import { clashIsClear, frameClash, type ClashFrame } from "../../app/battle/aimFrame";
import { useBattleUI } from "../../app/battle/battleUI";
import type { Box } from "../../app/battle/forecastPlace";
import { useUI } from "../../app/store";
import { boxOf, lineBox, markSpots, spotsOf } from "./fieldBoxes";

/**
 * How long something aimed at must be covered before the field moves again (ms): the forecast and the status line grow
 * with another place chosen, and the field must not slip away from under a second quick touch.
 */
const MEND_MS = 450;

/** What is aimed at now and what lies over it; null: nothing is, or there is no field. */
function measure(sideways: boolean): ClashFrame | null {
  const { aim, spell, field } = useBattleUI.getState();
  const host = boxOf(".map-host");
  if (!field || !host) return null;
  const local = (b: Box): Box => ({ left: b.left - host.left, right: b.right - host.left, top: b.top - host.top, bottom: b.bottom - host.top });
  const line = lineBox();
  const bars = line ? [line] : [];
  const base = { screen: { width: host.right - host.left, height: host.bottom - host.top }, bars: bars.map(local), now: field.now(), clamp: field.clamp };
  if (!aim?.touch) return spell.length > 0 ? { ...base, window: { width: 0, height: 0 }, clash: spotsOf(spell), wish: [], nearer: false } : null;

  const shown = document.querySelector<HTMLElement>(".strike-forecast");
  const window = { width: shown?.offsetWidth ?? 0, height: shown?.offsetHeight ?? 0 };
  // Another place may add a line to the status and one to the forecast; and on a phone held sideways the status stands at
  // the top or at the bottom.
  const row = shown ? parseFloat(getComputedStyle(shown).lineHeight) || 0 : 0;
  const status = document.querySelector<HTMLElement>(".status-bar.whole");
  const text = status ? parseFloat(getComputedStyle(status).lineHeight) || 0 : 0;
  const more = status && status.offsetHeight < text * 2 ? text : 0;
  const grown = bars.map((b) => ((b.top + b.bottom) / 2 < (host.top + host.bottom) / 2 ? { ...b, bottom: b.bottom + more } : { ...b, top: b.top - more }));
  const mirrored = sideways ? grown.map((b) => ({ ...b, top: host.top + host.bottom - b.bottom, bottom: host.top + host.bottom - b.top })) : [];
  return {
    ...base,
    window,
    spare: { bars: [...grown, ...mirrored, ...[boxOf(".toasts") ?? []].flat()].map(local), window: { ...window, height: window.height + (shown ? row : 0) } },
    clash: [...spotsOf(aim.clash), ...markSpots(aim.marks)],
    wish: spotsOf(aim.shooter),
  };
}

export function AimFrame() {
  const layout = useUI((s) => s.layout);
  // Another target or type is another aim. A direction of a breath and another place are not: the field stays if it can.
  const strike = useBattleUI((s) => (s.aim?.touch && s.aim.clash.length > 0 ? `${s.aim.type} ${s.aim.type === "lineBreath" ? "" : s.aim.targetId}` : null));
  const spell = useBattleUI((s) => s.spell.length > 0) && !strike;

  useLayoutEffect(() => {
    const { field } = useBattleUI.getState();
    const sideways = layout === "compact-landscape";
    if (!field || (!strike && !(spell && useUI.getState().inputMode === "touch"))) return;
    const mend = (seen: ClashFrame | null) => {
      const place = seen && frameClash(seen);
      if (place) field.focus(place, place.free);
    };
    if (strike) mend(measure(sideways));
    // The view the player has changed since stays the player's.
    const moves = field.moves();
    let since: number | null = null;
    let frame = requestAnimationFrame(function look(now) {
      frame = requestAnimationFrame(look);
      const seen = field.moves() === moves ? measure(sideways) : null;
      if (!seen || clashIsClear(seen)) since = null;
      else if (since === null) since = now;
      else if (now - since > MEND_MS) {
        since = null;
        mend(seen);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [strike, spell, layout]);

  return null;
}

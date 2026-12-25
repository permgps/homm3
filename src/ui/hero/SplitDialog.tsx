// Splitting a stack: a slider, − and + buttons, «Половина» and «Макс» move
// creatures into the new stack; the new stack's count starts at 1. On a
// portrait phone the dialog is a bottom sheet.
import { useState } from "react";
import { type ArmySlot } from "../../game";
import { creatureName, t } from "../../i18n";
import { More } from "../More";

export function SplitDialog({ stack, onConfirm, onCancel }: { stack: ArmySlot; onConfirm: (count: number) => void; onCancel: () => void }) {
  const max = stack.count - 1;
  const [moved, setMoved] = useState(1);
  const set = (n: number) => setMoved(Math.min(max, Math.max(1, n)));
  const s = t.hero.screen.splitDialog;
  return (
    <div className="hs-modal-backdrop hs-sheet-backdrop">
      <div className="dialog hs-split" role="dialog" aria-modal="true" aria-label={s.title}>
        <div className="dialog-title">
          <span>
            {s.title}: {creatureName(stack.creature)}
          </span>
        </div>
        <div className="hs-split-counts">
          <div>
            <span className="muted">{s.stay}</span>
            <b data-split="stay">{stack.count - moved}</b>
          </div>
          <div>
            <span className="muted">{s.move}</span>
            <b data-split="move">{moved}</b>
          </div>
        </div>
        <div className="hs-split-control">
          <button type="button" className="btn hs-step" aria-label={s.minus} onClick={() => set(moved - 1)} disabled={moved <= 1}>
            −
          </button>
          <input
            className="hs-slider"
            type="range"
            min={1}
            max={max}
            value={moved}
            aria-label={s.slider}
            onChange={(e) => set(Number(e.target.value))}
          />
          <button type="button" className="btn hs-step" aria-label={s.plus} onClick={() => set(moved + 1)} disabled={moved >= max}>
            +
          </button>
        </div>
        <div className="hs-split-quick">
          <button type="button" className="btn" onClick={() => set(Math.floor(stack.count / 2))}>
            {s.half}
          </button>
          <button type="button" className="btn" onClick={() => set(max)}>
            {s.max}
          </button>
        </div>
        <div className="dialog-buttons">
          <button type="button" className="btn primary" onClick={() => onConfirm(moved)}>
            {s.confirm}
          </button>
          <button type="button" className="btn" onClick={onCancel}>
            {s.cancel}
          </button>
        </div>
        <More />
      </div>
    </div>
  );
}

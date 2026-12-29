// Splitting a stack: a slider, − and + buttons, «Половина» and «Макс» move
// creatures into the new stack; the new stack's count starts at 1. On a
// portrait phone the dialog is a bottom sheet.
import { useState } from "react";
import { type ArmySlot } from "../../game";
import { creatureName, t } from "../../i18n";
import { More } from "../More";

interface SplitProps {
  stack: ArmySlot;
  onConfirm: (count: number) => void;
  onCancel: () => void;
  /** The most creatures that may go; without it all but one. */
  most?: number;
  /** The number chosen at first. */
  initial?: number;
  title?: string;
  /** A line under the title: why the number is limited. */
  note?: string;
  /** The words of the button; without them those of a split. */
  confirm?: string;
  /** A line that follows the number chosen. */
  live?: (count: number) => string;
}

export function SplitDialog({ stack, onConfirm, onCancel, most, initial = 1, title = t.hero.screen.splitDialog.title, note, confirm = t.hero.screen.splitDialog.confirm, live }: SplitProps) {
  const max = most ?? stack.count - 1;
  const [moved, setMoved] = useState(initial);
  const set = (n: number) => setMoved(Math.min(max, Math.max(1, n)));
  const s = t.hero.screen.splitDialog;
  return (
    <div className="hs-modal-backdrop hs-sheet-backdrop">
      <div className={`dialog hs-split${note ? " noted" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="dialog-title">
          <span>
            {title}: {creatureName(stack.creature)}
          </span>
        </div>
        {note ? (
          <p className="dialog-text" data-split="note">
            {note}
          </p>
        ) : null}
        {live ? (
          <p className="dialog-text" data-authority>
            {live(moved)}
          </p>
        ) : null}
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
            {confirm}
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

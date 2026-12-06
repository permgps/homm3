import { useState, type ReactNode } from "react";
import { t } from "../../i18n";

const LIST_ROWS = 4;

/** A column of slots with scroll arrows (desktop panel); empty slots keep the shape. */
export function ScrollList<T>({ label, items, render }: { label: string; items: T[]; render: (item: T) => ReactNode }) {
  const [offset, setOffset] = useState(0);
  const max = Math.max(0, items.length - LIST_ROWS);
  const top = Math.min(offset, max);
  const visible = items.slice(top, top + LIST_ROWS);
  const blanks = LIST_ROWS - visible.length;
  return (
    <div className="scroll-list" aria-label={label}>
      <button className="btn arrow" disabled={top === 0} onClick={() => setOffset(top - 1)} aria-label={t.ui.side.up}>
        ▲
      </button>
      {visible.map(render)}
      {Array.from({ length: blanks }, (_, i) => (
        <div key={`blank${i}`} className="slot empty" />
      ))}
      <button className="btn arrow" disabled={top >= max} onClick={() => setOffset(top + 1)} aria-label={t.ui.side.down}>
        ▼
      </button>
    </div>
  );
}

/** A row of slots that scrolls natively (touch drawer). */
export function SlotRow<T>({ label, items, render, empty }: { label: string; items: T[]; render: (item: T) => ReactNode; empty: string }) {
  return (
    <div className="slot-row-wrap">
      <div className="slot-row-title">{label}</div>
      {items.length ? (
        <div className="slot-row" aria-label={label}>
          {items.map(render)}
        </div>
      ) : (
        <div className="muted">{empty}</div>
      )}
    </div>
  );
}

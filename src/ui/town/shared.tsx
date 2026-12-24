// Pieces the town dialogs share: the modal shell, the amount control, the cost
// line and the reason line.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { controller } from "../../app/controller";
import { costText } from "../../app/describe";
import { useTown } from "../../app/town/townController";
import { RESOURCE_IDS, type Resources, type TownObject } from "../../game";
import { t } from "../../i18n";
import { ResourceIcon } from "../PaintedImage";

/** Whether a scrolling box has more of its content below its lower edge. */
function useMoreBelow() {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const look = () => setMore(box.scrollHeight - box.clientHeight - box.scrollTop > 4);
    look();
    const sizes = new ResizeObserver(look);
    for (const el of [box, ...box.children]) sizes.observe(el);
    box.addEventListener("scroll", look, { passive: true });
    return () => {
      sizes.disconnect();
      box.removeEventListener("scroll", look);
    };
  }, []);
  return { ref, more };
}

/**
 * A modal of the town screen: a title, a body that scrolls inside, the lines that stay in sight above the buttons
 * (`note`), the reason line and the buttons.
 */
export function TownModal({
  title,
  className = "",
  onClose,
  closeLabel = t.town.grid.close,
  note,
  footer,
  children,
}: {
  title: string;
  className?: string;
  onClose?: () => void;
  closeLabel?: string;
  note?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const error = useTown((s) => s.error);
  const { ref, more } = useMoreBelow();
  return (
    <div className="ts-modal-backdrop">
      <section className={`dialog ts-dialog ${className}`} role="dialog" aria-modal="true" aria-label={title}>
        <h2 className="dialog-title ts-dialog-title">{title}</h2>
        <div className="ts-dialog-body" ref={ref} data-more={more || undefined}>
          {children}
        </div>
        <div className="ts-more" aria-hidden="true">
          {more ? "▾" : null}
        </div>
        {note}
        {error ? (
          <p className="ts-error" role="alert" data-error>
            {error}
          </p>
        ) : null}
        <div className="dialog-buttons ts-dialog-buttons">
          {footer}
          <button type="button" className="btn ts-close" onClick={onClose ?? (() => controller.town.closeDialog())}>
            {closeLabel}
          </button>
        </div>
      </section>
    </div>
  );
}

/** A cost, one chip per resource: its icon, the price and, when `have` is given, red when it is not covered. */
export function CostChips({ cost, have }: { cost: Partial<Resources>; have?: Resources }) {
  const parts = RESOURCE_IDS.filter((r) => (cost[r] ?? 0) > 0);
  if (parts.length === 0) return <span className="muted">{t.town.grid.free}</span>;
  return (
    <span className="ts-cost" aria-label={costText(cost)}>
      {parts.map((r) => {
        const need = cost[r]!;
        const short = have !== undefined && have[r] < need;
        return (
          <span key={r} className={`ts-chip ${short ? "short" : ""}`} data-res={r} data-short={short || undefined}>
            <ResourceIcon resource={r} size={20} />
            <b>{need}</b>
            {have === undefined ? null : <span className="ts-have">{t.town.grid.have(have[r])}</span>}
          </span>
        );
      })}
    </span>
  );
}

/** A count with a slider, − and +, and a max button. */
export function AmountControl({
  value,
  min,
  max,
  onChange,
  labels,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
  labels: { slider: string; minus: string; plus: string; max: string };
}) {
  const set = (n: number) => onChange(Math.min(max, Math.max(min, n)));
  const off = max < min;
  return (
    <div className="ts-amount">
      <button type="button" className="btn hs-step" aria-label={labels.minus} disabled={off || value <= min} onClick={() => set(value - 1)}>
        −
      </button>
      <input className="hs-slider" type="range" min={min} max={Math.max(min, max)} value={Math.min(value, Math.max(min, max))} disabled={off || max === min} aria-label={labels.slider} onChange={(e) => set(Number(e.target.value))} />
      <button type="button" className="btn hs-step" aria-label={labels.plus} disabled={off || value >= max} onClick={() => set(value + 1)}>
        +
      </button>
      <button type="button" className="btn ts-max" disabled={off} onClick={() => set(max)}>
        {labels.max}
      </button>
      <b className="ts-amount-value" data-amount>
        {value}
      </b>
    </div>
  );
}

/** The resources of the town's owner. */
export function ownerResources(game: { players: { resources: Resources }[] }, town: TownObject): Resources {
  return game.players[town.owner ?? 0].resources;
}

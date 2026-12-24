// The creatures of a tier side by side: each column headed by the creature, which is the button that chooses it where
// there is a choice, and under it the price, the characteristics and the abilities.
import { controller } from "../../app/controller";
import { creatureCard } from "../../app/describe";
import { abilityNames, variantRows } from "../../app/town/variantModel";
import type { Resources } from "../../game";
import { creatureName, t } from "../../i18n";
import { Picture } from "../PaintedImage";
import { creaturePic } from "../pictures";
import { useLongPress } from "../hero/useLongPress";
import { CostChips } from "./shared";

export interface VariantColumn {
  id: string;
  /** A second line under the name. */
  note?: string;
  /** The note stays on a phone held sideways, where the others give way to the numbers. */
  keepNote?: boolean;
  /** Null: nothing to pay. */
  cost: Partial<Resources> | null;
  /** Chooses the column; absent where it is no choice. */
  onPick?: () => void;
  picked?: boolean;
}

/** `info`: a held or right-clicked head opens the card of the creature (where the screen shows cards). */
function Head({ column, attr, info }: { column: VariantColumn; attr: "data-form" | "data-variant"; info: boolean }) {
  const card = { ...creatureCard(column.id), icon: <Picture image={creaturePic(column.id)} kind="large" /> };
  const open = () => {
    if (info) controller.town.openCard(card);
  };
  // A tap chooses (or opens the card where there is nothing to choose); a held press opens the card where it can.
  const tap = column.onPick ?? open;
  const press = useLongPress(info ? open : tap, tap);
  const content = (
    <>
      <Picture image={creaturePic(column.id)} kind="small" />
      <span className="ts-cmp-name">
        <b>{creatureName(column.id)}</b>
        {column.note ? <span className={column.keepNote ? "muted keep" : "muted"}>{column.note}</span> : null}
      </span>
    </>
  );
  if (column.onPick)
    return (
      <button type="button" className={`slot ts-cmp-head${column.picked ? " on" : ""}`} aria-pressed={column.picked} {...{ [attr]: column.id }} {...press}>
        {content}
      </button>
    );
  return info ? (
    <button type="button" className="slot ts-cmp-head" aria-label={creatureName(column.id)} {...press}>
      {content}
    </button>
  ) : (
    <div className="ts-cmp-head fixed">{content}</div>
  );
}

export function VariantTable({ columns, attr, label, costLabel, info = false }: { columns: VariantColumn[]; attr: "data-form" | "data-variant"; label: string; costLabel: string; info?: boolean }) {
  const c = t.town.compare;
  const cell = (i: number, extra = "") => `${columns[i].picked ? "on " : ""}${extra}`.trim() || undefined;
  return (
    <table className="ts-cmp" aria-label={label}>
      <thead>
        <tr>
          <td />
          {columns.map((column, i) => (
            <th key={column.id} scope="col" data-creature={column.id} className={cell(i)}>
              <Head column={column} attr={attr} info={info} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        <tr data-row="cost">
          <th scope="row">{costLabel}</th>
          {columns.map((column, i) => (
            <td key={column.id} className={cell(i)}>
              {column.cost ? <CostChips cost={column.cost} /> : "—"}
            </td>
          ))}
        </tr>
        {variantRows(columns.map((column) => column.id)).map((row) => (
          <tr key={row.key} data-row={row.key}>
            <th scope="row">{row.label}</th>
            {row.values.map((value, i) => (
              <td key={columns[i].id} className={cell(i, row.differs[i] ? "differs" : "")}>
                {value}
              </td>
            ))}
          </tr>
        ))}
        <tr data-row="abilities">
          <th scope="row">{c.abilities}</th>
          {columns.map((column, i) => (
            <td key={column.id} className={cell(i, "ts-cmp-abilities")}>
              {abilityNames(column.id).length === 0 ? "—" : abilityNames(column.id).map((name) => <span key={name}>{name}</span>)}
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}

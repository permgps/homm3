// The creature of a stack and those it may become side by side: each column headed by the creature, which is the button
// that chooses it, and under it the characteristics and the abilities.
import { creatureCard } from "../../app/describe";
import { abilityNames, stageRows } from "../../app/town/stageModel";
import { controller } from "../../app/controller";
import { CREATURES } from "../../game";
import { creatureName, t } from "../../i18n";
import { Picture } from "../PaintedImage";
import { creaturePic } from "../pictures";
import { useLongPress } from "../hero/useLongPress";

function Head({ id, now, picked, onPick }: { id: string; now: boolean; picked: boolean; onPick: (id: string) => void }) {
  const card = { ...creatureCard(id), icon: <Picture image={creaturePic(id)} kind="large" /> };
  const press = useLongPress(() => controller.town.openCard(card), () => onPick(id));
  const direction = CREATURES[id]?.direction;
  const content = (
    <>
      <Picture image={creaturePic(id)} kind="small" />
      <span className="ts-cmp-name">
        <b>{creatureName(id)}</b>
        <span className="muted">{now ? t.town.advance.now : direction ? (t.directions[direction] ?? direction) : ""}</span>
      </span>
    </>
  );
  if (now) return <div className="ts-cmp-head fixed">{content}</div>;
  return (
    <button type="button" className={`slot ts-cmp-head${picked ? " on" : ""}`} aria-pressed={picked} data-stage-to={id} {...press}>
      {content}
    </button>
  );
}

/** `now`: the creature of the stack; `picked`: the chosen one of `next`. */
export function StageTable({ now, next, picked, onPick }: { now: string; next: string[]; picked: string; onPick: (id: string) => void }) {
  const ids = [now, ...next];
  const cell = (id: string, extra = "") => `${id === picked ? "on " : ""}${extra}`.trim() || undefined;
  return (
    <table className="ts-cmp" aria-label={t.town.advance.choice}>
      <thead>
        <tr>
          <td />
          {ids.map((id) => (
            <th key={id} scope="col" data-creature={id} className={cell(id)}>
              <Head id={id} now={id === now} picked={id === picked} onPick={onPick} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {stageRows(ids).map((row) => (
          <tr key={row.key} data-row={row.key}>
            <th scope="row">{row.label}</th>
            {row.values.map((value, i) => (
              <td key={ids[i]} className={cell(ids[i], row.differs[i] ? "differs" : "")}>
                {value}
              </td>
            ))}
          </tr>
        ))}
        <tr data-row="abilities">
          <th scope="row">{t.town.advance.abilities}</th>
          {ids.map((id) => {
            const names = abilityNames(id);
            return (
              <td key={id} className={cell(id, "ts-cmp-abilities")}>
                {names.length === 0 ? "—" : names.map((name) => <span key={name}>{name}</span>)}
              </td>
            );
          })}
        </tr>
      </tbody>
    </table>
  );
}

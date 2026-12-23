// The window of the heroes back from errands: one for all who returned on a day. It waits behind the captivity
// messages; the level-ups that waited are offered when it is closed (controller.closeReturns).
import { controller } from "../../app/controller";
import { useCaptivityNews } from "../../app/captivity/news";
import { useReturnNews } from "../../app/errands/news";
import { useUI } from "../../app/store";
import { t } from "../../i18n";
import { NewsWindow } from "../NewsWindow";

export function ReturnNews() {
  const open = useReturnNews((s) => s.open);
  const rows = useReturnNews((s) => s.rows);
  const behind = useCaptivityNews((s) => s.open);
  const hidden = useUI((s) => s.battle !== null || s.screen !== "game" || s.aiTurn !== null);
  if (!open || hidden || behind || rows.length === 0) return null;
  const x = t.errands.returns;
  return (
    <NewsWindow name="return-news" icon="quest" title={x.title} close={x.close} onClose={() => controller.closeReturns()}>
      {rows.map((row, i) => (
        <li key={i} className="er-row" data-outcome={row.outcome}>
          <b>{row.name}</b>
          <span className="er-step">{row.title}</span>
          <span className="er-outcome">{row.outcomeLabel}</span>
          <span>{row.text}</span>
          {row.reward ? <span data-part="reward">{row.reward}</span> : null}
          {row.wound ? <span data-part="wound">{row.wound}</span> : null}
          {row.where ? (
            <span className="muted" data-part="where">
              {row.where}
            </span>
          ) : null}
        </li>
      ))}
    </NewsWindow>
  );
}

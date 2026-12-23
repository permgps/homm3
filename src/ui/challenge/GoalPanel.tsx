// The goal of the game on the map (docs/mechanics/challenges.md): on a computer a panel in the map's corner, on a
// phone a panel that its button there pulls out. The kingdom overview shows the same in a line of its own.
import { useState } from "react";
import { goalModel, type GoalModel } from "../../app/challenge/models";
import { useUI } from "../../app/store";
import { t } from "../../i18n";

function GoalLines({ goal }: { goal: GoalModel }) {
  return (
    <>
      {goal.lines.map((line) => (
        <span key={line} className="goal-line">
          {line}
        </span>
      ))}
      <span className="goal-days">{goal.days}</span>
    </>
  );
}

export function GoalPanel() {
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  const compact = useUI((s) => s.layout !== "desktop");
  const [open, setOpen] = useState(false);
  const goal = game ? goalModel(game) : null;
  if (!goal) return null;
  if (!compact) {
    return (
      <aside className="goal-panel" aria-label={t.challenges.panelTitle} title={goal.rule}>
        <b className="goal-name">{goal.name}</b>
        <GoalLines goal={goal} />
      </aside>
    );
  }
  return (
    <>
      {open ? <div className="goal-backdrop" onClick={() => setOpen(false)} /> : null}
      <button type="button" className="btn goal-button" aria-expanded={open} aria-label={t.challenges.panelTitle} onClick={() => setOpen((v) => !v)}>
        {t.challenges.panelButton}
      </button>
      {open ? (
        <aside className="goal-panel pulled" role="dialog" aria-label={t.challenges.panelTitle}>
          <b className="goal-name">{goal.name}</b>
          <span className="goal-rule">{goal.rule}</span>
          <GoalLines goal={goal} />
          <button type="button" className="btn goal-close" onClick={() => setOpen(false)}>
            {t.common.close}
          </button>
        </aside>
      ) : null}
    </>
  );
}

/** The goal in the kingdom overview: its name, how far it has come and the days left. */
export function GoalSummary({ goal }: { goal: GoalModel | null }) {
  if (!goal) return null;
  return (
    <div className="kg-goal" aria-label={t.challenges.panelTitle}>
      <b>{goal.name}</b>
      <GoalLines goal={goal} />
    </div>
  );
}

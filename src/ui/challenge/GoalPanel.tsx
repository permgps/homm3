// The goal of the game on the map (docs/mechanics/challenges.md): on a computer and a tablet a panel in the map's corner
// that a press opens to its rule, on a phone a panel that its button there pulls out. The kingdom overview shows the same in a line of its own.
import { useState } from "react";
import { goalModel, type GoalModel } from "../../app/challenge/models";
import { useUI } from "../../app/store";
import { t } from "../../i18n";
import { More } from "../More";
import { PaintedImage } from "../PaintedImage";
import { heroPic } from "../pictures";

function GoalLines({ goal, portrait = 36 }: { goal: GoalModel; portrait?: number }) {
  return (
    <>
      {goal.hunted.length > 0 ? (
        <>
          <span className="goal-line">{t.challenges.huntLabel}</span>
          {goal.hunted.map((hero) => (
            <span key={hero.defId} className="goal-hunted" data-hero={hero.defId}>
              <PaintedImage image={heroPic(hero.defId)} size={portrait} />
              {hero.text}
            </span>
          ))}
        </>
      ) : (
        goal.lines.map((line) => (
          <span key={line} className="goal-line">
            {line}
          </span>
        ))
      )}
      {goal.days ? <span className="goal-days">{goal.days}</span> : null}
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
  return (
    <>
      {open ? <div className="goal-backdrop" onClick={() => setOpen(false)} /> : null}
      {compact ? (
        <button type="button" className="btn goal-button" aria-expanded={open} aria-label={t.challenges.panelTitle} onClick={() => setOpen((v) => !v)}>
          {t.challenges.panelButton}
        </button>
      ) : open ? null : (
        // The panel itself is pressed, by a finger as by a mouse: the rule opens in its place.
        <button type="button" className="goal-panel" aria-expanded={false} onClick={() => setOpen(true)}>
          <b className="goal-name">{goal.name}</b>
          <GoalLines goal={goal} />
        </button>
      )}
      {open ? (
        <aside className="goal-panel pulled" role="dialog" aria-label={t.challenges.panelTitle}>
          <div className="goal-text">
            <b className="goal-name">{goal.name}</b>
            <GoalLines goal={goal} />
            {/* The count and the term come first: what scrolls out of a low screen is the rule. */}
            <span className="goal-rule">{goal.rule}</span>
            <More />
          </div>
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
      <GoalLines goal={goal} portrait={26} />
    </div>
  );
}

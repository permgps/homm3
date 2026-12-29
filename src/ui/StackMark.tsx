// The level of a stack and the sign of its stage on its picture (docs/mechanics/creature-growth-paths.md), and the sign of
// a stack ready for its next stage. The slot's label says them in words (stackLabel, withReady), and under a row with a
// ready stack stands the line that names them.
import { readyNames } from "../app/authorityView";
import type { StackMark as Mark } from "../app/stackLevels";
import { stackReady, type ArmySlot } from "../game";
import { t } from "../i18n";

export function StackMark({ mark }: { mark: Mark | null }) {
  if (!mark) return null;
  return (
    <span className="stack-mark" data-level={mark.level} data-sign={mark.sign} aria-hidden="true">
      <span>{mark.level}</span>
      {mark.sign ? <i>{mark.sign}</i> : null}
    </span>
  );
}

export function ReadyMark({ stack }: { stack: ArmySlot }) {
  if (!stackReady(stack)) return null;
  return (
    <span className="ready-mark" aria-hidden="true">
      {t.ready.sign}
    </span>
  );
}

/** «▲ можно развить: …» for the ready ones among the stacks; nothing when none is. */
export function ReadyLine({ stacks, className = "" }: { stacks: readonly ArmySlot[]; className?: string }) {
  const names = readyNames(stacks);
  if (!names) return null;
  return (
    <span className={`ready-line ${className}`} data-ready>
      {t.ready.list(names)}
    </span>
  );
}

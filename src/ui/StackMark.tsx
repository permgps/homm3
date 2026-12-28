// The level of a stack and the sign of its stage on its picture (docs/mechanics/creature-growth-paths.md). The slot's
// label says them in words (stackLabel).
import type { StackMark as Mark } from "../app/stackLevels";

export function StackMark({ mark }: { mark: Mark | null }) {
  if (!mark) return null;
  return (
    <span className="stack-mark" data-level={mark.level} data-sign={mark.sign} aria-hidden="true">
      <span>{mark.level}</span>
      {mark.sign ? <i>{mark.sign}</i> : null}
    </span>
  );
}

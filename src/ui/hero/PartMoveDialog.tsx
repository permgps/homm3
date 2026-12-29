// The choice of how many creatures go to a hero whose Authority does not allow the whole stack: the number choice of a
// split, set to the most that may go. It stands over the screen the stack was moved on.
import { useEffect } from "react";
import { controller } from "../../app/controller";
import { closePartMove, usePartMove, type PartMove } from "../../app/partMove";
import { authorityOf, stacksOf } from "../../app/town/stackModel";
import { newStack, weightAfter } from "../../game";
import { t } from "../../i18n";
import { SplitDialog } from "./SplitDialog";

export function PartMoveDialog() {
  const ask = usePartMove((s) => s.ask);
  const open = ask !== null;
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      closePartMove();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [open]);
  return ask ? <PartMoveChoice ask={ask} /> : null;
}

export function PartMoveChoice({ ask }: { ask: PartMove }) {
  const { cmd, stack, most } = ask;
  // The hero who receives: the line of the Authority before and after the number chosen.
  const authority = authorityOf(controller.state, cmd.to);
  const live = authority
    ? (count: number) => `${t.authority.line(authority.weight, authority.limit)}, ${t.authority.afterMove(weightAfter(stacksOf(controller.state, cmd.to), newStack(stack.creature, count)))}`
    : undefined;
  return (
    <SplitDialog
      stack={stack}
      title={t.authority.partTitle}
      note={t.authority.partText(most, stack.count)}
      confirm={t.authority.partGo}
      most={most}
      live={live}
      initial={most}
      onCancel={closePartMove}
      onConfirm={(count) => {
        closePartMove();
        controller.town.clearError();
        void controller.run({ ...cmd, count });
      }}
    />
  );
}

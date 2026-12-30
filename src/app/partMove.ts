// A stack that is too heavy for the Authority of the hero it was sent to: the player is offered to send the part that
// fits. The rule and the number are the core's (moveStack); the choice of the number is ui/hero/PartMoveDialog.tsx.
import { create } from "zustand";
import { stackAt, type ArmySlot, type Command, type CommandResult, type GameState, type Rejection } from "../game";
import { t } from "../i18n";

type MoveStack = Extract<Command, { type: "moveStack" }>;

export interface PartMove {
  cmd: MoveStack;
  stack: ArmySlot;
  /** The most creatures of the stack that may go. */
  most: number;
}

export const usePartMove = create<{ ask: PartMove | null }>()(() => ({ ask: null }));

/** Opens the choice after a move refused by Authority when a part of the stack may go; false when there is nothing to offer. */
export function offerPart(state: GameState, cmd: Command, result: CommandResult): boolean {
  if (cmd.type !== "moveStack" || result.ok || result.reason !== "authority" || !result.most) return false;
  const stack = stackAt(state, cmd.from, cmd.fromSlot);
  if (!stack) return false;
  usePartMove.setState({ ask: { cmd, stack: { ...stack }, most: result.most } });
  return true;
}

/** Why a command was refused, in words: "rule" for a move of a stack means the last one of a hero. */
export const refusalText = (cmd: Command, reason: Rejection): string =>
  cmd.type === "moveStack" && reason === "rule" ? t.authority.lastStack : t.town.rejection[reason];

/** Closes the choice; whether it was open. */
export function closePartMove(): boolean {
  const open = usePartMove.getState().ask !== null;
  if (open) usePartMove.setState({ ask: null });
  return open;
}

/** Whether the choice is open: a screen under it leaves Escape to it. */
export const partMoveOpen = (): boolean => usePartMove.getState().ask !== null;

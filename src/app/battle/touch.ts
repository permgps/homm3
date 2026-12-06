// Touch battle input: a finger has no hover, so the first tap on a hex only
// previews the action (highlight, attack side, damage forecast) and a second
// tap on the same hex from the same side confirms it. Mouse clicks act at once.
import type { Hex } from "../../game";

export interface TapPlan {
  hex: Hex;
  /** Hex the attacker would strike from (melee), null otherwise. */
  from: Hex | null;
  /** The planned action is legal right now (player's turn, valid target). */
  legal: boolean;
}

export interface TapPreview {
  hex: Hex;
  from: Hex | null;
}

export type TapVerdict = "preview" | "act";

const sameHex = (a: Hex | null, b: Hex | null) => (a === null || b === null ? a === b : a.x === b.x && a.y === b.y);

/** Second tap on the previewed hex with the same attack side acts; everything else (re)previews. */
export function resolveBattleTap(preview: TapPreview | null, plan: TapPlan): TapVerdict {
  if (!plan.legal || !preview) return "preview";
  if (!sameHex(preview.hex, plan.hex)) return "preview";
  return sameHex(preview.from, plan.from) ? "act" : "preview";
}

/** Remembers the last preview between taps; cleared when the action is sent or the turn changes. */
export class TapConfirm {
  private preview: TapPreview | null = null;

  tap(plan: TapPlan): TapVerdict {
    const verdict = resolveBattleTap(this.preview, plan);
    this.preview = verdict === "preview" && plan.legal ? { hex: plan.hex, from: plan.from } : null;
    return verdict;
  }

  clear(): void {
    this.preview = null;
  }

  get current(): TapPreview | null {
    return this.preview;
  }
}

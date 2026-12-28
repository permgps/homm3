// Touch battle input: a finger has no hover, so the first tap on a target only previews the action (highlight, way,
// heal amount, hit chance) and a second tap on the same target confirms it: a move, a cast, the tent's heal, the
// catapult's shot and a tactics placement. A strike has an aim of its own (aim.ts). Mouse clicks act at once.
import type { Hex } from "../../game";

/** What a tap aims: the kind of battle action it would perform. */
export type TapKind = "move" | "cast" | "heal" | "catapult" | "tactics";

export interface TapPlan {
  hex: Hex;
  /** The planned action is legal right now (player's turn, valid target). */
  legal: boolean;
  /** The kind of action aimed (absent: as before, any kind on this hex). */
  kind?: TapKind;
  /** What exactly is aimed beyond the hex: the spell, the healed stack, the wall part, the placed stack. */
  key?: string;
}

export interface TapPreview {
  hex: Hex;
  kind?: TapKind;
  key?: string;
}

export type TapVerdict = "preview" | "act";

const sameHex = (a: Hex, b: Hex) => a.x === b.x && a.y === b.y;

/** A second tap on the previewed target (same hex, kind and key) acts; everything else (re)previews. */
export function resolveBattleTap(preview: TapPreview | null, plan: TapPlan): TapVerdict {
  if (!plan.legal || !preview) return "preview";
  return sameHex(preview.hex, plan.hex) && preview.kind === plan.kind && preview.key === plan.key ? "act" : "preview";
}

/** Remembers the last preview between taps; cleared when the action is sent or the turn changes. */
export class TapConfirm {
  private preview: TapPreview | null = null;

  tap(plan: TapPlan): TapVerdict {
    const verdict = resolveBattleTap(this.preview, plan);
    this.preview = verdict === "preview" && plan.legal ? { hex: plan.hex, kind: plan.kind, key: plan.key } : null;
    return verdict;
  }

  clear(): void {
    this.preview = null;
  }

  get current(): TapPreview | null {
    return this.preview;
  }
}

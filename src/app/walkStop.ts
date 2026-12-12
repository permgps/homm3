// Which presses stop the walking hero. DOM-free and clock-free: the caller says whether a hero walks and
// gives each press its timestamp, so the rule is unit-tested (docs/controls.md, «Stop moving»).

/** A press within this time (ms) of the previous stopping one belongs to it: impatient clicks never send the hero on. */
export const STOP_BURST_MS = 400;

export class WalkStop {
  /** Timestamp of the last press that was taken; -Infinity when there is none. */
  private last = Number.NEGATIVE_INFINITY;

  /**
   * A press anywhere in the game at time `t`. True when it only stops the hero (or repeats such a press) and
   * must do nothing else; false when it is an ordinary press.
   */
  press(walking: boolean, t: number): boolean {
    if (!walking && t - this.last >= STOP_BURST_MS) return false;
    this.last = t;
    return true;
  }

  /** Forgets the last stop (a new or loaded game). */
  reset(): void {
    this.last = Number.NEGATIVE_INFINITY;
  }
}

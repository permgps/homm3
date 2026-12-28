// Who does the damage of a bench battle. docs/mechanics/battle-zones.md#bench
import type { BattleState } from "../core";
import type { BattleEvent } from "../battle";

export interface DamageCounts {
  /** The damage of the shots of creature stacks. */
  shots: number;
  /** The damage of all strikes: blows, retaliations, shots (the ballista's among them) and breaths along a line. */
  all: number;
}

export const noDamage = (): DamageCounts => ({ shots: 0, all: 0 });

/** The damage counted from the events of a battle; `begun` is the battle before its first action. */
export function damageCounts(begun: BattleState, events: readonly BattleEvent[]): DamageCounts {
  const machines = new Set(begun.units.filter((u) => u.machine !== null).map((u) => u.id));
  const counts = noDamage();
  for (const e of events) {
    if (e.type === "breathHit") counts.all += e.damage;
    if (e.type !== "strike") continue;
    counts.all += e.damage;
    if (e.ranged && !machines.has(e.attackerId)) counts.shots += e.damage;
  }
  return counts;
}

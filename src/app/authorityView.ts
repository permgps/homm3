// What a screen with armies says of Authority and of stacks ready for their next stage. The weights and whether they fit
// are the core's (transferAuthority, swapAuthority, stackReady); this only gathers them for the stack that was picked.
import { stackReady, swapAuthority, transferAuthority, MAX_ARMY_SLOTS, type ArmyRef, type ArmySlot, type AuthorityChange, type GameState } from "../game";
import { creatureName, t } from "../i18n";

export const armyKey = (ref: ArmyRef): string => (ref.kind === "hero" ? `hero:${ref.heroId}` : `garrison:${ref.townId}`);

export interface PickForecast {
  /** By hero id: what a plain transfer of the picked stack would make of that hero's army. */
  transfer: Map<number, AuthorityChange>;
  /** By "army key:slot" of a stack it could change places with: the changes, in the order of the armies given. */
  swaps: Map<string, AuthorityChange[]>;
}

const NOTHING: PickForecast = { transfer: new Map(), swaps: new Map() };

/** `armies`: those the screen shows, in the order it shows them; `picked`: the stack picked among them, or null. */
export function pickForecast(state: GameState, armies: readonly ArmyRef[], picked: { ref: ArmyRef; slot: number } | null): PickForecast {
  if (!picked) return NOTHING;
  const result: PickForecast = { transfer: new Map(), swaps: new Map() };
  const order: number[] = armies.flatMap((ref) => (ref.kind === "hero" ? [ref.heroId] : []));
  for (const to of armies) {
    for (const change of transferAuthority(state, picked.ref, picked.slot, to)) result.transfer.set(change.heroId, change);
    for (let slot = 0; slot < MAX_ARMY_SLOTS; slot++) {
      const changes = swapAuthority(state, picked.ref, picked.slot, to, slot);
      if (changes?.length) result.swaps.set(`${armyKey(to)}:${slot}`, changes.sort((a, b) => order.indexOf(a.heroId) - order.indexOf(b.heroId)));
    }
  }
  return result;
}

/** The names of the stacks ready for their next stage, each once; "" for none. */
export function readyNames(stacks: readonly ArmySlot[]): string {
  return [...new Set(stacks.filter(stackReady).map((s) => creatureName(s.creature)))].join(", ");
}

/** A slot's label with the words of the mark after it. */
export function withReady(label: string, stack: ArmySlot): string {
  return stackReady(stack) ? `${label}, ${t.ready.words}` : label;
}

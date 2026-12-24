// The loss of the human's towns, told by a toast: which it owned before a command, and which the command's events took.
import type { GameEvent, GameState } from "../game";
import { t } from "../i18n";
import { isSilent, silence } from "./captivity/news";
import { toast } from "./feedback";

/** The ids of the towns the player owns now. */
export function townsOf(state: GameState, playerId: number): Set<number> {
  return new Set(state.objects.filter((o) => o.kind === "town" && o.owner === playerId).map((o) => o.id));
}

/** Toasts the loss of each of `ownTowns` (the player's towns before the events) that the events capture. */
export function toastLostTowns(state: GameState, events: readonly GameEvent[], ownTowns: ReadonlySet<number>): void {
  for (const e of events) {
    if (e.type !== "townCaptured" || !ownTowns.has(e.objectId) || isSilent(e)) continue;
    const attacker = state.heroes.find((h) => h.id === e.heroId)?.name ?? "";
    toast(state.lands ? t.lands.events.lost(attacker, e.name) : t.events.townLost(e.name), "town");
    // Told here: the presenter of the taken region says nothing more.
    for (const other of events) if (other.type === "regionTaken" && other.regionId === e.objectId) silence(other);
  }
}

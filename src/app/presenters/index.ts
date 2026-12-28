// Event routing: each core module that owns events has one presenter (an
// exhaustive handler map) registered here with its event registry. Battle
// events are not routed here: the battle session plays them (presenters/battle.ts).
import { ADVENTURE_EVENT_TYPES, HERO_EVENT_TYPES, LANDS_EVENT_TYPES, MAGIC_EVENT_TYPES, SESSION_EVENT_TYPES, TOWN_EVENT_TYPES, isBattleEvent, type GameEvent } from "../../game";
import { HANDLERS as ADVENTURE_HANDLERS, type PresenterHost } from "./adventure";
import { HERO_HANDLERS } from "./hero";
import { LANDS_HANDLERS } from "./lands";
import { MAGIC_HANDLERS } from "./magic";
import { HANDLERS as SESSION_HANDLERS } from "./session";
import { TOWN_HANDLERS } from "./town";

export type { PresenterHost } from "./adventure";

type AnyHandler = (e: never, host: PresenterHost, events: readonly GameEvent[]) => void | Promise<void>;

/** One entry per event-owning module: its registry and its handler map. */
const PRESENTERS: readonly { types: Record<string, true>; handlers: Record<string, AnyHandler> }[] = [
  { types: ADVENTURE_EVENT_TYPES, handlers: ADVENTURE_HANDLERS },
  { types: HERO_EVENT_TYPES, handlers: HERO_HANDLERS },
  { types: TOWN_EVENT_TYPES, handlers: TOWN_HANDLERS },
  { types: MAGIC_EVENT_TYPES, handlers: MAGIC_HANDLERS },
  { types: SESSION_EVENT_TYPES, handlers: SESSION_HANDLERS },
  { types: LANDS_EVENT_TYPES, handlers: LANDS_HANDLERS },
];

/**
 * Presents events in order, waiting for each dialog. Battle events are played by the battle session. When a dialog's
 * answer starts another game, the rest of the old one's events are dropped.
 */
export async function presentEvents(host: PresenterHost, events: GameEvent[]): Promise<void> {
  // A new or loaded game has its own list of players.
  const game = host.world?.state.players;
  for (const e of events) {
    if (host.world?.state.players !== game) return;
    if (isBattleEvent(e)) continue;
    const entry = PRESENTERS.find((p) => e.type in p.types);
    if (entry) await entry.handlers[e.type](e as never, host, events);
  }
}

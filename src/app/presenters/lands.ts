// Events of the regions mode → toasts. Every LandsEvent type has an entry in LANDS_HANDLERS (the compiler enforces it).
import { regionView, type GameState, type LandsEvent } from "../../game";
import { t } from "../../i18n";
import { audio } from "../audio";
import { isSilent } from "../captivity/news";
import { toast } from "../feedback";
import type { PresenterHost } from "./adventure";

type Handler<K extends LandsEvent["type"]> = (e: Extract<LandsEvent, { type: K }>, host: PresenterHost) => void | Promise<void>;
type Handlers = { [K in LandsEvent["type"]]: Handler<K> };

const isHuman = (state: GameState, playerId: number): boolean => state.players.find((p) => p.id === playerId)?.isHuman ?? false;

export const LANDS_HANDLERS: Handlers = {
  // Only the human's own hero: where another player's hero went is not told.
  heroMovedToRegion: (e, host) => {
    const { state } = host.world;
    const hero = state.heroes.find((h) => h.id === e.heroId);
    const town = state.objects.find((o) => o.kind === "town" && o.id === e.regionId);
    if (!hero || town?.kind !== "town" || !isHuman(state, hero.owner)) return;
    toast(t.lands.moved(hero.name, town.name), "hero", hero.defId);
    if (e.stayed) toast(t.authority.stayed(town.name, e.stayed), "town");
  },

  // The event names no player: it is of the one whose turn it is.
  campaignBegun: (e, host) => {
    if (!isHuman(host.world.state, host.world.state.currentPlayer)) return;
    audio.play("confirm");
    toast(t.lands.campaignBegun(e.turn), "battle");
  },

  // Only what the human sees after it: a region beside its own land. Its own hero's capture has the window of townCaptured.
  regionTaken: (e, host) => {
    const { state } = host.world;
    if (isSilent(e)) return;
    const human = state.players.find((p) => p.isHuman);
    const hero = state.heroes.find((h) => h.id === e.heroId);
    if (!human || !hero || e.playerId === human.id) return;
    const region = regionView(state, human.id, e.regionId);
    if (region.known) toast(t.lands.taken(hero.name, region.name), "town", hero.defId);
  },
};

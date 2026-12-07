// Town events → toasts and sounds. Every TownEvent type has an entry in
// TOWN_HANDLERS (the compiler enforces it). The map, the panels and the town
// screen re-render from the state after each command.
import { type TownEvent, type World } from "../../game";
import { creatureName, t } from "../../i18n";
import { audio } from "../audio";
import { toast } from "../feedback";
import type { PresenterHost } from "./adventure";

type Handler<K extends TownEvent["type"]> = (e: Extract<TownEvent, { type: K }>, host: PresenterHost) => void | Promise<void>;
type Handlers = { [K in TownEvent["type"]]: Handler<K> };

/** The town's object, or undefined when it is gone. */
function townOf(world: World, townId: number) {
  const obj = world.state.objects.find((o) => o.id === townId);
  return obj?.kind === "town" ? obj : undefined;
}

/** Whether the town belongs to the human player watching the screen. */
function isOwnTown(world: World, townId: number): boolean {
  const town = townOf(world, townId);
  return town !== undefined && town.owner !== null && world.state.players[town.owner]?.isHuman === true;
}

export const TOWN_HANDLERS: Handlers = {
  buildingBuilt: (e, host) => {
    const town = townOf(host.world, e.townId);
    if (!town) return;
    audio.play("confirm");
    toast(t.town.built(town.name, t.buildings[town.faction]?.[e.building]?.name ?? e.building), "town");
  },

  // Growth comes with the new week: a line per own town.
  townGrowth: (e, host) => {
    if (!isOwnTown(host.world, e.townId)) return;
    toast(t.town.grew(townOf(host.world, e.townId)!.name), "town");
  },

  creaturesRecruited: (e) => {
    audio.play("coins");
    toast(t.town.recruited(creatureName(e.creature), e.count), "town");
  },

  stackUpgraded: (e) => {
    audio.play("magic");
    toast(t.town.upgraded(creatureName(e.from), creatureName(e.to), e.count), "town");
  },
};

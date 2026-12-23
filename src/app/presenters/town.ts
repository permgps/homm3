// Town events → toasts and sounds. Every TownEvent type has an entry in
// TOWN_HANDLERS (the compiler enforces it). The map, the panels and the town
// screen re-render from the state after each command; the handlers also tell the open town screen to redraw.
import { DAYS_PER_WEEK, HERO_DEF_NAMES, HERO_HIRE_COST, type HeroDefId, type TownEvent, type WarMachineId, type World } from "../../game";
import { creatureName, t } from "../../i18n";
import { audio } from "../audio";
import { viewerId } from "../describe";
import { toast } from "../feedback";
import { refreshTownScreen } from "../town/townController";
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

const defName = (defId: string): string => HERO_DEF_NAMES[defId as HeroDefId] ?? defId;

/** Tells the human what became of a hero that was held. */
function tell(text: string, sound: "confirm" | "error" | "coins"): void {
  audio.play(sound, sound === "error" ? 0.5 : undefined);
  toast(text, "hero");
}

/** The human's hero is free: it waits in the tavern, or out of sight when both places are kept for others. */
function tellFreed(world: World, defId: string, text: string): void {
  const offered = world.state.players[viewerId(world.state)]?.tavern.includes(defId);
  tell(offered ? text : t.captivity.ourWaits(defName(defId)), "confirm");
}

/** A hero that is back on the map makes the level-up choices that waited while it was held. */
async function backOnMap(host: PresenterHost, heroId: number): Promise<void> {
  const hero = host.world.state.heroes.find((h) => h.id === heroId);
  if (hero && hero.owner === viewerId(host.world.state) && hero.levelUps.length > 0) await host.showLevelUp(heroId);
}

export const TOWN_HANDLERS: Handlers = {
  buildingBuilt: (e, host) => {
    const town = townOf(host.world, e.townId);
    refreshTownScreen({ townId: e.townId, building: e.building });
    if (!town) return;
    audio.play("build");
    toast(t.town.built(town.name, t.buildings[town.faction]?.[e.building]?.name ?? e.building), "town");
  },

  // Growth comes with the new week: a line per own town.
  townGrowth: (e, host) => {
    refreshTownScreen();
    if (!isOwnTown(host.world, e.townId)) return;
    toast(t.town.grew(townOf(host.world, e.townId)!.name), "town");
  },

  creaturesRecruited: (e) => {
    refreshTownScreen();
    audio.play("recruit");
    toast(t.town.recruited(creatureName(e.creature), e.count), "town");
  },

  stackUpgraded: (e) => {
    refreshTownScreen();
    audio.play("magic");
    toast(t.town.upgraded(creatureName(e.from), creatureName(e.to), e.count), "town");
  },

  resourcesTraded: (e) => {
    refreshTownScreen();
    audio.play("coins");
    toast(t.town.traded(e.gave, t.resources[e.give], e.got, t.resources[e.take]), "town");
  },

  heroHired: (e, host) => {
    refreshTownScreen();
    const hero = host.world.state.heroes.find((h) => h.id === e.heroId);
    const town = townOf(host.world, e.townId);
    if (!hero || !town) return;
    audio.play("confirm");
    toast(t.town.heroHired(hero.name, town.name), "hero");
    return backOnMap(host, e.heroId);
  },

  // A weekly redraw is told once, to the human player; a place refilled after a hire needs no line.
  tavernRefreshed: (e, host) => {
    refreshTownScreen();
    const { state } = host.world;
    if (!state.players.find((p) => p.id === e.playerId)?.isHuman || state.day % DAYS_PER_WEEK !== 0) return;
    toast(t.town.tavernRefreshed, "town");
  },

  warMachineBought: (e, host) => {
    refreshTownScreen();
    const hero = host.world.state.heroes.find((h) => h.id === e.heroId);
    audio.play("coins");
    toast(t.town.machineBought(t.warMachines[e.machine as WarMachineId]?.name ?? e.machine, hero?.name ?? ""), "town");
  },

  townHeroesSwapped: (e, host) => {
    refreshTownScreen();
    const town = townOf(host.world, e.townId);
    if (!town) return;
    audio.play("click");
    toast(t.town.heroesSwapped(town.name), "town");
  },

  // The guild shelves re-render from the state; a roll needs no line.
  guildSpellsRolled: () => refreshTownScreen(),

  spellBookBought: (e, host) => {
    refreshTownScreen();
    const hero = host.world.state.heroes.find((h) => h.id === e.heroId);
    audio.play("coins");
    toast(t.magic.bookBought(hero?.name ?? ""), "hero");
  },

  // Captives: only what concerns the human's own heroes and the heroes it holds is told, whoever's turn it is.
  heroCaptured: (e, host) => {
    refreshTownScreen();
    const me = viewerId(host.world.state);
    const town = townOf(host.world, e.townId)?.name ?? "";
    const c = t.captivity;
    if (e.owner === me) tell((e.cause === "battle" ? c.ourTaken : c.ourPassed)(defName(e.defId), town), "error");
    else if (e.holder === me) tell((e.cause === "battle" ? c.weTook : c.weGot)(defName(e.defId), town), "confirm");
  },

  heroRansomed: (e, host) => {
    refreshTownScreen();
    const { state } = host.world;
    const me = viewerId(state);
    const name = state.heroes.find((h) => h.id === e.heroId)?.name ?? "";
    if (e.owner === me) tell(t.captivity.ourRansomed(name, e.price), "coins");
    else if (e.holder === me) tell(t.captivity.theirsRansomed(name, e.price), "coins");
    return backOnMap(host, e.heroId);
  },

  captiveJoined: (e, host) => {
    refreshTownScreen();
    const { state } = host.world;
    const me = viewerId(state);
    const name = state.heroes.find((h) => h.id === e.heroId)?.name ?? "";
    if (e.owner === me) tell(t.captivity.joinedUs(name), "confirm");
    else if (e.formerOwner === me) tell(t.captivity.leftUs(name), "error");
    return backOnMap(host, e.heroId);
  },

  captiveReleased: (e, host) => {
    refreshTownScreen();
    const me = viewerId(host.world.state);
    const name = defName(e.defId);
    if (e.owner === me) tellFreed(host.world, e.defId, t.captivity.ourFreed(name));
    else if (e.holder === me) tell(e.cause === "released" ? t.captivity.released(name) : t.captivity.lostWithTown(name), e.cause === "released" ? "confirm" : "error");
  },

  captiveEscaped: (e, host) => {
    refreshTownScreen();
    const me = viewerId(host.world.state);
    const name = defName(e.defId);
    if (e.owner === me) tellFreed(host.world, e.defId, t.captivity.ourEscaped(name));
    else if (e.holder === me) tell(t.captivity.theirsEscaped(name), "error");
  },

  captiveReady: (e, host) => {
    refreshTownScreen();
    const { state } = host.world;
    const captive = state.captives.find((c) => c.hero.id === e.heroId);
    const me = viewerId(state);
    if (captive?.holder === me) tell(t.captivity.readyForUs(captive.hero.name, HERO_HIRE_COST), "confirm");
    else if (captive?.hero.owner === me) tell(t.captivity.readyToLeave(captive.hero.name), "error");
  },
};

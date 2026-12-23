// Town events → toasts and sounds. Every TownEvent type has an entry in
// TOWN_HANDLERS (the compiler enforces it). The map, the panels and the town
// screen re-render from the state after each command; the handlers also tell the open town screen to redraw.
import { DAYS_PER_WEEK, HERO_DEF_NAMES, WOUND_DAYS, WOUND_MOVEMENT_PERCENT, hasTavern, type ErrandGain, type HeroDefId, type TownEvent, type WarMachineId, type World } from "../../game";
import { creatureName, errandText, t } from "../../i18n";
import { audio } from "../audio";
import { captivityMessage, type CaptivityEvent } from "../captivity/messages";
import { isSilent } from "../captivity/news";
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

/** Toasts what became of a hero that was held, unless the window of messages or the result window tells it. */
function tell(world: World, e: CaptivityEvent): void {
  if (isSilent(e)) return;
  const message = captivityMessage(world.state, e, viewerId(world.state));
  if (!message) return;
  audio.play(message.sound, message.sound === "error" ? 0.5 : undefined);
  toast(message.text, "hero");
}

const defName = (defId: string): string => HERO_DEF_NAMES[defId as HeroDefId] ?? defId;

/** One thing a hero brought from an errand, as the message about its return lists it. */
function gainText(g: ErrandGain): string {
  const { gain } = t.errands;
  switch (g.kind) {
    case "experience":
      return gain.experience(g.amount);
    case "gold":
      return gain.gold(g.amount);
    case "resource":
      return gain.resource(t.resources[g.resource], g.amount);
    case "creatures":
      return (g.to === "army" ? gain.army : gain.garrison)(creatureName(g.creature), g.count);
    case "artifact":
      return gain.artifact((t.artifacts as Record<string, { name: string }>)[g.artifact]?.name ?? g.artifact);
    case "primary":
      return gain.primary(t.primary[g.skill], g.amount);
    case "hero":
      return gain.hero(defName(g.heroDefId));
  }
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

  // Captives: only what concerns the human's own heroes and the heroes it holds is told (captivity/messages.ts).
  heroCaptured: (e, host) => {
    refreshTownScreen();
    tell(host.world, e);
  },

  heroRansomed: (e, host) => {
    refreshTownScreen();
    tell(host.world, e);
    return backOnMap(host, e.heroId);
  },

  captiveJoined: (e, host) => {
    refreshTownScreen();
    tell(host.world, e);
    return backOnMap(host, e.heroId);
  },

  captiveReleased: (e, host) => {
    refreshTownScreen();
    tell(host.world, e);
  },

  captiveEscaped: (e, host) => {
    refreshTownScreen();
    tell(host.world, e);
  },

  captiveReady: (e, host) => {
    refreshTownScreen();
    tell(host.world, e);
  },

  // Errands: only the human's own board and heroes are spoken of; nobody is told of a computer player's.
  errandsRefreshed: (e, host) => {
    refreshTownScreen();
    const { state } = host.world;
    const reads = state.objects.some((o) => o.kind === "town" && o.owner === e.playerId && hasTavern(state, o.id));
    if (e.playerId !== viewerId(state) || !reads) return;
    toast(state.day % DAYS_PER_WEEK === 0 ? t.errands.refreshed : t.errands.nextStep, "town");
  },

  heroSentOnErrand: (e, host) => {
    refreshTownScreen();
    const { state } = host.world;
    const hero = state.absences.find((a) => a.hero.id === e.heroId)?.hero;
    if (!hero || e.owner !== viewerId(state)) return;
    audio.play("confirm");
    toast(t.errands.sent(hero.name, errandText(e.errand, e.step)?.title ?? e.errand, e.returnDay - state.day), "hero");
  },

  // The levels a success brought come as their own events after this one.
  heroReturned: (e, host) => {
    refreshTownScreen();
    if (e.owner !== viewerId(host.world.state)) return;
    const name = defName(e.defId);
    if (e.outcome === "noTown") {
      audio.play("error", 0.5);
      toast(t.errands.noTown(name), "hero");
      return;
    }
    audio.play(e.outcome === "success" ? "confirm" : "error", e.outcome === "success" ? undefined : 0.5);
    toast(t.errands.returned(name, townOf(host.world, e.townId ?? -1)?.name ?? "", errandText(e.errand, e.step)?.[e.outcome] ?? ""), "hero");
    if (e.outcome === "wound") toast(t.errands.woundNote(-WOUND_MOVEMENT_PERCENT, WOUND_DAYS), "hero");
    if (e.reward.length > 0) toast(t.errands.gains(e.reward.map(gainText)), "gold");
  },
};

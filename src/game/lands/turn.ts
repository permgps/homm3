// The turn of the regions mode: which command belongs to which phase, a hero's way between own regions, the end of the
// gathering. The end of the turn and the week are the session's (session/turns.ts), run with seven days.
// docs/mechanics/war-of-lands.md#what-we-adopt
import { regionOf, roadsFrom, type ArmySlot, type CommandOutcome, type CommandType, type GameState, type Hero, type Rejection, type TownObject } from "../core";
import { getTown, joinedArmy, visitingPlaceTaken, type TownEvent } from "../town";
import type { HeroEvent } from "../hero";
import type { MagicEvent } from "../magic";
import { enterTown } from "../adventure";
import type { LandsEvent } from "./events";

/** When a command is accepted: in the gathering only, in both phases, or not in this mode. */
type When = "gathering" | "always" | "never";

/** Every command of the game; the Record type makes the compiler ask where a new one belongs. */
const COMMAND_PHASES: Record<CommandType, When> = {
  build: "gathering",
  recruit: "gathering",
  upgradeStack: "gathering",
  trade: "gathering",
  hireHero: "gathering",
  buyWarMachine: "gathering",
  buySpellBook: "gathering",
  sendOnErrand: "gathering",
  ransomHero: "gathering",
  recruitCaptive: "gathering",
  moveStack: "gathering",
  splitArmyStack: "gathering",
  swapTownHeroes: "gathering",
  equipArtifact: "gathering",
  unequipArtifact: "gathering",
  disassembleArtifact: "gathering",
  transferArtifact: "gathering",
  moveHeroToRegion: "gathering",
  beginCampaign: "gathering",
  chooseLevelUpSkill: "always",
  chooseRank: "always",
  releaseCaptive: "always",
  setRansomAllowed: "always",
  dismissHero: "always",
  endTurn: "always",
  cheatGrantResources: "always",
  cheatGrantExperience: "always",
  cheatEliminatePlayer: "always",
  // Refused before this table is asked while there is no battle.
  battleAction: "always",
  // The commands of a walked map.
  planRoute: "never",
  moveStep: "never",
  setAsleep: "never",
  resolveChest: "never",
  resolveVisit: "never",
  startBattle: "never",
  quickBattle: "never",
  castAdventureSpell: "never",
  recruitAtDwelling: "never",
  acceptJoin: "never",
  declineJoin: "never",
  letFlee: "never",
  cheatRevealMap: "never",
  // Declared, but the battle for a region is not built yet.
  attackRegion: "never",
};

/** The commands that only a game of regions knows. */
const LANDS_COMMANDS: ReadonlySet<CommandType> = new Set<CommandType>(["moveHeroToRegion", "beginCampaign", "attackRegion"]);

/**
 * Why the kind of command is refused by the mode and its phase, or null: "rule" for a command this mode does not have
 * (in an ordinary game: the commands of this mode), "wrongPhase" for one of the gathering given in the campaign. Pure.
 */
export function landsRefusal(state: GameState, type: CommandType): Rejection | null {
  if (!state.lands) return LANDS_COMMANDS.has(type) ? "rule" : null;
  const when = COMMAND_PHASES[type];
  if (when === "never") return "rule";
  return when === "gathering" && state.lands.phase !== "gathering" ? "wrongPhase" : null;
}

/** Where a hero that comes to the region would stand: at the gates while they are free, else inside with the garrison's stacks in its army; null without room. */
function placeFor(state: GameState, hero: Hero, town: TownObject): { inside: boolean; army: ArmySlot[] } | null {
  if (!visitingPlaceTaken(state, town)) return { inside: false, army: hero.army };
  const army = town.garrisonHeroId === null ? joinedArmy(hero.army, town.garrison) : null;
  return army && { inside: true, army };
}

/** The region whose gates or garrison the hero holds. */
function townOfHero(state: GameState, heroId: number): TownObject | undefined {
  return state.objects.find((o): o is TownObject => o.kind === "town" && (o.visitingHeroId === heroId || o.garrisonHeroId === heroId));
}

/**
 * Why the hero may not go to the region, or null when moveHeroToRegion would be accepted (the phase and the hero's
 * owner are checked by dispatch). "invalid": no such hero or region; "rule": the region is not its player's, or the
 * hero is there already; "noWay": no chain of its player's regions leads there; "regionFull": two heroes stand there,
 * or one does and the garrison's stacks do not fit into the coming army. Pure.
 */
export function regionMoveRefusal(state: GameState, heroId: number, regionId: number): Rejection | null {
  const hero = state.heroes.find((h) => h.id === heroId);
  const town = getTown(state, regionId);
  const from = townOfHero(state, heroId);
  if (!hero || !from || !town || !state.lands || !regionOf(state, regionId)) return "invalid";
  if (town.owner !== hero.owner || town.id === from.id) return "rule";
  const own = (id: number) => getTown(state, id)?.owner === hero.owner;
  if (!roadsFrom(state.lands.regions, from.id, own).has(town.id)) return "noWay";
  return placeFor(state, hero, town) ? null : "regionFull";
}

/**
 * Moves the hero, visiting or garrison, to another own region with its whole army, at any distance: to the visiting
 * place, else to the garrison place, taking the garrison's stacks as swapTownHeroes does. It then has what a visit of
 * the own town gives. Emits heroMovedToRegion. Mutates after validating.
 */
export function moveHeroToRegion(state: GameState, cmd: { heroId: number; regionId: number }): CommandOutcome<LandsEvent | TownEvent | HeroEvent | MagicEvent> {
  const refusal = regionMoveRefusal(state, cmd.heroId, cmd.regionId);
  if (refusal !== null) return { ok: false, reason: refusal };
  const hero = state.heroes.find((h) => h.id === cmd.heroId)!;
  const town = getTown(state, cmd.regionId)!;
  const place = placeFor(state, hero, town)!;
  const from = townOfHero(state, hero.id)!;
  if (from.visitingHeroId === hero.id) from.visitingHeroId = null;
  else from.garrisonHeroId = null;
  hero.army = place.army;
  hero.x = town.x;
  hero.y = town.y;
  hero.path = [];
  if (place.inside) {
    town.garrison = [];
    town.garrisonHeroId = hero.id;
  } else town.visitingHeroId = hero.id;
  return { ok: true, events: [{ type: "heroMovedToRegion", heroId: hero.id, regionId: town.id }, ...enterTown(state, hero, town)] };
}

/** Ends the gathering of the present player: its commands are refused until its next turn. Emits campaignBegun. Mutates. */
export function beginCampaign(state: GameState): CommandOutcome<LandsEvent> {
  if (!state.lands) return { ok: false, reason: "rule" };
  if (state.lands.phase !== "gathering") return { ok: false, reason: "wrongPhase" };
  state.lands.phase = "campaign";
  return { ok: true, events: [{ type: "campaignBegun", turn: state.lands.turn }] };
}

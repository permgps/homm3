// What a player may know of a region: the one place that decides it. The screen and the computer player both read it.
// docs/mechanics/war-of-lands.md#formula
import { regionOf, type ArmySlot, type GameState, type Hero, type Point, type Resources, type TerrainId } from "../core";
import { RESOURCE_IDS, type FactionId } from "../content";
import { DAYS_PER_WEEK } from "../config";
import { mineShare, visibleArmy, type ArmyView } from "../adventure";
import { fortLevel, garrisonHero, getTown, townYield, visitingHero } from "../town";

/** What a player may know of a region; `known` is null for one that is neither its own nor beside an own one. */
export interface RegionView {
  regionId: number;
  name: string;
  outline: Point[];
  neighbours: number[];
  known: null | {
    owner: number | null;
    terrain: TerrainId;
    faction: FactionId;
    fortification: 0 | 1 | 2 | 3;
    buildings: string[];
    /** What the region gives its owner in a turn, before the percentage of a computer player's difficulty. */
    income: Resources;
    garrison: ArmySlot[];
    /** The hero at the gates first, then the one inside; the army as visibleArmy shows it. */
    heroes: { heroId: number; defId: string; level: number; ranks: string[]; place: "visiting" | "garrison"; army: ArmyView }[];
    captives: { defId: string; level: number }[];
  };
}

/**
 * What `playerId` may know of the region: its name, shape and neighbours always; all the rest only of its own regions and
 * of those a road joins to one of them. The heroes' armies are what visibleArmy shows. An unknown id gives an empty view.
 * Copies only: changing the view changes nothing. Pure.
 */
export function regionView(state: GameState, playerId: number, regionId: number): RegionView {
  const region = regionOf(state, regionId);
  const town = getTown(state, regionId);
  if (!region || !town) return { regionId, name: "", outline: [], neighbours: [], known: null };
  const own = (id: number) => getTown(state, id)?.owner === playerId;
  const view: RegionView = { regionId, name: town.name, outline: region.outline.map((p) => ({ ...p })), neighbours: [...region.neighbours], known: null };
  if (!own(regionId) && !region.neighbours.some(own)) return view;

  const daily = townYield(state, regionId);
  const income = mineShare(region.terrain);
  for (const r of RESOURCE_IDS) income[r] += daily[r] * DAYS_PER_WEEK;
  const heroIn = (hero: Hero | undefined, place: "visiting" | "garrison") =>
    hero ? [{ heroId: hero.id, defId: hero.defId, level: hero.level, ranks: [...hero.ranks], place, army: visibleArmy(state, playerId, { kind: "hero", heroId: hero.id }) }] : [];
  view.known = {
    owner: town.owner,
    terrain: region.terrain,
    faction: town.faction,
    fortification: fortLevel(state, regionId),
    buildings: [...town.built],
    income,
    garrison: town.garrison.map((s) => ({ ...s })),
    heroes: [...heroIn(visitingHero(state, town), "visiting"), ...heroIn(garrisonHero(state, town), "garrison")],
    captives: state.captives.filter((c) => c.townId === regionId).map((c) => ({ defId: c.hero.defId, level: c.hero.level })),
  };
  return view;
}

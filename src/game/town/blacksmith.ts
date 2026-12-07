// The blacksmith: buying a war machine for a hero of the town.
// docs/mechanics/blacksmith.md#formula
import type { CommandOutcome, GameState } from "../core";
import { FACTIONS, WAR_MACHINES, isWarMachineId } from "../content";
import { activeBuildings, buildingDef, getTown } from "./buildings";
import { garrisonHero, visitingHero } from "./defense";
import type { TownEvent } from "./events";

/**
 * Buys `machine` at the town's blacksmith for the town's visiting or garrison
 * hero and puts it in the hero's slot of that machine. Refused: "invalid" for
 * an unknown town or machine id; "rule" when the hero is not one of the town's
 * two heroes, the town has no active blacksmith, the faction's blacksmith does
 * not sell the machine (never the catapult) or the hero already has one of
 * that kind; "resources" when the owner's gold is below its price. Emits
 * warMachineBought. Mutates after validating.
 */
export function buyWarMachine(state: GameState, cmd: { townId: number; heroId: number; machine: string }): CommandOutcome<TownEvent> {
  const town = getTown(state, cmd.townId);
  if (!town || town.owner === null || !isWarMachineId(cmd.machine)) return { ok: false, reason: "invalid" };
  const machine = cmd.machine;
  const hero = [visitingHero(state, town), garrisonHero(state, town)].find((h) => h !== undefined && h.id === cmd.heroId);
  if (!hero) return { ok: false, reason: "rule" };
  const smithy = activeBuildings(state, town.id).some((id) => buildingDef(town, id)?.effects.some((e) => e.kind === "blacksmith"));
  if (!smithy) return { ok: false, reason: "rule" };
  if (!(FACTIONS[town.faction]?.blacksmithMachines ?? []).includes(machine)) return { ok: false, reason: "rule" };
  if (hero.artifacts.equipped[machine] !== undefined) return { ok: false, reason: "rule" };
  const owner = state.players[town.owner];
  const price = WAR_MACHINES[machine].price;
  if (owner.resources.gold < price) return { ok: false, reason: "resources" };
  owner.resources.gold -= price;
  hero.artifacts.equipped[machine] = machine;
  return { ok: true, events: [{ type: "warMachineBought", townId: town.id, heroId: hero.id, machine, price }] };
}

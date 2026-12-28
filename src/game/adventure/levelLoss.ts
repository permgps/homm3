// What a player is told before a command that thins a stack out: the increases and the readiness its merge would cost.
// docs/mechanics/creature-growth-paths.md#formula
import type { Command, GameState } from "../core";
import { freshStack } from "../content";
import { mergeLosses, moveLosses, type LevelLoss } from "../hero";
import { garrisonHero, garrisonRow, getTown, visitingHero } from "../town";
import { getDwelling } from "./dwellings";
import { packStack } from "./encounter";
import { findHero } from "./heroes";
import { getObject } from "./objects";

/**
 * The stacks that the command would leave without an increase of their level, or without the readiness for the next stage, that the best of those merged into them had: a hire in a
 * town or at a map dwelling, a move or an exchange, a hero's entry into the garrison, also from another region, a stack that joins. Empty for
 * every other command. It does not check whether the command may be given; levelLoss.test.ts holds it against what each
 * command really does. Pure.
 */
export function levelLosses(state: GameState, cmd: Command): LevelLoss[] {
  switch (cmd.type) {
    case "recruit": {
      const town = getTown(state, cmd.townId);
      const army = town && (cmd.to === "visiting" ? visitingHero(state, town)?.army : garrisonRow(state, town));
      return army ? mergeLosses(army, [freshStack(cmd.creature, cmd.count)]) : [];
    }
    case "recruitAtDwelling": {
      const hero = findHero(state, cmd.heroId);
      const dwelling = getDwelling(state, cmd.objectId);
      return hero && dwelling ? mergeLosses(hero.army, [freshStack(dwelling.creature, cmd.count)]) : [];
    }
    case "moveStack":
      return moveLosses(state, cmd.from, cmd.fromSlot, cmd.to, cmd.toSlot);
    case "swapTownHeroes": {
      const town = getTown(state, cmd.townId);
      const visitor = town && visitingHero(state, town);
      // Only a hero that enters an empty place takes the garrison's stacks; two heroes just change places.
      return visitor && !garrisonHero(state, town) ? mergeLosses(visitor.army, town.garrison) : [];
    }
    case "moveHeroToRegion": {
      const hero = findHero(state, cmd.heroId);
      const town = getTown(state, cmd.regionId);
      // As above, when the gates of the region are taken; a hero that comes to the gates merges nothing.
      return hero && town && visitingHero(state, town) && !garrisonHero(state, town) ? mergeLosses(hero.army, town.garrison) : [];
    }
    case "acceptJoin": {
      const hero = findHero(state, cmd.heroId);
      const monster = getObject(state, cmd.monsterId);
      return hero && monster?.kind === "monster" ? mergeLosses(hero.army, [packStack(monster)]) : [];
    }
    default:
      return [];
  }
}

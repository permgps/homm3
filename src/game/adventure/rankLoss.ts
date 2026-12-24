// What a player is told before a command that thins a veteran stack out: the ranks its merge would cost.
// docs/mechanics/stack-experience.md#formula
import { mergeLosses, newStack, type Command, type GameState, type RankLoss } from "../core";
import { moveLosses } from "../hero";
import { garrisonHero, garrisonRow, getTown, visitingHero } from "../town";
import { getDwelling } from "./dwellings";
import { findHero } from "./heroes";
import { getObject } from "./objects";

/**
 * The stacks that the command would leave with a lower rank than the best of those merged into them had: a hire in a
 * town or at a map dwelling, a move or an exchange, a hero's entry into the garrison, also from another region, a stack that joins. Empty for
 * every other command. It does not check whether the command may be given; rankLoss.test.ts holds it against what each
 * command really does. Pure.
 */
export function rankLosses(state: GameState, cmd: Command): RankLoss[] {
  switch (cmd.type) {
    case "recruit": {
      const town = getTown(state, cmd.townId);
      const army = town && (cmd.to === "visiting" ? visitingHero(state, town)?.army : garrisonRow(state, town));
      return army ? mergeLosses(army, [newStack(cmd.creature, cmd.count)]) : [];
    }
    case "recruitAtDwelling": {
      const hero = findHero(state, cmd.heroId);
      const dwelling = getDwelling(state, cmd.objectId);
      return hero && dwelling ? mergeLosses(hero.army, [newStack(dwelling.creature, cmd.count)]) : [];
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
      return hero && monster?.kind === "monster" ? mergeLosses(hero.army, [newStack(monster.creature, monster.count)]) : [];
    }
    default:
      return [];
  }
}

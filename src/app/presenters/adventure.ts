// Adventure events → dialogs, toasts and sounds. Every AdventureEvent type
// must have an entry in HANDLERS (the compiler enforces it), so a new event
// always gets an explicit presentation decision, even if it is "nothing".
import {
  MINE_INCOME,
  calendar,
  getObject,
  townIncome,
  type AdventureEvent,
  type BattleResult,
  type Command,
  type World,
} from "../../game";
import { creatureName, stackSizeWord, t } from "../../i18n";
import { audio } from "../audio";
import { haptic } from "../haptics";
import { ask, toast } from "../feedback";

/** What presenters may ask the controller to do in response to the player's choice. */
export interface PresenterHost {
  readonly world: World;
  /** Runs a command chosen in a dialog, then presents its events. */
  run(cmd: Command): Promise<void>;
  /** Plays a battle on the battle screen (or resolves it at once with `quick`). */
  fight(heroId: number, monsterId: number, quick: boolean): Promise<void>;
  newGame(seed?: number): void;
  showTown(objectId: number): void;
  /** Opens the hero screen of a hero. */
  showHero(heroId: number): void;
  /** Shows the level-up dialogs of the hero's pending level-ups, one after another; resolves when none is left. */
  showLevelUp(heroId: number): Promise<void>;
}

type Handler<K extends AdventureEvent["type"]> = (e: Extract<AdventureEvent, { type: K }>, host: PresenterHost) => void | Promise<void>;
type Handlers = { [K in AdventureEvent["type"]]: Handler<K> };

const ignore = () => {};

export const HANDLERS: Handlers = {
  // Scene updates: handled by the controller when it syncs the renderer.
  heroMoved: ignore,
  objectsChanged: ignore,
  fogChanged: ignore,
  battleStarted: ignore,
  battleWon: ignore,
  mineVisited: ignore,

  routeBlocked: () => toast(t.map.routeBlocked),

  pickup: (e) => {
    audio.play(e.resource === "gold" ? "coins" : e.resource === "wood" ? "wood" : e.resource === "ore" ? "ore" : "pickup");
    toast(t.events.pickup(e.amount, e.resource), e.resource);
  },

  campfire: (e) => {
    audio.play("coins");
    toast(t.events.campfire(e.gold, e.amount, e.resource), "gold");
  },

  chest: async (e, host) => {
    audio.play("chest");
    let choice: "gold" | "exp" = "gold";
    await ask({
      title: t.events.chestTitle,
      text: t.events.chestText,
      icon: "chest",
      buttons: [
        { label: t.events.chestGold(e.gold), primary: true, action: () => (choice = "gold") },
        { label: t.events.chestExp(e.exp), action: () => (choice = "exp") },
      ],
    });
    await host.run({ type: "resolveChest", heroId: e.heroId, objectId: e.objectId, choice });
  },

  mineCaptured: async (e) => {
    audio.play("confirm");
    await ask({
      title: t.mines[e.resource],
      text: t.events.mineCaptured(MINE_INCOME[e.resource], e.resource),
      icon: e.resource,
      buttons: [{ label: t.common.great, primary: true }],
    });
  },

  townCaptured: async (e, host) => {
    audio.play("confirm");
    await ask({
      title: e.name,
      text: t.events.townCaptured(townIncome(host.world.state, e.objectId).gold),
      icon: "town",
      buttons: [{ label: t.common.great, primary: true }],
    });
  },

  townVisited: (e, host) => {
    audio.play("door");
    host.showTown(e.objectId);
  },

  encounter: async (e, host) => {
    const { state } = host.world;
    const m = getObject(state, e.monsterId);
    if (m?.kind !== "monster") return;
    audio.play("monster");
    const name = creatureName(m.creature);
    const size = stackSizeWord(m.count);
    const { heroId, monsterId } = e;
    const fight = (quick: boolean) => () => host.fight(heroId, monsterId, quick);
    // Turning an offer down leads straight into the battle.
    const decline = async () => {
      await host.run({ type: "declineJoin", heroId, monsterId });
      await host.fight(heroId, monsterId, false);
    };
    const retreat = { label: t.events.retreat };
    // The chosen action runs after the dialog has closed; «Отступить» chooses none and sends nothing.
    let next = null as (() => Promise<void>) | null;
    const choose = (action: () => Promise<void>) => () => {
      next = action;
    };

    switch (e.reaction.kind) {
      case "join":
        await ask({
          title: t.events.joinTitle,
          text: t.events.joinText(name, size, m.count),
          icon: "hero",
          buttons: [
            { label: t.events.accept, primary: true, action: choose(() => host.run({ type: "acceptJoin", heroId, monsterId, pay: false })) },
            { label: t.events.decline, action: choose(decline) },
            retreat,
          ],
        });
        break;
      case "joinForGold": {
        const cost = e.reaction.cost;
        const gold = state.players[state.currentPlayer].resources.gold;
        const affordable = gold >= cost;
        const text = t.events.joinForGoldText(name, size, m.count, cost);
        await ask({
          title: t.events.joinForGoldTitle,
          text: affordable ? text : `${text}\n${t.events.notEnoughGold(gold)}`,
          icon: "gold",
          buttons: [
            ...(affordable ? [{ label: t.events.pay(cost), primary: true, action: choose(() => host.run({ type: "acceptJoin", heroId, monsterId, pay: true })) }] : []),
            { label: t.events.decline, primary: !affordable, action: choose(decline) },
            retreat,
          ],
        });
        break;
      }
      case "flee":
        await ask({
          title: t.events.fleeTitle,
          text: t.events.fleeText(name, size, m.count),
          icon: "battle",
          buttons: [
            { label: t.events.letGo, primary: true, action: choose(() => host.run({ type: "letFlee", heroId, monsterId })) },
            { label: t.events.fight, action: choose(fight(false)) },
            { label: t.events.quickFight, action: choose(fight(true)) },
            retreat,
          ],
        });
        break;
      case "fight":
        await ask({
          title: t.events.encounterTitle,
          text: t.events.encounterText(name, size, m.count),
          icon: "battle",
          buttons: [
            { label: t.events.fight, primary: true, action: choose(fight(false)) },
            { label: t.events.quickFight, action: choose(fight(true)) },
            retreat,
          ],
        });
        break;
    }
    if (next) await next();
  },

  neutralJoined: (e) => {
    audio.play(e.cost > 0 ? "coins" : "confirm");
    toast(t.events.neutralJoined(creatureName(e.creature), e.count, e.cost), "hero");
  },

  neutralFled: () => {
    audio.play("close", 0.5);
    toast(t.events.neutralFled, "battle");
  },

  battleFinished: (e) => showBattleResult(e.heroName, e.result),

  heroDefeated: async (e, host) => {
    const { state } = host.world;
    if (state.heroes.some((h) => h.owner === state.currentPlayer)) {
      toast(t.events.heroFell(e.name), "hero");
      return;
    }
    await ask({
      title: t.events.allHeroesLostTitle,
      text: t.events.allHeroesLostText,
      icon: "hero",
      buttons: [{ label: t.events.newMap, primary: true, action: () => host.newGame() }, { label: t.common.close }],
    });
  },

  goldGained: (e) => {
    audio.play("coins");
    toast(t.events.goldGained(e.amount), "gold");
  },

  newDay: (e) => {
    const c = calendar(e.day);
    toast(t.events.newDay(c.month, c.week, c.dayOfWeek), "end-turn");
  },

  newWeek: async (e) => {
    await ask({
      title: t.events.newWeekTitle(e.week),
      text: t.events.newWeekText,
      icon: "end-turn",
      buttons: [{ label: t.common.continue, primary: true }],
    });
  },

  income: (e) => {
    const parts = (Object.keys(e.resources) as (keyof typeof e.resources)[])
      .filter((r) => e.resources[r] > 0)
      .map((r) => t.events.incomePart(e.resources[r], r));
    if (parts.length) toast(t.events.income(parts), "gold");
  },
};

async function showBattleResult(heroName: string, r: BattleResult): Promise<void> {
  const list = (losses: Record<string, number>) =>
    Object.entries(losses)
      .map(([c, n]) => t.battle.loss(creatureName(c), n))
      .join(", ") || t.common.none;
  const won = r.winner === 0;
  audio.play(won ? "confirm" : "error");
  haptic(won ? "success" : "error");
  await ask({
    title: won ? t.battle.victoryTitle : t.battle.defeatTitle,
    text: won ? t.battle.victoryText(heroName, r.exp, list(r.losses[0]), list(r.losses[1])) : t.battle.defeatText(heroName, list(r.losses[1])),
    icon: "battle",
    buttons: [{ label: t.battle.toMap, primary: true }],
  });
}

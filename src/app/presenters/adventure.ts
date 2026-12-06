// Adventure events → dialogs, toasts and sounds. Every AdventureEvent type
// must have an entry in HANDLERS (the compiler enforces it), so a new event
// always gets an explicit presentation decision, even if it is "nothing".
import {
  MINE_INCOME,
  TOWN_INCOME,
  calendar,
  getHero,
  getObject,
  type AdventureEvent,
  type BattleResult,
  type Command,
  type GameEvent,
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
}

type Handler<K extends AdventureEvent["type"]> = (e: Extract<AdventureEvent, { type: K }>, host: PresenterHost) => void | Promise<void>;
type Handlers = { [K in AdventureEvent["type"]]: Handler<K> };

const ignore = () => {};

const HANDLERS: Handlers = {
  // Scene updates: handled by the controller when it syncs the renderer.
  heroMoved: ignore,
  objectsChanged: ignore,
  fogChanged: ignore,
  battleStarted: ignore,
  battleWon: ignore,
  expGained: ignore,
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

  townCaptured: async (e) => {
    audio.play("confirm");
    await ask({
      title: e.name,
      text: t.events.townCaptured(TOWN_INCOME),
      icon: "town",
      buttons: [{ label: t.common.great, primary: true }],
    });
  },

  townVisited: (e, host) => {
    audio.play("door");
    host.showTown(e.objectId);
  },

  encounter: async (e, host) => {
    const m = getObject(host.world.state, e.monsterId);
    if (m?.kind !== "monster") return;
    audio.play("monster");
    let choice: "fight" | "quick" | "retreat" = "retreat";
    await ask({
      title: t.events.encounterTitle,
      text: t.events.encounterText(creatureName(m.creature), stackSizeWord(m.count), m.count),
      icon: "battle",
      buttons: [
        { label: t.events.fight, primary: true, action: () => (choice = "fight") },
        { label: t.events.quickFight, action: () => (choice = "quick") },
        { label: t.events.retreat },
      ],
    });
    if (choice !== "retreat") await host.fight(e.heroId, e.monsterId, choice === "quick");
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

  levelUp: async (e, host) => {
    const hero = getHero(host.world.state, e.heroId);
    audio.play("magic");
    await ask({
      title: t.events.levelUpTitle,
      text: t.events.levelUpText(hero.name, e.level),
      icon: "hero",
      buttons: [{ label: t.common.continue, primary: true }],
    });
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

/** Presents adventure events in order, waiting for each dialog. Battle events are played by the battle session. */
export async function presentEvents(host: PresenterHost, events: GameEvent[]): Promise<void> {
  for (const e of events) {
    const handler = (HANDLERS as Record<string, Handler<AdventureEvent["type"]> | undefined>)[e.type];
    if (handler) await handler(e as never, host);
  }
}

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

// Adventure events → dialogs, toasts and sounds. Every AdventureEvent type
// must have an entry in HANDLERS (the compiler enforces it), so a new event
// always gets an explicit presentation decision, even if it is "nothing".
import {
  MINE_INCOME,
  calendar,
  getObject,
  joiningPart,
  armyWeight,
  heroAuthority,
  stackWeight,
  weightAfter,
  hasTavern,
  type AdventureEvent,
  type BattleResult,
  type BattleTarget,
  type Command,
  type GameEvent,
  type GameState,
  type World,
} from "../../game";
import { creatureName, stackSizeWord, t } from "../../i18n";
import { showBattleScene, sceneLinesOf, tellMeeting } from "../bonds/news";
import { placeText, viewerId, visitableName } from "../describe";
import { audio } from "../audio";
import { isSilent, noteOf } from "../captivity/news";
import { sessionController } from "../session/sessionController";
import type { BattleNote } from "../captivity/models";
import { haptic } from "../haptics";
import { shownTownIncome } from "../lands/shell";
import { ask, toast } from "../feedback";

/** What presenters may ask the controller to do in response to the player's choice. */
export interface PresenterHost {
  readonly world: World;
  /** Runs a command chosen in a dialog, then presents its events. */
  run(cmd: Command): Promise<void>;
  /** Plays the hero's battle against the target on the battle screen (or resolves it at once with `quick`). */
  fight(heroId: number, target: BattleTarget, quick: boolean): Promise<void>;
  newGame(seed?: number): void;
  showTown(objectId: number): void;
  /** Opens the hire dialog of the map dwelling the visiting hero stands at (view state only). */
  showDwelling(objectId: number): void;
  /** Opens the hero screen of a hero. */
  showHero(heroId: number): void;
  /** Shows the level-up dialogs of the hero's pending level-ups, one after another; resolves when none is left. */
  showLevelUp(heroId: number): Promise<void>;
  /** Opens the exchange screen of two heroes who met (view state only). */
  showExchange(heroAId: number, heroBId: number): void;
}

/** `events`: all the events presented together with this one, when it is one of several. */
type Handler<K extends AdventureEvent["type"]> = (e: Extract<AdventureEvent, { type: K }>, host: PresenterHost, events?: readonly GameEvent[]) => void | Promise<void>;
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
  // Told in the window of the new week (newWeek below); the stacks in sight show themselves.
  packsAppeared: ignore,
  // Named in the window with the battle's result (the battle's note, app/captivity/news.ts).
  stacksLeveled: ignore,

  // A scene before a battle is waited for; those of a day start open with the human's turn (app/bonds/news.ts).
  bondScene: (e) => (e.occasion === "battle" ? showBattleScene(e) : undefined),
  bondMet: (e, host) => tellMeeting(host.world.state, e),

  routeBlocked: () => toast(t.map.routeBlocked),

  pickup: (e) => {
    audio.play(e.resource === "gold" ? "coins" : e.resource === "wood" ? "wood" : e.resource === "ore" ? "ore" : "pickup");
    toast(t.events.pickup(e.amount, e.resource), e.resource);
  },

  campfire: (e) => {
    audio.play("coins");
    toast(t.events.campfire(e.gold, e.amount, e.resource), "gold");
  },

  // The chest's choice is the hero's pending visit: the visit-choice dialog opens from the state (it survives a load).
  chest: () => audio.play("chest"),

  // Two heroes of a human player met: the exchange screen opens.
  heroesMet: (e, host) => {
    const { state } = host.world;
    const owner = state.heroes.find((h) => h.id === e.heroId)?.owner;
    const other = state.heroes.find((h) => h.id === e.otherId)?.owner;
    if (owner === undefined || owner !== other || !state.players[owner]?.isHuman) return;
    audio.play("door");
    host.showExchange(e.heroId, e.otherId);
  },

  // The effects' own events show what the visit gave; the visit names the object.
  objectVisited: (e) => {
    audio.play("pickup");
    toast(visitableName(e.objectType), "map");
  },

  objectAlreadyVisited: (e, host) => {
    const obj = getObject(host.world.state, e.objectId);
    audio.play("error", 0.3);
    toast(t.visit.alreadyVisited(obj?.kind === "visitable" ? visitableName(obj.type) : ""), "map");
  },

  // The choice is the hero's pending visit: the visit-choice dialog opens from the state.
  visitChoiceOffered: () => audio.play("magic"),

  heroFreed: (e, host) => {
    audio.play("confirm");
    toast(t.visit.heroFreed(host.world.state.heroes.find((h) => h.id === e.heroId)?.name ?? ""), "hero");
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

  // Only the human player's own capture is a win to show. The loss of the human's town is the controller's
  // townLost toast; a capture between computer players is only the change on the map.
  townCaptured: async (e, host) => {
    const { state } = host.world;
    if (isSilent(e)) return;
    if (state.heroes.find((h) => h.id === e.heroId)?.owner !== viewerId(state)) return;
    const town = getObject(state, e.objectId);
    audio.play("confirm");
    await ask({
      title: e.name,
      // Of a day; in the regions mode of a turn.
      text: (state.lands ? t.lands.captured : t.events.townCaptured)(town?.kind === "town" ? shownTownIncome(state, town).gold : 0) + (e.unplaced ? `\n${t.authority.restBeaten(e.unplaced)}` : ""),
      icon: "town",
      buttons: [{ label: t.common.great, primary: true }],
    });
  },

  // A dwelling the human flagged: its hire dialog opens at once (an AI's capture only gets the sound-less change on the map).
  dwellingCaptured: (e, host) => {
    const { state } = host.world;
    const hero = state.heroes.find((h) => h.id === e.heroId);
    const dwelling = getObject(state, e.objectId);
    if (!hero || dwelling?.kind !== "dwelling" || !state.players[hero.owner]?.isHuman) return;
    audio.play("confirm");
    toast(t.events.dwellingCaptured(creatureName(dwelling.creature)), "town");
    host.showDwelling(e.objectId);
  },

  dwellingRecruited: (e) => {
    audio.play("recruit");
    toast(t.events.dwellingRecruited(creatureName(e.creature), e.count), "hero");
  },

  artifactFound: (e, host) => {
    const hero = host.world.state.heroes.find((h) => h.id === e.heroId);
    if (!hero || !host.world.state.players[hero.owner]?.isHuman) return;
    const name = t.artifacts[e.artifact as keyof typeof t.artifacts]?.name ?? e.artifact;
    audio.play("pickup");
    toast("slot" in e.location ? t.events.artifactFoundSlot(name) : t.events.artifactFoundBackpack(name), "hero");
  },

  // The human hears which part it is; where it lies only when it has explored that tile.
  regaliaPartFell: (e, host) => {
    const { state } = host.world;
    toast(t.challenges.partFell(t.artifacts[e.artifact as keyof typeof t.artifacts]?.name ?? e.artifact, placeText(state, viewerId(state), e)), "map");
  },

  townVisited: (e, host) => {
    // In the regions mode a hero comes to a town by a move or a capture, not by a visit the player asked to see.
    if (host.world.state.lands) return;
    audio.play("door");
    host.showTown(e.objectId);
  },

  encounter: async (e, host) => {
    const { state } = host.world;
    const { heroId, target } = e;
    const fight = (quick: boolean) => () => host.fight(heroId, target, quick);
    const retreat = { label: t.events.retreat };
    // The chosen action runs after the dialog has closed; «Отступить» chooses none and sends nothing.
    let next = null as (() => Promise<void>) | null;
    const choose = (action: () => Promise<void>) => () => {
      next = action;
    };

    // An enemy hero or a defended enemy town: fight, quick battle or walk away (no neutral reactions).
    if (target.kind !== "monster" || e.reaction === null) {
      const text = encounterText(state, target);
      if (text === null) return;
      audio.play("battle");
      await ask({
        title: target.kind === "town" ? t.events.townEncounterTitle : target.kind === "guard" ? t.events.guardTitle : t.events.heroEncounterTitle,
        text,
        icon: target.kind === "town" ? "town" : target.kind === "guard" ? "battle" : "hero",
        buttons: [
          { label: t.events.fight, primary: true, action: choose(fight(false)) },
          { label: t.events.quickFight, action: choose(fight(true)) },
          retreat,
        ],
      });
      if (next) await next();
      return;
    }

    const m = getObject(state, target.id);
    if (m?.kind !== "monster") return;
    audio.play("monster");
    const name = creatureName(m.creature);
    const size = stackSizeWord(m.count);
    const monsterId = m.id;
    // Turning an offer down leads straight into the battle.
    const decline = async () => {
      await host.run({ type: "declineJoin", heroId, monsterId });
      await host.fight(heroId, target, false);
    };

    // Of an advanced stack only as many join as the hero's Authority allows: said before the player decides.
    const joining = joiningPart(state, heroId, monsterId);
    let part = joining && joining.leave > 0 ? t.authority.joinPart(joining.stack.count, joining.leave) : "";
    // An advanced pack weighs on Authority: the line of the armies, before the answer.
    const hero = state.heroes.find((h) => h.id === heroId);
    if (hero && joining && stackWeight(joining.stack) > 0)
      part += t.authority.join(t.authority.line(armyWeight(hero.army), heroAuthority(hero.level)), t.authority.afterJoin(weightAfter(hero.army, joining.stack)));

    switch (e.reaction.kind) {
      case "join":
        await ask({
          title: t.events.joinTitle,
          text: t.events.joinText(name, size, m.count) + part,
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
        const text = t.events.joinForGoldText(name, size, m.count, cost) + part;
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
    toast(t.events.neutralJoined(creatureName(e.creature), e.count, e.cost, e.left ?? 0), "hero");
  },

  neutralFled: () => {
    audio.play("close", 0.5);
    toast(t.events.neutralFled, "battle");
  },

  battleFinished: (e, host) => showBattleResult(host.world.state, e.heroName, e.defenderName, e.target, e.result, noteOf(e), sceneLinesOf(e)),

  heroDefeated: async (e, host) => {
    const { state } = host.world;
    if (isSilent(e)) return;
    // An enemy hero (or one of ours while others remain) falls: a toast; the last of ours: the choice what next.
    if (e.owner !== state.currentPlayer || state.heroes.some((h) => h.owner === state.currentPlayer)) {
      toast(t.events.heroFell(e.name), "hero");
      return;
    }
    await ask({ ...lastHeroDialog(state, () => (state.lands ? sessionController.rematch() : host.newGame())), icon: "hero" });
  },

  goldGained: (e) => {
    audio.play("coins");
    toast(t.events.goldGained(e.amount), "gold");
  },

  newDay: (e, host) => {
    const { lands } = host.world.state;
    if (lands) return toast(t.lands.turn(lands.turn), "end-turn");
    const c = calendar(e.day);
    toast(t.events.newDay(c.month, c.week, c.dayOfWeek), "end-turn");
  },

  newWeek: async (e, host, events) => {
    // A turn of the regions mode is a week: a window of its own would open at every turn.
    if (host.world.state.lands) return;
    await ask({
      title: t.events.newWeekTitle(e.week),
      text: events?.some((other) => other.type === "packsAppeared") ? `${t.events.newWeekText}\n\n${t.events.packsAppeared}` : t.events.newWeekText,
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

/**
 * What the window of the human's last hero says. The core has already decided in the same command whether the human
 * is still in the game (checkSession): when it is out, or the game is over, a new map; while the game goes on, its
 * heroes away on errands, its captives and its towns are named, and the way on is to continue. A ransom needs an own
 * town with a tavern, a return an own town: without one the window does not promise them. Escape goes on too: a new
 * map starts only from its own button.
 */
function lastHeroDialog(state: GameState, newGame: () => void): Omit<Parameters<typeof ask>[0], "icon"> {
  const me = viewerId(state);
  const over = state.session.phase === "over" || state.players[me].eliminated;
  const away = state.absences.filter((a) => a.owner === me).map((a) => a.hero.name);
  const held = state.captives.some((c) => c.hero.owner === me);
  const towns = state.objects.filter((o) => o.kind === "town" && o.owner === me);
  const tavern = towns.some((o) => hasTavern(state, o.id));
  const x = state.lands ? t.lands.noHeroes : null;
  const newMap = { label: x?.newGame ?? t.events.newMap, action: newGame };
  if (over) {
    return { title: t.events.allHeroesLostTitle, text: x?.over ?? t.events.allHeroesLostText, buttons: [{ ...newMap, primary: true }, { label: t.common.close }] };
  }
  const c = t.captivity;
  const text = [
    c.noHeroesLead,
    ...(away.length > 0 ? [towns.length > 0 ? c.noHeroesAway(away) : (x?.awayFar ?? c.noHeroesAwayFar)(away)] : []),
    ...(held ? [tavern ? c.noHeroesCaptive : (x?.captiveFar ?? c.noHeroesCaptiveFar)] : []),
    ...(towns.length > 0 ? [x?.regions ?? c.noHeroesTowns] : []),
  ].join("\n\n");
  return { title: c.noHeroesTitle, text, buttons: [{ label: c.goOn, primary: true, escape: true }, newMap] };
}

/** The text of the encounter dialog with an enemy hero or town, or null when it is gone. */
function encounterText(state: GameState, target: BattleTarget): string | null {
  if (target.kind === "hero") {
    const foe = state.heroes.find((h) => h.id === target.id);
    return foe ? t.events.heroEncounterText(foe.name) : null;
  }
  const obj = getObject(state, target.id);
  if (target.kind === "guard") {
    const guard = obj?.kind === "dwelling" || obj?.kind === "artifact" ? obj.guard?.[0] : undefined;
    if (!guard || (obj?.kind !== "dwelling" && obj?.kind !== "artifact")) return null;
    const total = (obj.guard ?? []).reduce((n, st) => n + st.count, 0);
    const name = creatureName(guard.creature);
    if (obj.kind === "dwelling") return t.events.guardDwellingText(t.objects.dwelling(creatureName(obj.creature)), name, stackSizeWord(total), total);
    return t.events.guardArtifactText(t.artifacts[obj.artifact as keyof typeof t.artifacts]?.name ?? obj.artifact, name, stackSizeWord(total), total);
  }
  return obj?.kind === "town" ? t.events.townEncounterText(obj.name) : null;
}

/**
 * The end-of-battle dialog, from the human side's point of view: the side of
 * a human player (the current player's first, else side 0), its hero's name,
 * its losses and the enemy's. A side with no hero is a town's garrison (only a
 * town's defenders fight without a hero): the texts name the garrison's town.
 */
async function showBattleResult(
  state: GameState,
  attackerName: string,
  defenderName: string | null,
  target: BattleTarget,
  r: BattleResult,
  note?: BattleNote,
  said: string[] = [],
): Promise<void> {
  const list = (losses: Record<string, number>) =>
    Object.entries(losses)
      .map(([c, n]) => t.battle.loss(creatureName(c), n))
      .join(", ") || t.common.none;
  const human = (owner: number | null) => owner !== null && state.players.some((p) => p.id === owner && p.isHuman);
  const side = r.owners[0] === state.currentPlayer ? 0 : r.owners[1] === state.currentPlayer ? 1 : human(r.owners[1]) && !human(r.owners[0]) ? 1 : 0;
  const other = 1 - side;
  const heroName = side === 0 ? attackerName : defenderName;
  const won = r.winner === side;
  const ours = list(r.losses[side]);
  const theirs = list(r.losses[other]);
  let text: string;
  const defeatText = (hero: string) => {
    if (note?.left?.how === "retreat") return t.battle.retreatText(hero, theirs);
    if (note?.left?.how === "surrender") return t.battle.surrenderText(hero, note.left.cost, theirs);
    return (note?.ourHeroLives ? t.battle.defeatHeroLivesText : t.battle.defeatText)(hero, theirs);
  };
  if (heroName) text = won ? t.battle.victoryText(heroName, r.exp, ours, theirs) : defeatText(heroName);
  else {
    const town = target.kind === "town" ? getObject(state, target.id) : undefined;
    const townName = town?.kind === "town" ? town.name : "";
    const words = state.lands ? { won: t.lands.garrisonVictory, lost: t.lands.garrisonDefeat } : { won: t.battle.garrisonVictoryText, lost: t.battle.garrisonDefeatText };
    text = won ? words.won(townName, ours, theirs) : words.lost(townName, theirs);
  }
  // A quick battle's scene does not interrupt: its lines are told here, a quick battle having no log to open.
  for (const line of [said.join("\n"), note?.line, note?.leveled]) if (line) text = `${text}\n\n${line}`;
  audio.play(won ? "confirm" : "error");
  haptic(won ? "success" : "error");
  await ask({
    title: won ? t.battle.victoryTitle : t.battle.defeatTitle,
    text,
    icon: "battle",
    buttons: [{ label: t.battle.toMap, primary: true }],
  });
}

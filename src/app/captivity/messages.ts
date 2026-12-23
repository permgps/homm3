// The one sentence each captivity event tells the human, used by the toasts of the human's own commands and by the
// window of the messages of a turn (news.ts).
import { HERO_DEF_NAMES, HERO_HIRE_COST, type GameState, type HeroDefId, type TownEvent } from "../../game";
import { t } from "../../i18n";

export type CaptivityEvent = Extract<TownEvent, { type: "heroCaptured" | "heroRansomed" | "captiveJoined" | "captiveReleased" | "captiveEscaped" | "captiveReady" }>;

const CAPTIVITY_TYPES: Record<CaptivityEvent["type"], true> = {
  heroCaptured: true,
  heroRansomed: true,
  captiveJoined: true,
  captiveReleased: true,
  captiveEscaped: true,
  captiveReady: true,
};

export const isCaptivityEvent = (e: { type: string }): e is CaptivityEvent => e.type in CAPTIVITY_TYPES;

export interface CaptivityMessage {
  text: string;
  sound: "confirm" | "error" | "coins";
}

const defName = (defId: string): string => HERO_DEF_NAMES[defId as HeroDefId] ?? defId;

/**
 * What the event means to player `me`, or null when it concerns neither its heroes nor its captives. `state` is the
 * state after the command; `heldBefore` the hero ids `me` held before it (a captive lost with a town is told then).
 */
export function captivityMessage(state: GameState, e: CaptivityEvent, me: number, heldBefore: ReadonlySet<number> = new Set()): CaptivityMessage | null {
  const c = t.captivity;
  const townName = (townId: number) => {
    const obj = state.objects.find((o) => o.id === townId);
    return obj?.kind === "town" ? obj.name : "";
  };
  const say = (text: string, sound: CaptivityMessage["sound"]) => ({ text, sound });
  const heroName = (heroId: number) => state.heroes.find((h) => h.id === heroId)?.name ?? "";
  // A freed hero waits in the tavern, or out of sight when both places are kept for others.
  const freed = (defId: string, text: string) => say(state.players[me]?.tavern.includes(defId) ? text : c.ourWaits(defName(defId)), "confirm");
  switch (e.type) {
    case "heroCaptured": {
      const name = defName(e.defId);
      const town = townName(e.townId);
      if (e.owner === me) return say((e.cause === "battle" ? c.ourTaken : c.ourPassed)(name, town), "error");
      if (e.holder === me) return say((e.cause === "battle" ? c.weTook : c.weGot)(name, town), "confirm");
      return heldBefore.has(e.heroId) ? say(c.passedOn(name, town), "error") : null;
    }
    case "heroRansomed":
      if (e.owner === me) return say(c.ourRansomed(heroName(e.heroId), e.price), "coins");
      return e.holder === me ? say(c.theirsRansomed(heroName(e.heroId), e.price), "coins") : null;
    case "captiveJoined":
      if (e.owner === me) return say(c.joinedUs(heroName(e.heroId)), "confirm");
      return e.formerOwner === me ? say(c.leftUs(heroName(e.heroId)), "error") : null;
    case "captiveReleased": {
      const name = defName(e.defId);
      if (e.owner === me) return freed(e.defId, c.ourFreed(name));
      if (e.holder !== me) return null;
      return e.cause === "released" ? say(c.released(name), "confirm") : say(c.lostWithTown(name), "error");
    }
    case "captiveEscaped": {
      const name = defName(e.defId);
      if (e.owner === me) return freed(e.defId, c.ourEscaped(name));
      return e.holder === me ? say(c.theirsEscaped(name), "error") : null;
    }
    case "captiveReady": {
      const captive = state.captives.find((x) => x.hero.id === e.heroId);
      if (captive?.holder === me) return say(c.readyForUs(captive.hero.name, HERO_HIRE_COST), "confirm");
      return captive?.hero.owner === me ? say(c.readyToLeave(captive.hero.name), "error") : null;
    }
  }
}

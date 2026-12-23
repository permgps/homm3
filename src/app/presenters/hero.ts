// Hero events → dialogs and toasts. Every HeroEvent type has an entry in
// HERO_HANDLERS (the compiler enforces it).
import { hasLevelChoice, type HeroEvent } from "../../game";
import { creatureName, t } from "../../i18n";
import { audio } from "../audio";
import { bondWaits } from "../bonds/news";
import { returnWaits } from "../errands/news";
import { toast } from "../feedback";
import type { PresenterHost } from "./adventure";

type Handler<K extends HeroEvent["type"]> = (e: Extract<HeroEvent, { type: K }>, host: PresenterHost) => void | Promise<void>;
type Handlers = { [K in HeroEvent["type"]]: Handler<K> };

const ignore = () => {};

/** The hero's name, or "" when the hero is gone. */
function heroName(host: PresenterHost, heroId: number): string {
  return host.world.state.heroes.find((h) => h.id === heroId)?.name ?? "";
}

export const HERO_HANDLERS: Handlers = {
  // The battle result dialog already shows the experience.
  expGained: ignore,
  // The level-up dialog shows the choice itself.
  skillLearned: ignore,
  rankChosen: ignore,
  heroEffectAdded: ignore,
  // The hero screen re-renders from the state; closing it after a dismissal is HeroController.dismiss's work.
  artifactEquipped: ignore,
  artifactUnequipped: ignore,
  artifactAssembled: ignore,
  artifactDisassembled: ignore,
  artifactTransferred: ignore,
  stackMoved: ignore,
  stackSplit: ignore,
  heroDismissed: ignore,

  // One call walks every pending level of the hero and its titles, so later levelUp events of the same batch find nothing pending.
  levelUp: async (e, host) => {
    const { state } = host.world;
    const hero = state.heroes.find((h) => h.id === e.heroId);
    if (!hero || !state.players[hero.owner]?.isHuman || !hasLevelChoice(hero)) return;
    // A hero just back from an errand, or one with a scene to read: its window comes first and offers the level-up when it is read.
    if (returnWaits(e.heroId) || bondWaits(e.heroId)) return;
    audio.play("levelUp");
    await host.showLevelUp(e.heroId);
  },

  primaryChanged: (e, host) => {
    toast(t.visit.primaryChanged(heroName(host, e.heroId), t.primary[e.skill], e.amount), "hero");
  },

  manaRestored: (e, host) => {
    toast(t.hero.manaRestored(heroName(host, e.heroId), e.amount), "hero");
  },

  creaturesRaised: (e, host) => {
    toast(t.hero.creaturesRaised(heroName(host, e.heroId), creatureName(e.creature), e.count), "battle");
  },
};

// Magic events → toasts. Every MagicEvent type has an entry in MAGIC_HANDLERS
// (the compiler enforces it).
import { type MagicEvent } from "../../game";
import { t } from "../../i18n";
import { audio } from "../audio";
import { toast } from "../feedback";
import { refreshTownScreen } from "../town/townController";
import type { PresenterHost } from "./adventure";

type Handler<K extends MagicEvent["type"]> = (e: Extract<MagicEvent, { type: K }>, host: PresenterHost) => void | Promise<void>;
type Handlers = { [K in MagicEvent["type"]]: Handler<K> };

const ignore = () => {};

export const MAGIC_HANDLERS: Handlers = {
  // A line naming the spells the hero wrote into its book (a guild visit, a bought book, a new guild level).
  spellsLearned: (e, host) => {
    refreshTownScreen();
    const hero = host.world.state.heroes.find((h) => h.id === e.heroId);
    if (!hero || !host.world.state.players[hero.owner]?.isHuman) return;
    audio.play("magic");
    toast(t.magic.learned(hero.name, e.spells.map((id) => t.spells[id as keyof typeof t.spells]?.name ?? id).join(", ")), "hero");
  },
  // Presented by the magic UI (task 23).
  adventureSpellCast: ignore,
};

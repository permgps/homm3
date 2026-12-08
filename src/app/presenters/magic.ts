// Magic events → toasts. Every MagicEvent type has an entry in MAGIC_HANDLERS
// (the compiler enforces it).
import { SPELLS, type MagicEvent, type SpellDef } from "../../game";
import { t } from "../../i18n";
import { audio, castSfx } from "../audio";
import { toast } from "../feedback";
import { refreshTownScreen } from "../town/townController";
import type { PresenterHost } from "./adventure";

type Handler<K extends MagicEvent["type"]> = (e: Extract<MagicEvent, { type: K }>, host: PresenterHost) => void | Promise<void>;
type Handlers = { [K in MagicEvent["type"]]: Handler<K> };

export const MAGIC_HANDLERS: Handlers = {
  // A line naming the spells the hero wrote into its book (a guild visit, a bought book, a new guild level).
  spellsLearned: (e, host) => {
    refreshTownScreen();
    const hero = host.world.state.heroes.find((h) => h.id === e.heroId);
    if (!hero || !host.world.state.players[hero.owner]?.isHuman) return;
    audio.play("magic");
    toast(t.magic.learned(hero.name, e.spells.map((id) => t.spells[id as keyof typeof t.spells]?.name ?? id).join(", ")), "hero");
  },
  // A sound and a line naming the spell; the controller has already redrawn the map and the hero
  // (syncScene before presenting), and a jump's move is presented by the heroMoved handler.
  adventureSpellCast: (e, host) => {
    const hero = host.world.state.heroes.find((h) => h.id === e.heroId);
    if (!hero || !host.world.state.players[hero.owner]?.isHuman) return;
    const school = (SPELLS as Record<string, SpellDef | undefined>)[e.spell]?.schools[0];
    audio.play(school ? castSfx(school) : "magic");
    toast(t.magic.adventureCast(hero.name, t.spells[e.spell as keyof typeof t.spells]?.name ?? e.spell), "hero");
  },
};

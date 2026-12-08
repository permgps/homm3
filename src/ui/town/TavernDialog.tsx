// The tavern: the two heroes offered to the player, each a card with a hire
// button (hire for N gold), disabled with its reason when hiring is not possible.
import { controller } from "../../app/controller";
import { tavernHeroCard } from "../../app/describe";
import {
  HERO_CLASSES,
  HERO_DEF_NAMES,
  HERO_HIRE_COST,
  HEROES,
  MAX_HEROES_PER_PLAYER,
  activeBuildings,
  heroesOnMap,
  visitingPlaceTaken,
  TOWN_BUILDINGS,
  type GameState,
  type TownObject,
} from "../../game";
import { t } from "../../i18n";
import { PaintedImage, Picture } from "../PaintedImage";
import { classPic, heroPic } from "../pictures";
import { useLongPress } from "../hero/useLongPress";
import { TownModal } from "./shared";

function Candidate({ defId, slot, reason }: { defId: string | null; slot: 0 | 1; reason: string | null }) {
  const x = t.town.tavern;
  const def = defId ? HEROES[defId] : undefined;
  const open = () => defId && controller.town.openCard(tavernHeroCard(defId));
  const press = useLongPress(open, undefined);
  if (!defId || !def) {
    return (
      <div className="ts-hero ts-hero-empty" data-slot={slot}>
        <span className="muted">{x.empty}</span>
        <button type="button" className="btn ts-hire" disabled>
          {x.hire(HERO_HIRE_COST)}
        </button>
        <span className="ts-reason" data-reason>
          {x.blockedEmpty}
        </span>
      </div>
    );
  }
  const cls = HERO_CLASSES[def.classId];
  return (
    <div className="ts-hero" data-slot={slot} data-hero={defId}>
      <button type="button" className="slot ts-hero-card" aria-label={HERO_DEF_NAMES[defId]} {...press}>
        <span className="slot portrait">
          <Picture image={heroPic(defId)} kind="small" />
        </span>
        <span className="ts-hero-text">
          <b>{HERO_DEF_NAMES[defId]}</b>
          <span className="muted">
            <PaintedImage image={classPic(def.classId)} size={24} className="class-icon" />
            {t.heroClasses[def.classId] ?? def.classId} · {t.factions[def.faction] ?? def.faction}
          </span>
          {cls ? (
            <span className="ts-hero-prim">
              {t.primary.attack} {cls.startPrimary.attack} · {t.primary.defense} {cls.startPrimary.defense} · {t.primary.power} {cls.startPrimary.power} · {t.primary.knowledge} {cls.startPrimary.knowledge}
            </span>
          ) : null}
          <span className="muted">
            {x.skills}: {def.startingSkills.map((s) => `${t.skills[s.id]?.name ?? s.id}`).join(", ") || x.noSkills}
          </span>
        </span>
      </button>
      <button type="button" className="btn primary ts-hire" disabled={reason !== null} onClick={() => void controller.town.hireHero(slot)}>
        {x.hire(HERO_HIRE_COST)}
      </button>
      {reason ? <span className="ts-reason" data-reason>{reason}</span> : null}
    </div>
  );
}

export function TavernDialog({ game, town }: { game: GameState; town: TownObject }) {
  const x = t.town.tavern;
  const player = game.players[town.owner ?? 0];
  const hasTavern = activeBuildings(game, town.id).some((id) => TOWN_BUILDINGS[town.faction]?.[id]?.effects.some((e) => e.kind === "tavern"));
  const reasonFor = (defId: string | null): string | null => {
    if (!hasTavern) return x.blockedNoTavern;
    if (defId === null) return x.blockedEmpty;
    if (visitingPlaceTaken(game, town)) return x.blockedPlace;
    if (heroesOnMap(game, player.id) >= MAX_HEROES_PER_PLAYER) return x.blockedHeroes;
    if (player.resources.gold < HERO_HIRE_COST) return x.blockedGold;
    return null;
  };
  return (
    <TownModal title={x.title} className="ts-tavern-dialog" onClose={() => controller.town.closeDialog()}>
      <div className="ts-heroes">
        {([0, 1] as const).map((slot) => (
          <Candidate key={slot} defId={player.tavern[slot] ?? null} slot={slot} reason={reasonFor(player.tavern[slot] ?? null)} />
        ))}
      </div>
    </TownModal>
  );
}

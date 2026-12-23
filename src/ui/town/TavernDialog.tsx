// The tavern, in sections: the two heroes offered to the player, each a card with a hire button (hire for N
// gold, or for nothing), disabled with its reason when hiring is not possible; the errands; and the captives. On
// phones the sections are tabs.
import { useState } from "react";
import { heldCaptives, lostHeroes } from "../../app/captivity/models";
import { errandBoard, hireReason } from "../../app/errands/models";
import { useUI } from "../../app/store";
import { tavernCandidate, type TavernCandidate } from "../../app/town/tavernModel";
import { controller } from "../../app/controller";
import { tavernHeroCard } from "../../app/describe";
import {
  HERO_DEF_NAMES,
  HERO_HIRE_COST,
  HEROES,
  type GameState,
  type TownObject,
} from "../../game";
import { t } from "../../i18n";
import { PaintedImage, Picture } from "../PaintedImage";
import { classPic, heroPic } from "../pictures";
import { CaptiveGroups } from "../captivity/CaptiveCards";
import { ErrandBoard } from "../errands/ErrandBoard";
import { useLongPress } from "../hero/useLongPress";
import { TownModal } from "./shared";

/** The sections of the tavern, in their order. */
const SECTIONS = ["heroes", "errands", "captives"] as const;
type Section = (typeof SECTIONS)[number];

function Candidate({ hero, slot, reason }: { hero: TavernCandidate | null; slot: 0 | 1; reason: string | null }) {
  const x = t.town.tavern;
  const defId = hero?.defId ?? null;
  const def = defId ? HEROES[defId] : undefined;
  const open = () => hero && controller.town.openCard(tavernHeroCard(hero.defId, hero));
  const press = useLongPress(open, undefined);
  if (!hero || !defId || !def) {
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
            {x.level(hero.level)} · {t.heroClasses[def.classId] ?? def.classId} · {t.factions[def.faction] ?? def.faction}
          </span>
          <span className="ts-hero-prim">
            {t.primary.attack} {hero.primary.attack} · {t.primary.defense} {hero.primary.defense} · {t.primary.power} {hero.primary.power} · {t.primary.knowledge} {hero.primary.knowledge}
          </span>
          <span className="muted">
            {x.skills}: {hero.skills.map((s) => `${t.skills[s.id as keyof typeof t.skills]?.name ?? s.id} (${t.hero.levelUp.levelWords[s.level - 1]})`).join(", ") || x.noSkills}
          </span>
        </span>
      </button>
      <button type="button" className="btn primary ts-hire" disabled={reason !== null} onClick={() => void controller.town.hireHero(slot)}>
        {hero.price === 0 ? x.hireFree : x.hire(hero.price)}
      </button>
      {reason ? <span className="ts-reason" data-reason>{reason}</span> : null}
    </div>
  );
}

export function TavernDialog({ game, town }: { game: GameState; town: TownObject }) {
  const x = t.town.tavern;
  const player = game.players[town.owner ?? 0];
  const tabbed = useUI((s) => s.layout !== "desktop");
  const [tab, setTab] = useState<Section>("heroes");
  const names = t.captivity.sections;
  const section = (id: Section) => {
    if (id === "errands") return <ErrandBoard board={errandBoard(game, player.id, town.id)} />;
    if (id === "captives") return <CaptiveGroups held={heldCaptives(game, player.id)} lost={lostHeroes(game, player.id, town.id)} />;
    return (
      <div className="ts-heroes">
        {([0, 1] as const).map((slot) => {
          const hero = tavernCandidate(game, player, slot);
          return <Candidate key={slot} hero={hero} slot={slot} reason={hireReason(game, town, slot)} />;
        })}
      </div>
    );
  };
  return (
    <TownModal title={x.title} className="ts-tavern-dialog" onClose={() => controller.town.closeDialog()}>
      {tabbed ? (
        <>
          <div className="kg-tabs cp-tabs" role="tablist">
            {SECTIONS.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                data-tab={id}
                className={tab === id ? "on" : ""}
                onClick={() => {
                  controller.town.clearError();
                  setTab(id);
                }}
              >
                {names[id]}
              </button>
            ))}
          </div>
          <div role="tabpanel" data-section={tab}>
            {section(tab)}
          </div>
        </>
      ) : (
        SECTIONS.map((id) => (
          <div key={id} data-section={id}>
            <h2 className="cp-section">{names[id]}</h2>
            {section(id)}
          </div>
        ))
      )}
    </TownModal>
  );
}

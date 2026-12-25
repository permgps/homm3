// The card of a captive and of an own hero held by another player, with their actions: the tavern's captives
// section and the rows of the kingdom overview show the same cards. An unavailable button says why under it.
import type { ReactNode } from "react";
import { controller } from "../../app/controller";
import type { HeldCaptive, LostHero } from "../../app/captivity/models";
import { t } from "../../i18n";
import { PaintedImage, Picture } from "../PaintedImage";
import { classPic, heroPic } from "../pictures";
import { More } from "../More";

type Shown = Pick<HeldCaptive, "heroId" | "defId" | "name" | "level" | "classId" | "day">;

/** The portrait, name, level, class and day of captivity; `children` add lines under them. */
function CaptiveHead({ hero, children }: { hero: Shown; children: ReactNode }) {
  const x = t.captivity;
  return (
    <div className="cp-head">
      <span className="slot portrait">
        <Picture image={heroPic(hero.defId)} kind="small" />
      </span>
      <span className="cp-text">
        <b>{hero.name}</b>
        <span className="muted">
          <PaintedImage image={classPic(hero.classId)} size={24} className="class-icon" />
          {x.level(hero.level)} · {t.heroClasses[hero.classId as keyof typeof t.heroClasses] ?? hero.classId}
        </span>
        <span className="muted">{x.dayOf(hero.day)}</span>
        {children}
      </span>
    </div>
  );
}

export function HeldCard({ hero }: { hero: HeldCaptive }) {
  const x = t.captivity;
  return (
    <div className="cp-card" data-captive={hero.heroId}>
      <CaptiveHead hero={hero}>
        <span className="muted">{x.heldIn(hero.townName)}</span>
      </CaptiveHead>
      <span className="muted">{x.standsAt(hero.townName)}</span>
      <div className="cp-actions">
        <button type="button" className="btn primary" data-action="recruit" disabled={hero.recruit.refusal !== null} onClick={() => controller.town.askRecruit(hero.heroId)}>
          {x.recruit(hero.recruit.cost)}
        </button>
        <button type="button" className="btn" data-action="release" onClick={() => controller.town.askRelease(hero.heroId)}>
          {x.release}
        </button>
      </div>
      {hero.recruit.reason ? (
        <span className="ts-reason" data-reason="recruit">
          {hero.recruit.reason}
        </span>
      ) : null}
      <button
        type="button"
        role="switch"
        aria-checked={hero.ransomAllowed}
        className="cp-switch"
        data-action="allow"
        onClick={() => void controller.town.setRansomAllowed(hero.heroId, !hero.ransomAllowed)}
      >
        <span className="cp-knob" aria-hidden="true" />
        {x.ransomAllowed}: <b>{hero.ransomAllowed ? x.yes : x.no}</b>
      </button>
      <More />
    </div>
  );
}

export function LostCard({ hero }: { hero: LostHero }) {
  const x = t.captivity;
  const { townId, townName, refusal, reason } = hero.ransom;
  return (
    <div className="cp-card" data-captive={hero.heroId}>
      <CaptiveHead hero={hero}>
        <span className="muted">{x.heldBy(hero.holder, hero.townName)}</span>
      </CaptiveHead>
      {townName && refusal === null ? <span className="muted">{x.comesTo(townName)}</span> : null}
      <div className="cp-actions">
        <button
          type="button"
          className="btn primary"
          data-action="ransom"
          disabled={refusal !== null || townId === null}
          onClick={() => townId !== null && void controller.town.ransom(hero.heroId, townId)}
        >
          {x.ransom(hero.price)}
        </button>
      </div>
      {reason ? (
        <span className="ts-reason" data-reason="ransom">
          {reason}
        </span>
      ) : null}
      <More />
    </div>
  );
}

/** The two groups of the captives: the heroes held by the player, then its own heroes held by others. */
export function CaptiveGroups({ held, lost }: { held: HeldCaptive[]; lost: LostHero[] }) {
  const x = t.captivity;
  return (
    <div className="cp-groups">
      <section data-group="held">
        <h3 className="cp-title">{x.heldTitle}</h3>
        {held.length === 0 ? <p className="muted">{x.heldNone}</p> : <div className="cp-list">{held.map((h) => <HeldCard key={h.heroId} hero={h} />)}</div>}
      </section>
      <section data-group="lost">
        <h3 className="cp-title">{x.lostTitle}</h3>
        {lost.length === 0 ? <p className="muted">{x.lostNone}</p> : <div className="cp-list">{lost.map((h) => <LostCard key={h.heroId} hero={h} />)}</div>}
      </section>
    </div>
  );
}

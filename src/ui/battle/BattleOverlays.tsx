// The battle screen's windows over the field: the stack card, the hero card,
// the «Бежать» / «Сдаться» confirmations and the «…» sheet of the phone
// layouts. View state lives in useBattleUI (src/app/battle/battleUI.ts);
// every answer goes through the controller.
import type { KeyboardEvent, ReactNode } from "react";
import { controller } from "../../app/controller";
import { useBattleUI } from "../../app/battle/battleUI";
import { hitRows } from "../../app/battle/forecast";
import { fireInfo } from "../../app/battle/fire";
import { reliefInfo } from "../../app/battle/relief";
import { heroCardModel, unitCardModel } from "../../app/battle/unitInfo";
import { lineTree, openLineTree } from "../../app/lineTree";
import { useUI } from "../../app/store";
import { exitCheck, surrenderCost, type BattleState, type GameState, type Hex, type Side } from "../../game";
import { t } from "../../i18n";
import { STRIKE_GLYPHS, battleReliefImage } from "../../render/sprites";
import { focusStill } from "../focus";
import { PaintedImage, Picture } from "../PaintedImage";
import { Ranges } from "../Ranges";
import { RankNames } from "../hero/RankNames";
import { bannerPic, classPic, heroPic, spellPic, unitPic } from "../pictures";
import { More } from "../More";

/** A modal window of the battle: Esc and a tap on the backdrop close it (the window's own key handler stops the global hotkeys). */
function BattleWindow({ label, onClose, className, children }: { label: string; onClose: () => void; className?: string; children: ReactNode }) {
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
    }
  };
  return (
    <div className="dialog-backdrop battle-window-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()} onKeyDown={onKey}>
      <div className={`dialog battle-window ${className ?? ""}`} role="dialog" aria-label={label}>
        {children}
        <More />
      </div>
    </div>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

function UnitCardWindow({ game, battle, unitId }: { game: GameState; battle: BattleState; unitId: number }) {
  const unit = battle.units.find((u) => u.id === unitId);
  if (!unit) return null;
  const m = unitCardModel(game, battle, unit);
  const c = t.battle.card;
  return (
    <BattleWindow label={m.name} onClose={() => controller.closeBattleCard()} className={`battle-card side-${m.side}`}>
      <div className="dialog-title">
        <Picture image={unitPic(unit)} kind="large" />
        <span>{m.name}</span>
      </div>
      <div className="battle-card-count">{c.count(m.count)}</div>
      {m.level.length ? (
        <div className="battle-card-level">
          {m.level.map((l) => (
            <div key={l}>{l}</div>
          ))}
        </div>
      ) : null}
      {m.relief.map((l) => (
        <div key={l} className="battle-card-relief">
          {l}
        </div>
      ))}
      {m.fire ? <div className="battle-card-fire">{m.fire}</div> : null}
      {m.banner ? (
        <div className="battle-card-banner">
          <PaintedImage image={bannerPic} size={28} />
          <span>{m.banner}</span>
        </div>
      ) : null}
      {m.machine ? (
        <div className="battle-card-machine">
          {c.machine}: {m.machine.acts} · {m.machine.control}
        </div>
      ) : null}
      <dl className="stats battle-card-stats">
        {m.stats.map((s) => (
          <div key={s.label} className={s.wide ? "stat-row wide" : "stat-row"}>
            <dt>{s.label}</dt>
            <dd>
              <Ranges text={String(s.value)} />
            </dd>
          </div>
        ))}
        {m.morale !== null ? (
          <div className="stat-row">
            <dt>{c.morale}</dt>
            <dd data-stat="morale">{signed(m.morale)}</dd>
          </div>
        ) : null}
        {m.luck !== null ? (
          <div className="stat-row">
            <dt>{c.luck}</dt>
            <dd data-stat="luck">{signed(m.luck)}</dd>
          </div>
        ) : null}
      </dl>
      {m.speedNote ? <div className="muted battle-card-speed">{m.speedNote}</div> : null}
      <div className="battle-card-section">{c.effects}</div>
      {m.effects.length ? (
        <ul className="battle-card-effects">
          {m.effects.map((e, i) => (
            <li key={i} data-spell={e.spell ?? undefined}>
              {e.spell ? <PaintedImage image={spellPic(e.spell)} size={28} /> : <BreathGlyph />}
              <span className="effect-name">{e.name}</span>
              <span className="effect-rounds">{e.until ? e.until : e.rounds === null ? c.untilEnd : c.roundsLeft(e.rounds)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="muted">{c.noEffects}</div>
      )}
      {m.abilities.length ? (
        <>
          <div className="battle-card-section">{c.abilities}</div>
          <div className="battle-card-abilities">{m.abilities.join(" · ")}</div>
        </>
      ) : null}
      <StrikeHits unitId={unitId} />
      {m.retaliation ? <div className="muted battle-card-retaliation">{m.retaliation}</div> : null}
      <div className="dialog-buttons">
        {unit.machine === null && lineTree(unit) ? (
          <button type="button" className="btn lt-open" onClick={() => openLineTree(unit)}>
            {t.lineTree.open}
          </button>
        ) : null}
        <button className="btn primary" ref={focusStill} onClick={() => controller.closeBattleCard()}>
          {c.close}
        </button>
      </div>
    </BattleWindow>
  );
}

/** The sign of a breath beside the effect it has left. */
const BreathGlyph = () => (
  <svg className="strike-glyph effect-breath" viewBox="0 0 24 24" aria-hidden="true">
    <path d={STRIKE_GLYPHS.lineBreath} />
  </svg>
);

/** In the card of the stack aimed at: everyone else the strike hits, one by one (a phone's forecast gives totals). */
function StrikeHits({ unitId }: { unitId: number }) {
  const forecast = useBattleUI((s) => s.forecast);
  if (forecast?.targetId !== unitId || forecast.hits.length === 0) return null;
  return (
    <>
      <div className="battle-card-section">{t.battle.forecast.cardTitle}</div>
      {hitRows(forecast.hits, false, forecast.type).map((row, i) => (
        <div key={i} className={`battle-card-hit forecast-${row.kind}`}>
          {row.kind === "own" ? <b className="own-mark">!</b> : null}
          <Ranges text={row.text} />
        </div>
      ))}
    </>
  );
}

/** What the relief of an empty hex and the fire on it do. */
function ReliefWindow({ battle, hex }: { battle: BattleState; hex: Hex }) {
  const info = reliefInfo(battle, hex);
  const fire = fireInfo(battle, hex);
  const name = fire ? t.battle.breath.fireName : info?.name;
  if (!name) return null;
  return (
    <BattleWindow label={name} onClose={() => controller.closeBattleCard()} className="battle-card relief-card">
      <div className="dialog-title">
        {info ? <Picture image={battleReliefImage(info.kind, battle.terrain)} kind="large" /> : null}
        <span>{name}</span>
      </div>
      {fire ? (
        <div className="dialog-text">
          {fire.effect} {fire.until}
        </div>
      ) : null}
      {info ? <div className="dialog-text">{fire ? `${info.name}. ${info.effect}` : info.effect}</div> : null}
      <div className="dialog-buttons">
        <button className="btn primary" ref={focusStill} onClick={() => controller.closeBattleCard()}>
          {t.battle.card.close}
        </button>
      </div>
    </BattleWindow>
  );
}

function HeroCardWindow({ game, battle, side }: { game: GameState; battle: BattleState; side: Side }) {
  const m = heroCardModel(game, battle, side);
  const hero = game.heroes.find((x) => x.id === battle.sides[side].heroId);
  if (!m) return null;
  const h = t.battle.heroCard;
  return (
    <BattleWindow label={h.title(m.name)} onClose={() => controller.closeBattleCard()} className={`battle-card hero-card ranked side-${side}`}>
      <div className="dialog-title">
        {hero ? <Picture image={heroPic(hero.defId)} kind="large" /> : null}
        <span>{m.name}</span>
      </div>
      <div className="battle-card-count">
        {hero ? <PaintedImage image={classPic(hero.classId)} size={24} className="class-icon" /> : null}
        {m.classLevel}
      </div>
      <RankNames ranks={m.ranks} size={32} gives />
      <dl className="stats battle-card-stats">
        {m.primary.map((p) => (
          <div key={p.label} className="stat-row">
            <dt>{p.label}</dt>
            <dd>{p.value}</dd>
          </div>
        ))}
      </dl>
      <div className="battle-card-mana">{m.hasBook ? m.mana : h.noBook}</div>
      {m.hasBook ? <div className="muted">{m.castThisRound ? h.castThisRound : h.canCast}</div> : null}
      <div className="battle-card-section">{h.spellsCast}</div>
      {m.spellsCast.length ? (
        <ul className="battle-card-effects">
          {m.spellsCast.map((s, i) => (
            <li key={i} data-spell={s.spell}>
              <PaintedImage image={spellPic(s.spell)} size={28} />
              <span className="effect-name">{s.name}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="muted">{h.noSpellsCast}</div>
      )}
      {m.skills.length ? (
        <>
          <div className="battle-card-section">{h.battleSkills}</div>
          <div className="battle-card-abilities">{m.skills.join(" · ")}</div>
        </>
      ) : null}
      <div className="dialog-buttons">
        <button className="btn primary" ref={focusStill} onClick={() => controller.closeBattleCard()}>
          {t.battle.card.close}
        </button>
      </div>
    </BattleWindow>
  );
}

function ExitConfirmWindow({ game, battle, side, kind }: { game: GameState; battle: BattleState; side: Side; kind: "retreat" | "surrender" }) {
  const b = t.battle;
  const stay = () => controller.battleConfirmExit(false);
  if (kind === "retreat") {
    return (
      <BattleWindow label={b.retreatConfirm.title} onClose={stay} className="exit-confirm">
        <div className="dialog-title">{b.retreatConfirm.title}</div>
        <div className="dialog-text">{b.retreatConfirm.text}</div>
        <div className="dialog-buttons">
          <button className="btn primary exit-confirm-yes" autoFocus onClick={() => controller.battleConfirmExit(true)}>
            {b.retreat}
          </button>
          <button className="btn exit-confirm-no" onClick={stay}>
            {b.stay}
          </button>
        </div>
      </BattleWindow>
    );
  }
  const check = exitCheck(game, battle, side, "surrender");
  const cost = check.ok ? check.cost : surrenderCost(game, battle, side);
  const owner = battle.sides[side].owner;
  const gold = game.players.find((p) => p.id === owner)?.resources.gold ?? 0;
  return (
    <BattleWindow label={b.surrenderConfirm.title} onClose={stay} className="exit-confirm">
      <div className="dialog-title">{b.surrenderConfirm.title}</div>
      <div className="dialog-text">
        <b className="surrender-price">{b.surrenderConfirm.price(cost)}</b>
        {"\n"}
        {b.surrenderConfirm.treasury(gold)}
        {"\n\n"}
        {b.surrenderConfirm.text}
      </div>
      <div className="dialog-buttons">
        <button className="btn primary exit-confirm-yes" autoFocus disabled={!check.ok} onClick={() => controller.battleConfirmExit(true)}>
          {b.surrender}
        </button>
        <button className="btn exit-confirm-no" onClick={stay}>
          {b.stay}
        </button>
      </div>
    </BattleWindow>
  );
}

/** The windows of the battle screen; rendered by the battle panel. */
export function BattleOverlays({ side }: { side: Side }) {
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  const battle = useUI((s) => s.battle);
  const card = useBattleUI((s) => s.card);
  const confirm = useBattleUI((s) => s.confirm);
  if (!game || !battle) return null;
  if (confirm) return <ExitConfirmWindow game={game} battle={battle} side={side} kind={confirm} />;
  if (card?.kind === "unit") return <UnitCardWindow game={game} battle={battle} unitId={card.unitId} />;
  if (card?.kind === "relief") return <ReliefWindow battle={battle} hex={card.hex} />;
  if (card?.kind === "hero") return <HeroCardWindow game={game} battle={battle} side={card.side} />;
  return null;
}

/** The «…» sheet of the phone layouts: the commands that did not fit the bar. */
export function BattleSheet({ children }: { children: ReactNode }) {
  const open = useBattleUI((s) => s.sheet);
  if (!open) return null;
  const close = () => controller.setBattleSheet(false);
  return (
    <BattleWindow label={t.battle.moreTitle} onClose={close} className="battle-sheet">
      <div className="dialog-title">{t.battle.moreTitle}</div>
      <div className="battle-sheet-buttons">{children}</div>
      <div className="dialog-buttons">
        <button className="btn" onClick={close}>
          {t.common.close}
        </button>
      </div>
    </BattleWindow>
  );
}

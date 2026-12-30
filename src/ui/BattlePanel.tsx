import { controller } from "../app/controller";
import { useBattleUI } from "../app/battle/battleUI";
import { playerSide } from "../app/battle/session";
import { unitBase, unitLabel } from "../app/battle/unitInfo";
import { useMagicUI } from "../app/magic/magicController";
import { useUI } from "../app/store";
import { unitMark, withMark } from "../app/stackLevels";
import {
  DEFEND_BONUS,
  activeUnit,
  battleSteps,
  exitCheck,
  hasSpellBook,
  manaCost,
  sideController,
  spellDef,
  surrenderCost,
  tacticsSide,
  total,
  turnOrder,
  unitBonuses,
  type BattleState,
  type BattleUnit,
  type ExitRefusal,
  type GameState,
  type Side,
} from "../game";
import { t } from "../i18n";
import { PaintedImage } from "./PaintedImage";
import { Ranges } from "./Ranges";
import { heroPic, unitPic } from "./pictures";
import { AimFrame } from "./battle/AimFrame";
import { BannerButton, BannerChoice } from "./battle/BannerButton";
import { BattleOverlays, BattleSheet } from "./battle/BattleOverlays";
import { StrikeForecast } from "./battle/StrikeForecast";
import { AimButtons, StrikeTypes, useTouchAim } from "./battle/StrikeTypes";
import { Icon } from "./Icon";
import { More } from "./More";
import { StackMark } from "./StackMark";
import { UI_ICON_COLORS, cssColor } from "../render/sprites";

/** The tactics phase is the player's: its side places its stacks and starts the fight with the button. */
function playerTactics(game: GameState, battle: BattleState): boolean {
  const side = tacticsSide(battle);
  return battle.phase === "tactics" && battle.winner === null && side !== null && sideController(game, battle, side) === "human";
}

/** The tactics start button (t.battle.tacticsStart) and the tactics hint: ends the player's tactics phase (shown only while it lasts). */
function TacticsButton({ game, battle, auto, className }: { game: GameState; battle: BattleState; auto: boolean; className: string }) {
  if (battle.phase !== "tactics" || battle.winner !== null) return null;
  if (!playerTactics(game, battle)) return <div className={`${className} muted tactics-hint`}>{t.battle.tacticsEnemy}</div>;
  return (
    <div className={className}>
      <button className="btn primary wide tactics-start" disabled={auto || !controller.battlePlayerTurn} onClick={() => controller.battleCommand("endTactics")}>
        {t.battle.tacticsStart}
      </button>
      <span className="muted tactics-hint">{t.battle.tacticsHint}</span>
    </div>
  );
}

/** What the panel's commands know about the moment. */
interface BattleView {
  game: GameState;
  battle: BattleState;
  side: Side;
  active: BattleUnit | null;
  /** The player may act now with a fight command (their turn, not auto, not the tactics phase). */
  canAct: boolean;
  auto: boolean;
}

function useBattleView(): BattleView | null {
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  const battle = useUI((s) => s.battle);
  const auto = useUI((s) => s.battleAuto);
  if (!battle || !game) return null;
  const tactics = battle.phase === "tactics";
  const active = battle.winner === null && !tactics ? activeUnit(battle) : null;
  // In the tactics phase only the tactics start button (t.battle.tacticsStart) acts; every other command waits for round 1.
  const canAct = controller.battlePlayerTurn && !auto && !tactics;
  return { game, battle, side: playerSide(game, battle), active, canAct, auto };
}

const reasonText = (r: ExitRefusal) => t.battle.exitBlocked[r];

/** The state of retreat and surrender (t.battle.retreat, t.battle.surrender) for the player's side: exitCheck decides; the label carries the price. */
function exitState(v: BattleView) {
  const retreat = exitCheck(v.game, v.battle, v.side, "retreat");
  const surrender = exitCheck(v.game, v.battle, v.side, "surrender");
  const sides = v.battle.sides;
  const priced = sides[v.side].heroId !== null && sides[v.side === 0 ? 1 : 0].heroId !== null;
  const cost = surrender.ok ? surrender.cost : priced ? surrenderCost(v.game, v.battle, v.side) : null;
  // A command needs the player's turn too (exitCheck answers «not now» for the other side's unit; auto mode is not the player's).
  const blockedNow = !controller.battlePlayerTurn || v.auto;
  return {
    retreat: retreat.ok && !blockedNow ? null : reasonText(retreat.ok ? "notNow" : retreat.reason),
    surrender: surrender.ok && !blockedNow ? null : reasonText(surrender.ok ? "notNow" : surrender.reason),
    surrenderLabel: cost !== null ? t.battle.surrenderPrice(cost) : t.battle.surrender,
  };
}

/** The retreat button (t.battle.retreat) with its reason when it cannot be pressed now (visible text, not a tooltip). */
function RetreatButton({ v, className = "" }: { v: BattleView; className?: string }) {
  const reason = exitState(v).retreat;
  return (
    <div className={`exit-action ${className}`}>
      <button className="btn exit-retreat" disabled={reason !== null} onClick={() => controller.battleAskExit("retreat")} title="R">
        {t.battle.retreat}
      </button>
      {reason ? <span className="muted exit-reason">{reason}</span> : null}
    </div>
  );
}

/** The surrender button with its price (t.battle.surrenderPrice) and its reason when it cannot be pressed now. */
function SurrenderButton({ v, className = "" }: { v: BattleView; className?: string }) {
  const s = exitState(v);
  return (
    <div className={`exit-action ${className}`}>
      <button className="btn exit-surrender" disabled={s.surrender !== null} onClick={() => controller.battleAskExit("surrender")}>
        {s.surrenderLabel}
      </button>
      {s.surrender ? <span className="muted exit-reason">{s.surrender}</span> : null}
    </div>
  );
}

/**
 * The spell buttons of the battle panel: the cast button (t.battle.cast) for the player's side's hero
 * (disabled with its reason as text: no book, no mana for any known battle
 * spell, already cast this round, not the player's turn), and the cancel button while a
 * spell waits for its target. A casting creature has its button in the row «Чем бить».
 */
function SpellButtons({ v, className }: { v: BattleView; className: string }) {
  const targeting = useMagicUI((s) => s.targeting?.kind === "battle");
  const { game, battle, side, canAct } = v;
  const b = t.battle;
  const hero = game.heroes.find((h) => h.id === battle.sides[side].heroId);
  const castDone = battle.sides[side].castThisRound;
  let reason: string | null = null;
  if (!hero || !hasSpellBook(hero)) reason = b.castBlocked.noBook;
  else if (castDone) reason = b.castBlocked.done;
  else if (!hero.spells.some((s) => spellDef(s)?.kind === "battle" && hero.mana >= manaCost(game, hero.id, s))) reason = b.castBlocked.noMana;
  else if (!canAct) reason = b.castBlocked.notTurn;
  if (targeting) {
    return (
      <div className={className}>
        <button className="btn spell-cancel" onClick={() => controller.magic.cancel()}>
          {b.cancelCast}
        </button>
      </div>
    );
  }
  return (
    <div className={className}>
      <div className="spell-action">
        <button className="btn spell-cast" disabled={reason !== null || !hero} onClick={() => controller.battleOpenBook()} title="C">
          {b.cast}
        </button>
        {reason ? <span className="muted spell-reason">{reason}</span> : null}
      </div>
    </div>
  );
}

/** «Сохранить» for a player without a keyboard: the saves window, or a word on why not now. */
function SaveButton() {
  const save = () => {
    controller.setBattleSheet(false);
    controller.save();
  };
  return (
    <button className="btn battle-save" onClick={save}>
      {t.saves.save}
    </button>
  );
}

/** The way to the tactic of auto-battle: opens the battle's options, whoever moves now. */
function TacticButton({ className = "" }: { className?: string }) {
  const open = () => {
    controller.putDownAim();
    controller.openSettings("battle");
  };
  return (
    <button className={`btn battle-tactic ${className}`} onClick={open}>
      {t.ui.battle.tactic}
    </button>
  );
}

/** The two heroes of the battle: a tap opens the hero card. */
function HeroRow({ v }: { v: BattleView }) {
  return (
    <div className="battle-heroes">
      {([0, 1] as const).map((side) => {
        const hero = v.game.heroes.find((h) => h.id === v.battle.sides[side].heroId);
        return hero ? (
          <button key={side} className={`battle-hero side-${side}`} onClick={() => controller.showBattleHero(side)} aria-label={t.battle.heroCard.title(hero.name)}>
            <PaintedImage image={heroPic(hero.defId)} size={30} />
            <span>{hero.name}</span>
          </button>
        ) : (
          <span key={side} className={`battle-hero none side-${side} muted`}>
            {t.battle.heroCard.noHero}
          </span>
        );
      })}
    </div>
  );
}

/** Right-hand panel while a battle is on: heroes, active stack, turn order, commands, log. */
export function BattlePanel() {
  const v = useBattleView();
  const log = useUI((s) => s.battleLog);
  const compact = useUI((s) => s.layout !== "desktop");
  const touch = useUI((s) => s.inputMode === "touch");
  if (!v) return null;
  if (compact) return <CompactBattlePanel v={v} />;
  const { game, battle, active, canAct, auto } = v;
  const tactics = battle.phase === "tactics";
  const order = turnOrder(game, battle, 9);

  return (
    <>
      <aside className="side-panel">
        <div className="panel">
          <div className="panel-title">{tactics ? t.battle.tacticsTitle : t.ui.battle.title(battle.round)}</div>
          <HeroRow v={v} />
          {active ? <UnitCard game={game} battle={battle} unit={active} /> : tactics ? null : <div className="muted">{t.ui.battle.over}</div>}
          <StrikeTypes keys={!touch} />
          <AimButtons />
        </div>
        <TacticsButton game={game} battle={battle} auto={auto} className="panel actions" />
        <BannerButton game={game} battle={battle} auto={auto} />
        <BannerChoice className="panel" />

        <div className="panel">
          <div className="panel-title">{t.ui.battle.queue}</div>
          {/* Keyed by the active stack: a new turn shows the list from its top (the stack that acts now). */}
          <ol className="turn-queue" key={battle.activeId}>
            {order.map((u, i) => (
              <li key={i} className={`side-${u.side} ${i === 0 ? "current" : ""}`}>
                <button className="queue-row" onClick={() => controller.showBattleUnit(u.id)} aria-label={withMark(t.ui.battle.unitCard(unitLabel(u), u.count), unitMark(u))}>
                  <span className="dot" />
                  <span className="name">{unitLabel(u)}</span>
                  <StackMark mark={unitMark(u)} />
                  <span className="count">{u.count}</span>
                </button>
              </li>
            ))}
            <More as="li" />
          </ol>
        </div>

        <SpellButtons v={v} className="panel actions spell-actions" />

        <div className="panel actions battle-orders">
          <button className="btn" disabled={!canAct || active?.waited} onClick={() => controller.battleCommand("wait")} title="W">
            {t.ui.battle.wait}
          </button>
          <button className="btn" disabled={!canAct} onClick={() => controller.battleCommand("defend")} title="D">
            {t.ui.battle.defend}
          </button>
          <button className={`btn ${touch ? "" : "wide"} ${auto ? "primary" : ""}`} disabled={battle.winner !== null || tactics} onClick={() => controller.battleCommand("auto")} title="A">
            {touch ? null : <Icon name="battle" size={16} color={cssColor(UI_ICON_COLORS.bright)} />}
            {auto ? t.ui.battle.autoOn : t.ui.battle.auto}
          </button>
          {touch ? <SaveButton /> : null}
          <TacticButton className="wide" />
        </div>

        <div className="panel actions exit-actions">
          <RetreatButton v={v} />
          <SurrenderButton v={v} />
        </div>

        <div className="panel">
          <div className="panel-title">{t.ui.battle.log}</div>
          <div className="battle-log">
            {log.slice(-7).map((line, i) => (
              <div key={log.length - 7 + i} className={line.round ? "round" : ""}>
                {line.text}
              </div>
            ))}
          </div>
        </div>
        <div className="muted seed">{touch ? t.ui.battle.touchHelp : t.ui.battle.help}</div>
        <More />
      </aside>
      <StrikeForecast />
      <AimFrame />
      <BattleOverlays side={v.side} />
    </>
  );
}

function UnitCard({ game, battle, unit }: { game: GameState; battle: BattleState; unit: BattleUnit }) {
  const d = unitBase(unit);
  const def = unit.defending ? `${d.defense}+${Math.floor(d.defense * DEFEND_BONUS + 1e-9)}` : d.defense;
  return (
    <button className={`unit-card side-${unit.side}`} onClick={() => controller.showBattleUnit(unit.id)} aria-label={t.ui.battle.unitCard(unitLabel(unit), unit.count)}>
      <div className="unit-name">
        {unitLabel(unit)} <span className="count">× {unit.count}</span>
      </div>
      <dl className="stats">
        <dt>{t.ui.battle.attack}</dt>
        <dd>{d.attack}</dd>
        <dt>{t.ui.battle.defense}</dt>
        <dd>{def}</dd>
        <dt>{t.ui.battle.damage}</dt>
        <dd>
          <Ranges text={`${d.minDamage}–${d.maxDamage}`} />
        </dd>
        <dt>{t.ui.battle.health}</dt>
        <dd>
          {unit.hp}/{d.hp}
        </dd>
        {unit.machine === null ? (
          <>
            <dt>{t.ui.battle.speed}</dt>
            <dd>{total(unitBonuses(game, battle, unit.id), "speed")}</dd>
            <dt>{t.ui.battle.steps}</dt>
            <dd>{battleSteps(game, battle, unit)}</dd>
          </>
        ) : null}
        {d.shots > 0 && unit.machine === null ? (
          <>
            <dt>{t.ui.battle.shots}</dt>
            <dd>{unit.shots}</dd>
          </>
        ) : null}
      </dl>
    </button>
  );
}

/** The «…» button: opens the sheet of the commands that are not on the bar. */
function MoreButton() {
  return (
    <button className="btn battle-more" onClick={() => controller.setBattleSheet(true)} aria-label={t.battle.moreLabel}>
      {t.battle.more}
    </button>
  );
}

/** The own hero card from the sheet (the hero figure on the field opens it too). */
function HeroCardButton({ v }: { v: BattleView }) {
  const hero = v.game.heroes.find((h) => h.id === v.battle.sides[v.side].heroId);
  if (!hero) return null;
  return (
    <button className="btn sheet-hero" onClick={() => controller.showBattleHero(v.side)}>
      <PaintedImage image={heroPic(hero.defId)} size={24} />
      {t.battle.heroCard.open}: {hero.name}
    </button>
  );
}

function EnemyHeroCardButton({ v }: { v: BattleView }) {
  const other: Side = v.side === 0 ? 1 : 0;
  const hero = v.game.heroes.find((h) => h.id === v.battle.sides[other].heroId);
  if (!hero) return null;
  return (
    <button className="btn sheet-hero" onClick={() => controller.showBattleHero(other)}>
      <PaintedImage image={heroPic(hero.defId)} size={24} />
      {t.battle.heroCard.open}: {hero.name}
    </button>
  );
}

/**
 * Phones: a slim panel — the active stack in one line (tap for its card), the
 * turn queue as a strip of icons and the command buttons. compact-landscape:
 * a column on the right (cast, wait, defend, retreat, more; on a low screen retreat is in the more sheet);
 * portrait: a bar under the field (cast, retreat, surrender, more), the row «Чем бить» over it.
 * The rest is in the more sheet (t.battle.more).
 */
function CompactBattlePanel({ v }: { v: BattleView }) {
  const portrait = useUI((s) => s.layout === "portrait");
  const touch = useUI((s) => s.inputMode === "touch");
  useBattleUI((s) => s.sheet);
  const aimed = useTouchAim();
  const { game, battle, active, canAct, auto } = v;
  const tactics = battle.phase === "tactics";
  const order = turnOrder(game, battle, 9);
  const autoButton = (
    <button className={`btn ${auto ? "primary on" : ""}`} disabled={battle.winner !== null || tactics} onClick={() => controller.battleCommand("auto")}>
      {auto ? t.ui.battle.autoOn : t.ui.battle.auto}
    </button>
  );
  const logButton = (
    <button className="btn" onClick={() => controller.setBattleLogOpen(true)} aria-label={t.ui.battle.openLog}>
      {t.ui.battle.log}
    </button>
  );
  const waitButton = (
    <button className="btn" disabled={!canAct || active?.waited} onClick={() => controller.battleCommand("wait")}>
      {t.ui.battle.wait}
    </button>
  );
  const defendButton = (
    <button className="btn" disabled={!canAct} onClick={() => controller.battleCommand("defend")}>
      {t.ui.battle.defend}
    </button>
  );

  return (
    <>
      <aside className="battle-compact">
        <div className="battle-compact-head">
          <span className="panel-title">{tactics ? t.battle.tacticsTitle : t.ui.battle.title(battle.round)}</span>
        </div>
        {active ? (
          <button
            className={`unit-line side-${active.side}`}
            // Two lines (a long name) are no higher than one: the column of a phone on its side has no room to spare.
            style={portrait ? undefined : { paddingBlock: 1 }}
            onClick={() => controller.showBattleUnit(active.id)}
            aria-label={t.ui.battle.unitCard(unitLabel(active), active.count)}
          >
            <span className="unit-line-name">
              {unitLabel(active)} <span className="count">× {active.count}</span>
            </span>
            <span className="unit-line-hp">{t.ui.battle.hp(active.hp, unitBase(active).hp)}</span>
          </button>
        ) : tactics ? null : (
          <div className="muted">{t.ui.battle.over}</div>
        )}
        {portrait ? null : <StrikeTypes />}
        <ol className="queue-strip" aria-label={t.ui.battle.queue}>
          {order.map((u, i) => (
            <li key={i}>
              <button
                className={`queue-icon side-${u.side} ${i === 0 ? "current" : ""}`}
                onClick={() => controller.showBattleUnit(u.id)}
                aria-label={withMark(t.ui.battle.unitCard(unitLabel(u), u.count), unitMark(u))}
              >
                <PaintedImage image={unitPic(u)} size={32} />
                <StackMark mark={unitMark(u)} />
                <b>{u.count}</b>
              </button>
            </li>
          ))}
        </ol>
        <BannerChoice />
        {tactics ? (
          // The tactics phase: the tactics start button (or the enemy's placing) replaces the bar.
          <div className="battle-bar bar-tactics">
            <TacticsButton game={game} battle={battle} auto={auto} className="tactics-bar" />
            <MoreButton />
          </div>
        ) : (
          // The two buttons of a strike aimed by a finger lie over the commands, which keep their room: the field does not jump.
          <div className="bar-slot">
            <div className={`battle-bar ${portrait ? "bar-portrait" : "bar-column"}`} style={aimed ? { visibility: "hidden" } : undefined}>
              <SpellButtons v={v} className="battle-spell-buttons" />
              {portrait ? null : waitButton}
              {portrait ? null : defendButton}
              <RetreatButton v={v} />
              {portrait ? <SurrenderButton v={v} /> : null}
              <MoreButton />
            </div>
            <AimButtons />
          </div>
        )}
        <div className="muted battle-help">{touch ? t.ui.battle.touchHelp : t.ui.battle.help}</div>
        <More />
      </aside>
      <BattleSheet>
        <BannerButton game={game} battle={battle} auto={auto} />
        {portrait ? waitButton : null}
        {portrait ? defendButton : null}
        {portrait ? null : <RetreatButton v={v} className="low-only" />}
        {portrait ? null : <SurrenderButton v={v} />}
        {autoButton}
        <TacticButton />
        {logButton}
        <SaveButton />
        <HeroCardButton v={v} />
        <EnemyHeroCardButton v={v} />
      </BattleSheet>
      {portrait ? <StrikeTypes /> : null}
      <StrikeForecast />
      <AimFrame />
      <BattleOverlays side={v.side} />
    </>
  );
}

/** Phones: the whole battle log in a sheet. */
export function BattleLogSheet() {
  const open = useUI((s) => s.battleLogOpen && s.battle !== null);
  const log = useUI((s) => s.battleLog);
  if (!open) return null;
  const close = () => controller.setBattleLogOpen(false);
  return (
    <div className="dialog-backdrop" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="dialog battle-log-sheet" role="dialog" aria-label={t.ui.battle.openLog}>
        <div className="dialog-title">{t.ui.battle.openLog}</div>
        <div className="battle-log">
          {log.map((line, i) => (
            <div key={i} className={line.round ? "round" : ""}>
              {line.text}
            </div>
          ))}
        </div>
        <div className="dialog-buttons">
          <button className="btn primary" autoFocus onClick={close}>
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Something is aimed at on the field, or is to be: a strike, the directions of a breath, a spell, the place of a stack, who gets the banner. */
function useAiming(): boolean {
  const strike = useBattleUI((s) => (s.aim !== null && (s.aim.aimed || s.aim.type === "lineBreath")) || s.passing || s.tacticsUnit !== null);
  const spell = useMagicUI((s) => s.targeting?.kind === "battle");
  return strike || spell;
}

/** Portrait battle: suggests turning the phone; gives way to an aim, and dismissed it is gone for the rest of the session. */
export function RotateHint() {
  const show = useUI((s) => s.battle !== null && s.layout === "portrait" && !s.rotateHintDismissed);
  const aiming = useAiming();
  if (!show || aiming) return null;
  return (
    <div className="rotate-hint" role="note">
      <span>{t.ui.battle.rotateHint}</span>
      <button className="btn" onClick={() => controller.dismissRotateHint()} aria-label={t.common.close}>
        ✕
      </button>
    </div>
  );
}

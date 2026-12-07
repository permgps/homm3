import { controller } from "../app/controller";
import { useMagicUI } from "../app/magic/magicController";
import { useUI } from "../app/store";
import {
  CREATURES,
  DEFEND_BONUS,
  activeUnit,
  hasAbility,
  hasSpellBook,
  manaCost,
  sideController,
  spellDef,
  tacticsSide,
  turnOrder,
  type BattleState,
  type BattleUnit,
  type GameState,
  type Side,
} from "../game";
import { creatureName, t } from "../i18n";
import { AtlasImage } from "./AtlasImage";
import { Icon } from "./Icon";

/** The side the player commands: a human side of the battle (side 0 when none or both are). */
function playerSide(game: GameState, battle: BattleState): Side {
  return sideController(game, battle, 0) === "human" ? 0 : sideController(game, battle, 1) === "human" ? 1 : 0;
}

/** The tactics phase is the player's: its side places its stacks and starts the fight with the button. */
function playerTactics(game: GameState, battle: BattleState): boolean {
  const side = tacticsSide(battle);
  return battle.phase === "tactics" && battle.winner === null && side !== null && sideController(game, battle, side) === "human";
}

/** «Тактика: начать бой»: ends the player's tactics phase (shown only while it lasts). */
function TacticsButton({ game, battle, auto, className }: { game: GameState; battle: BattleState; auto: boolean; className: string }) {
  if (!playerTactics(game, battle)) return null;
  return (
    <div className={className}>
      <button className="btn primary wide tactics-start" disabled={auto || !controller.battlePlayerTurn} onClick={() => controller.battleCommand("endTactics")}>
        {t.battle.tacticsStart}
      </button>
    </div>
  );
}

/** Right-hand panel while a battle is on: active stack, turn order, commands, log. */
export function BattlePanel() {
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  const battle = useUI((s) => s.battle);
  const log = useUI((s) => s.battleLog);
  const auto = useUI((s) => s.battleAuto);
  const compact = useUI((s) => s.layout !== "desktop");
  const touch = useUI((s) => s.inputMode === "touch");
  if (!battle || !game) return null;
  if (compact) return <CompactBattlePanel />;

  const tactics = battle.phase === "tactics";
  const active = battle.winner === null && !tactics ? activeUnit(battle) : null;
  const order = turnOrder(game, battle, 9);
  // In the tactics phase only «Тактика: начать бой» acts; every other command waits for round 1.
  const canAct = controller.battlePlayerTurn && !auto && !tactics;

  return (
    <aside className="side-panel">
      <div className="panel">
        <div className="panel-title">{tactics ? t.battle.tacticsTitle : t.ui.battle.title(battle.round)}</div>
        {active ? <UnitCard unit={active} /> : tactics ? null : <div className="muted">{t.ui.battle.over}</div>}
      </div>
      <TacticsButton game={game} battle={battle} auto={auto} className="panel actions" />

      <div className="panel">
        <div className="panel-title">{t.ui.battle.queue}</div>
        <ol className="turn-queue">
          {order.map((u, i) => (
            <li key={i} className={`side-${u.side} ${i === 0 ? "current" : ""}`}>
              <span className="dot" />
              <span className="name">{creatureName(u.creature)}</span>
              <span className="count">{u.count}</span>
            </li>
          ))}
        </ol>
      </div>

      <SpellButtons game={game} battle={battle} active={active} canAct={canAct} className="panel actions spell-actions" />

      <div className="panel actions">
        <button className="btn" disabled={!canAct || active?.waited} onClick={() => controller.battleCommand("wait")} title="W">
          {t.ui.battle.wait}
        </button>
        <button className="btn" disabled={!canAct} onClick={() => controller.battleCommand("defend")} title="D">
          {t.ui.battle.defend}
        </button>
        <button className={`btn wide ${auto ? "primary" : ""}`} disabled={battle.winner !== null || tactics} onClick={() => controller.battleCommand("auto")} title="A">
          <Icon name="battle" size={16} color="#2f1d0c" />
          {auto ? t.ui.battle.autoOn : t.ui.battle.auto}
        </button>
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
    </aside>
  );
}

/**
 * The spell buttons of the battle panel: the cast button for the player's side's hero
 * (disabled with its reason as text: no book, no mana for any known battle
 * spell, already cast this round, not the player's turn), the creature cast button for
 * an acting creature caster with casts left, and the cancel button while a spell waits
 * for its target. The hero's cast of the round is read here only and passed to
 * the spell book.
 */
function SpellButtons({ game, battle, active, canAct, className }: { game: GameState; battle: BattleState; active: BattleUnit | null; canAct: boolean; className: string }) {
  const targeting = useMagicUI((s) => s.targeting?.kind === "battle");
  const b = t.battle;
  const side = playerSide(game, battle);
  const hero = game.heroes.find((h) => h.id === battle.sides[side].heroId);
  const castDone = battle.sides[side].castThisRound;
  let reason: string | null = null;
  if (!hero || !hasSpellBook(hero)) reason = b.castBlocked.noBook;
  else if (castDone) reason = b.castBlocked.done;
  else if (!hero.spells.some((s) => spellDef(s)?.kind === "battle" && hero.mana >= manaCost(game, hero.id, s))) reason = b.castBlocked.noMana;
  else if (!canAct) reason = b.castBlocked.notTurn;
  const caster = active && active.side === side && canAct && CREATURES[active.creature] && hasAbility(CREATURES[active.creature], "spellcaster") && active.castsLeft > 0 ? active : null;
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
        <button className="btn spell-cast" disabled={reason !== null || !hero} onClick={() => hero && controller.magic.openBook(hero.id, "battle", castDone)}>
          {b.cast}
        </button>
        {reason ? <span className="muted spell-reason">{reason}</span> : null}
      </div>
      {caster ? (
        <div className="spell-action">
          <button className="btn spell-creature-cast" data-casts={caster.castsLeft} onClick={() => controller.magic.openCreatureBook(caster.id)}>
            {b.creatureCast(caster.castsLeft >= Number.MAX_SAFE_INTEGER ? "∞" : caster.castsLeft)}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function UnitCard({ unit }: { unit: BattleUnit }) {
  const d = CREATURES[unit.creature];
  const def = unit.defending ? `${d.defense}+${Math.floor(d.defense * DEFEND_BONUS + 1e-9)}` : d.defense;
  return (
    <div className={`unit-card side-${unit.side}`}>
      <div className="unit-name">
        {creatureName(unit.creature)} <span className="count">× {unit.count}</span>
      </div>
      <dl className="stats">
        <dt>{t.ui.battle.attack}</dt>
        <dd>{d.attack}</dd>
        <dt>{t.ui.battle.defense}</dt>
        <dd>{def}</dd>
        <dt>{t.ui.battle.damage}</dt>
        <dd>
          {d.minDamage}–{d.maxDamage}
        </dd>
        <dt>{t.ui.battle.health}</dt>
        <dd>
          {unit.hp}/{d.hp}
        </dd>
        <dt>{t.ui.battle.speed}</dt>
        <dd>{d.speed}</dd>
        {d.shots > 0 && (
          <>
            <dt>{t.ui.battle.shots}</dt>
            <dd>{unit.shots}</dd>
          </>
        )}
      </dl>
    </div>
  );
}

/**
 * Phones: a slim panel — the active stack in one line (tap for its card), the
 * turn queue as a strip of icons, big command buttons and a "log" sheet.
 * compact-landscape: a column on the right; portrait: a bar under the field.
 */
function CompactBattlePanel() {
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  const battle = useUI((s) => s.battle);
  const auto = useUI((s) => s.battleAuto);
  const touch = useUI((s) => s.inputMode === "touch");
  if (!battle || !game) return null;
  const tactics = battle.phase === "tactics";
  const active = battle.winner === null && !tactics ? activeUnit(battle) : null;
  const order = turnOrder(game, battle, 9);
  // In the tactics phase only «Тактика: начать бой» acts; every other command waits for round 1.
  const canAct = controller.battlePlayerTurn && !auto && !tactics;

  return (
    <aside className="battle-compact">
      <div className="battle-compact-head">
        <span className="panel-title">{tactics ? t.battle.tacticsTitle : t.ui.battle.title(battle.round)}</span>
      </div>
      <TacticsButton game={game} battle={battle} auto={auto} className="battle-buttons" />
      {active ? (
        <button
          className={`unit-line side-${active.side}`}
          onClick={() => controller.showBattleUnit(active.id)}
          aria-label={t.ui.battle.unitCard(creatureName(active.creature), active.count)}
        >
          <span className="unit-line-name">
            {creatureName(active.creature)} <span className="count">× {active.count}</span>
          </span>
          <span className="unit-line-hp">{t.ui.battle.hp(active.hp, CREATURES[active.creature].hp)}</span>
        </button>
      ) : tactics ? null : (
        <div className="muted">{t.ui.battle.over}</div>
      )}
      <ol className="queue-strip" aria-label={t.ui.battle.queue}>
        {order.map((u, i) => (
          <li key={i}>
            <button
              className={`queue-icon side-${u.side} ${i === 0 ? "current" : ""}`}
              onClick={() => controller.showBattleUnit(u.id)}
              aria-label={t.ui.battle.unitCard(creatureName(u.creature), u.count)}
            >
              <AtlasImage name={CREATURES[u.creature]?.sprite ?? ""} size={26} />
              <b>{u.count}</b>
            </button>
          </li>
        ))}
      </ol>
      <SpellButtons game={game} battle={battle} active={active} canAct={canAct} className="battle-spell-buttons" />
      <div className="battle-buttons">
        <button className="btn" disabled={!canAct || active?.waited} onClick={() => controller.battleCommand("wait")}>
          {t.ui.battle.wait}
        </button>
        <button className="btn" disabled={!canAct} onClick={() => controller.battleCommand("defend")}>
          {t.ui.battle.defend}
        </button>
        <button className={`btn ${auto ? "primary on" : ""}`} disabled={battle.winner !== null || tactics} onClick={() => controller.battleCommand("auto")}>
          {auto ? t.ui.battle.autoOn : t.ui.battle.auto}
        </button>
        <button className="btn" onClick={() => controller.setBattleLogOpen(true)} aria-label={t.ui.battle.openLog}>
          {t.ui.battle.log}
        </button>
      </div>
      <div className="muted battle-help">{touch ? t.ui.battle.touchHelp : t.ui.battle.help}</div>
    </aside>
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

/** Portrait battle: suggests turning the phone; dismissed for the rest of the session. */
export function RotateHint() {
  const show = useUI((s) => s.battle !== null && s.layout === "portrait" && !s.rotateHintDismissed);
  if (!show) return null;
  return (
    <div className="rotate-hint" role="note">
      <span>{t.ui.battle.rotateHint}</span>
      <button className="btn" onClick={() => controller.dismissRotateHint()} aria-label={t.common.close}>
        ✕
      </button>
    </div>
  );
}

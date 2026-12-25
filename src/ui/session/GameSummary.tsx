import { armyStrength, type GameState } from "../../game";
import { summaryModel } from "../../app/challenge/models";
import { sessionController } from "../../app/session/sessionController";
import { useUI } from "../../app/store";
import { t } from "../../i18n";
import { PLAYER_COLORS, cssColor } from "../../render/sprites";
import { Toasts } from "../Overlays";
import { PaintedImage } from "../PaintedImage";
import { medalPic } from "../pictures";
import { More } from "../More";

/** One player's line of the summary: what it held at the end of the game. */
interface SummaryRow {
  id: number;
  color: string;
  colorName: string;
  faction: string;
  towns: number;
  heroes: number;
  strength: number;
  out: boolean;
}

/** The summary's numbers, read from the state through the core's armyStrength only. */
function summaryRows(state: GameState): SummaryRow[] {
  return state.players.map((p) => {
    const heroes = state.heroes.filter((h) => h.owner === p.id);
    const towns = state.objects.filter((o) => o.kind === "town" && o.owner === p.id);
    const strength =
      heroes.reduce((sum, h) => sum + armyStrength(state, h.army, h.id), 0) +
      towns.reduce((sum, town) => sum + (town.kind === "town" ? armyStrength(state, town.garrison, null) : 0), 0);
    return {
      id: p.id,
      color: cssColor(PLAYER_COLORS[p.color]),
      colorName: t.playerColors[p.color],
      faction: t.factions[p.faction] ?? p.faction,
      towns: towns.length,
      heroes: heroes.length,
      strength: Math.round(strength),
      out: p.eliminated,
    };
  });
}

/**
 * The end-of-game summary (docs/mechanics/session-screens.md, Our design 4): victory or defeat of the human
 * player and how the game ended, the goal with its score, medal and previous best (docs/mechanics/victory-loss.md),
 * the days played, one row per player and the way to the menu or a new game.
 */
export function GameSummary() {
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  if (!game) return null;
  const s = t.summary;
  const result = summaryModel(game);
  const rows = summaryRows(game);
  return (
    <div className="screen summary-screen">
      <div className="summary-panel" role="dialog" aria-label={result.title}>
        <h2 className={`summary-title${result.won ? " won" : " lost"}`}>{result.title}</h2>
        <div className="summary-body">
          <div className="summary-outcome">
            <p className="summary-text">{result.text}</p>
            <p className="summary-days">{game.lands ? t.lands.turnsPlayed(game.lands.turn) : s.daysPlayed(game.day + 1)}</p>
            {result.goal ? (
              <dl className="summary-result">
                <dt>{s.goal}</dt>
                <dd data-result="goal">{result.goal}</dd>
                <dt>{s.score}</dt>
                <dd data-result="score">{result.score}</dd>
                {result.medalText ? (
                  <>
                    <dt>{s.medal}</dt>
                    <dd data-result="medal">
                      {result.medal ? <PaintedImage image={medalPic(result.medal)} size={48} /> : null}
                      {result.medalText}
                    </dd>
                  </>
                ) : null}
                <dt>{s.best}</dt>
                <dd data-result="best">{result.best}</dd>
              </dl>
            ) : null}
            {result.newRecord ? <p className="summary-record">{s.newRecord}</p> : null}
          </div>
          <div className="summary-table" role="table">
            <div className="summary-row summary-head" role="row">
              <span role="columnheader">{s.player}</span>
              <span role="columnheader">{s.faction}</span>
              <span role="columnheader">{game.lands ? t.lands.regionsColumn : s.towns}</span>
              <span role="columnheader">{s.heroes}</span>
              <span role="columnheader">{s.strength}</span>
            </div>
            {rows.map((r) => (
              <div key={r.id} className={`summary-row${r.out ? " out" : ""}`} role="row">
                <span role="cell" className="summary-player">
                  <span className="setup-chip" style={{ background: r.color }} />
                  {r.colorName}
                  {r.out ? <em className="summary-out">{s.out}</em> : null}
                </span>
                <span role="cell">{r.faction}</span>
                <span role="cell" className="num">
                  {r.towns}
                </span>
                <span role="cell" className="num">
                  {r.heroes}
                </span>
                <span role="cell" className="num">
                  {r.strength.toLocaleString(t.ui.locale)}
                </span>
              </div>
            ))}
          </div>
          <More />
        </div>
        <Toasts />
        <div className="summary-actions">
          <button className="btn summary-btn" onClick={() => sessionController.returnToMenu()}>
            {s.toMenu}
          </button>
          <button className="btn summary-btn primary" onClick={() => sessionController.showSetup()}>
            {s.newGame}
          </button>
        </div>
      </div>
    </div>
  );
}

import { armyStrength, type GameState } from "../../game";
import { sessionController } from "../../app/session/sessionController";
import { useUI } from "../../app/store";
import { t } from "../../i18n";
import { PLAYER_COLORS, cssColor } from "../../render/sprites";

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
 * player, the days played, one row per player and the way to the menu or a new game.
 */
export function GameSummary() {
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  if (!game) return null;
  const s = t.summary;
  const human = game.players.find((p) => p.isHuman);
  const won = human !== undefined && game.session.winner === human.id;
  const rows = summaryRows(game);
  return (
    <div className="screen summary-screen">
      <div className="summary-panel" role="dialog" aria-label={won ? s.victoryTitle : s.defeatTitle}>
        <h2 className={`summary-title${won ? " won" : " lost"}`}>{won ? s.victoryTitle : s.defeatTitle}</h2>
        <p className="summary-text">{won ? s.victoryText : s.defeatText}</p>
        <p className="summary-days">{s.daysPlayed(game.day + 1)}</p>
        <div className="summary-table" role="table">
          <div className="summary-row summary-head" role="row">
            <span role="columnheader">{s.player}</span>
            <span role="columnheader">{s.faction}</span>
            <span role="columnheader">{s.towns}</span>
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

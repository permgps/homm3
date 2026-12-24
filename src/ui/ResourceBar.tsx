import { controller } from "../app/controller";
import { useUI } from "../app/store";
import { RESOURCE_IDS, calendar } from "../game";
import { t } from "../i18n";
import { ResourceIcon } from "./PaintedImage";

/**
 * Desktop: a classic bottom bar — the seven resources in a row and the date at the right end.
 * Phones: a strip at the top, amounts only, scrolls sideways; every entry is a ≥ 44 px tap target and nothing
 * hides in a tooltip: a tap on a resource shows its income, a tap on the short date shows the full date.
 */
export function ResourceBar() {
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  const compact = useUI((s) => s.layout !== "desktop");
  const touch = useUI((s) => s.inputMode === "touch");
  if (!game) return null;
  const player = game.players[game.currentPlayer];
  const income = controller.income();
  const c = calendar(game.day);
  const tappable = compact || touch;
  // The regions mode counts turns, not days.
  const turn = game.lands ? t.lands.turn(game.lands.turn) : null;
  const date = turn ?? t.ui.date(c.month, c.week, c.dayOfWeek);
  const perTurn = (r: (typeof RESOURCE_IDS)[number]) => (game.lands ? t.lands.resourceIncome : t.ui.resourceIncome)(t.resources[r], income[r]);
  return (
    <footer className="resource-bar">
      <div className="resources">
        {RESOURCE_IDS.map((r) => (
          <div
            key={r}
            className="resource"
            title={compact ? undefined : perTurn(r)}
            aria-label={compact ? perTurn(r) : undefined}
            role={tappable ? "button" : undefined}
            onClick={tappable ? () => controller.showResourceInfo(r) : undefined}
          >
            <ResourceIcon resource={r} size={compact ? 18 : 22} />
            <span className="amount">{player.resources[r].toLocaleString(t.ui.locale)}</span>
            {!compact && income[r] > 0 ? <span className="income">+{income[r]}</span> : null}
          </div>
        ))}
      </div>
      {compact ? (
        <div className="date" role="button" aria-label={date} onClick={() => controller.showDateInfo()}>
          {turn ?? t.ui.dateShort(c.month, c.week, c.dayOfWeek)}
        </div>
      ) : (
        <div className="date" title={date}>
          {date}
        </div>
      )}
    </footer>
  );
}

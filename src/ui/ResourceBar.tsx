import { controller } from "../app/controller";
import { useUI } from "../app/store";
import { RESOURCE_IDS, calendar } from "../game";
import { t } from "../i18n";
import { RESOURCE_COLORS, cssColor } from "../render/sprites";
import { Icon } from "./Icon";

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
  return (
    <footer className="resource-bar">
      <div className="resources">
        {RESOURCE_IDS.map((r) => (
          <div
            key={r}
            className="resource"
            title={compact ? undefined : t.ui.resourceIncome(t.resources[r], income[r])}
            aria-label={compact ? t.ui.resourceIncome(t.resources[r], income[r]) : undefined}
            role={tappable ? "button" : undefined}
            onClick={tappable ? () => controller.showResourceInfo(r) : undefined}
          >
            <Icon name={r} size={compact ? 16 : 20} color={cssColor(RESOURCE_COLORS[r])} />
            <span className="amount">{player.resources[r].toLocaleString(t.ui.locale)}</span>
            {!compact && income[r] > 0 ? <span className="income">+{income[r]}</span> : null}
          </div>
        ))}
      </div>
      {compact ? (
        <div className="date" role="button" aria-label={t.ui.date(c.month, c.week, c.dayOfWeek)} onClick={() => controller.showDateInfo()}>
          {t.ui.dateShort(c.month, c.week, c.dayOfWeek)}
        </div>
      ) : (
        <div className="date" title={t.ui.date(c.month, c.week, c.dayOfWeek)}>
          {t.ui.date(c.month, c.week, c.dayOfWeek)}
        </div>
      )}
    </footer>
  );
}

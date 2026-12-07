// Kingdom overview (as HoMM3's): every hero with its army, every town, and the
// mines with what they bring per day.
import { controller } from "../app/controller";
import { useUI } from "../app/store";
import { CREATURES, RESOURCE_IDS, activeBuildings, type GameState, type MineObject, type TownObject } from "../game";
import { creatureName, t } from "../i18n";
import { BUILDING_SPRITES, RESOURCE_COLORS, cssColor } from "../render/sprites";
import { AtlasImage } from "./AtlasImage";
import { showDialog } from "../app/feedback";
import { Icon } from "./Icon";
import { useLongPress } from "./hero/useLongPress";

/** One town of the overview: its picture, name and active buildings as small icons; a tap opens the town, a long press names the buildings. */
function KingdomTown({ game, town }: { game: GameState; town: TownObject }) {
  const built = activeBuildings(game, town.id);
  const names = built.map((id) => t.buildings[town.faction]?.[id]?.name ?? id);
  const open = () => {
    controller.closeKingdom();
    controller.town.open(town.id);
  };
  const press = useLongPress(
    () =>
      showDialog({
        title: town.name,
        text: names.length > 0 ? names.join("\n") : t.town.kingdom.none,
        icon: "town",
        buttons: [{ label: t.common.close, primary: true }],
      }),
    open,
  );
  return (
    <button type="button" className="kingdom-town" data-town={town.id} aria-label={t.town.kingdom.open(town.name)} {...press}>
      <span className="slot portrait">
        <AtlasImage name={town.owner === 0 ? "castleGrey" : "castleRed"} size={36} />
      </span>
      <span className="kingdom-town-body">
        <b>{town.name}</b>
        <span className="kingdom-buildings" aria-label={t.town.kingdom.buildings}>
          {built.map((id) => (
            <AtlasImage key={id} name={BUILDING_SPRITES[town.faction]?.[id] ?? ""} size={22} />
          ))}
        </span>
      </span>
    </button>
  );
}

export function KingdomDialog() {
  const open = useUI((s) => s.kingdomOpen);
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  if (!open || !game) return null;
  const me = game.currentPlayer;
  const heroes = game.heroes.filter((h) => h.owner === me);
  const towns = game.objects.filter((o): o is TownObject => o.kind === "town" && o.owner === me);
  const mines = game.objects.filter((o): o is MineObject => o.kind === "mine" && o.owner === me);
  const income = controller.income();
  const stock = game.players[me].resources;

  return (
    <div className="dialog-backdrop" onPointerDown={(e) => e.target === e.currentTarget && controller.closeKingdom()}>
      <div className="dialog kingdom" role="dialog" aria-label={t.ui.kingdom.title}>
        <div className="dialog-title">
          <Icon name="kingdom" size={28} color="#e9c46a" />
          <span>{t.ui.kingdom.title}</span>
        </div>

        <div className="kingdom-section">{t.ui.kingdom.heroes}</div>
        {heroes.map((h) => (
          <div key={h.id} className="kingdom-row">
            <span className="slot portrait">
              <AtlasImage name={h.sprite} size={36} />
            </span>
            <div className="kingdom-hero">
              <b>{h.name}</b>
              <span className="muted">{t.ui.kingdom.heroLine(h.level, h.exp, h.mp, h.maxMp, !!h.asleep)}</span>
            </div>
            <div className="army">
              {h.army.map((s, i) => (
                <button
                  key={i}
                  className="slot army-slot"
                  title={creatureName(s.creature)}
                  aria-label={t.info.armySlot(creatureName(s.creature), s.count)}
                  onClick={() => controller.showArmyStack(h.id, i)}
                >
                  <AtlasImage name={CREATURES[s.creature]?.sprite ?? ""} size={22} />
                  <b>{s.count}</b>
                </button>
              ))}
            </div>
          </div>
        ))}
        {heroes.length === 0 ? <div className="muted">{t.ui.kingdom.noHeroes}</div> : null}

        <div className="kingdom-section">{t.ui.kingdom.towns}</div>
        <div className="kingdom-towns">
          {towns.map((town) => (
            <KingdomTown key={town.id} game={game} town={town} />
          ))}
          {towns.length === 0 ? <span className="muted">{t.ui.kingdom.noTowns}</span> : null}
        </div>

        <div className="kingdom-section">{t.ui.kingdom.resources}</div>
        <div className="kingdom-res-wrap">
          <table className="kingdom-res">
            <thead>
              <tr>
                <th />
                {RESOURCE_IDS.map((r) => (
                  <th key={r} title={t.resources[r]}>
                    <Icon name={r} size={20} color={cssColor(RESOURCE_COLORS[r])} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>{t.ui.kingdom.mines}</td>
                {RESOURCE_IDS.map((r) => (
                  <td key={r}>{mines.filter((m) => m.resource === r).length}</td>
                ))}
              </tr>
              <tr>
                <td>{t.ui.kingdom.perDay}</td>
                {RESOURCE_IDS.map((r) => (
                  <td key={r} className={income[r] > 0 ? "plus" : ""}>
                    {income[r] > 0 ? `+${income[r]}` : 0}
                  </td>
                ))}
              </tr>
              <tr>
                <td>{t.ui.kingdom.stock}</td>
                {RESOURCE_IDS.map((r) => (
                  <td key={r}>{stock[r].toLocaleString(t.ui.locale)}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>

        <div className="dialog-buttons">
          <button className="btn primary" autoFocus onClick={() => controller.closeKingdom()}>
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
}

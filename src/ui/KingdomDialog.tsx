// Kingdom overview: tabs of the player's heroes, towns and daily income by source
// (docs/mechanics/kingdom-overview.md#our-design). A hero row selects the hero and shows it on the map; a town
// row opens the town screen.
import { useState } from "react";
import { controller } from "../app/controller";
import { showDialog } from "../app/feedback";
import { useUI } from "../app/store";
import {
  FACTIONS,
  RESOURCE_IDS,
  activeBuildings,
  hasDwelling,
  kingdomIncome,
  maxMana,
  townIncome,
  type GameState,
  type Hero,
  type Resources,
  type Tier,
  type TownObject,
} from "../game";
import { creatureName, t } from "../i18n";
import { BUILDING_SPRITES, RESOURCE_COLORS, cssColor } from "../render/sprites";
import { AtlasImage } from "./AtlasImage";
import { PaintedImage, Picture } from "./PaintedImage";
import { classPic, creaturePic, heroPic, townPic } from "./pictures";
import { Icon } from "./Icon";
import { useLongPress } from "./hero/useLongPress";

type Tab = "heroes" | "towns" | "income";
const TABS: Tab[] = ["heroes", "towns", "income"];
const TIERS: Tier[] = [1, 2, 3, 4, 5, 6, 7];

/** The creatures the town has in stock for hire: the upgraded one where its dwelling is built, else the basic one. */
function forHire(town: TownObject): { creature: string; count: number }[] {
  const out: { creature: string; count: number }[] = [];
  for (const tier of TIERS) {
    const line = FACTIONS[town.faction]?.creatures[tier];
    const count = town.available[tier - 1] ?? 0;
    if (!line || count <= 0) continue;
    if (hasDwelling(town, tier, true)) out.push({ creature: line.upgraded, count });
    else if (hasDwelling(town, tier, false)) out.push({ creature: line.base, count });
  }
  return out;
}

/** One hero of the overview: the row selects it and shows it on the map; its army stacks open their cards. */
function KingdomHero({ game, hero }: { game: GameState; hero: Hero }) {
  const select = () => {
    controller.closeKingdom();
    // On phones the adventure panel (the way here) slides away, so the map is seen.
    controller.closeDrawer();
    controller.selectHero(hero.id);
  };
  return (
    <div className="kg-row" data-hero={hero.id}>
      <button type="button" className="kg-main" aria-label={t.kingdom.openHero(hero.name)} onClick={select}>
        <span className="slot portrait">
          <Picture image={heroPic(hero.defId)} kind="small" />
        </span>
        <span className="kg-body">
          <b>
            <PaintedImage image={classPic(hero.classId)} size={24} className="class-icon" />
            {hero.name}
          </b>
          <span className="muted">
            {t.kingdom.level(hero.level)} · {t.kingdom.mana(hero.mana, maxMana(game, hero))} · {t.kingdom.movement(hero.mp, hero.maxMp)}
            {hero.asleep ? ` · ${t.kingdom.sleeping}` : ""}
          </span>
        </span>
      </button>
      <div className="army">
        {hero.army.map((s, i) => (
          <button
            key={i}
            type="button"
            className="slot army-slot kg-stack"
            aria-label={t.info.armySlot(creatureName(s.creature), s.count)}
            onClick={() => controller.showArmyStack(hero.id, i)}
          >
            <PaintedImage image={creaturePic(s.creature)} size={30} />
            <b>{s.count}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

/** One town of the overview: its picture, name, buildings as icons, what can be hired, today's building and income; a tap opens the town, a long press names the buildings. */
function KingdomTown({ game, town }: { game: GameState; town: TownObject }) {
  const built = activeBuildings(game, town.id);
  const names = built.map((id) => t.buildings[town.faction]?.[id]?.name ?? id);
  const hire = forHire(town);
  const open = () => {
    controller.closeKingdom();
    controller.closeDrawer();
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
    <button type="button" className="kg-row kg-town" data-town={town.id} aria-label={t.town.kingdom.open(town.name)} {...press}>
      <span className="slot portrait">
        <Picture image={townPic(town.faction)} kind="small" />
      </span>
      <span className="kg-body">
        <b>
          {town.name} <span className="muted">· {t.factions[town.faction] ?? town.faction}</span>
        </b>
        <span className="kingdom-buildings" aria-label={t.town.kingdom.buildings}>
          {built.map((id) => (
            <AtlasImage key={id} name={BUILDING_SPRITES[town.faction]?.[id] ?? ""} size={22} />
          ))}
        </span>
        <span className="muted">
          {t.kingdom.recruit}:{" "}
          {hire.length > 0 ? hire.map((h) => `${creatureName(h.creature)} ${h.count}`).join(", ") : t.kingdom.nobodyToRecruit}
        </span>
        <span className="muted">
          {town.builtToday ? t.kingdom.builtToday : t.kingdom.notBuiltToday} · {t.kingdom.incomePerDay(townIncome(game, town.id).gold)}
        </span>
      </span>
    </button>
  );
}

function Cell({ value }: { value: number }) {
  return <td className={value > 0 ? "plus" : "zero"}>{value > 0 ? `+${value.toLocaleString(t.ui.locale)}` : 0}</td>;
}

/** The income table: one row per resource, a column per source and the total. */
function IncomeTable({ income }: { income: Record<"towns" | "mines" | "silos" | "specialties" | "total", Resources> }) {
  const c = t.kingdom.columns;
  return (
    <div className="kingdom-res-wrap">
      <table className="kingdom-res" aria-label={t.kingdom.perDay}>
        <thead>
          <tr>
            <th scope="col">{c.resource}</th>
            <th scope="col">{c.towns}</th>
            <th scope="col">{c.mines}</th>
            <th scope="col">{c.silos}</th>
            <th scope="col">{c.specialties}</th>
            <th scope="col">{c.total}</th>
          </tr>
        </thead>
        <tbody>
          {RESOURCE_IDS.map((r) => (
            <tr key={r} data-resource={r}>
              <th scope="row">
                <Icon name={r} size={20} color={cssColor(RESOURCE_COLORS[r])} /> {t.resources[r]}
              </th>
              <Cell value={income.towns[r]} />
              <Cell value={income.mines[r]} />
              <Cell value={income.silos[r]} />
              <Cell value={income.specialties[r]} />
              <Cell value={income.total[r]} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function KingdomView({ game }: { game: GameState }) {
  const [tab, setTab] = useState<Tab>("heroes");
  const me = game.currentPlayer;
  const heroes = game.heroes.filter((h) => h.owner === me);
  const towns = game.objects.filter((o): o is TownObject => o.kind === "town" && o.owner === me);
  return (
    <div className="dialog-backdrop" onPointerDown={(e) => e.target === e.currentTarget && controller.closeKingdom()}>
      <div className="dialog kingdom" role="dialog" aria-label={t.ui.kingdom.title}>
        <div className="dialog-title">
          <Icon name="kingdom" size={28} color="#e9c46a" />
          <span>{t.ui.kingdom.title}</span>
        </div>

        <div className="kg-tabs" role="tablist">
          {TABS.map((id) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} data-tab={id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>
              {t.kingdom.tabs[id]}
            </button>
          ))}
        </div>

        <div className="kg-panel" role="tabpanel" data-tab={tab}>
          {tab === "heroes" ? (
            <>
              {heroes.map((h) => (
                <KingdomHero key={h.id} game={game} hero={h} />
              ))}
              {heroes.length === 0 ? <div className="muted">{t.ui.kingdom.noHeroes}</div> : null}
            </>
          ) : null}
          {tab === "towns" ? (
            <>
              {towns.map((town) => (
                <KingdomTown key={town.id} game={game} town={town} />
              ))}
              {towns.length === 0 ? <div className="muted">{t.ui.kingdom.noTowns}</div> : null}
            </>
          ) : null}
          {tab === "income" ? <IncomeTable income={kingdomIncome(game, me)} /> : null}
        </div>

        <div className="dialog-buttons">
          <button type="button" className="btn primary" autoFocus onClick={() => controller.closeKingdom()}>
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
}

export function KingdomDialog() {
  const open = useUI((s) => s.kingdomOpen);
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  if (!open || !game) return null;
  return <KingdomView game={game} />;
}

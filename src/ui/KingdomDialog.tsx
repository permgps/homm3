// Kingdom overview: tabs of the player's heroes, towns and daily income by source
// (docs/mechanics/kingdom-overview.md#our-design). A hero row selects the hero and shows it on the map; the row of
// a hero away on an errand opens its screen, read-only; the row of
// a captive or of an own captured hero opens its card with the actions; a town card opens the town screen or one of
// its heroes' screens.
import { useEffect, useState } from "react";
import { heldCaptives, lostHeroes } from "../app/captivity/models";
import { goalModel } from "../app/challenge/models";
import { openCaptiveCard, useCaptivityNews } from "../app/captivity/news";
import { absentHeroes, type AbsentHero } from "../app/errands/models";
import { townPeople } from "../app/kingdomModel";
import { shownTownIncome, turnKingdomIncome } from "../app/lands/shell";
import { openRegion } from "../app/lands/ui";
import { controller } from "../app/controller";
import { showDialog } from "../app/feedback";
import { useUI } from "../app/store";
import { stackLabel, stackMark } from "../app/stackLevels";
import {
  FACTIONS,
  RESOURCE_IDS,
  activeBuildings,
  hasDwelling,
  maxMana,
  regionOfHero,
  stageForms,
  type GameState,
  type Hero,
  type Resources,
  type Tier,
  type TownObject,
} from "../game";
import { creatureNames, t } from "../i18n";
import { BUILDING_ICONS, UI_ICON_COLORS, cssColor } from "../render/sprites";
import { PaintedImage, Picture, ResourceIcon } from "./PaintedImage";
import { classPic, creaturePic, heroPic, townPic } from "./pictures";
import { Icon } from "./Icon";
import { StackMark } from "./StackMark";
import { useLongPress } from "./hero/useLongPress";
import { HeldCard, LostCard } from "./captivity/CaptiveCards";
import { GoalSummary } from "./challenge/GoalPanel";
import { More } from "./More";

type Tab = "heroes" | "towns" | "income";
const TABS: Tab[] = ["heroes", "towns", "income"];
const TIERS: Tier[] = [1, 2, 3, 4, 5, 6, 7];

/** What the town has in stock for hire, one line per tier: every variant of the upgrade where its dwelling is built, else the basic creature. */
function forHire(town: TownObject): { creatures: string[]; count: number }[] {
  const out: { creatures: string[]; count: number }[] = [];
  for (const tier of TIERS) {
    const line = FACTIONS[town.faction]?.creatures[tier];
    const count = town.available[tier - 1] ?? 0;
    if (!line || count <= 0) continue;
    if (hasDwelling(town, tier, true)) out.push({ creatures: stageForms(line, 1), count });
    else if (hasDwelling(town, tier, false)) out.push({ creatures: [line.base], count });
  }
  return out;
}

/** One hero of the overview: the row selects it and shows it on the map; its army stacks open their cards. */
function KingdomHero({ game, hero }: { game: GameState; hero: Hero }) {
  // In the regions mode a hero stands in a region and has no movement to speak of.
  const region = game.lands ? regionOfHero(game, hero.id) : undefined;
  const select = () => {
    controller.closeKingdom();
    // On phones the adventure panel (the way here) slides away, so the map is seen.
    controller.closeDrawer();
    if (region) openRegion(region.id);
    else controller.selectHero(hero.id);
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
            {t.kingdom.level(hero.level)} · {t.kingdom.mana(hero.mana, maxMana(game, hero))} · {region ? t.lands.inRegion(region.name) : t.kingdom.movement(hero.mp, hero.maxMp)}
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
            aria-label={stackLabel(s)}
            onClick={() => controller.showArmyStack(hero.id, i)}
          >
            <PaintedImage image={creaturePic(s.creature)} size={30} />
            <StackMark mark={stackMark(s)} />
            <b>{s.count}</b>
          </button>
        ))}
      </div>
    </div>
  );
}

/** A hero away on an errand: the row opens its screen, read-only; the map stays where it is. */
function KingdomAbsent({ hero }: { hero: AbsentHero }) {
  const open = () => controller.hero.openFromKingdom(hero.heroId);
  return (
    <div className="kg-row" data-absent={hero.heroId}>
      <button type="button" className="kg-main" aria-label={t.errands.absent.label(hero.name, hero.status)} onClick={open}>
        <span className="slot portrait">
          <Picture image={heroPic(hero.defId)} kind="small" />
        </span>
        <span className="kg-body">
          <b>
            <PaintedImage image={classPic(hero.classId)} size={24} className="class-icon" />
            {hero.name}
          </b>
          <span className="kg-mark">
            <Icon name="quest" size={14} color={cssColor(UI_ICON_COLORS.title)} /> {t.errands.absent.mark} · {hero.status}
          </span>
          <span className="muted">
            {t.kingdom.level(hero.level)} · {hero.errand}
          </span>
        </span>
      </button>
    </div>
  );
}

/** A captive or an own captured hero: a row of its own that opens the card with the actions. */
function KingdomCaptive({ hero, mark, where }: { hero: { heroId: number; defId: string; name: string; level: number }; mark: string; where: string }) {
  return (
    <div className="kg-row" data-captive={hero.heroId}>
      <button type="button" className="kg-main" aria-label={t.captivity.openCard(hero.name)} onClick={() => openCaptiveCard(hero.heroId)}>
        <span className="slot portrait">
          <Picture image={heroPic(hero.defId)} kind="small" />
        </span>
        <span className="kg-body">
          <b>{hero.name}</b>
          <span className="kg-mark">{mark}</span>
          <span className="muted">
            {t.kingdom.level(hero.level)} · {where}
          </span>
        </span>
      </button>
    </div>
  );
}

/** The card of a captive row over the overview; it is gone with its hero (a ransom, a release, a service). */
function CaptiveModal({ game }: { game: GameState }) {
  const id = useCaptivityNews((s) => s.card);
  useEffect(() => () => openCaptiveCard(null), []);
  if (id === null) return null;
  const held = heldCaptives(game, game.currentPlayer).find((h) => h.heroId === id);
  const lost = lostHeroes(game, game.currentPlayer).find((h) => h.heroId === id);
  if (!held && !lost) return null;
  return (
    <div className="dialog-backdrop" data-captive-card onPointerDown={(e) => e.target === e.currentTarget && openCaptiveCard(null)}>
      <div className="dialog cp-dialog" role="dialog" aria-label={(held ?? lost)!.name}>
        {held ? <HeldCard hero={held} /> : <LostCard hero={lost!} />}
        <div className="dialog-buttons">
          <button type="button" className="btn" onClick={() => openCaptiveCard(null)}>
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
}

/** A hero of a town: its portrait and name, opening the hero screen; the words for none. */
function TownHero({ role, hero, label, none }: { role: "garrison-hero" | "visiting-hero"; hero: Hero | null; label: string; none: string }) {
  if (!hero) {
    return (
      <span className="kg-none muted" data-role={role}>
        {none}
      </span>
    );
  }
  const open = () => controller.hero.openFromKingdom(hero.id);
  return (
    <button type="button" className="kg-hero" data-role={role} aria-label={t.kingdom.openHeroScreen(hero.name)} onClick={open}>
      <span className="slot portrait">
        <Picture image={heroPic(hero.defId)} kind="small" />
      </span>
      <span className="kg-body">
        <span className="muted">{label}</span>
        <b>{hero.name}</b>
      </span>
    </button>
  );
}

/**
 * One town of the overview, a card of separate targets: the town itself (picture, name, buildings as icons, what can
 * be hired, today's building and income; a tap opens the town, a long press names the buildings), its garrison hero
 * and its visiting hero (their screens) and the stacks of its garrison, which are shown only.
 */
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
  const people = townPeople(game, town);
  return (
    <div className="kg-row kg-town" data-town={town.id}>
      <button type="button" className="kg-main" data-role="open" aria-label={t.town.kingdom.open(town.name)} {...press}>
        <span className="slot portrait">
          <Picture image={townPic(town.faction)} kind="small" />
        </span>
        <span className="kg-body">
          <b>
            {town.name} <span className="muted">· {t.factions[town.faction] ?? town.faction}</span>
          </b>
          <span className="kingdom-buildings" aria-label={t.town.kingdom.buildings}>
            {built.map((id) => (
              BUILDING_ICONS[town.faction]?.[id] ? <PaintedImage key={id} image={BUILDING_ICONS[town.faction][id]} size={22} /> : null
            ))}
          </span>
          <span className="muted">
            {t.kingdom.recruit}:{" "}
            {hire.length > 0 ? hire.map((h) => `${creatureNames(h.creatures)} ${h.count}`).join(", ") : t.kingdom.nobodyToRecruit}
          </span>
          <span className="muted">
            {game.lands ? (town.builtToday ? t.lands.builtThisTurn : t.lands.notBuiltThisTurn) : town.builtToday ? t.kingdom.builtToday : t.kingdom.notBuiltToday} · {(game.lands ? t.lands.goldPerTurn : t.kingdom.incomePerDay)(shownTownIncome(game, town).gold)}
          </span>
        </span>
      </button>
      <div className="kg-people">
        <TownHero role="garrison-hero" hero={people.garrisonHero} label={t.kingdom.garrisonHero} none={t.kingdom.noGarrisonHero} />
        <TownHero role="visiting-hero" hero={people.visitingHero} label={t.kingdom.visitingHero} none={t.kingdom.noVisitingHero} />
      </div>
      <div className="kg-garrison" data-role="garrison">
        <span className="muted">{people.garrison.length > 0 ? `${t.kingdom.garrison}:` : t.kingdom.garrisonEmpty}</span>
        {people.garrison.map((s, i) => (
          <span key={i} className="slot army-slot kg-stack" role="img" aria-label={stackLabel(s)}>
            <PaintedImage image={creaturePic(s.creature)} size={30} />
            <StackMark mark={stackMark(s)} />
            <b>{s.count}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

function Cell({ value }: { value: number }) {
  return <td className={value > 0 ? "plus" : "zero"}>{value > 0 ? `+${value.toLocaleString(t.ui.locale)}` : 0}</td>;
}

/** The income table: one row per resource, a column per source and the total. */
function IncomeTable({ income, label }: { income: Record<"towns" | "mines" | "silos" | "specialties" | "total", Resources>; label: string }) {
  const c = t.kingdom.columns;
  return (
    <div className="kingdom-res-wrap">
      <table className="kingdom-res" aria-label={label}>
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
                <ResourceIcon resource={r} size={22} /> {t.resources[r]}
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
  const absent = absentHeroes(game, me);
  const towns = game.objects.filter((o): o is TownObject => o.kind === "town" && o.owner === me);
  return (
    <div className="dialog-backdrop" onPointerDown={(e) => e.target === e.currentTarget && controller.closeKingdom()}>
      <div className="dialog kingdom" role="dialog" aria-label={t.ui.kingdom.title}>
        <div className="dialog-title">
          <Icon name="kingdom" size={28} color="#e9c46a" />
          <span>{t.ui.kingdom.title}</span>
        </div>

        <GoalSummary goal={goalModel(game)} />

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
              {heroes.length === 0 && absent.length === 0 ? <div className="muted">{t.ui.kingdom.noHeroes}</div> : null}
              {absent.map((h) => (
                <KingdomAbsent key={h.heroId} hero={h} />
              ))}
              {heldCaptives(game, me).map((h) => (
                <KingdomCaptive key={h.heroId} hero={h} mark={t.captivity.heldMark} where={t.captivity.heldIn(h.townName)} />
              ))}
              {lostHeroes(game, me).map((h) => (
                <KingdomCaptive key={h.heroId} hero={h} mark={t.captivity.lostMark} where={t.captivity.heldBy(h.holder, h.townName)} />
              ))}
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
          {tab === "income" ? <IncomeTable income={turnKingdomIncome(game, me)} label={game.lands ? t.lands.perTurn : t.kingdom.perDay} /> : null}
          <More />
        </div>

        <div className="dialog-buttons">
          <button type="button" className="btn primary" autoFocus onClick={() => controller.closeKingdom()}>
            {t.common.close}
          </button>
        </div>
      </div>
      <CaptiveModal game={game} />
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

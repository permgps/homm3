// Hiring creatures: the list of the town's dwellings and the dialog of
// one tier (a creature card, the count, where the creatures go, the price).
// A map dwelling reuses the dialog: its creature card, the stock, the count
// and «Нанять», with the visiting hero as the only target.
import { useState } from "react";
import { controller } from "../../app/controller";
import { creatureCard } from "../../app/describe";
import { phaseReason } from "../../app/lands/shell";
import { useUI } from "../../app/store";
import { useTown } from "../../app/town/townController";
import {
  CREATURES,
  DWELLING_FREE_TIER,
  MAX_ARMY_SLOTS,
  RESOURCE_IDS,
  buildingChain,
  costTimes,
  dwellingId,
  garrisonRow,
  hiredCreature,
  shownBuildings,
  visitingHero,
  type DwellingObject,
  type GameState,
  type Resources,
  type Tier,
  type TownObject,
} from "../../game";
import { buildingLine, buildingName, creatureName, t } from "../../i18n";
import { Picture } from "../PaintedImage";
import { Ranges } from "../Ranges";
import { creaturePic } from "../pictures";
import { InfoCard } from "../hero/InfoCard";
import { useLongPress } from "../hero/useLongPress";
import { AmountControl, CostChips, TownModal, ownerResources } from "./shared";

const TIERS: Tier[] = [1, 2, 3, 4, 5, 6, 7];

/** The town's dwelling of the tier with its highest upgrade. */
function dwellingOf(game: GameState, town: TownObject, tier: Tier): string {
  return shownBuildings(game, town.id).find((id) => buildingChain(town.faction, id).key === buildingChain(town.faction, dwellingId(tier)).key) ?? dwellingId(tier);
}

function DwellingRow({ game, town, tier, id }: { game: GameState; town: TownObject; tier: Tier; id: string }) {
  const r = t.town.recruit;
  const line = buildingLine(town.faction, dwellingOf(game, town, tier));
  const open = () => controller.town.openDialog("recruit", { tier });
  const press = useLongPress(open, open);
  return (
    <button type="button" className="slot ts-row" data-tier={tier} aria-label={`${line}: ${creatureName(id)}, ${r.available(town.available[tier - 1])}`} {...press}>
      <span className="ts-row-pics">
        <Picture image={creaturePic(id)} kind="small" />
      </span>
      <span className="ts-row-main">
        <b>{creatureName(id)}</b>
        <span className="muted">{line}</span>
      </span>
      <span className="ts-row-side" data-available={town.available[tier - 1]}>
        {r.available(town.available[tier - 1])}
      </span>
    </button>
  );
}

function RecruitList({ game, town }: { game: GameState; town: TownObject }) {
  const r = t.town.recruit;
  const rows = TIERS.flatMap((tier) => {
    const id = hiredCreature(town, tier);
    return id === null ? [] : [<DwellingRow key={tier} game={game} town={town} tier={tier} id={id} />];
  });
  return (
    <TownModal title={r.listTitle} className="ts-recruit-dialog">
      {rows.length === 0 ? <p className="muted">{r.noDwellings}</p> : <div className="ts-list">{rows}</div>}
    </TownModal>
  );
}

/** How many of a creature the owner can pay for. */
function affordable(cost: Partial<Resources>, have: Resources): number {
  let most = Infinity;
  for (const r of RESOURCE_IDS) if ((cost[r] ?? 0) > 0) most = Math.min(most, Math.floor(have[r] / cost[r]!));
  return most === Infinity ? 0 : most;
}

function RecruitTier({ game, town, tier, id }: { game: GameState; town: TownObject; tier: Tier; id: string }) {
  const r = t.town.recruit;
  const [count, setCount] = useState(1);
  const [to, setTo] = useState<"garrison" | "visiting">("garrison");
  const visitor = visitingHero(game, town);
  const def = CREATURES[id];
  const available = town.available[tier - 1] ?? 0;
  const building = dwellingOf(game, town, tier);
  const have = ownerResources(game, town);
  const limit = Math.min(available, affordable(def.cost, have));
  const n = Math.min(count, limit);
  const army = to === "visiting" ? (visitor?.army ?? []) : garrisonRow(game, town);
  const fits = army.some((s) => s.creature === id) || army.length < MAX_ARMY_SLOTS;
  let reason = phaseReason(game, "recruit");
  if (reason) {
    // The phase of the turn takes no hire: said before what the hire itself would lack.
  } else if (available === 0) reason = r.noStock;
  else if (limit === 0) reason = t.town.rejection.resources;
  else if (to === "visiting" && !visitor) reason = r.noVisiting;
  else if (!fits) reason = r.noRoom;
  // The card carries the creature's portrait (InfoCard draws `icon`).
  const card = { ...creatureCard(id), icon: <Picture image={creaturePic(id)} kind="large" /> };
  const total = costTimes(def.cost, n);
  const press = useLongPress(() => controller.town.openCard(card), () => controller.town.openCard(card));
  return (
    <TownModal
      title={creatureName(id)}
      className="ts-recruit-dialog"
      onClose={() => controller.town.closeDialog()}
      note={reason ? <p className="ts-reason" data-reason>{reason}</p> : null}
      footer={
        <button type="button" className="btn primary ts-hire" disabled={reason !== null || n < 1} onClick={() => void controller.town.recruit(id, n, to)}>
          {r.hire}
        </button>
      }
    >
      <div className="ts-recruit-cols">
        <div className="ts-recruit-col">
          <p className="ts-line" data-dwelling={building}>
            {buildingName(town.faction, building)} <span className="muted ts-dwelling-line">{buildingLine(town.faction, building)}</span>
          </p>
          {t.creatureNotes[id] ? (
            <p className="ts-line" data-note>
              {t.creatureNotes[id]}
            </p>
          ) : null}
          <button type="button" className="slot ts-creature" aria-label={creatureName(id)} {...press}>
            <Picture image={creaturePic(id)} kind="large" />
            <span className="ts-creature-stats">
              {(card.rows ?? []).map((row) => (
                <span key={row.label}>
                  {row.label}: <b><Ranges text={row.value} /></b>
                </span>
              ))}
            </span>
          </button>
        </div>
        <div className="ts-recruit-col">
          <p className="ts-line" data-available={available}>
            {r.available(available)} · {r.growth(def.growth)}
          </p>
          <p className="ts-line">
            {r.costOne}: <CostChips cost={def.cost} />
          </p>
          <h3 className="hs-h">{r.count}</h3>
          <AmountControl value={n} min={limit > 0 ? 1 : 0} max={limit} onChange={setCount} labels={{ slider: r.slider, minus: r.minus, plus: r.plus, max: r.max }} />
          <h3 className="hs-h">{r.to}</h3>
          <div className="ts-switch" role="group" aria-label={r.to}>
            <button type="button" className={`btn ${to === "garrison" ? "on" : ""}`} aria-pressed={to === "garrison"} data-to="garrison" onClick={() => setTo("garrison")}>
              {r.toGarrison}
            </button>
            {visitor ? (
              <button type="button" className={`btn ${to === "visiting" ? "on" : ""}`} aria-pressed={to === "visiting"} data-to="visiting" onClick={() => setTo("visiting")}>
                {r.toVisiting}
              </button>
            ) : null}
          </div>
          <p className="ts-line">
            {r.total}: <CostChips cost={total} have={have} />
          </p>
          <p className="ts-line muted" data-speed>
            {t.ui.battle.speedNote}
          </p>
        </div>
      </div>
    </TownModal>
  );
}

/** The hire dialog of a map dwelling: the hero standing at it receives the creatures (no target choice). */
function RecruitDwelling({ game, dwelling }: { game: GameState; dwelling: DwellingObject }) {
  const r = t.town.recruit;
  const [count, setCount] = useState(1);
  const def = CREATURES[dwelling.creature];
  const hero = game.heroes.find((h) => h.owner === dwelling.owner && h.x === dwelling.x && h.y === dwelling.y);
  const have = game.players[dwelling.owner ?? 0].resources;
  const free = def.tier === DWELLING_FREE_TIER;
  const unitCost: Partial<Resources> = free ? {} : def.cost;
  const available = dwelling.available;
  const limit = free ? available : Math.min(available, affordable(unitCost, have));
  const n = Math.min(count, limit);
  const fits = hero ? hero.army.some((s) => s.creature === dwelling.creature) || hero.army.length < MAX_ARMY_SLOTS : false;
  let reason: string | null = null;
  if (dwelling.owner !== game.currentPlayer) reason = r.notYours;
  else if (!hero) reason = r.heroGone;
  else if (available === 0) reason = r.noStock;
  else if (limit === 0) reason = t.town.rejection.resources;
  else if (!fits) reason = r.noRoom;
  const card = { ...creatureCard(dwelling.creature), icon: <Picture image={creaturePic(dwelling.creature)} kind="large" /> };
  const press = useLongPress(() => controller.town.openCard(card), () => controller.town.openCard(card));
  return (
    <TownModal
      title={r.dwellingTitle(creatureName(dwelling.creature))}
      className="ts-recruit-dialog ts-dwelling"
      onClose={() => controller.town.closeDwelling()}
      note={reason ? <p className="ts-reason" data-reason>{reason}</p> : null}
      footer={
        <button type="button" className="btn primary ts-hire" disabled={reason !== null || n < 1} onClick={() => void controller.town.recruitAtDwelling(n)}>
          {r.hire}
        </button>
      }
    >
      <button type="button" className="slot ts-creature" aria-label={creatureName(dwelling.creature)} {...press}>
        <Picture image={creaturePic(dwelling.creature)} kind="large" />
        <span className="ts-creature-stats">
          {(card.rows ?? []).map((row) => (
            <span key={row.label}>
              {row.label}: <b><Ranges text={row.value} /></b>
            </span>
          ))}
        </span>
      </button>
      <p className="ts-line" data-available={available}>
        {r.available(available)} · {r.growth(def.growth)}
      </p>
      <p className="muted ts-line">{r.weekly}</p>
      <p className="ts-line">
        {r.costOne}: <CostChips cost={unitCost} />
      </p>
      <h3 className="hs-h">{r.count}</h3>
      <AmountControl value={n} min={limit > 0 ? 1 : 0} max={limit} onChange={setCount} labels={{ slider: r.slider, minus: r.minus, plus: r.plus, max: r.max }} />
      <p className="muted ts-line">{r.toHero}</p>
      <p className="ts-line">
        {r.total}: <CostChips cost={costTimes(unitCost, n)} have={have} />
      </p>
      <p className="muted ts-line" data-speed>
        {t.ui.battle.speedNote}
      </p>
    </TownModal>
  );
}

/** Mounted once by the app: the dwelling dialog while the town controller holds an open dwelling, nothing otherwise. */
export function DwellingRecruitDialog() {
  const id = useTown((st) => st.dwellingId);
  useUI((st) => st.version);
  const card = useTown((st) => st.card);
  const game = useUI((st) => st.game);
  const dwelling = id === null ? undefined : game?.objects.find((o) => o.id === id);
  if (!game || dwelling?.kind !== "dwelling") return null;
  return (
    <>
      <RecruitDwelling key={dwelling.id} game={game} dwelling={dwelling} />
      {card ? <InfoCard card={card} onClose={() => controller.town.closeCard()} /> : null}
    </>
  );
}

export function RecruitDialog(props: { game: GameState; town: TownObject; tier?: number } | { game: GameState; dwelling: DwellingObject }) {
  if ("dwelling" in props) return <RecruitDwelling game={props.game} dwelling={props.dwelling} />;
  const { game, town, tier } = props;
  const asked = TIERS.find((one) => one === tier);
  const id = asked === undefined ? null : hiredCreature(town, asked);
  if (asked === undefined || id === null) return <RecruitList game={game} town={town} />;
  return <RecruitTier key={asked} game={game} town={town} tier={asked} id={id} />;
}

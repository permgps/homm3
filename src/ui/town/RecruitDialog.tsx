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
  costTimes,
  garrisonRow,
  hireableForms,
  visitingHero,
  type DwellingObject,
  type GameState,
  type Resources,
  type Tier,
  type TownObject,
} from "../../game";
import { creatureName, creatureNames, t } from "../../i18n";
import { Picture } from "../PaintedImage";
import { creaturePic } from "../pictures";
import { InfoCard } from "../hero/InfoCard";
import { useLongPress } from "../hero/useLongPress";
import { AmountControl, CostChips, TownModal, ownerResources } from "./shared";
import { VariantTable } from "./VariantTable";

const TIERS: Tier[] = [1, 2, 3, 4, 5, 6, 7];

/** The creatures a tier's dwelling row names: every variant of the upgrade when its dwelling stands, else the basic one; none without a dwelling. */
function tierCreatures(town: TownObject, tier: Tier): string[] {
  const forms = hireableForms(town, tier);
  const variants = forms.filter((id) => CREATURES[id].stage > 0);
  return variants.length > 0 ? variants : forms;
}

function DwellingRow({ town, tier }: { town: TownObject; tier: Tier }) {
  const ids = tierCreatures(town, tier);
  const name = creatureNames(ids);
  const r = t.town.recruit;
  const open = () => controller.town.openDialog("recruit", { tier });
  const press = useLongPress(open, open);
  return (
    <button type="button" className={`slot ts-row${ids.length > 1 ? " ts-row-variants" : ""}`} data-tier={tier} aria-label={`${r.tier(tier)}: ${name}, ${r.available(town.available[tier - 1])}`} {...press}>
      <span className="ts-row-pics">
        {ids.map((id) => (
          <Picture key={id} image={creaturePic(id)} kind="small" />
        ))}
      </span>
      <span className="ts-row-main">
        {ids.map((id) => (
          <b key={id}>{creatureName(id)}</b>
        ))}
        <span className="muted">{r.tier(tier)}</span>
      </span>
      <span className="ts-row-side" data-available={town.available[tier - 1]}>
        {r.available(town.available[tier - 1])}
      </span>
    </button>
  );
}

function RecruitList({ town }: { town: TownObject }) {
  const r = t.town.recruit;
  const tiers = TIERS.filter((tier) => tierCreatures(town, tier).length > 0);
  return (
    <TownModal title={r.listTitle} className="ts-recruit-dialog">
      {tiers.length === 0 ? <p className="muted">{r.noDwellings}</p> : <div className="ts-list">{tiers.map((tier) => <DwellingRow key={tier} town={town} tier={tier} />)}</div>}
    </TownModal>
  );
}

/** How many of a creature the owner can pay for. */
function affordable(cost: Partial<Resources>, have: Resources): number {
  let most = Infinity;
  for (const r of RESOURCE_IDS) if ((cost[r] ?? 0) > 0) most = Math.min(most, Math.floor(have[r] / cost[r]!));
  return most === Infinity ? 0 : most;
}

function RecruitTier({ game, town, tier }: { game: GameState; town: TownObject; tier: Tier }) {
  const r = t.town.recruit;
  const forms = hireableForms(town, tier);
  const [id, setId] = useState(tierCreatures(town, tier)[0]);
  const [count, setCount] = useState(1);
  const [to, setTo] = useState<"garrison" | "visiting">("garrison");
  const visitor = visitingHero(game, town);
  const def = CREATURES[id];
  const available = town.available[tier - 1] ?? 0;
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
      className={`ts-recruit-dialog${forms.length > 1 ? " ts-choice" : ""}`}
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
          {forms.length > 1 ? (
            <VariantTable
              attr="data-form"
              info
              label={r.form}
              costLabel={t.town.compare.costOne}
              columns={forms.map((form) => ({
                id: form,
                note: CREATURES[form].stage > 0 ? t.town.compare.variant : t.town.compare.basic,
                cost: CREATURES[form].cost,
                picked: form === id,
                onPick: () => setId(form),
              }))}
            />
          ) : null}
          {t.creatureNotes[id] ? (
            <p className="ts-line" data-note>
              {t.creatureNotes[id]}
            </p>
          ) : null}
          {forms.length > 1 ? null : (
            <button type="button" className="slot ts-creature" aria-label={creatureName(id)} {...press}>
              <Picture image={creaturePic(id)} kind="large" />
              <span className="ts-creature-stats">
                {(card.rows ?? []).map((row) => (
                  <span key={row.label}>
                    {row.label}: <b>{row.value}</b>
                  </span>
                ))}
              </span>
            </button>
          )}
        </div>
        <div className="ts-recruit-col">
          <p className="ts-line" data-available={available}>
            {r.available(available)} · {r.growth(def.growth)}
          </p>
          {forms.length > 1 ? null : (
            <p className="ts-line">
              {r.costOne}: <CostChips cost={def.cost} />
            </p>
          )}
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
              {row.label}: <b>{row.value}</b>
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
  if (tier === undefined || !TIERS.includes(tier as Tier) || tierCreatures(town, tier as Tier).length === 0) return <RecruitList town={town} />;
  return <RecruitTier key={tier} game={game} town={town} tier={tier as Tier} />;
}

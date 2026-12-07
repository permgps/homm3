// Hiring creatures: the list of the town's dwellings and the dialog of
// one tier (a creature card, the count, where the creatures go, the price).
// The town-specific parts are props, so map dwellings can reuse the dialog.
import { useState } from "react";
import { controller } from "../../app/controller";
import { creatureCard } from "../../app/describe";
import {
  CREATURES,
  FACTIONS,
  MAX_ARMY_SLOTS,
  RESOURCE_IDS,
  costTimes,
  garrisonRow,
  hasDwelling,
  visitingHero,
  type GameState,
  type Resources,
  type Tier,
  type TownObject,
} from "../../game";
import { creatureName, t } from "../../i18n";
import { AtlasImage } from "../AtlasImage";
import { useLongPress } from "../hero/useLongPress";
import { AmountControl, CostChips, TownModal, ownerResources } from "./shared";

const TIERS: Tier[] = [1, 2, 3, 4, 5, 6, 7];

/** The creature a tier's dwelling row shows: the upgraded one when its dwelling stands. */
function tierCreature(town: TownObject, tier: Tier): string | null {
  const line = FACTIONS[town.faction]?.creatures[tier];
  if (!line) return null;
  if (hasDwelling(town, tier, true)) return line.upgraded;
  return hasDwelling(town, tier, false) ? line.base : null;
}

function DwellingRow({ town, tier }: { town: TownObject; tier: Tier }) {
  const id = tierCreature(town, tier)!;
  const def = CREATURES[id];
  const r = t.town.recruit;
  const open = () => controller.town.openDialog("recruit", { tier });
  const press = useLongPress(open, open);
  return (
    <button type="button" className="slot ts-row" data-tier={tier} aria-label={`${r.tier(tier)}: ${creatureName(id)}, ${r.available(town.available[tier - 1])}`} {...press}>
      <AtlasImage name={def?.sprite ?? ""} size={40} />
      <span className="ts-row-main">
        <b>{creatureName(id)}</b>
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
  const tiers = TIERS.filter((tier) => tierCreature(town, tier) !== null);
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
  const line = FACTIONS[town.faction].creatures[tier];
  const forms = ([false, true] as const).filter((up) => hasDwelling(town, tier, up));
  const [upgraded, setUpgraded] = useState<boolean>(forms.includes(true));
  const [count, setCount] = useState(1);
  const [to, setTo] = useState<"garrison" | "visiting">("garrison");
  const visitor = visitingHero(game, town);
  const id = upgraded ? line.upgraded : line.base;
  const def = CREATURES[id];
  const available = town.available[tier - 1] ?? 0;
  const have = ownerResources(game, town);
  const limit = Math.min(available, affordable(def.cost, have));
  const n = Math.min(count, limit);
  const army = to === "visiting" ? (visitor?.army ?? []) : garrisonRow(game, town);
  const fits = army.some((s) => s.creature === id) || army.length < MAX_ARMY_SLOTS;
  let reason: string | null = null;
  if (available === 0) reason = r.noStock;
  else if (limit === 0) reason = t.town.rejection.resources;
  else if (to === "visiting" && !visitor) reason = r.noVisiting;
  else if (!fits) reason = r.noRoom;
  const card = creatureCard(id);
  const total = costTimes(def.cost, n);
  const press = useLongPress(() => controller.town.openCard(card), () => controller.town.openCard(card));
  return (
    <TownModal
      title={creatureName(id)}
      className="ts-recruit-dialog"
      onClose={() => controller.town.closeDialog()}
      footer={
        <button type="button" className="btn primary ts-hire" disabled={reason !== null || n < 1} onClick={() => void controller.town.recruit(tier, upgraded, n, to)}>
          {r.hire}
        </button>
      }
    >
      {forms.length > 1 ? (
        <div className="ts-switch" role="group" aria-label={r.form}>
          {forms.map((up) => (
            <button key={String(up)} type="button" className={`btn ${up === upgraded ? "on" : ""}`} aria-pressed={up === upgraded} data-form={up ? "upgraded" : "base"} onClick={() => setUpgraded(up)}>
              {creatureName(up ? line.upgraded : line.base)}
            </button>
          ))}
        </div>
      ) : null}
      <button type="button" className="slot ts-creature" aria-label={creatureName(id)} {...press}>
        <AtlasImage name={def.sprite} size={56} />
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
      {reason ? <p className="ts-reason" data-reason>{reason}</p> : null}
    </TownModal>
  );
}

export function RecruitDialog({ game, town, tier }: { game: GameState; town: TownObject; tier?: number }) {
  if (tier === undefined || !TIERS.includes(tier as Tier) || tierCreature(town, tier as Tier) === null) return <RecruitList town={town} />;
  return <RecruitTier key={tier} game={game} town={town} tier={tier as Tier} />;
}

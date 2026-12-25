// The marketplace: two columns of the seven resources (give and take),
// the rate of the chosen pair and the number of lots to trade.
import { useState } from "react";
import { controller } from "../../app/controller";
import { phaseReason } from "../../app/lands/shell";
import { RESOURCE_IDS, marketCount, marketRate, type GameState, type ResourceId, type TownObject } from "../../game";
import { t } from "../../i18n";
import { ResourceIcon } from "../PaintedImage";
import { AmountControl, TownModal, ownerResources } from "./shared";

function Column({ title, picked, other, have, onPick }: { title: string; picked: ResourceId | null; other: ResourceId | null; have: Record<ResourceId, number> | null; onPick: (r: ResourceId) => void }) {
  return (
    <div className="ts-market-col" role="group" aria-label={title}>
      <h3 className="hs-h">{title}</h3>
      {RESOURCE_IDS.map((r) => (
        <button
          key={r}
          type="button"
          className={`slot ts-res ${picked === r ? "selected" : ""}`}
          aria-pressed={picked === r}
          data-res={r}
          data-col={have ? "give" : "take"}
          disabled={false}
          onClick={() => onPick(r)}
        >
          <ResourceIcon resource={r} size={24} />
          <span className="ts-res-name">{t.resources[r]}</span>
          {have ? <span className="muted ts-res-have">{t.town.market.owned(have[r])}</span> : other === r ? <span className="muted ts-res-have">=</span> : null}
        </button>
      ))}
    </div>
  );
}

export function MarketDialog({ game, town }: { game: GameState; town: TownObject }) {
  const m = t.town.market;
  const have = ownerResources(game, town);
  const markets = marketCount(game, town.owner ?? 0);
  const [give, setGive] = useState<ResourceId | null>(null);
  const [take, setTake] = useState<ResourceId | null>(null);
  const [lots, setLots] = useState(1);
  const pair = give && take && give !== take ? { give, take } : null;
  const rate = pair ? marketRate(pair.give, pair.take, markets) : null;
  const max = pair && rate ? Math.floor(have[pair.give] / rate.give) : 0;
  const n = Math.min(lots, max);
  const refused = phaseReason(game, "trade");
  let reason: string | null = null;
  if (give && take && give === take) reason = m.same;
  else if (pair && max < 1) reason = m.nothing;
  else if (markets < 1) reason = m.noMarket;
  return (
    <TownModal
      title={m.title}
      className="ts-market-dialog"
      onClose={() => controller.town.closeDialog()}
      note={refused ? <p className="ts-reason" data-reason>{refused}</p> : null}
      footer={
        <button type="button" className="btn primary ts-trade" disabled={refused !== null || !pair || reason !== null || n < 1} onClick={() => pair && void controller.town.trade(pair.give, pair.take, n)}>
          {m.trade}
        </button>
      }
    >
      <p className="muted ts-line" data-markets={markets}>
        {m.markets(markets)}
      </p>
      <div className="ts-market-cols">
        <Column title={m.give} picked={give} other={take} have={have} onPick={setGive} />
        <Column title={m.take} picked={take} other={give} have={null} onPick={setTake} />
      </div>
      <p className="ts-line ts-rate" data-rate={rate ? `${rate.give}:${rate.take}` : ""}>
        {rate ? m.rate(rate.give, rate.take) : m.pickRate}
      </p>
      <h3 className="hs-h">{m.lots}</h3>
      <AmountControl value={n} min={max > 0 ? 1 : 0} max={max} onChange={setLots} labels={{ slider: m.slider, minus: m.minus, plus: m.plus, max: m.max }} />
      {pair && rate && n > 0 ? <p className="ts-line" data-result>{m.result(n * rate.give, t.resources[pair.give], n * rate.take, t.resources[pair.take])}</p> : null}
      {reason && !refused ? <p className="ts-reason" data-reason>{reason}</p> : null}
    </TownModal>
  );
}

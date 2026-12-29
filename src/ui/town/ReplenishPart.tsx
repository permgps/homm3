// The replenishment of an advanced stack: where the recruits come from, how many of them, the level the stack will have,
// the price and what stands against it. The core's `replenishCheck` decides what is allowed.
import { useState } from "react";
import { controller } from "../../app/controller";
import { recruitSources, type RecruitChoice } from "../../app/town/stackModel";
import { replenishCheck, stackLevel, type ArmyRef, type ArmySlot, type GameState, type ReplenishCheck, type TownObject } from "../../game";
import { creatureName, t } from "../../i18n";
import { AmountControl, CostChips } from "./shared";

/** The recruits chosen in the card: the source, the check of it and the number. */
export interface Replenishing {
  sources: RecruitChoice[];
  source: RecruitChoice;
  pick: (key: string) => void;
  check: ReplenishCheck;
  count: number;
  setCount: (n: number) => void;
  /** Why the number chosen may not join, in words; null when it may. */
  reason: string | null;
}

export function useReplenishing(game: GameState, town: TownObject | undefined, ref: ArmyRef, slot: number): Replenishing {
  const [key, setKey] = useState("stock");
  // Null: the most that may join, as it changes with the source.
  const [wanted, setWanted] = useState<number | null>(null);
  const sources = recruitSources(game, town, ref, slot);
  const source = sources.find((s) => s.key === key) ?? sources[0];
  const check = replenishCheck(game, town?.id ?? -1, ref, slot, source.source);
  const count = Math.min(wanted ?? check.most, check.most);
  const refusal = check.refusal(Math.max(1, count));
  return {
    sources,
    source,
    pick: (next) => {
      setKey(next);
      setWanted(null);
    },
    check,
    count,
    setCount: setWanted,
    reason: refusal && (refusal === "noExperience" ? t.town.replenish.noReserve : t.town.rejection[refusal]),
  };
}

export function ReplenishPart({ state: r }: { state: Replenishing }) {
  const x = t.town.replenish;
  const labels = t.town.recruit;
  return (
    <div data-part="replenish">
      <h3 className="hs-h">{x.from}</h3>
      <div className="ts-switch" role="group" aria-label={x.from}>
        {r.sources.map((s) => (
          <button key={s.key} type="button" className={`btn ${s === r.source ? "on" : ""}`} aria-pressed={s === r.source} data-source={s.key} onClick={() => r.pick(s.key)}>
            {s.label}
          </button>
        ))}
      </div>
      <h3 className="hs-h">{x.count}</h3>
      <AmountControl value={r.count} min={r.check.most > 0 ? 1 : 0} max={r.check.most} onChange={r.setCount} labels={{ slider: x.count, minus: labels.minus, plus: labels.plus, max: labels.max }} />
      <p className="ts-line" data-replenish-most={r.check.most}>
        {x.most(r.check.most)}
      </p>
    </div>
  );
}

/** What the number chosen gives and costs: beside the button, in sight on a low screen too. */
export function ReplenishNote({ stack, game, state: r }: { stack: ArmySlot; game: GameState; state: Replenishing }) {
  const x = t.town.replenish;
  return (
    <>
      <p className="ts-line" data-replenish-level>
        {r.count > 0 ? x.level(creatureName(stack.creature), stack.count + r.count, stackLevel(stack.exp), r.check.level(r.count)) : x.levelNow(stackLevel(stack.exp))}
      </p>
      {r.count > 0 ? (
        <p className="ts-line" data-replenish-cost>
          {x.cost}: <CostChips cost={r.source.costOf(r.count)} have={game.players[game.currentPlayer].resources} />
        </p>
      ) : null}
    </>
  );
}

/** Sends the replenishment chosen; whether it was made. */
export const replenishNow = (ref: ArmyRef, slot: number, r: Replenishing): Promise<boolean> => controller.town.replenishStack(ref, slot, r.count, r.source.source);

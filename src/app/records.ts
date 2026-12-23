// The best result of each challenge and map size, kept on the device apart from the saves: deleting a slot does not
// touch it, and damaged or refused storage means "no record". docs/mechanics/victory-loss.md#records
import { MEDAL_SCORES, type Difficulty, type MapSize, type Medal } from "../game";

const RECORDS_KEY = "realmforge.records.v1";

export interface BestResult {
  score: number;
  medal: Medal | null;
  days: number;
  difficulty: Difficulty;
}

/** An ordinary game, or one of the regions mode, which has no map size ("-"). */
export type RecordMode = "ordinary" | "lands";

const isBestResult = (value: unknown): value is BestResult => {
  if (typeof value !== "object" || value === null) return false;
  const r = value as Partial<BestResult>;
  return (
    Number.isFinite(r.score) &&
    Number.isFinite(r.days) &&
    [0, 1, 2, 3, 4].includes(r.difficulty as number) &&
    (r.medal === null || Object.prototype.hasOwnProperty.call(MEDAL_SCORES, r.medal as string))
  );
};

/** Everything kept; empty when there is nothing or it cannot be read. */
function readAll(): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(RECORDS_KEY) ?? "{}");
    return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function readRecord(mode: RecordMode, challenge: string, size: MapSize | "-"): BestResult | null {
  const value = readAll()[`${mode}/${challenge}/${size}`];
  return isBestResult(value) ? value : null;
}

/** Keeps the result when its score is higher than the kept one's, and says whether it did. */
export function offerRecord(mode: RecordMode, challenge: string, size: MapSize | "-", result: BestResult): boolean {
  const kept = readRecord(mode, challenge, size);
  if (kept && kept.score >= result.score) return false;
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify({ ...readAll(), [`${mode}/${challenge}/${size}`]: result }));
  } catch {
    return false;
  }
  return true;
}

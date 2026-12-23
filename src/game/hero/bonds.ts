// The bonds of a hero, read from HERO_BONDS. docs/mechanics/hero-bonds.md#content-tables
import { HERO_BONDS, type BondKind } from "../content";

/** A bond as one of its heroes sees it: `other` is the other hero's definition. */
export interface Bond {
  id: string;
  kind: BondKind;
  other: string;
}

/** The bonds of the hero of definition `defId`, in the order of the table. Pure. */
export function bondsOf(defId: string): Bond[] {
  return Object.entries(HERO_BONDS).flatMap(([id, { kind, heroes: [first, second] }]) =>
    first === defId ? [{ id, kind, other: second }] : second === defId ? [{ id, kind, other: first }] : [],
  );
}

/** The bond of the two heroes (definition ids), or null. */
export function bondBetween(defId: string, other: string): Bond | null {
  return bondsOf(defId).find((b) => b.other === other) ?? null;
}

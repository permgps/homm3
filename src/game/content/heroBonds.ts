// Bonds of heroes. docs/mechanics/hero-bonds.md#content-tables
import type { HeroDefId } from "./heroes";

export type BondKind = "kin" | "rivals" | "friends" | "mentor";

export interface HeroBondDef {
  kind: BondKind;
  /** The two heroes (HEROES keys); of a mentor bond the mentor first, then the pupil. */
  heroes: [HeroDefId, HeroDefId];
}

/** The pairs: two of kin, three of mentor and pupil, four of rivals and one of friends; every hero is in one or two. */
export const HERO_BONDS: Record<string, HeroBondDef> = {
  vaneKin: { kind: "kin", heroes: ["orderMarshalVane", "forestSeerVane"] },
  craneKin: { kind: "kin", heroes: ["orderChaplainCrane", "forestHunterCrane"] },
  coleBrand: { kind: "mentor", heroes: ["orderMarshalCole", "orderMarshalBrand"] },
  craneLark: { kind: "mentor", heroes: ["orderChaplainCrane", "orderChaplainLark"] },
  renRowan: { kind: "mentor", heroes: ["forestSeerWren", "forestSeerRowan"] },
  holtThorn: { kind: "rivals", heroes: ["orderMarshalHolt", "forestHunterThorn"] },
  reedMoss: { kind: "rivals", heroes: ["orderChaplainReed", "forestSeerMoss"] },
  larkRowan: { kind: "rivals", heroes: ["orderChaplainLark", "forestSeerRowan"] },
  fenCrane: { kind: "rivals", heroes: ["forestHunterFen", "forestHunterCrane"] },
  haleBriar: { kind: "friends", heroes: ["orderChaplainHale", "forestHunterBriar"] },
};

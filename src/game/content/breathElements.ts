// The elements of a breath along a line: which spell immunities and vulnerabilities of a creature act against each.
// The breath itself is no spell. docs/mechanics/line-breath.md#content-tables

export interface BreathElementDef {
  /** The school whose name among a creature's immunities makes it immune; null: no school does. */
  school: string | null;
  /** The spells whose name among a creature's immunities or vulnerabilities does the same. */
  spells: string[];
}

export const BREATH_ELEMENTS: Record<string, BreathElementDef> = {
  fire: { school: "fire", spells: ["fireball", "fireBlast"] },
  ice: { school: null, spells: ["iceBolt", "frostRing"] },
  acid: { school: null, spells: [] },
};

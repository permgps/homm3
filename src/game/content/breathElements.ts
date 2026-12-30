// The elements of a breath along a line: which spell immunities and vulnerabilities of a creature act against each, and
// what each leaves behind.
// The breath itself is no spell. docs/mechanics/line-breath.md#content-tables

export interface BreathElementDef {
  /** The school whose name among a creature's immunities makes it immune; null: no school does. */
  school: string | null;
  /** The spells whose name among a creature's immunities or vulnerabilities does the same. */
  spells: string[];
  /** What it does besides its damage: lowers the defense or the speed of each stack that lives, or sets the line on fire (BREATH_* of config.ts). */
  leaves: "defense" | "speed" | "fire";
}

export const BREATH_ELEMENTS: Record<string, BreathElementDef> = {
  fire: { school: "fire", spells: ["fireball", "fireBlast"], leaves: "fire" },
  ice: { school: null, spells: ["iceBolt", "frostRing"], leaves: "speed" },
  acid: { school: null, spells: [], leaves: "defense" },
};

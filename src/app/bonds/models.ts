// What the player is told of the bonds of heroes: the line of the hero screen with its card, and a scene. The rules
// are the core's (docs/mechanics/hero-bonds.md).
import {
  BOND_FRIEND_MORALE,
  BOND_KIN_KNOWLEDGE,
  BOND_PUPIL_EXP,
  BOND_RANSOM_PERCENT,
  BOND_RIVAL_LUCK,
  HERO_BONDS,
  HERO_DEF_NAMES,
  bondsOf,
  type BondKind,
  type BondOccasion,
} from "../../game";
import { t } from "../../i18n";

const AMOUNT: Record<BondKind, number> = { kin: BOND_KIN_KNOWLEDGE, rivals: BOND_RIVAL_LUCK, friends: BOND_FRIEND_MORALE, mentor: BOND_PUPIL_EXP };

/** The word of a role for the hero it names. */
const roleWord = (role: keyof typeof t.bonds.roles, defId: string): string => t.bonds.roles[role][t.bonds.women.includes(defId) ? 1 : 0];

/** One bond on a hero's screen: the other hero and what it is to this one. */
export interface BondChip {
  id: string;
  defId: string;
  name: string;
  role: string;
  /** The card of the other hero: its name, what it is to this one and what the bond gives. */
  card: { title: string; lines: string[] };
}

export function bondChips(defId: string): BondChip[] {
  const b = t.bonds;
  return bondsOf(defId).map(({ id, kind, other }) => {
    const role = roleWord(kind === "mentor" && HERO_BONDS[id].heroes[0] === defId ? "pupil" : kind, other);
    const name = HERO_DEF_NAMES[other] ?? other;
    // What a mentor bond gives speaks of its pupil, the second of the pair.
    const gives = b.gives[kind](AMOUNT[kind], roleWord("pupil", HERO_BONDS[id].heroes[1]));
    const lines = [role.charAt(0).toUpperCase() + role.slice(1), gives, ...(kind === "rivals" ? [] : [b.ransom(BOND_RANSOM_PERCENT)])];
    return { id, defId: other, name, role, card: { title: name, lines } };
  });
}

export interface SceneModel {
  title: string;
  /** The two heroes in the order of the table, each with its line. */
  rows: { defId: string; name: string; line: string }[];
  /** What the meeting gave; null when it gave nothing now. */
  effect: string | null;
}

/** The scene of a bond. `met`: its effect came with it (in a town), with the experience the pupil got. */
export function sceneModel(bond: string, occasion: BondOccasion, met: { exp: number } | null): SceneModel {
  const b = t.bonds;
  const { kind, heroes } = HERO_BONDS[bond];
  const rows = heroes.map((defId, i) => ({ defId, name: HERO_DEF_NAMES[defId] ?? defId, line: b.scenes[bond]?.[occasion][i] ?? "" }));
  let effect: string | null = null;
  if (occasion === "battle") effect = kind === "rivals" ? b.given.rivals(AMOUNT.rivals) : null;
  else if (met && kind === "mentor") effect = b.given.mentor(rows[1].name, met.exp);
  else if (met && (kind === "kin" || kind === "friends")) effect = b.given[kind](AMOUNT[kind]);
  const pair = kind === "mentor" ? b.mentorPair(roleWord("mentor", heroes[0]), roleWord("pupil", heroes[1])) : b.kinds[kind];
  return { title: b.title(pair, b.occasions[occasion]), rows, effect };
}

/** A scene as lines of text, for a window that shows no scene of its own. */
export const sceneLines = (scene: SceneModel): string[] => scene.rows.map((r) => t.bonds.line(r.name, r.line));

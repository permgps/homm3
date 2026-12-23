// A candidate of the tavern as it would be hired: a hero that came back keeps its level, characteristics and
// skills (it waits in the pool as it was), a new one starts with its class's.
import { HERO_CLASSES, HERO_HIRE_COST, HEROES, heroBonuses, total, type GameState, type Player, type PrimarySkills } from "../../game";

export interface TavernCandidate {
  defId: string;
  level: number;
  primary: PrimarySkills;
  skills: { id: string; level: number }[];
  /** The gold the hire costs: nothing for a place kept free. */
  price: number;
}

export function tavernCandidate(state: GameState, player: Player, place: 0 | 1): TavernCandidate | null {
  const defId = player.tavern[place];
  const def = defId ? HEROES[defId] : undefined;
  if (!defId || !def) return null;
  const price = player.tavernMarks[place]?.free ? 0 : HERO_HIRE_COST;
  const saved = state.heroPool.find((e) => e.defId === defId)?.saved;
  if (saved && saved.owner === player.id) {
    // A specialty's bonus for its own creatures is no characteristic of the hero.
    const bonuses = heroBonuses(state, saved.id).filter((b) => !b.limiter?.creature);
    const primary = {
      attack: total(bonuses, "attack"),
      defense: total(bonuses, "defense"),
      power: total(bonuses, "spellPower"),
      knowledge: total(bonuses, "knowledge"),
    };
    return { defId, level: saved.level, primary, skills: saved.skills.map((s) => ({ id: s.id, level: s.level })), price };
  }
  const cls = HERO_CLASSES[def.classId];
  return { defId, level: 1, primary: cls.startPrimary, skills: [...def.startingSkills], price };
}

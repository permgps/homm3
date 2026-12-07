/**
 * What happened to a hero's magic. Type names are unique across all core
 * events (GameEvent is the union of every module's events).
 */
export type MagicEvent =
  /** The hero wrote these spells into its book (a guild visit, a bought book). */
  | { type: "spellsLearned"; heroId: number; spells: string[] }
  /** The hero cast an adventure spell (built by magic/adventure.ts, task 22). */
  | { type: "adventureSpellCast"; heroId: number; spell: string };

/** Every MagicEvent type; the Record type makes the compiler demand new ones here. */
export const MAGIC_EVENT_TYPES: Record<MagicEvent["type"], true> = {
  spellsLearned: true,
  adventureSpellCast: true,
};

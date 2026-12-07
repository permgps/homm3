// Command data types: what the shell, the AI or a replay may ask the core to
// do. Plain JSON, no behaviour; root game/commands.ts routes them (dispatch).
// Content ids in payloads are `string` here and are validated at dispatch.
import type { Hex, Point, Resources } from "./types";

/** What the active unit does on its turn (player input or AI choice). */
export type BattleAction =
  | { type: "move"; to: Hex }
  /** Melee: walk to `from` (may be the current hex), then strike. */
  | { type: "attack"; targetId: number; from: Hex }
  | { type: "shoot"; targetId: number }
  | { type: "wait" }
  | { type: "defend" };

export type Command =
  | { type: "planRoute"; heroId: number; target: Point }
  | { type: "moveStep"; heroId: number }
  | { type: "setAsleep"; heroId: number; asleep: boolean }
  | { type: "resolveChest"; heroId: number; objectId: number; choice: "gold" | "exp" }
  | { type: "startBattle"; heroId: number; monsterId: number }
  | { type: "battleAction"; action: BattleAction }
  | { type: "quickBattle"; heroId: number; monsterId: number }
  | { type: "endTurn" }
  /** The skill chosen at the hero's oldest pending level-up: an offer index, or null when it has no offer. */
  | { type: "chooseLevelUpSkill"; heroId: number; choice: 0 | 1 | null }
  /** Debug cheat (dev builds): the current player explores the whole map. */
  | { type: "cheatRevealMap" }
  /** Debug cheat (dev builds): adds the amounts to the current player's resources. */
  | { type: "cheatGrantResources"; resources: Partial<Resources> }
  /** Debug cheat (dev builds): the hero gains experience, with its level-ups. */
  | { type: "cheatGrantExperience"; heroId: number; amount: number };

export type CommandType = Command["type"];

/** Why a command was refused. A refused command changes nothing. */
export type Rejection =
  | "noPath"
  | "noMp"
  /** The hero or object does not exist or does not belong to the current player. */
  | "invalid"
  /** Not allowed while a battle is in progress (or no battle to act in). */
  | "battleState"
  /** The battle action is not legal for the active unit. */
  | "illegal"
  /** Not enough resources. */
  | "resources"
  /** A game rule forbids it. */
  | "rule"
  /** A hero has an unresolved choice. */
  | "pendingChoice"
  /** The game is over. */
  | "gameOver";

/** What a module's command function returns: its events, or a refusal made before any change. */
export type CommandOutcome<E> = { ok: true; events: E[] } | { ok: false; reason: Rejection };

/** Every command type; the Record type makes the compiler demand new ones here. */
export const COMMAND_TYPES: Record<CommandType, true> = {
  planRoute: true,
  moveStep: true,
  setAsleep: true,
  resolveChest: true,
  startBattle: true,
  battleAction: true,
  quickBattle: true,
  endTurn: true,
  chooseLevelUpSkill: true,
  cheatRevealMap: true,
  cheatGrantResources: true,
  cheatGrantExperience: true,
};

/** Every battle action type. */
export const BATTLE_ACTION_TYPES: Record<BattleAction["type"], true> = {
  move: true,
  attack: true,
  shoot: true,
  wait: true,
  defend: true,
};

/** Debug commands: refused unless GameState.cheats is set. */
export const CHEAT_COMMAND_TYPES: Partial<Record<CommandType, true>> = {
  cheatRevealMap: true,
  cheatGrantResources: true,
  cheatGrantExperience: true,
};

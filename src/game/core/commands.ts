// Command data types: what the shell, the AI or a replay may ask the core to
// do. Plain JSON, no behaviour; root game/commands.ts routes them (dispatch).
// Content ids in payloads are `string` here and are validated at dispatch.
import type { Hex, Point, ResourceId, Resources, SlotId, WallSegmentId } from "./types";

/**
 * An army a stack command names: a hero's army, or a town's garrison row. A
 * garrison reference names no hero (`heroId` is never set on it; declared so
 * that code reading `ref.heroId` gets undefined for a garrison).
 */
export type ArmyRef = { kind: "hero"; heroId: number } | { kind: "garrison"; townId: number; heroId?: undefined };

/** Where an artifact is: a doll slot, or a place in the backpack. */
export type ArtifactLocation = { slot: SlotId } | { backpack: number };

/**
 * What a hero attacks: a wandering stack (its map object id), an enemy hero (its hero id), an enemy
 * town (its map object id) or the guard of a dwelling or map artifact (the object's id).
 */
export type BattleTarget = { kind: "monster" | "hero" | "town" | "guard"; id: number };

/** What the active unit does on its turn (player input or AI choice), or the tactics side in the tactics phase. */
export type BattleAction =
  | { type: "move"; to: Hex }
  /** Melee: walk to `from` (may be the current hex), then strike. */
  | { type: "attack"; targetId: number; from: Hex }
  | { type: "shoot"; targetId: number }
  /** The active unit breathes along the line of hexes in one of the six directions (0…5, hexStep), from where it stands. */
  | { type: "breathe"; direction: number }
  | { type: "wait" }
  | { type: "defend" }
  /**
   * The side's hero casts a battle spell (a SPELLS key) at `target` (null when the spell takes no
   * target); the active unit keeps its turn. `to` is the second hex a two-step spell needs: the free
   * hex a moved stack lands on, or the dead own stack a sacrifice raises.
   */
  | { type: "cast"; spell: string; target: Hex | null; to?: Hex }
  /**
   * The active unit, a spellcaster creature, casts one of its spells (a SPELLS key) at `target` as its
   * action; a random caster names one of its spells and the cast draws the spell. The unit's turn ends.
   */
  | { type: "creatureCast"; spell: string; target: Hex }
  /** The active unit gives health back to an own stack, also a fallen one, and raises its fallen (the reviveAlly ability). The unit's turn ends. */
  | { type: "reviveAlly"; targetId: number }
  /** Tactics phase: the tactics side puts one of its stacks (its head) on `to`, inside its strip of columns. */
  | { type: "tacticsMove"; unitId: number; to: Hex }
  /** The acting side gives its banner to another of its stacks, before its first other action; it takes no turn. */
  | { type: "passBanner"; unitId: number }
  /** Tactics phase: the tactics side is done placing; round 1 starts. */
  | { type: "endTactics" }
  /** The active unit's side leaves the battle: its hero escapes, its army is lost; the other side wins. */
  | { type: "retreat" }
  /** The active unit's side buys its way out at surrenderCost: its hero leaves with its army; the other side wins. */
  | { type: "surrender" }
  /** The active unit, a first aid tent, heals the top creature of a wounded stack of its own side. */
  | { type: "heal"; targetId: number }
  /**
   * The active unit, the catapult (or a wall-breaker creature), shoots one siege target: a wall segment id
   * of the battle's layout, "gate" or a tower id.
   */
  | { type: "catapultShot"; segment: WallSegmentId };

/** How the computer moves the stacks of a human player who lets it: their guard around the shooters, everyone forward, or the fast ones after the enemy's shooters. docs/mechanics/battle-ai.md#tactics-of-auto-battle */
export const BATTLE_TACTICS = ["guard", "rush", "hunt"] as const;
export type BattleTactic = (typeof BATTLE_TACTICS)[number];

/** Where the recruits of an advanced stack come from: the town's stock of their level, for the hiring price besides, or a base stack in the town. */
export type RecruitSource = "stock" | { ref: ArmyRef; slot: number };

export type Command =
  | { type: "planRoute"; heroId: number; target: Point }
  | { type: "moveStep"; heroId: number }
  | { type: "setAsleep"; heroId: number; asleep: boolean }
  | { type: "resolveChest"; heroId: number; objectId: number; choice: "gold" | "exp" }
  /** The choice at the visitable object the hero's pending visit waits at: an option index, or null to decline. */
  | { type: "resolveVisit"; heroId: number; objectId: number; choice: number | null }
  | { type: "startBattle"; heroId: number; target: BattleTarget }
  | { type: "battleAction"; action: BattleAction }
  /** `tactic`: how the human's side of the battle is played (absent: as a computer player's). */
  | { type: "quickBattle"; heroId: number; target: BattleTarget; tactic?: BattleTactic }
  | { type: "endTurn" }
  /** The skill chosen at the hero's oldest pending level-up: an offer index, or null when it has no offer. */
  | { type: "chooseLevelUpSkill"; heroId: number; choice: 0 | 1 | null }
  /** The title picked at the hero's waiting title choice: a RANK_TITLES key among those pendingRank names. */
  | { type: "chooseRank"; heroId: number; rank: string }
  /** Moves an artifact from a slot or the backpack onto a doll slot (a swap when occupied; completing a combination assembles it). */
  | { type: "equipArtifact"; heroId: number; from: ArtifactLocation; to: SlotId }
  /** Takes the artifact in a slot off, to the end of the backpack. */
  | { type: "unequipArtifact"; heroId: number; slot: SlotId }
  /** Takes an assembled combination apart: its parts go back to their slots. */
  | { type: "disassembleArtifact"; heroId: number; slot: SlotId }
  /** Gives an artifact to another own hero standing on an adjacent tile. */
  | { type: "transferArtifact"; fromHeroId: number; toHeroId: number; from: ArtifactLocation; to: ArtifactLocation }
  /** Moves a stack to an army cell: an empty cell moves it, the same creature of the same path merges, another swaps. `count`: only so many of it, to another army, never a swap. */
  | { type: "moveStack"; from: ArmyRef; fromSlot: number; to: ArmyRef; toSlot: number; count?: number }
  /** Splits `count` creatures off a stack into an empty cell of the same army. */
  | { type: "splitArmyStack"; ref: ArmyRef; fromSlot: number; toSlot: number; count: number }
  /** The hero leaves the player's service. */
  | { type: "dismissHero"; heroId: number }
  /** Takes up today's offer of a wandering stack to join: free (`pay: false`) or for its gold price (`pay: true`). */
  | { type: "acceptJoin"; heroId: number; monsterId: number; pay: boolean }
  /** Turns down today's offer to join; the battle follows. */
  | { type: "declineJoin"; heroId: number; monsterId: number }
  /** Lets a fleeing wandering stack go: it leaves the map without a battle. */
  | { type: "letFlee"; heroId: number; monsterId: number }
  /** Orders a building in a town (a key of TOWN_BUILDINGS[town.faction]); at most one a day per town. */
  | { type: "build"; townId: number; building: string }
  /**
   * Hires `count` of `creature`, the base one of a tier, from the tier's stock into the garrison or the visiting hero's army:
   * into the first stack of the kind, else a free slot; with `toSlot` into the stack of the kind there or into that free slot.
   */
  | { type: "recruit"; townId: number; creature: string; count: number; to: "garrison" | "visiting"; toSlot?: number }
  /** The whole stack in `slot` of the garrison or of a hero in the town becomes `to`, a creature of its next stage, for gold. */
  | { type: "advanceStack"; townId: number; ref: ArmyRef; slot: number; to: string }
  /** `count` base creatures of its line join the advanced stack in `slot`: from the town's stock, or from an own stack in the town. */
  | { type: "replenishStack"; townId: number; ref: ArmyRef; slot: number; count: number; source: RecruitSource }
  /** Trades `amount` lots at the town's marketplace: gives `amount × rate.give` of `give`, gets `amount × rate.take` of `take`. */
  | { type: "trade"; townId: number; give: ResourceId; take: ResourceId; amount: number }
  /** Hires the hero offered in tavern place `slot`; it appears as the town's visiting hero. */
  | { type: "hireHero"; townId: number; slot: 0 | 1 }
  /** The current player buys its captive hero back from the holder; it appears as the visiting hero of the own town `townId`. */
  | { type: "ransomHero"; heroId: number; townId: number }
  /** The current player takes a hero it holds into its own service, in the town the captive is kept in. */
  | { type: "recruitCaptive"; heroId: number }
  /** The current player lets a hero it holds go: back to its former owner's tavern. */
  | { type: "releaseCaptive"; heroId: number }
  /** The current player allows or forbids the ransom of a hero it holds. */
  | { type: "setRansomAllowed"; heroId: number; allowed: boolean }
  /** Sends the visiting or garrison hero of the own town `townId` on the errand in place `slot` of the current player's board. */
  | { type: "sendOnErrand"; heroId: number; townId: number; slot: number }
  /** Buys a war machine (a WarMachineId) at the town's blacksmith for the town's visiting or garrison hero. */
  | { type: "buyWarMachine"; townId: number; heroId: number; machine: string }
  /** Exchanges the town's garrison hero and visiting hero (either may be absent): a hero moves into or out of the garrison. */
  | { type: "swapTownHeroes"; townId: number }
  /** Buys a spell book in the town's mage guild for its visiting or garrison hero. */
  | { type: "buySpellBook"; townId: number; heroId: number }
  /**
   * The hero casts an adventure spell (a SPELLS key): `target` is the tile of a map jump, `townId` the
   * own town of a town jump (the shell always sends it; omitted, the rule's single town is used).
   */
  | { type: "castAdventureSpell"; heroId: number; spell: string; target?: Point; townId?: number }
  /** Hires `count` creatures of a map dwelling the hero stands at (its player's own) into the hero's army; `toSlot` as in `recruit`. */
  | { type: "recruitAtDwelling"; heroId: number; objectId: number; count: number; toSlot?: number }
  /** Regions mode, gathering: the hero goes to another own region (its town's id) through own regions, at any distance. */
  | { type: "moveHeroToRegion"; heroId: number; regionId: number }
  /** Regions mode: the gathering of the present player ends, its campaign begins. */
  | { type: "beginCampaign" }
  /** Regions mode, campaign: the hero attacks a neighbouring region that is not its player's; `quick`: the battle is fought by the computer, the human's side with the `tactic`. */
  | { type: "attackRegion"; heroId: number; regionId: number; quick: boolean; tactic?: BattleTactic }
  /** Debug cheat (dev builds): the current player explores the whole map. */
  | { type: "cheatRevealMap" }
  /** Debug cheat (dev builds): adds the amounts to the current player's resources. */
  | { type: "cheatGrantResources"; resources: Partial<Resources> }
  /** Debug cheat (dev builds): the hero gains experience, with its level-ups. */
  | { type: "cheatGrantExperience"; heroId: number; amount: number }
  /** Debug cheat (dev builds): a stack gains experience as after a victory, up to the limit of its stage. */
  | { type: "cheatGrantStackExperience"; ref: ArmyRef; slot: number; amount: number }
  /** Debug: takes every hero, town and mine of the player away; the session then defeats it. */
  | { type: "cheatEliminatePlayer"; playerId: number };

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
  | "gameOver"
  /** The day from which it is allowed has not come yet. */
  | "tooEarly"
  /** The town's visiting place is taken. */
  | "placeTaken"
  /** The player already has the most heroes. */
  | "heroLimit"
  /** The captive's holder forbids its ransom. */
  | "ransomForbidden"
  /** The hero is wounded and goes on no errand. */
  | "wounded"
  /** Regions mode: the command belongs to the other phase of the turn. */
  | "wrongPhase"
  /** Regions mode: no way leads there through one's own regions. */
  | "noWay"
  /** Regions mode: the region has no place for the hero. */
  | "regionFull"
  /** Regions mode: the target does not border the hero's region. */
  | "notNeighbour"
  /** Regions mode: the hero has attacked this turn already. */
  | "alreadyAttacked"
  /** The stack is not in this town, or the town is not of its creature's faction or not the player's. */
  | "wrongTown"
  /** The stack has not reached the level of its next stage. */
  | "level"
  /** The town lacks an upgrade of the dwelling. */
  | "building"
  /** Not enough gold for the stages. */
  | "gold"
  /** The army would weigh more than the hero's Authority allows; `most` of the refusal, when given, is what it does allow. */
  | "authority"
  /** The stack has no further stage. */
  | "lastStage"
  /** The experience of the stack is too low for so many recruits. */
  | "noExperience"
  /** Not so many base creatures at hand. */
  | "noCreatures"
  /** Nothing enters the rest of a garrison while a hero leads it. */
  | "garrisonRest";

/** A refused command; `most`: how many creatures of the named stack would be accepted, 0 for none, absent where no part is offered. */
export type Refusal = { ok: false; reason: Rejection; most?: number };

/** What a module's command function returns: its events, or a refusal made before any change. */
export type CommandOutcome<E> = { ok: true; events: E[] } | Refusal;

/** Every command type; the Record type makes the compiler demand new ones here. */
export const COMMAND_TYPES: Record<CommandType, true> = {
  planRoute: true,
  moveStep: true,
  setAsleep: true,
  resolveChest: true,
  resolveVisit: true,
  startBattle: true,
  battleAction: true,
  quickBattle: true,
  endTurn: true,
  chooseLevelUpSkill: true,
  chooseRank: true,
  equipArtifact: true,
  unequipArtifact: true,
  disassembleArtifact: true,
  transferArtifact: true,
  moveStack: true,
  splitArmyStack: true,
  dismissHero: true,
  acceptJoin: true,
  declineJoin: true,
  letFlee: true,
  build: true,
  recruit: true,
  advanceStack: true,
  replenishStack: true,
  trade: true,
  hireHero: true,
  ransomHero: true,
  recruitCaptive: true,
  releaseCaptive: true,
  setRansomAllowed: true,
  sendOnErrand: true,
  buyWarMachine: true,
  swapTownHeroes: true,
  buySpellBook: true,
  castAdventureSpell: true,
  recruitAtDwelling: true,
  moveHeroToRegion: true,
  beginCampaign: true,
  attackRegion: true,
  cheatRevealMap: true,
  cheatGrantResources: true,
  cheatGrantExperience: true,
  cheatGrantStackExperience: true,
  cheatEliminatePlayer: true,
};

/** Every battle action type. */
export const BATTLE_ACTION_TYPES: Record<BattleAction["type"], true> = {
  move: true,
  attack: true,
  shoot: true,
  breathe: true,
  wait: true,
  defend: true,
  cast: true,
  creatureCast: true,
  reviveAlly: true,
  tacticsMove: true,
  passBanner: true,
  endTactics: true,
  retreat: true,
  surrender: true,
  heal: true,
  catapultShot: true,
};

/** Debug commands: refused unless GameState.cheats is set. */
export const CHEAT_COMMAND_TYPES: Partial<Record<CommandType, true>> = {
  cheatRevealMap: true,
  cheatGrantResources: true,
  cheatGrantExperience: true,
  cheatGrantStackExperience: true,
  cheatEliminatePlayer: true,
};

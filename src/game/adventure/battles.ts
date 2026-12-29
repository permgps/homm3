// Bridge between the adventure map and the battle module: starting a fight
// with a wandering stack, an enemy hero or an enemy town (adventure builds the
// whole BattleSetup, the town's defenders included) and applying its result to
// both sides on the map. docs/mechanics/battle-heroes.md#what-we-adopt
import { BATTLE_TACTICS, SLOT_IDS, newStack, regionOf, rollState, type ArmySlot, type BattleState, type BattleTactic, type BattleTarget, type BonusSpec, type CommandOutcome, type GameState, type Hero, type Point, type Side, type SlotId, type TownObject } from "../core";
import { SLOT_KIND_OF, TOWN_BUILDINGS, spellDef } from "../content";
import { EXP_FOR_CAPTURED_TOWN, RETREAT_ARMY_COUNT } from "../config";
import { autoResolve, battleResult, createBattle, openingEvents, sideController, type BattleEvent, type BattleSetup } from "../battle";
import { expire, heroBonuses, total } from "../bonus";
import { addExperience, applyNecromancy, assembleCompleted, giveArtifact, type HeroEvent } from "../hero";
import { hasSpellBook, learnableSpellLevel, learnSpell, type MagicEvent } from "../magic";
import {
  activeBuildings,
  captivesOfTakenTown,
  captureHero,
  dropCapitolOnCapture,
  firstTierArmy,
  fortLevel,
  getTown,
  isGarrisonHero,
  leaveMap,
  returnToTavern,
  saveToPool,
  townDefenders,
  type TownEvent,
} from "../town";
import { battleScene } from "./bonds";
import type { AdventureEvent } from "./events";
import { guardBlocks, visitDwelling } from "./dwellings";
import { canEngage } from "./encounter";
import { findHero } from "./heroes";
import { pickUpArtifact } from "./mapArtifacts";
import { getObject, removeObject } from "./objects";
import { dropGoalParts } from "./regalia";
import { battleGain, isArmyStack, levelsWon, returnStack, type ReturnedStack } from "./veterans";

/** Every event the end of a battle may bring: its result on the map, and what becomes of heroes and towns. */
export type FinishEvent = AdventureEvent | HeroEvent | MagicEvent | TownEvent;

/** Every event a battle command of the adventure map may return. */
export type BattleCommandEvent = FinishEvent | BattleEvent;

/** A wandering stack's stored reaction ends when a battle with it starts. */
function clearReaction(state: GameState, monsterId: number): void {
  const monster = getObject(state, monsterId);
  if (monster?.kind === "monster") monster.pendingReaction = null;
}

/**
 * Why the hero may not attack the target ("invalid"), or null: the hero must
 * exist; a wandering stack must exist and not wait for another hero's decision
 * today; an enemy hero must exist on the map (not in a garrison: the
 * town is the target then) and have another owner; a town must exist and
 * belong to another owner (a neutral town included). A town with nobody to
 * defend it is taken by walking in, not by a battle ("rule"). A guard target
 * must be a dwelling or map artifact whose guard still stands in this hero's way.
 */
function targetRefusal(state: GameState, heroId: number, target: BattleTarget): "invalid" | "rule" | null {
  const hero = findHero(state, heroId);
  if (!hero || !target || typeof target.id !== "number") return "invalid";
  switch (target.kind) {
    case "monster":
      return getObject(state, target.id)?.kind === "monster" && canEngage(state, heroId, target.id) ? null : "invalid";
    case "hero": {
      const foe = findHero(state, target.id);
      return foe && foe.owner !== hero.owner && !isGarrisonHero(state, foe.id) ? null : "invalid";
    }
    case "town": {
      const town = getTown(state, target.id);
      if (!town || town.owner === hero.owner) return "invalid";
      return isDefended(state, town.id) ? null : "rule";
    }
    case "guard":
      return guardBlocks(getObject(state, target.id), hero.owner) ? null : "invalid";
    default:
      return "invalid";
  }
}

/**
 * Whether an enemy town has anybody to defend it: a defending hero or a
 * garrison stack. Without, the first enemy hero to enter takes it with no
 * battle (docs/mechanics/battle-heroes.md#entering-an-undefended-town). Pure.
 */
export function isDefended(state: GameState, townId: number): boolean {
  const d = townDefenders(state, townId);
  return d.heroId !== null || d.army.some((s) => s.count > 0);
}

/**
 * The whole setup of the hero's battle against the target (the target is
 * valid). A town: its defenders (town.townDefenders), its fort level (the
 * highest walls effect among its active buildings, 0 without; fort 1, citadel
 * 2, castle 3, docs/mechanics/town-hall-fort.md) and the defenderBonus effects
 * of its active buildings; the town of a region gives the field the region's
 * terrain, every other battle has the one of the attacker's tile. Pure.
 */
export function battleSetup(state: GameState, heroId: number, target: BattleTarget): BattleSetup {
  const attacker = { heroId };
  if (target.kind === "monster") return { attacker, defender: { kind: "monster", monsterId: target.id } };
  if (target.kind === "hero") return { attacker, defender: { kind: "hero", heroId: target.id } };
  if (target.kind === "guard") {
    const obj = getObject(state, target.id);
    return { attacker, defender: { kind: "guard", objectId: target.id, army: obj?.kind === "dwelling" || obj?.kind === "artifact" ? (obj.guard ?? []) : [] } };
  }
  const town = getTown(state, target.id)!;
  const tree = TOWN_BUILDINGS[town.faction] ?? {};
  const region = regionOf(state, town.id);
  const defenders = townDefenders(state, town.id);
  const defenderBonuses: { building: string; bonus: BonusSpec }[] = [];
  for (const id of activeBuildings(state, town.id)) {
    for (const effect of tree[id]?.effects ?? []) {
      if (effect.kind === "defenderBonus") defenderBonuses.push({ building: id, bonus: effect.bonus });
    }
  }
  return {
    attacker,
    defender: {
      kind: "town",
      townId: town.id,
      heroId: defenders.heroId,
      army: defenders.army,
      fortLevel: fortLevel(state, town.id),
      defenderBonuses,
    },
    ...(region && { terrain: region.terrain }),
  };
}

/** What the battle was fought for, seen from the attacker: the defending town, wandering stack or hero. */
export function battleTarget(b: BattleState): BattleTarget {
  const d = b.sides[1];
  if (d.guardObjectId !== null) return { kind: "guard", id: d.guardObjectId };
  if (d.townId !== null) return { kind: "town", id: d.townId };
  if (d.monsterId !== null) return { kind: "monster", id: d.monsterId };
  return { kind: "hero", id: d.heroId ?? -1 };
}

/**
 * Builds the battle (after validation); a wandering stack's stored reaction
 * ends. `opening` receives the events of round 1's start (createBattle).
 */
function begin(state: GameState, heroId: number, target: BattleTarget, opening?: BattleEvent[]): BattleState {
  if (target.kind === "monster") clearReaction(state, target.id);
  return createBattle(state, battleSetup(state, heroId, target), opening);
}

/**
 * Starts a tactical battle of the hero against the target; it lives in
 * state.battle until finished. Refused before any change: "invalid" for a
 * target that does not exist or is the hero's own, "rule" for an undefended
 * town. Events: battleStarted, then the battle's opening events (a tactics
 * phase), then every event of round 1's start when there is no tactics phase
 * (createBattle's `opening`: roundStarted, turns lost before the first unit
 * acts, a siege's tower volley right before the first defender unit's turn,
 * that unit's turnStarted). A battle where no side is human (sideController)
 * is played out by the AI; a battle that is over — so played, or decided
 * while it was built (a volley that kills every attacker) — is finished
 * (finishBattle) and applied to the map in this same command, for human and
 * AI sides alike.
 */
export function startBattle(state: GameState, heroId: number, target: BattleTarget): CommandOutcome<BattleCommandEvent> {
  const refusal = targetRefusal(state, heroId, target);
  if (refusal) return { ok: false, reason: refusal };
  const opening: BattleEvent[] = [];
  const b = begin(state, heroId, target, opening);
  state.battle = b;
  const events: BattleCommandEvent[] = [{ type: "battleStarted", heroId, target: { kind: target.kind, id: target.id } }, ...battleScene(state, b), ...openingEvents(b), ...opening];
  if (b.winner === null && sideController(state, b, 0) === "ai" && sideController(state, b, 1) === "ai") autoResolve(state, b);
  // A battle that is over — played out by the AI, or decided while it was built (a siege's round-1 volley) — is applied
  // to the map now, whoever leads its sides, as after the battle action that ends one (commands.ts).
  if (b.winner !== null) events.push(...finishBattle(state, b));
  return { ok: true, events };
}

/**
 * Fights the whole battle with the AI on both sides ("quick battle"); refused like startBattle, and "invalid" for a
 * `tactic` that does not exist. The tactic moves the human's side only; without it that side plays as a computer player's.
 */
export function quickBattle(state: GameState, heroId: number, target: BattleTarget, tactic?: BattleTactic): CommandOutcome<BattleCommandEvent> {
  if (tactic !== undefined && !BATTLE_TACTICS.includes(tactic)) return { ok: false, reason: "invalid" };
  const refusal = targetRefusal(state, heroId, target);
  if (refusal) return { ok: false, reason: refusal };
  const b = begin(state, heroId, target);
  // Before the fight: a beaten hero has left the map after it.
  const scene = battleScene(state, b);
  const own = ([0, 1] as const).filter((side) => tactic && sideController(state, b, side) === "human");
  autoResolve(state, b, Object.fromEntries(own.map((side) => [side, tactic])));
  return { ok: true, events: [...scene, ...finishBattle(state, b)] };
}

// ---------------------------------------------------------------------------
// The result

/** The war machines a beaten hero loses: every machine but the catapult (docs/mechanics/battle-heroes.md#what-we-adopt). */
const LOST_MACHINES = ["ballista", "ammoCart", "firstAidTent"] as const;

/**
 * A hero who lost the battle (no retreat, no surrender) leaves the map: a
 * winning hero takes every artifact but the spell book (equipped ones in doll
 * order, combinations whole, then the backpack; each by giveArtifact) and its
 * war machines but the catapult are lost. Where it goes is settled after the
 * town has changed hands (settleBeaten). A looted last part completes its
 * combination on the winner (assembleCompleted): returns those
 * artifactAssembled events.
 */
function defeatHero(state: GameState, loser: Hero, winner: Hero | undefined): HeroEvent[] {
  const events: HeroEvent[] = [];
  if (winner) {
    // Doll order; a war machine and the spell book stay (machines are no artifacts).
    const placed: SlotId[] = [];
    const take = (id: string) => {
      const at = giveArtifact(state, winner.id, id);
      if ("slot" in at) placed.push(at.slot);
    };
    for (const slot of SLOT_IDS) {
      const id = loser.artifacts.equipped[slot];
      if (!id || slot === "spellbook" || SLOT_KIND_OF[slot] === "warMachine") continue;
      delete loser.artifacts.equipped[slot];
      take(id);
    }
    loser.artifacts.locked = [];
    for (const id of loser.artifacts.backpack.splice(0)) take(id);
    // Only a combination one of whose looted parts was put on assembles (the winner's own parts taken apart stay apart).
    events.push(...assembleCompleted(state, winner.id, placed));
  }
  for (const machine of LOST_MACHINES) delete loser.artifacts.equipped[machine];
  leaveMap(state, loser);
  return events;
}

/**
 * Where a beaten hero goes: the winning side's player holds it in one of its
 * towns (docs/mechanics/captivity.md#formula); after neutrals won, or when that
 * player has no town, it is back in GameState.heroPool as a saved hero with
 * level, skills, spells, book and mana, to be hired again with
 * RETREAT_ARMY_COUNT creatures of its first default stack.
 */
function settleBeaten(state: GameState, hero: Hero, winner: Hero | undefined, holder: number | null, battle: { at: Point; townId: number | null }): TownEvent[] {
  const captured = holder === null ? null : captureHero(state, hero, holder, { ...battle, capturedBy: winner?.defId ?? null });
  if (captured) return captured;
  hero.army = firstTierArmy(hero.defId, RETREAT_ARMY_COUNT);
  saveToPool(state, hero);
  return [];
}

/**
 * A beaten hero leaves the map (defeatHero): heroDefeated, then the combinations its loot completed. `holder`: the
 * player that beat it, null for neutrals. Where the hero goes is settled by holdBeaten, after the town has changed
 * hands. Mutates.
 */
export function beatHero(state: GameState, hero: Hero, winner: Hero | undefined, holder: number | null, target: BattleTarget): FinishEvent[] {
  const assembled = defeatHero(state, hero, winner);
  return [{ type: "heroDefeated", heroId: hero.id, name: hero.name, owner: hero.owner, target, winnerPlayerId: holder }, ...assembled];
}

/** What no hero took of the challenge's combination falls before its carrier, beaten at `at` or in the town, is held or saved (settleBeaten). Mutates. */
function holdBeaten(state: GameState, hero: Hero, winner: Hero | undefined, holder: number | null, battle: { at: Point; townId: number | null }): FinishEvent[] {
  return [...dropGoalParts(state, [hero]), ...settleBeaten(state, hero, winner, holder, battle)];
}

/** Where heroes beaten in a town without a battle (beatHero) go, once it is settled whose the town is; objectsChanged comes last. Mutates. */
export function holdUnfought(state: GameState, heroes: readonly Hero[], winner: Hero, town: TownObject): FinishEvent[] {
  return [...heroes.flatMap((hero) => holdBeaten(state, hero, winner, winner.owner, { at: town, townId: town.id })), { type: "objectsChanged" }];
}

/**
 * A hero that retreated or surrendered (docs/mechanics/retreat-surrender.md#formula):
 * a surrender's price goes from its player to the other side's player; the
 * hero leaves the map — after a retreat with its army lost, after a surrender
 * with its surviving stacks — and takes its player's tavern place 1
 * (returnToTavern: a saved hero, hired again as it left). It gains no
 * experience. Parts of the challenge's combination stay behind on the map.
 */
function exitHero(state: GameState, b: BattleState, side: Side, hero: Hero): AdventureEvent[] {
  const exit = b.sides[side].exit;
  if (exit === null) return [];
  if (exit.kind === "surrender") {
    const payer = state.players.find((p) => p.id === b.sides[side].owner);
    const payee = state.players.find((p) => p.id === b.sides[side === 0 ? 1 : 0].owner);
    if (payer) payer.resources.gold -= exit.cost;
    if (payee) payee.resources.gold += exit.cost;
  }
  leaveMap(state, hero);
  if (exit.kind === "retreat") hero.army = firstTierArmy(hero.defId, RETREAT_ARMY_COUNT);
  const events = dropGoalParts(state, [hero]);
  returnToTavern(state, hero.owner, hero, "left");
  return events;
}

/**
 * Eagle Eye: the winning hero, with a spell book, rolls once for each distinct
 * spell the losing side's hero cast in the battle (in cast order) that it does
 * not know, whose level is within its eagleEyeSpellLevel total and its Wisdom
 * limit; the roll (the game's RNG, rollState) succeeds under the
 * eagleEyeChance total in percent and the spell is learned. Only the enemy
 * side's spells count. docs/mechanics/battle-heroes.md#formula
 */
function eagleEye(state: GameState, winner: Hero, spells: readonly string[]): MagicEvent[] {
  if (!hasSpellBook(winner)) return [];
  const hb = heroBonuses(state, winner.id);
  const chance = total(hb, "eagleEyeChance");
  const maxLevel = total(hb, "eagleEyeSpellLevel");
  if (chance <= 0) return [];
  const events: MagicEvent[] = [];
  for (const spell of [...new Set(spells)]) {
    const def = spellDef(spell);
    if (!def || winner.spells.includes(spell) || def.level > maxLevel || def.level > learnableSpellLevel(state, winner.id)) continue;
    if (rollState(state) * 100 < chance) events.push(...learnSpell(state, winner.id, spell));
  }
  return events;
}

/**
 * Applies a finished battle to the map, from the battle's own context only
 * (`sides`, each unit's ownerHeroId and slot), in the command that ended it:
 * survivors go back to the army they came from — a hero's army[slot], the
 * town's garrison[slot], a wandering stack's count — with the experience the
 * battle gives a winning player's stacks (./veterans; stacksLeveled names those
 * that got a rank, after the raised dead joined), and armies without
 * survivors in a stack lose it (dense lists in their old order); the losing
 * side's hero leaves the map (defeatHero; its loot may complete a combination
 * on the winner: artifactAssembled after heroDefeated) and a beaten wandering stack too;
 * when the attacker beats the last defenders of a town, the town changes
 * owner (townCaptured), its garrison is empty and the captives held there are
 * settled; only then the beaten hero is held by the winning player or goes back
 * to the pool (settleBeaten: heroCaptured); the parts of the challenge's combination
 * that no hero took lie on the map (dropGoalParts). The winning hero raises the
 * dead (Necromancy, at the skill level held when the battle started), gains
 * the battle's experience (the defeated hero's value included) and may learn
 * enemy spells (Eagle Eye). state.battle is cleared.
 */
export function finishBattle(state: GameState, b: BattleState): FinishEvent[] {
  const result = battleResult(b);
  state.battle = null;
  const target = battleTarget(b);
  const winner: Side = result.winner;
  const loser = (1 - winner) as Side;
  const heroOf = (side: Side): Hero | undefined => {
    const id = b.sides[side].heroId;
    return id === null ? undefined : findHero(state, id);
  };
  const heroes = [heroOf(0), heroOf(1)] as const;
  // Judged by the armies as they came, with everything that acted on their heroes in the battle.
  const gain = battleGain(state, b, winner);
  // Effects that last until the next battle, or to the end of this one, are over.
  for (const hero of heroes) {
    if (!hero) continue;
    expire(hero.effects, "nextBattle");
    expire(hero.effects, "battleEnd");
  }

  // Survivors back where they came from.
  const town = b.sides[1].townId === null ? undefined : getTown(state, b.sides[1].townId);
  const touched = new Set<ArmySlot[]>();
  const returned: ReturnedStack[] = [];
  for (const u of b.units) {
    if (!isArmyStack(u)) continue;
    const army = u.ownerHeroId !== null ? findHero(state, u.ownerHeroId)?.army : u.side === 1 ? town?.garrison : undefined;
    if (!army?.[u.slot]) continue;
    returned.push(returnStack(army, u, u.side === winner ? gain : 0));
    touched.add(army);
  }
  for (const hero of heroes) if (hero && touched.has(hero.army)) hero.army = hero.army.filter((s) => s.count > 0);
  if (town && touched.has(town.garrison)) town.garrison = town.garrison.filter((s) => s.count > 0);
  // A war machine destroyed in the battle leaves its hero's slot; the catapult is never lost (docs/mechanics/war-machines.md#what-we-adopt).
  for (const u of b.units) {
    if (u.machine === null || u.machine === "catapult" || u.count > 0) continue;
    const owner = heroes[u.side];
    if (owner) delete owner.artifacts.equipped[u.machine as (typeof LOST_MACHINES)[number]];
  }

  const attacker = heroes[0];
  const defenderName = heroes[1]?.name ?? null;
  const victor = heroes[winner];
  const beaten = heroes[loser];
  const finished: Extract<AdventureEvent, { type: "battleFinished" }> = { type: "battleFinished", heroId: b.sides[0].heroId ?? -1, heroName: attacker?.name ?? "", defenderName, target, result };
  const events: FinishEvent[] = [finished];
  const monster = b.sides[1].monsterId === null ? undefined : getObject(state, b.sides[1].monsterId);
  if (victor) {
    const foes = b.units.filter((u) => u.side === loser);
    events.push({
      type: "battleWon",
      heroId: victor.id,
      target,
      creature: winner === 0 && monster?.kind === "monster" ? monster.creature : "",
      count: foes.reduce((s, u) => s + u.initialCount, 0),
      exp: result.exp,
    });
  }

  // The beaten side leaves the map (a hero that retreated or surrendered: to its tavern); a wandering stack that won keeps its survivors.
  const defeated = beaten && b.sides[loser].exit === null ? beaten : undefined;
  const ledGarrison = defeated !== undefined && town?.garrisonHeroId === defeated.id;
  if (defeated) events.push(...beatHero(state, defeated, victor, b.sides[winner].owner, target));
  else if (beaten) events.push(...exitHero(state, b, loser, beaten));
  if (monster?.kind === "monster") {
    if (winner === 0) removeObject(state, monster.id);
    else monster.count = b.units.filter((u) => u.side === 1).reduce((s, u) => s + u.count, 0);
  }
  // With the hero that led the garrison the whole rest of it is lost, also what found no place in the battle (docs/mechanics/creature-growth-paths.md#formula).
  const unplaced = defeated && ledGarrison && town ? town.garrison.reduce((sum, s) => sum + s.count, 0) : 0;
  if (town && unplaced > 0) town.garrison = [];
  // A town whose last defenders fell goes to the attacker (docs/mechanics/battle-heroes.md#what-we-adopt), whose
  // hero gains EXP_FOR_CAPTURED_TOWN on top of the battle's experience (docs/mechanics/siege.md#what-we-adopt).
  let captureExp = 0;
  if (town && winner === 0 && attacker && !isDefended(state, town.id)) {
    dropCapitolOnCapture(state, town, attacker.owner);
    town.owner = attacker.owner;
    town.garrison = [];
    captureExp = EXP_FOR_CAPTURED_TOWN;
    events.push({ type: "townCaptured", heroId: attacker.id, objectId: town.id, name: town.name, ...(unplaced > 0 && { unplaced }) }, ...captivesOfTakenTown(state, town.id));
  }
  // The battle was where the defender stood: its hero, or the town.
  if (defeated) events.push(...holdBeaten(state, defeated, victor, b.sides[winner].owner, { at: town ?? heroes[1] ?? defeated, townId: b.sides[1].townId }));
  if (beaten) {
    const left = b.sides[loser].exit?.kind ?? (state.captives.some((c) => c.hero.id === beaten.id) ? "captured" : "pool");
    finished.beaten = { defId: beaten.defId, owner: beaten.owner, winner: b.sides[winner].owner, left };
  }
  events.push({ type: "objectsChanged" });

  // A guarded dwelling or map artifact: the attacker's win clears the guard and applies the visit that was waiting
  // (read from the battle's own guardObjectId, so it holds after a save and load); otherwise the survivors stay.
  const guarded = b.sides[1].guardObjectId === null ? undefined : getObject(state, b.sides[1].guardObjectId);
  if (guarded?.kind === "dwelling" || guarded?.kind === "artifact") {
    if (winner === 0 && attacker) {
      guarded.guard = [];
      events.push(...(guarded.kind === "dwelling" ? visitDwelling(attacker, guarded) : pickUpArtifact(state, attacker, guarded)));
    } else {
      guarded.guard = b.units
        .filter((u) => u.side === 1 && isArmyStack(u) && u.count > 0)
        .sort((a, c) => a.slot - c.slot)
        .map((u) => newStack(u.creature, u.count, 0, u.path));
    }
  }

  if (victor) {
    const killed = b.units.filter((u) => u.side === loser && u.machine === null).map((u) => newStack(u.creature, u.initialCount - u.count, 0, u.path));
    events.push(...applyNecromancy(state, victor.id, killed));
  }
  events.push(...levelsWon(b.sides[winner].owner, returned));
  if (victor) {
    events.push(...addExperience(state, victor.id, result.exp + (winner === 0 ? captureExp : 0)));
    events.push(...eagleEye(state, victor, b.sides[loser].spellsCast));
  }
  return events;
}

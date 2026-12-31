// The last actions of a battle, one action each from its end, in which the stack that strikes, falls or acts was summoned or
// is a copy: the rules take such stacks off the field before the action is shown. Also what the log has to say of an action.
// Test-only. docs/mechanics/visual-study.md#the-end-of-a-battle
import { BANNER_FALL_MORALE, CREATURES, MAX_BATTLE_ROUNDS, SIEGE_LAYOUTS, buildSiege, createBattle, type BattleAction, type BattleEvent, type BattleState, type BattleUnit, type Bonus, type GameState, type Side } from "../../game";
import { creatureName, t } from "../../i18n";
import { captivityWorld, placeHero } from "../testWorld";

type Who = "player" | "computer";
export type Ending = "a summoned stack strikes" | "a summoned stack falls" | "the banner falls" | "a copy falls" | "a copy falls and strikes on" | "a spell" | "burning ground" | "a tower" | "damage given back" | "the limit of rounds";

export interface LastAction {
  ending: Ending;
  winner: Who;
  /** Who gives the last order. */
  by: Who;
}

const ENDINGS: Ending[] = ["a summoned stack strikes", "a summoned stack falls", "the banner falls", "a copy falls", "a copy falls and strikes on", "a spell", "burning ground", "a tower", "damage given back", "the limit of rounds"];
const WHO: Who[] = ["player", "computer"];
/** Every ending, won and lost, after an order of either; only one who strikes himself falls in the middle of his own blow. */
export const LAST_ACTIONS: LastAction[] = ENDINGS.flatMap((ending) => WHO.flatMap((winner) => WHO.map((by) => ({ ending, winner, by })))).filter(({ ending, winner, by }) => ending !== "a copy falls and strikes on" || winner !== by);
export const nameOfLast = ({ ending, winner, by }: LastAction): string => `${ending}, ${winner === "player" ? "victory" : "defeat"}, the last order by the ${by}`;

const spellBonus = (type: Bonus["type"], value: number, id: string, more: Partial<Bonus> = {}): Bonus => ({ type, value, mode: "add", source: { kind: "spell", id }, duration: { kind: "rounds", rounds: 5 }, ...more });

/** The game one action before the end of its battle, and the action. The stack `dropped` is one the end takes off the field. */
export function lastAction({ ending, winner, by }: LastAction): { state: GameState; action: BattleAction; dropped: number } {
  const { state } = captivityWorld();
  // The towers shoot at the attacker only, and the limit of rounds is the defender's victory.
  const forDefender = ending === "a tower" || ending === "the limit of rounds";
  const human: Side = forDefender && winner === "player" ? 1 : 0;
  const [mine, others] = [
    placeHero(state, { defId: "orderMarshalHolt", owner: 0, x: 10, y: 10, army: [{ creature: "templar", count: 60 }] }),
    placeHero(state, { defId: "forestSeerWren", owner: 1, x: 11, y: 10, army: [{ creature: "swordsman", count: 60 }] }),
  ];
  for (const hero of [mine, others]) {
    Object.assign(hero, { skills: [], mana: 200, spells: ["magicArrow", "armageddon"], primary: { attack: 0, defense: 0, power: 2, knowledge: 20 } });
    hero.artifacts.equipped = { spellbook: "spellbook" };
  }
  const heroes = human === 0 ? [mine, others] : [others, mine];
  state.currentPlayer = heroes[0].owner;
  const b = createBattle(state, { attacker: { heroId: heroes[0].id }, defender: { kind: "hero", heroId: heroes[1].id } });
  const own = ([0, 1] as const).map((side) => b.units.find((u) => u.side === side)!);
  const sideOf = (who: Who): Side => (who === "player" ? human : ((1 - human) as Side));
  const [won, lost] = [sideOf(winner), sideOf(winner === "player" ? "computer" : "player")];
  // Side 0 on the left, side 1 beside it on the right.
  const at = (side: Side) => ({ x: side === 0 ? 6 : 7, y: 5 });
  const aside = (side: Side) => ({ x: side === 0 ? 1 : 13, y: 1 });
  const change = (u: BattleUnit, more: Partial<BattleUnit>) => Object.assign(u, { hp: CREATURES[u.creature].hp, effects: [] }, more);
  /** The stack a summons brings, or a copy of the side's own stack. */
  const guest = (side: Side, count: number, more: Partial<BattleUnit> = {}, creature = "airSpirit"): BattleUnit => ({
    ...structuredClone(own[side]), id: 50 + side, creature, count, initialCount: count, size: CREATURES[creature].size, hp: CREATURES[creature].hp, shots: 0, ...at(side), slot: -1, ownerHeroId: null, summoned: true, effects: [], ...more,
  });
  const giver = by === winner ? won : lost;
  /** The strong stack of the winner stands ready; the loser's own has fallen before. */
  const strong = change(own[won], { ...at(won), count: 60, initialCount: 60 });
  const gone = change(own[lost], { x: aside(lost).x, y: 8, count: 0, hp: 0 });
  const defend: BattleAction = { type: "defend" };
  const blow = (targetId: number): BattleAction => ({ type: "attack", targetId, from: at(giver) });
  let units: BattleUnit[] = [];
  let acting: BattleUnit = strong;
  let queue: BattleUnit[] = [];
  let action: BattleAction = defend as BattleAction;
  let dropped = 50 + lost;
  const set: Partial<BattleState> = {};
  let banner: BattleState["sides"][number]["banner"] = null;
  switch (ending) {
    case "a summoned stack strikes":
    case "the banner falls": {
      // The loser's own last creature against the winner's summoned stack, which strikes or answers.
      change(strong, aside(won));
      change(gone, { ...at(lost), count: 1, initialCount: 1, hp: 1 });
      const spirit = guest(won, 80);
      if (ending === "the banner falls") banner = { unitId: gone.id, passable: false, fallen: false };
      dropped = spirit.id;
      units = [strong, gone, spirit];
      [acting, queue] = giver === won ? [spirit, [gone, strong]] : [gone, [spirit, strong]];
      action = blow(giver === won ? gone.id : spirit.id);
      break;
    }
    case "a summoned stack falls":
    case "a copy falls": {
      const last = ending === "a copy falls" ? guest(lost, 9, { cloneOf: gone.id }, gone.creature) : guest(lost, 1, { hp: 1 });
      units = [strong, gone, last];
      [acting, queue] = giver === won ? [strong, [last]] : [last, [strong]];
      action = blow(giver === won ? last.id : strong.id);
      break;
    }
    case "a copy falls and strikes on": {
      // Damage given back kills the copy; its blow still reaches the two beside its target.
      const lion = guest(lost, 9, { cloneOf: gone.id }, "sunLion");
      change(strong, { creature: "bristleback", size: CREATURES.bristleback.size, count: 90, initialCount: 90 });
      change(strong, {});
      const beside = [4, 6].map((y, i): BattleUnit => ({ ...structuredClone(strong), id: 60 + i, creature: "sentinel", size: CREATURES.sentinel.size, hp: CREATURES.sentinel.hp, x: 7, y, slot: -1 }));
      units = [strong, gone, lion, ...beside];
      [acting, queue] = [lion, [strong, ...beside]];
      action = blow(strong.id);
      break;
    }
    case "a spell": {
      const last = guest(lost, 1, { hp: 1 });
      units = [strong, gone, last];
      [acting, queue] = giver === won ? [strong, [last]] : [last, [strong]];
      // The loser's own spell strikes everybody.
      action = giver === won ? { type: "cast", spell: "magicArrow", target: at(lost) } : { type: "cast", spell: "armageddon", target: null };
      break;
    }
    case "burning ground": {
      const last = guest(lost, 1);
      units = [strong, gone, last];
      set.spellObstacles = [{ hex: at(lost).y * b.width + at(lost).x, obstacle: "breathFire", side: won, roundsLeft: 2, element: "fire", unitId: strong.id, damage: 900, revealed: true }];
      // Its own turn ends on the fire, or it loses the turn that follows the winner's.
      if (giver === won) last.effects = [spellBonus("control", 0, "blind", { subtype: "blind" })];
      [acting, queue] = giver === won ? [strong, [last]] : [last, [strong]];
      break;
    }
    case "a tower": {
      const last = guest(lost, 1, { hp: 1 }, "earthSpirit");
      units = [strong, gone, last];
      set.siege = { ...buildSiege(SIEGE_LAYOUTS.standard, 2), ...(giver === won && { volleyRound: 1 }) };
      change(strong, { x: 12, y: 5 });
      [acting, queue] = giver === won ? [strong, []] : [last, [strong]];
      break;
    }
    case "damage given back": {
      const shield = spellBonus("meleeDamageReflectPercent", 400, "fireShield");
      const last = guest(lost, 2, { effects: [spellBonus("attack", 60, "bloodlust")] });
      // The winner's blow must not kill it: its answer does.
      change(strong, { count: 1, initialCount: 1, hp: 90, effects: [shield, spellBonus("attack", -14, "weakness")] });
      if (giver === lost) last.count = 1;
      units = [strong, gone, last];
      [acting, queue] = giver === won ? [strong, [last]] : [last, [strong]];
      action = blow(giver === won ? last.id : strong.id);
      break;
    }
    case "the limit of rounds": {
      const [one, two] = [guest(won, 5), guest(lost, 5)];
      change(strong, aside(won));
      change(gone, { ...aside(lost), count: 9, initialCount: 60 });
      dropped = giver === won ? one.id : two.id;
      units = [strong, gone, one, two];
      acting = giver === won ? one : two;
      set.round = MAX_BATTLE_ROUNDS;
      break;
    }
  }
  b.units = units;
  b.sides.forEach((side) => Object.assign(side, { banner: null, tacticsColumns: 0, castThisRound: false }));
  b.sides[lost].banner = banner;
  Object.assign(b, { terrain: "grass", obstacles: [], relief: [], spellObstacles: [], siege: null, round: 1, winner: null, phase: "fight", activeId: acting.id, queue: queue.map((u) => u.id), waitQueue: [], ...set });
  state.battle = b;
  return { state, action, dropped };
}

/** Every line the log has to say of the events, in their order, with the stacks named as `creatureOf` knows them. An event with no words here is an error. */
export function linesOf(events: readonly BattleEvent[], creatureOf: (id: number) => string, heroOf: (side: Side) => string): string[] {
  const name = (id: number) => creatureName(creatureOf(id));
  const { log } = t.battle;
  const spell = (id: string) => (t.spells as Record<string, { name: string }>)[id].name;
  return events.flatMap((e): string[] => {
    switch (e.type) {
      case "strike":
        return [t.battle.strike(name(e.attackerId), e.retaliation ? "retaliate" : e.ranged ? "shoot" : "attack", name(e.targetId), e.damage, e.killed, 0)];
      case "unitDied":
        return [t.battle.died(name(e.unitId))];
      case "unitDefended":
        return [t.battle.defends(name(e.unitId))];
      case "burned":
        return [log.burned(name(e.unitId), e.damage, e.killed)];
      case "towerShot":
        return [log.towerShot(name(e.targetId), e.damage, e.killed)];
      case "abilityTriggered":
        return [log.abilityTriggered(name(e.unitId), t.abilities[e.ability].name, e.targetId === undefined ? null : name(e.targetId))];
      case "spellCast":
        return [log.heroCast(heroOf(e.side), spell(e.spell), e.affected.length)];
      case "bannerFallen":
        return [log.bannerFallen(heroOf(e.side), name(e.unitId), BANNER_FALL_MORALE.own, BANNER_FALL_MORALE.enemy)];
      case "effectExpired":
        return [log.effectExpired(name(e.unitId), spell(e.spell))];
      case "roundStarted":
        return [t.battle.round(e.round)];
      case "luckTriggered":
        return [(e.good ? log.luckGood : log.luckBad)(name(e.unitId))];
      case "moraleTriggered":
        return [(e.good ? log.moraleGood : log.moraleBad)(name(e.unitId))];
      case "unitMoved":
      case "turnStarted":
      case "battleEnded":
        return [];
      default:
        throw new Error(`no words for ${e.type}`);
    }
  });
}

/** What the field has shown: the movements of each stack, and the numbers and words that rose. */
export interface Shown {
  moves: Map<number, Set<string>>;
  texts: Set<string>;
}
/** Every event of the action was seen on the field: the movement of who strikes and falls, the number of every blow. */
export function unseen(events: BattleEvent[], { moves, texts }: Shown): string[] {
  const down = new Set<number>();
  const out: string[] = [];
  const has = (id: number, move: string) => moves.get(id)?.has(move) || out.push(`${id} shows no ${move}`);
  const rose = (n: string) => [...texts].some((x) => x.startsWith(n)) || out.push(`no number ${n}`);
  for (const e of events) {
    if (e.type === "strike") {
      if (!down.has(e.attackerId)) has(e.attackerId, "attack");
      rose(`−${e.damage}`);
    }
    if (e.type === "unitDied") (has(e.unitId, "death"), down.add(e.unitId));
    // The ground under it burns with the end of that very turn: its death takes the place of the defence.
    if (e.type === "unitDefended" && !events.some((x) => x.type === "burned" && x.unitId === e.unitId)) has(e.unitId, "defend");
    if (e.type === "burned" || e.type === "towerShot") rose(`−${e.damage}`);
  }
  return out;
}

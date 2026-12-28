// What the screen of the regions shows and offers. Every fact and every refusal is the core's answer (regionView,
// landsRefusal, regionMoveRefusal, attackRefusal); only the words are chosen here.
import {
  AI_ATTACK_RATIO,
  HERO_DEF_NAMES,
  RESOURCE_IDS,
  armyStrength,
  attackRefusal,
  landsRefusal,
  regionMoveRefusal,
  regionOfHero,
  regionView,
  type ArmySlot,
  type FactionId,
  type GameState,
  type Hero,
  type PlayerColor,
  type Point,
  type RegionView,
  type TerrainId,
} from "../../game";
import { creatureName, t } from "../../i18n";
import { phaseReason } from "./shell";

export type OwnerKind = "own" | "foe" | "neutral" | "unknown";

export interface RegionShape {
  id: number;
  name: string;
  /** In cell units, x 0 to 4, y 0 to 3. */
  outline: Point[];
  center: Point;
  /** The borders of this region that no road crosses, each drawn once over the two regions that share it. */
  closed: Point[][];
  owner: OwnerKind;
  color: PlayerColor | null;
  terrain: TerrainId | null;
  faction: FactionId | null;
  fortification: number;
  /** The heroes seen there, the one at the gates first. */
  heroes: { defId: string; own: boolean }[];
  /** The region in words, for a screen reader. */
  label: string;
}

export interface RegionMapModel {
  regions: RegionShape[];
  phase: "gathering" | "campaign";
  turn: number;
  buttons: { campaign: boolean; endTurn: boolean };
}

export type Strength = "weaker" | "equal" | "stronger";

export interface CardHero {
  heroId: number;
  defId: string;
  name: string;
  /** Name, level and place in one line. */
  line: string;
  army: string;
  own: boolean;
}

export interface Mover {
  heroId: number;
  defId: string;
  name: string;
  /** Why the hero may not go there now, or null. */
  refusal: string | null;
}

export interface Attacker extends Mover {
  /** The defenders against this hero. */
  strength: Strength;
  strengthText: string;
}

export interface RegionCard {
  regionId: number;
  name: string;
  known: boolean;
  owner: OwnerKind;
  color: PlayerColor | null;
  ownerText: string;
  /** Terrain, faction, fortification, income. */
  facts: string[];
  garrison: ArmySlot[];
  heroes: CardHero[];
  captives: string | null;
  openTown: boolean;
  /** The two own heroes here who can hand over stacks and artifacts, and why they cannot now; null without two. */
  exchange: { pair: [number, number]; refusal: string | null } | null;
  movers: Mover[];
  attackers: Attacker[];
  /** Said in place of the facts or the actions that are missing. */
  note: string | null;
}

const ownerKind = (owner: number | null, playerId: number): OwnerKind => (owner === null ? "neutral" : owner === playerId ? "own" : "foe");
const colorOf = (state: GameState, owner: number | null): PlayerColor | null => state.players.find((p) => p.id === owner)?.color ?? null;
const heroName = (defId: string) => HERO_DEF_NAMES[defId] ?? defId;
const views = (state: GameState, playerId: number): RegionView[] => (state.lands?.regions ?? []).map((r) => regionView(state, playerId, r.townId));
const armyText = (army: { creature: string; count: number }[]) => army.map((s) => `${creatureName(s.creature)}: ${s.count}`).join(", ") || t.lands.noArmy;

/** Whether the human's turn takes orders: it is `playerId`'s, the game goes on and no battle stands. */
const commanding = (state: GameState, playerId: number) => state.session.phase === "playing" && state.currentPlayer === playerId && !state.battle;

/** The points two outlines share, in the order of the first: the side between two cells. */
function sharedSide(a: Point[], b: Point[]): Point[] {
  const inB = (p: Point) => b.some((q) => q.x === p.x && q.y === p.y);
  const from = a.findIndex((p) => !inB(p));
  return [...a.slice(from), ...a.slice(0, from)].filter(inB);
}

/** The borders between cells side by side that are closed, each named once, by the region of the smaller id. */
function closedBorders(state: GameState, id: number): Point[][] {
  const regions = state.lands!.regions;
  const me = regions.find((r) => r.townId === id)!;
  return regions
    .filter((r) => r.townId > id && !me.neighbours.includes(r.townId) && Math.abs(r.cell.column - me.cell.column) + Math.abs(r.cell.row - me.cell.row) === 1)
    .map((r) => sharedSide(me.outline, r.outline));
}

export function regionMapModel(state: GameState, playerId: number): RegionMapModel {
  const lands = state.lands!;
  const mine = commanding(state, playerId);
  return {
    phase: lands.phase,
    turn: lands.turn,
    buttons: {
      campaign: mine && landsRefusal(state, "beginCampaign") === null,
      endTurn: mine && landsRefusal(state, "endTurn") === null,
    },
    regions: views(state, playerId).map((view): RegionShape => {
      const { known, outline } = view;
      const owner = known ? ownerKind(known.owner, playerId) : "unknown";
      const middle = (pick: (p: Point) => number) => (Math.min(...outline.map(pick)) + Math.max(...outline.map(pick))) / 2;
      return {
        id: view.regionId,
        name: view.name,
        outline,
        center: { x: middle((p) => p.x), y: middle((p) => p.y) },
        closed: closedBorders(state, view.regionId),
        owner,
        color: known ? colorOf(state, known.owner) : null,
        terrain: known?.terrain ?? null,
        faction: known?.faction ?? null,
        fortification: known?.fortification ?? 0,
        heroes: (known?.heroes ?? []).map((h) => ({ defId: h.defId, own: state.heroes.some((x) => x.id === h.heroId && x.owner === playerId) })),
        label: t.lands.region(view.name, t.lands.owners[owner]),
      };
    }),
  };
}

/** The defenders' armies as they are shown, without walls and without their heroes' skills, against the hero's own strength. */
function strengthAgainst(state: GameState, known: NonNullable<RegionView["known"]>, hero: Hero): Strength {
  const bare = (army: ArmySlot[]) => armyStrength(state, army.map(({ creature, count, exp, path }) => ({ creature, count, exp, path })), null);
  const defence = bare(known.garrison) + known.heroes.reduce((sum, h) => sum + bare(h.army), 0);
  const own = armyStrength(state, hero.army, hero.id);
  if (own >= AI_ATTACK_RATIO * defence) return "weaker";
  return defence >= AI_ATTACK_RATIO * own ? "stronger" : "equal";
}

function moveRefusalText(state: GameState, heroId: number, regionId: number): string | null {
  if (landsRefusal(state, "moveHeroToRegion") !== null) return t.lands.reasons.moveInGathering;
  const refusal = regionMoveRefusal(state, heroId, regionId);
  return refusal === null ? null : t.town.rejection[refusal];
}

function attackRefusalText(state: GameState, hero: Hero, regionId: number): string | null {
  if (landsRefusal(state, "attackRegion") !== null) return t.lands.reasons.attackInCampaign;
  // The core accepts an attack of a hero without a stack, which can only lose: it is not offered.
  if (!hero.army.some((s) => s.count > 0)) return t.lands.reasons.unarmed;
  const refusal = attackRefusal(state, hero.id, regionId);
  return refusal === null ? null : t.town.rejection[refusal];
}

export function regionCardModel(state: GameState, playerId: number, regionId: number): RegionCard {
  const view = regionView(state, playerId, regionId);
  const { known } = view;
  const owner = known ? ownerKind(known.owner, playerId) : "unknown";
  const card: RegionCard = {
    regionId,
    name: view.name,
    known: known !== null,
    owner,
    color: known ? colorOf(state, known.owner) : null,
    ownerText: t.lands.owners[owner],
    facts: [],
    garrison: [],
    heroes: [],
    captives: null,
    openTown: false,
    exchange: null,
    movers: [],
    attackers: [],
    note: known ? null : t.lands.unknown,
  };
  if (!known) return card;
  const parts = RESOURCE_IDS.filter((r) => known.income[r] > 0).map((r) => t.events.incomePart(known.income[r], r));
  card.facts = [t.terrain[known.terrain], t.factions[known.faction] ?? known.faction, t.lands.fortification[known.fortification], parts.length ? t.lands.income(parts.join(", ")) : t.lands.noIncome];
  card.garrison = known.garrison;
  card.heroes = known.heroes.map((h) => ({
    heroId: h.heroId,
    defId: h.defId,
    name: heroName(h.defId),
    line: t.lands.heroLine(heroName(h.defId), h.level, t.lands.places[h.place]),
    army: armyText(h.army),
    own: state.heroes.some((x) => x.id === h.heroId && x.owner === playerId),
  }));
  card.captives = known.captives.length ? t.lands.captives(known.captives.map((c) => heroName(c.defId)).join(", ")) : null;
  const heroes = commanding(state, playerId) ? state.heroes.filter((h) => h.owner === playerId) : [];
  const who = (hero: Hero) => ({ heroId: hero.id, defId: hero.defId, name: hero.name });
  if (owner === "own") {
    card.openTown = true;
    const [first, second] = card.heroes;
    if (second && commanding(state, playerId)) card.exchange = { pair: [first.heroId, second.heroId], refusal: phaseReason(state, "transferArtifact") };
    card.movers = heroes.filter((h) => regionOfHero(state, h.id)?.id !== regionId).map((h) => ({ ...who(h), refusal: moveRefusalText(state, h.id, regionId) }));
    return card;
  }
  const beside = heroes.filter((h) => view.neighbours.includes(regionOfHero(state, h.id)?.id ?? -1) && !state.lands!.attacked.includes(h.id));
  card.attackers = beside.map((h) => {
    const strength = strengthAgainst(state, known, h);
    return { ...who(h), strength, strengthText: t.lands.strength[strength], refusal: attackRefusalText(state, h, regionId) };
  });
  if (!card.attackers.length) card.note = t.lands.nobodyNear;
  return card;
}

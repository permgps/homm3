// Player-facing names and descriptions of what is on the map (hover status,
// right-click info). Reads the world, never changes it. Everything is told
// from the human player's side (viewerId): another player's armies only
// through the core's visibility queries (visibleArmy, visibleObjects).
import type { LineOf } from "./lineTree";
import {
  CREATURES,
  HERO_CLASSES,
  HERO_DEF_NAMES,
  HEROES,
  RESOURCE_IDS,
  STAGES,
  TOWN_BUILDINGS,
  WAR_MACHINES,
  findPath,
  getHero,
  hasVisited,
  isVisitableType,
  mapObjectDef,
  getObject,
  guardStrength,
  heroBonuses,
  isExplored,
  mineGuard,
  movementModes,
  packExperience,
  planTurns,
  stackAbilities,
  threatLevel,
  stepsOfSpeed,
  tileAt,
  tileIndex,
  total,
  visibleArmy,
  type ArmySlot,
  type ArmyView,
  type BuildingEffect,
  type GameState,
  type MapObject,
  type PrimarySkills,
  type VisitableObject,
  type Point,
  type Resources,
  type WarMachineId,
  type World,
} from "../game";
import { buildingDescription, buildingLine, buildingName, creatureName, stackSizeWord, t } from "../i18n";
import { levelLines, stackMark, withMark } from "./stackLevels";
import { isTree } from "../render/sprites";

/**
 * The player whose eyes the interface shows: the human player, also while a computer player moves; the
 * current player when no human plays.
 */
export function viewerId(state: GameState): number {
  return state.players.find((p) => p.isHuman)?.id ?? state.currentPlayer;
}

export function objectAt(world: World, i: number): MapObject | undefined {
  const id = world.occ.objectAt[i];
  return id === -1 ? undefined : getObject(world.state, id);
}

/**
 * The key of a map object's icon on its info card (src/render/sprites.ts
 * ICONS.objects): a visitable object's type, `dwelling` or `chest`; null for
 * the other kinds.
 */
export function objectIconKey(obj: MapObject | undefined): string | null {
  if (obj?.kind === "visitable") return obj.type;
  if (obj?.kind === "dwelling") return "dwelling";
  if (obj?.kind === "chest") return "chest";
  return null;
}

/** True for the blocked (non-entrance) tiles of a town: clicking them opens the town. */
export function isTownBody(obj: MapObject | undefined, tile: Point): boolean {
  return obj?.kind === "town" && !(obj.x === tile.x && obj.y === tile.y);
}

export function objectName(world: World, obj: MapObject): string {
  switch (obj.kind) {
    case "town":
      return obj.name;
    case "mine":
      return t.mines[obj.resource];
    case "pile":
      return t.resources[obj.resource];
    case "chest":
      return t.objects.chest;
    case "campfire":
      return t.objects.campfire;
    case "monster":
      return creatureName(obj.creature);
    case "obstacle":
      return t.relief[obj.sprites[0]] ?? (obj.sprites.some(isTree) ? t.objects.forest : t.objects.rocks);
    case "decor":
      return t.terrain[tileAt(world.state.map, obj.x, obj.y).terrain];
    case "visitable":
      return visitableName(obj.type);
    case "dwelling":
      return t.objects.dwelling(creatureName(obj.creature));
    case "artifact":
      return t.artifacts[obj.artifact as keyof typeof t.artifacts]?.name ?? obj.artifact;
  }
}

/** The Russian name of a visitable object type (the id itself for a type without text, e.g. a test-only one). */
export function visitableName(type: string): string {
  return isVisitableType(type) ? t.mapObjects[type].name : type;
}

/**
 * The long-press card lines of a visitable object: what a visit gives and, for
 * a hero of the current player, «посещено» / «не посещено» as the core's
 * hasVisited answers it.
 */
export function visitableLines(world: World, obj: VisitableObject, heroId: number | null | undefined): string[] {
  const lines = isVisitableType(obj.type) ? [t.mapObjects[obj.type].effect] : [];
  const hero = heroId == null ? undefined : world.state.heroes.find((h) => h.id === heroId && h.owner === viewerId(world.state));
  if (hero) lines.push(t.visit.markLine(hero.name, hasVisited(world.state, obj.id, hero.id) ? t.visit.visited : t.visit.notVisited));
  return lines;
}

/** What the visit-choice dialog shows for a pending visit: a title, a sentence and one label per option. */
export interface VisitChoiceText {
  title: string;
  text: string;
  options: string[];
}

/**
 * The labels of the choice a hero's pending visit waits for, read from the
 * object's data (MAP_OBJECTS effects); null when the hero has none or it is
 * not at a visitable object (a chest has its own dialog).
 */
export function visitChoiceText(world: World, heroId: number): VisitChoiceText | null {
  const hero = world.state.heroes.find((h) => h.id === heroId);
  const pending = hero?.pendingVisit ?? null;
  const obj = pending ? getObject(world.state, pending.objectId) : undefined;
  if (!hero || !pending || obj?.kind !== "visitable") return null;
  const def = mapObjectDef(obj.type);
  const options: string[] = [];
  for (const effect of def?.effects ?? []) {
    if (effect.kind === "primaryChoice") options.push(...effect.options.map((k) => t.visit.primaryOption(t.primary[k], effect.amount)));
    if (effect.kind === "levelUp") {
      const fee = effect.fee[(obj.level ?? 1) - 1] ?? {};
      const parts = RESOURCE_IDS.filter((r) => (fee[r] ?? 0) > 0).map((r) => t.visit.feePart(fee[r] ?? 0, r));
      options.push(parts.length > 0 ? t.visit.levelUpFee(parts.join(", ")) : t.visit.levelUpFree);
    }
    if (effect.kind === "learnSkill" && obj.skill) options.push(t.visit.learnSkill(t.skills[obj.skill as keyof typeof t.skills]?.name ?? obj.skill));
  }
  while (options.length < pending.options) options.push(String(options.length + 1));
  return { title: visitableName(obj.type), text: isVisitableType(obj.type) ? `${t.mapObjects[obj.type].effect}\n\n${t.visit.choiceText}` : t.visit.choiceText, options: options.slice(0, pending.options) };
}

export function ownerName(world: World, owner: number | null): string {
  return owner === null ? t.map.neutralOwner : t.playerColors[world.state.players[owner].color];
}

/** Where a tile lies, in words: its direction from the nearest town the player has explored. Null for an unexplored tile. */
export function placeText(state: GameState, playerId: number, at: Point): string | null {
  const player = state.players[playerId];
  if (!isExplored(state.map, player, at.x, at.y)) return null;
  const far = (o: Point) => Math.hypot(o.x - at.x, o.y - at.y);
  const [town] = state.objects.filter((o) => o.kind === "town" && isExplored(state.map, player, o.x, o.y)).sort((a, b) => far(a) - far(b) || a.id - b.id);
  if (town?.kind !== "town" || far(town) === 0) return t.places.onMap;
  // Eighths of a turn, clockwise from the north; y grows to the south.
  const direction = (Math.round(Math.atan2(at.x - town.x, town.y - at.y) / (Math.PI / 4)) + 8) % 8;
  return t.places.fromTown(direction, town.name);
}

/**
 * Status line for a tile; with `routeFrom`, also how many days the selected
 * hero needs to get there; with `threatFor` (the info card only), a line with
 * the threat a wandering stack poses to that hero of the current player.
 */
export function describeTile(world: World, x: number, y: number, routeFrom?: number | null, threatFor?: number | null): string {
  const { state, occ } = world;
  const viewer = viewerId(state);
  const player = state.players[viewer];
  if (!isExplored(state.map, player, x, y)) return t.map.unexplored;
  const i = tileIndex(state.map, x, y);
  const tile = tileAt(state.map, x, y);
  const parts: string[] = [];
  const heroId = occ.heroAt[i];
  const obj = objectAt(world, i);
  if (heroId !== -1) {
    const h = getHero(state, heroId);
    parts.push(t.map.heroLevelShort(h.name, h.level));
  } else if (obj) {
    let name = objectName(world, obj);
    if (obj.kind === "mine" || obj.kind === "town" || obj.kind === "dwelling") name += ` (${ownerName(world, obj.owner)})`;
    if (obj.kind === "monster") {
      const view = visibleArmy(state, viewer, { kind: "monster", monsterId: obj.id })[0];
      if (view) name += ` — ${armyCountText(view)}`;
    }
    parts.push(name);
    // A guard that still stands, by its size word like a wandering stack's.
    if ((obj.kind === "dwelling" || obj.kind === "artifact") && guardStrength(obj) > 0) parts.push(t.objects.guarded(stackSizeWord(guardStrength(obj))));
  } else {
    parts.push(t.terrain[tile.terrain] + (tile.road ? `, ${t.map.road}` : ""));
  }
  if (occ.guard[i] !== -1 && heroId === -1) parts.push(t.map.guarded);

  const hero = routeFrom == null ? undefined : state.heroes.find((h) => h.id === routeFrom);
  if (hero && heroId === -1 && !isTownBody(obj, { x, y })) {
    const pathfinding = total(heroBonuses(state, hero.id), "terrainPenaltyReduction");
    const modes = movementModes(state, hero.id);
    const path = findPath(state.map, occ, hero, { x, y }, pathfinding, [], modes);
    if (path) {
      const plan = planTurns(state.map, hero, path, pathfinding, [], modes, occ);
      const days = plan[plan.length - 1].turn;
      parts.push(days === 0 ? t.map.reachToday : t.map.daysOnRoute(days + 1));
    }
  }
  const text = parts.join(" · ");
  const leader = threatFor == null ? undefined : state.heroes.find((h) => h.id === threatFor && h.owner === viewer);
  if (leader && heroId === -1 && obj?.kind === "monster") {
    const teaches = packExperience(state, leader.id, obj.id) ? t.info.packTeaches : t.info.packTeachesNothing;
    return `${text}\n${t.info.threat[threatLevel(state, leader.id, obj.id)]}\n${teaches}`;
  }
  // The info card of a mine that is not the viewer's: whether it takes a battle.
  if (threatFor !== undefined && heroId === -1 && obj?.kind === "mine" && obj.owner !== viewer) {
    const guard = mineGuard(state, obj);
    if (guard && isExplored(state.map, state.players[viewer], guard.x, guard.y)) return `${text}\n${t.info.mineGuarded}`;
  }
  // The info card of a visitable object: what it gives and whether the selected hero used it.
  if (threatFor !== undefined && heroId === -1 && obj?.kind === "visitable") return [text, ...visitableLines(world, obj, threatFor)].join("\n");
  // The info card of a town: the captives held there with their levels, for every player alike (docs/mechanics/captivity.md).
  if (threatFor !== undefined && heroId === -1 && obj?.kind === "town") return [text, ...captiveLines(state, obj.id)].join("\n");
  // The info card of a dwelling: this week's stock.
  if (threatFor !== undefined && heroId === -1 && obj?.kind === "dwelling") return `${text}\n${t.objects.dwellingStock(obj.available)}`;
  return text;
}

/** The card line with the heroes held in the town, the highest level first; none when it holds nobody. */
export function captiveLines(state: GameState, townId: number): string[] {
  const held = state.captives.filter((c) => c.townId === townId).sort((a, b) => b.hero.level - a.hero.level || a.hero.id - b.hero.id);
  return held.length === 0 ? [] : [t.captivity.townLine(held.map((c) => t.captivity.townHero(c.hero.name, c.hero.level)))];
}

/** A stack's size as the viewer sees it (an ArmyView entry): the number when exact, else the size word. */
export function armyCountText(view: ArmyView[number]): string {
  return view.exact ? String(view.count) : stackSizeWord(view.count).toLowerCase();
}

/**
 * The info card of a hero on the map for `viewerPlayerId`: level, experience,
 * movement and its army as that player sees it (visibleArmy: a disguised enemy
 * army shows what the disguise shows).
 */
export function heroInfoText(world: World, viewerPlayerId: number, heroId: number): string {
  const hero = getHero(world.state, heroId);
  const army = visibleArmy(world.state, viewerPlayerId, { kind: "hero", heroId })
    .map((v) => withMark(t.info.armySlotText(creatureName(v.creature), armyCountText(v)), stackMark(v)))
    .join("\n");
  return t.info.hero(hero.level, hero.exp, hero.mp, hero.maxMp, army);
}

// ---------------------------------------------------------------------------
// Long-press cards of the town screens: plain text from ru.ts, no markup.

/** What a card says: a title, a sentence, label/value rows and lines. */
export interface CardText {
  title: string;
  text?: string;
  rows?: { label: string; value: string }[];
  /** The rows are the short numbers of a creature. */
  numbers?: boolean;
  /** What the rows do not say by themselves. */
  note?: string;
  /** The abilities of a creature by name, those of every stage a stack went through among them. */
  traits?: string[];
  lines?: string[];
  /** The creature the card is about: it gets the button of the tree of its line. */
  line?: LineOf;
}

/** A cost as "Золото 2500, Руда 5" (resources it does not need are left out); "" for a free one. */
export function costText(cost: Partial<Resources>): string {
  return RESOURCE_IDS.filter((r) => (cost[r] ?? 0) > 0)
    .map((r) => `${t.resources[r]} ${cost[r]}`)
    .join(", ");
}

/** What one building effect does, in words. */
export function effectLine(effect: BuildingEffect, turnOf: number | null = null): string {
  const e = t.town.effect;
  switch (effect.kind) {
    case "income":
      return turnOf === null ? e.income(effect.gold) : t.lands.taxPerTurn(effect.gold * turnOf);
    case "growthPercent":
      return e.growthPercent(effect.percent);
    case "growthFlat":
      return e.growthFlat(effect.tier, effect.amount);
    case "resourcePerDay":
      return turnOf === null ? e.resourcePerDay(t.resources[effect.resource], effect.amount) : t.lands.resourcePerTurn(t.resources[effect.resource], effect.amount * turnOf);
    case "marketplace":
      return e.marketplace;
    case "tavern":
      return e.tavern;
    case "guildLevel":
      return e.guildLevel(effect.level);
    case "blacksmith":
      return e.blacksmith;
    case "dwelling":
      return e.dwelling(effect.tier);
    case "advancement":
      return e.advancement(STAGES[effect.stage].level, STAGES[effect.stage].levelLimit);
    case "defenderBonus":
      return e.defenderBonus;
    case "visitBonus":
      return e.visitBonus;
    case "walls":
      return e.walls(effect.level);
    case "heroBonus":
      return e.heroBonus;
  }
}

/**
 * What a building gives as lines ("Налог: 500 золота в день"): its effects, then the level of a fortification;
 * one line saying there is nothing special otherwise. The only source of these lines for every card. `turnOf`: the days
 * of a turn of the regions mode, whose income is told for the turn.
 */
export function effectLines(faction: string, building: string, turnOf: number | null = null): string[] {
  const def = TOWN_BUILDINGS[faction]?.[building];
  const lines = (def?.effects ?? []).map((effect) => effectLine(effect, turnOf));
  if (def?.kind === "fort" && def.level !== undefined) lines.push(t.town.grid.fortLevel(def.level));
  return lines.length === 0 ? [t.town.grid.noEffects] : lines;
}

/** Card of a building: name, description and what it does. */
export function buildingCard(faction: string, building: string): CardText {
  const line = buildingLine(faction, building);
  return { title: buildingName(faction, building), text: buildingDescription(faction, building), lines: [...(line ? [line] : []), ...effectLines(faction, building)] };
}

/** The abilities of a creature that went the way `path`, by the names the battle card gives them: its own and the trait of every stage. */
export function traitNames(creature: string, path?: readonly string[]): string[] {
  const words = t.abilities as Record<string, { name: string } | undefined>;
  return stackAbilities(creature, path).map((a) => words[a.id]?.name ?? a.id);
}

/**
 * Card of a creature: name, its line where it is one of several variants of an upgrade, its numbers and abilities; with
 * a `stack` the card of that stack, which tells its level too. `path`: the way of a creature shown without a stack.
 */
export function creatureCard(id: string, stack?: ArmySlot, path: readonly string[] | undefined = stack?.path): CardText {
  const def = CREATURES[id];
  const b = t.ui.battle;
  return {
    title: creatureName(id),
    text: stack ? t.town.rows.stackLabel(creatureName(id), stack.count) : t.creatureNotes[id],
    numbers: true,
    rows: def
      ? [
          { label: b.attack, value: String(def.attack) },
          { label: b.defense, value: String(def.defense) },
          { label: b.damage, value: `${def.minDamage}–${def.maxDamage}` },
          { label: b.health, value: String(def.hp) },
          { label: b.speed, value: String(def.speed) },
          { label: b.steps, value: String(stepsOfSpeed(def.speed)) },
          ...(def.shots > 0 ? [{ label: b.shots, value: String(def.shots) }] : []),
        ]
      : undefined,
    note: def ? b.speedNote : undefined,
    traits: traitNames(id, path),
    lines: stack && levelLines(stack),
    line: { creature: id, path },
  };
}

/** Card of a hero offered in a tavern: name, class, faction and skills. */
/** `real`: the hero as it would be hired (a returned one keeps its level, characteristics and skills). */
export function tavernHeroCard(defId: string, real?: { level: number; primary: PrimarySkills; skills: { id: string; level: number }[] }): CardText {
  const def = HEROES[defId];
  if (!def) return { title: defId };
  const cls = HERO_CLASSES[def.classId];
  const primary = real?.primary ?? cls?.startPrimary;
  const skills = real?.skills ?? def.startingSkills;
  const p = t.primary;
  return {
    title: HERO_DEF_NAMES[defId] ?? defId,
    text: t.heroes.bio[defId],
    rows: [
      { label: t.town.tavern.info, value: `${t.heroClasses[def.classId] ?? def.classId}, ${t.factions[def.faction] ?? def.faction}` },
      ...(real ? [{ label: t.town.tavern.levelLabel, value: String(real.level) }] : []),
      ...(primary
        ? [
            { label: p.attack, value: String(primary.attack) },
            { label: p.defense, value: String(primary.defense) },
            { label: p.power, value: String(primary.power) },
            { label: p.knowledge, value: String(primary.knowledge) },
          ]
        : []),
    ],
    lines: skills.map((s) => `${t.skills[s.id as keyof typeof t.skills]?.name ?? s.id}: ${t.hero.levelUp.levelWords[s.level - 1]}`),
  };
}

/** Card of a war machine: name, what it does, price and the skill that controls it. */
export function warMachineCard(machine: string): CardText {
  const text = t.warMachines[machine as WarMachineId];
  const def = WAR_MACHINES[machine as WarMachineId];
  const skill = def?.controlledBy ? t.skills[def.controlledBy]?.name : undefined;
  return {
    title: text?.name ?? machine,
    text: text?.description,
    lines: [
      ...(def && def.price > 0 ? [t.town.smith.price(def.price)] : []),
      skill ? t.town.smith.control(skill) : t.town.smith.noControl,
    ],
  };
}

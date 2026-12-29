// Magic screens of the shell: the spell book, battle targeting, map targeting
// and the town list of the town jump. The spells, the mana, the book and the
// casts live in the game state; this controller only holds what the player is
// choosing (UI state, never saved) and sends every change as a core command —
// a battle action through the battle session, the rest through dispatch.
import { create } from "zustand";
import {
  abilityParam,
  adventureSpellCheck,
  affectedUnits,
  castRefusal,
  landsRefusal,
  casterSchoolLevel,
  hasSpellBook,
  hexGeometry,
  isImmune,
  killsFor,
  manaCost,
  schoolLevel,
  sideController,
  spellDef,
  stackDef,
  spellEffectValue,
  townPortalChoice,
  validTargets,
  type BattleAction,
  type BattleState,
  type BattleUnit,
  type CasterRef,
  type Command,
  type CommandResult,
  type GameState,
  type Hex,
  type Point,
  type Rejection,
  type School,
  type Side,
  type SpellDef,
} from "../../game";
import { creatureName, t } from "../../i18n";
import { audio } from "../audio";
import { sayBattle } from "../battle/statusLine";
import { setStatus, toast } from "../feedback";
import { haptic } from "../haptics";
import { REVIVE, reviveAim, reviveHexes, reviveRefusal } from "./revive";

export type BookMode = "battle" | "map";
type Level = 0 | 1 | 2 | 3;
/** The battle actions a spell sends. */
export type SpellAction = Extract<BattleAction, { type: "cast" | "creatureCast" | "reviveAlly" }>;

/** The open spell book: whose, which kind of spells, the school tab, the selected card. */
export interface BookState {
  heroId: number;
  /** Where the book is open: in a battle or on the map (decides what may be cast). */
  mode: BookMode;
  /** The battle / map toggle: which kind of spells the list shows (starts at `mode`). */
  view: BookMode;
  school: School | "all";
  selected: string | null;
  /** A creature caster's choice (the creature cast button): its unit; null for the hero's book. */
  unitId: number | null;
  /** Battle: the hero already cast this round (the battle panel passes it in). */
  castDone: boolean;
}

/** Choosing where a spell goes: the first tap previews, a second tap on the same place casts. */
export interface TargetingState {
  spell: string;
  kind: "battle" | "map";
  heroId: number;
  /** Battle: the creature unit that casts, null for the hero. */
  unitId: number | null;
  /** The previewed hex or tile (null: nothing previewed yet). */
  preview: Hex | Point | null;
  /** Battle spells that move a unit: the confirmed first target while the destination is chosen. */
  target: Hex | null;
  /** The previewed place can be cast at. */
  ok: boolean;
}

/** The town list of the town jump: its towns, whether the hero chooses, the town tapped. */
export interface TownListState {
  heroId: number;
  spell: string;
  towns: number[];
  choose: boolean;
  picked: number | null;
}

export interface MagicUIState {
  book: BookState | null;
  targeting: TargetingState | null;
  townList: TownListState | null;
  /** The spell whose description card is open (long-press on a card). */
  info: string | null;
}

export const useMagicUI = create<MagicUIState>(() => ({ book: null, targeting: null, townList: null, info: null }));

/** What the magic controller needs from the game controller. */
export interface MagicControllerHost {
  readonly state: GameState;
  /** Dispatches a command, presents its events and returns the outcome. */
  runResult(cmd: Command): Promise<CommandResult>;
  /** Sends a battle action of the player's turn; false when there is no player turn or the core refused it. */
  battleCommand(action: SpellAction): boolean;
  /** Whether the battle waits for the player's action. */
  readonly battlePlayerTurn: boolean;
  /** Battle: highlights the valid hexes, the previewed hex and the units a cast would reach (null clears). */
  showBattleSpell(preview: { valid: Hex[]; hex: Hex | null; affected: number[] } | null): void;
  /** Map: marks the previewed tile, green when the jump may go there (null clears). */
  showMapSpell(tile: Point | null, ok: boolean): void;
  /** Map: centres the camera on a tile (after a jump). */
  centerOnTile(x: number, y: number): void;
  /** Closes the hero screen (a map spell is aimed on the map under it). */
  closeHeroScreen(): void;
}

/** The text of a refusal of an adventure spell. */
const adventureReason = (reason: Rejection): string => (reason === "resources" ? t.magic.reason.resources : reason === "invalid" ? t.magic.adventureCastRefused.invalid : t.magic.reason.rule);

/** The side the human commands in the battle: a human side (side 0 when none or both are). */
export function humanSide(state: GameState, battle: BattleState): Side {
  return sideController(state, battle, 0) === "human" ? 0 : sideController(state, battle, 1) === "human" ? 1 : 0;
}

/** Whether a battle spell's level moves a unit (it needs a destination hex after its target). */
function needsDestination(def: SpellDef, level: Level): boolean {
  return def.effects[level].some((e) => e.kind === "teleport" || e.kind === "sacrifice");
}

/** The spells a stack of spellcasters may cast (its ability's `spells` list). */
export function creatureSpells(creature: string, path?: readonly string[]): string[] {
  const def = stackDef(creature, path);
  const v = def ? abilityParam(def, "spellcaster", "spells") : undefined;
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && spellDef(x)?.kind === "battle") : [];
}

/** Why a spell card of the open book cannot be cast now, or null when it can. */
export function cardRefusal(state: GameState, book: BookState, spell: string, playerTurn: boolean): string | null {
  const r = t.magic.reason;
  if (book.unitId !== null) {
    if (!playerTurn) return r.notTurn;
    // The spells of a stack and its raising of the fallen are used up separately.
    const unit = state.battle?.units.find((u) => u.id === book.unitId);
    if (spell === REVIVE) return unit && state.battle ? reviveRefusal(state, state.battle, unit) : r.rule;
    if (!spellDef(spell)) return r.rule;
    return unit && unit.castsLeft <= 0 ? r.noUses : null;
  }
  const def = spellDef(spell);
  if (!def) return r.rule;
  const hero = state.heroes.find((h) => h.id === book.heroId);
  if (!hero || !hasSpellBook(hero)) return r.noBook;
  if (book.mode === "battle") {
    if (def.kind !== "battle") return r.mapOnly;
    if (book.castDone) return r.castDone;
    if (hero.mana < manaCost(state, hero.id, spell)) return r.noMana;
    if (!playerTurn) return r.notTurn;
    // A siege spell (the quake) names no target: the core's own refusal of that cast decides the card exactly
    // (its "illegal" — no siege, or no wall segment standing — shows the rule text).
    if (def.effects[schoolLevel(state, hero.id, spell)].some((e) => e.kind === "wallDamage")) {
      const battle = state.battle;
      return battle && castRefusal(state, battle, { type: "cast", spell, target: null }) === null ? null : r.rule;
    }
    return null;
  }
  if (def.kind !== "adventure") return r.battleOnly;
  if (landsRefusal(state, "castAdventureSpell")) return t.lands.noMapSpells;
  // A jump's tile is chosen later: only the payment and the spell's own limits decide the card.
  const needsTile = def.effects[schoolLevel(state, hero.id, spell)].some((e) => e.kind === "mapTeleport");
  if (needsTile) {
    if (hero.mana < manaCost(state, hero.id, spell)) return r.noMana;
    return null;
  }
  const check = adventureSpellCheck(state, hero.id, spell, null);
  return check.ok ? null : adventureReason(check.reason);
}

export class MagicController {
  constructor(private readonly host: MagicControllerHost) {}

  private get ui(): MagicUIState {
    return useMagicUI.getState();
  }

  // ---------------------------------------------------------------------------
  // The book

  /** Opens the hero's spell book; `castDone` (battle) comes from the battle panel. */
  openBook(heroId: number, mode: BookMode, castDone = false): void {
    this.clearTargeting();
    useMagicUI.setState({ book: { heroId, mode, view: mode, school: "all", selected: null, unitId: null, castDone }, townList: null, info: null });
    audio.play("page", 0.5);
  }

  /** Opens the spell choice of the active creature caster (the creature cast button). */
  openCreatureBook(unitId: number): void {
    const battle = this.host.state.battle;
    if (!battle) return;
    this.clearTargeting();
    // The human side's hero (-1 when the side has none: a creature's book never reads it).
    const heroId = battle.sides[humanSide(this.host.state, battle)].heroId ?? -1;
    useMagicUI.setState({ book: { heroId, mode: "battle", view: "battle", school: "all", selected: null, unitId, castDone: false }, townList: null, info: null });
    audio.play("page", 0.5);
  }

  closeBook(): void {
    if (this.ui.book) useMagicUI.setState({ book: null, info: null });
  }

  setSchool(school: School | "all"): void {
    const book = this.ui.book;
    if (book) useMagicUI.setState({ book: { ...book, school } });
  }

  /** The battle / map toggle. */
  setView(view: BookMode): void {
    const book = this.ui.book;
    if (book && book.unitId === null) useMagicUI.setState({ book: { ...book, view, selected: null } });
  }

  /** A tap on a card: selects it; a second tap on the selected card casts. */
  selectSpell(spell: string): void {
    const book = this.ui.book;
    if (!book) return;
    if (book.selected === spell) {
      void this.castSelected();
      return;
    }
    useMagicUI.setState({ book: { ...book, selected: spell } });
    audio.play("click", 0.4);
  }

  showInfo(spell: string | null): void {
    useMagicUI.setState({ info: spell });
  }

  /** the cast button in the book (or the second tap on the selected card). */
  async castSelected(): Promise<void> {
    const book = this.ui.book;
    if (!book || !book.selected) return;
    const spell = book.selected;
    const refusal = cardRefusal(this.host.state, book, spell, this.host.battlePlayerTurn);
    if (refusal) {
      this.refuse(refusal);
      return;
    }
    if (book.mode === "battle") {
      useMagicUI.setState({ book: null, info: null });
      this.startBattleTargeting(book.heroId, spell, book.unitId);
      return;
    }
    await this.startMapCast(book.heroId, spell);
  }

  // ---------------------------------------------------------------------------
  // Battle targeting

  private caster(battle: BattleState, targeting: { heroId: number; unitId: number | null }): CasterRef {
    if (targeting.unitId !== null) return { kind: "creature", unitId: targeting.unitId };
    return { kind: "hero", side: humanSide(this.host.state, battle), heroId: targeting.heroId };
  }

  private level(battle: BattleState, caster: CasterRef, spell: string): Level {
    return Math.max(0, Math.min(3, casterSchoolLevel(this.host.state, battle, caster, spell))) as Level;
  }

  private startBattleTargeting(heroId: number, spell: string, unitId: number | null): void {
    const battle = this.host.state.battle;
    if (!battle) return;
    const raiser = spell === REVIVE ? battle.units.find((u) => u.id === unitId) : undefined;
    if (raiser) {
      useMagicUI.setState({ targeting: { spell, kind: "battle", heroId, unitId, preview: null, target: null, ok: false } });
      this.host.showBattleSpell({ valid: reviveHexes(this.host.state, battle, raiser), hex: null, affected: [] });
      sayBattle(t.magic.revive.pick, null);
      return;
    }
    const caster = this.caster(battle, { heroId, unitId });
    const level = this.level(battle, caster, spell);
    const valid = validTargets(battle, hexGeometry(battle), caster, spell, level);
    const targeting: TargetingState = { spell, kind: "battle", heroId, unitId, preview: null, target: null, ok: false };
    useMagicUI.setState({ targeting });
    if (valid.length === 0) {
      // No target to name: the the cast button press was the first tap — preview every unit it reaches; the next tap casts.
      this.previewBattle(targeting, null);
      return;
    }
    this.host.showBattleSpell({ valid, hex: null, affected: [] });
    sayBattle(t.magic.target.battlePick, null);
  }

  /** The action a tap at `hex` would send (the destination stage fills `to`). */
  private battleAction(targeting: TargetingState, hex: Hex | null): Exclude<SpellAction, { type: "reviveAlly" }> {
    if (targeting.unitId !== null) return { type: "creatureCast", spell: targeting.spell, target: hex ?? { x: 0, y: 0 } };
    if (targeting.target) return { type: "cast", spell: targeting.spell, target: targeting.target, to: hex ?? undefined };
    return { type: "cast", spell: targeting.spell, target: hex };
  }

  /** A tap while the stack to raise is chosen: the first on a stack shows what it gets back, the second raises it. */
  private onReviveTap(battle: BattleState, targeting: TargetingState, hex: Hex): void {
    const unit = battle.units.find((u) => u.id === targeting.unitId);
    if (!unit) return;
    const state = this.host.state;
    const aim = reviveAim(state, battle, unit, hex);
    const same = targeting.ok && targeting.preview?.x === hex.x && targeting.preview.y === hex.y;
    if (aim && same) {
      this.send(targeting, { type: "reviveAlly", targetId: aim.target }, hex);
      return;
    }
    useMagicUI.setState({ targeting: { ...targeting, preview: hex, ok: aim !== null } });
    this.host.showBattleSpell({ valid: reviveHexes(state, battle, unit), hex, affected: aim ? [aim.target] : [] });
    if (aim) sayBattle(aim.line, hex);
    else this.refuse(t.magic.revive.nobodyHere, hex);
  }

  /** Shows what a cast at `hex` would do: the units reached and the estimate in the status line. */
  private previewBattle(targeting: TargetingState, hex: Hex | null): void {
    const state = this.host.state;
    const battle = state.battle;
    if (!battle) return;
    const caster = this.caster(battle, targeting);
    const level = this.level(battle, caster, targeting.spell);
    const geometry = hexGeometry(battle);
    const valid = targeting.target ? [] : validTargets(battle, geometry, caster, targeting.spell, level);
    const def = spellDef(targeting.spell)!;
    const destination = targeting.target !== null;
    const units = destination ? [] : affectedUnits(battle, geometry, caster, targeting.spell, hex, level);
    let ok = castRefusal(state, battle, this.battleAction(targeting, hex)) === null;
    // A unit-moving spell: its first stage asks only for the target unit; the core checks the pair at the end.
    if (!destination && needsDestination(def, level) && hex !== null) ok = units.length > 0;
    const lines = units.map((u) => this.unitEstimate(state, battle, caster, targeting.spell, level, u));
    this.host.showBattleSpell({ valid, hex, affected: units.filter((u) => !isImmune(u, targeting.spell)).map((u) => u.id) });
    useMagicUI.setState({ targeting: { ...targeting, preview: hex, ok } });
    const name = t.spells[targeting.spell as keyof typeof t.spells]?.name ?? targeting.spell;
    // A spell without a target: the confirmation names what it reaches (the walls for the quake, else the marked units).
    const reaches = def.effects[level].some((e) => e.kind === "wallDamage") ? t.magic.target.battleConfirmWalls : t.magic.target.battleConfirmAll;
    if (!ok) sayBattle(units.length === 0 && !destination ? t.magic.target.battleNoOne : t.magic.battleCastRefused.illegal, hex);
    else if (destination) sayBattle(t.magic.target.battlePickTo, hex);
    else sayBattle(t.magic.target.preview(name, lines.join("; ") || (hex === null ? reaches : "")), hex);
  }

  /** One unit's line of the estimate: damage and kills for a damage spell, else that it is affected (or immune). */
  private unitEstimate(state: GameState, battle: BattleState, caster: CasterRef, spell: string, level: Level, unit: BattleUnit): string {
    const who = creatureName(unit.creature);
    if (isImmune(unit, spell)) return t.magic.target.immune(who);
    const damage = spellEffectValue(state, caster, spell, level, battle).find((v) => v.kind === "damage");
    if (!damage) return t.magic.target.effect(who);
    const amount = Math.floor(damage.amount);
    return t.magic.target.damage(who, amount, killsFor(state, battle, unit, amount));
  }

  /** A tap (or click) on a battle hex while a spell is chosen. */
  onBattleHexTap(hex: Hex): void {
    const targeting = this.ui.targeting;
    if (!targeting || targeting.kind !== "battle") return;
    const battle = this.host.state.battle;
    if (!battle) return;
    if (targeting.spell === REVIVE) return this.onReviveTap(battle, targeting, hex);
    const caster = this.caster(battle, targeting);
    const level = this.level(battle, caster, targeting.spell);
    const noTarget = !targeting.target && validTargets(battle, hexGeometry(battle), caster, targeting.spell, level).length === 0;
    if (noTarget) {
      // A spell without a target: the preview is up since the cast button; this tap anywhere on the field casts.
      if (targeting.ok) this.cast(targeting, null);
      else this.refuse(t.magic.target.battleNoOne, hex);
      return;
    }
    const same = targeting.preview !== null && targeting.preview.x === hex.x && targeting.preview.y === hex.y;
    if (!same || !targeting.ok) {
      this.previewBattle(targeting, hex);
      if (!this.ui.targeting?.ok) this.refuse(null);
      return;
    }
    const def = spellDef(targeting.spell)!;
    if (!targeting.target && needsDestination(def, level)) {
      // The unit is chosen: now its destination.
      const next: TargetingState = { ...targeting, target: hex, preview: null, ok: false };
      useMagicUI.setState({ targeting: next });
      this.host.showBattleSpell({ valid: [], hex: null, affected: battle.units.filter((u) => u.count > 0 && u.x === hex.x && u.y === hex.y).map((u) => u.id) });
      sayBattle(t.magic.target.battlePickTo, hex);
      return;
    }
    this.cast(targeting, hex);
  }

  private cast(targeting: TargetingState, hex: Hex | null): void {
    this.send(targeting, this.battleAction(targeting, hex), hex);
  }

  private send(targeting: TargetingState, action: SpellAction, hex: Hex | null): void {
    this.clearTargeting();
    if (!this.host.battleCommand(action)) {
      this.refuse(targeting.unitId !== null ? t.magic.creatureCastRefused.illegal : t.magic.battleCastRefused.illegal, hex);
      return;
    }
    audio.play("magic");
  }

  // ---------------------------------------------------------------------------
  // Map casting

  private async startMapCast(heroId: number, spell: string): Promise<void> {
    const state = this.host.state;
    this.host.closeHeroScreen();
    const def = spellDef(spell)!;
    const effects = def.effects[schoolLevel(state, heroId, spell)];
    if (effects.some((e) => e.kind === "mapTeleport")) {
      useMagicUI.setState({ book: null, info: null, targeting: { spell, kind: "map", heroId, unitId: null, preview: null, target: null, ok: false } });
      setStatus(t.magic.target.mapPick);
      return;
    }
    if (effects.some((e) => e.kind === "townTeleport")) {
      const choice = townPortalChoice(state, heroId);
      if (choice.towns.length === 0) {
        const check = adventureSpellCheck(state, heroId, spell, null);
        this.refuse(check.ok ? t.magic.reason.rule : adventureReason(check.reason));
        return;
      }
      useMagicUI.setState({ book: null, info: null, townList: { heroId, spell, towns: choice.towns, choose: choice.choose, picked: choice.choose ? null : choice.towns[0] } });
      audio.play("open", 0.4);
      return;
    }
    useMagicUI.setState({ book: null, info: null });
    await this.sendMapCast({ type: "castAdventureSpell", heroId, spell });
  }

  /** A tap on a map tile while a jump's tile is chosen: the first previews, a second on the same tile casts. */
  async onMapTileTap(x: number, y: number): Promise<void> {
    const targeting = this.ui.targeting;
    if (!targeting || targeting.kind !== "map") return;
    const same = targeting.preview !== null && targeting.preview.x === x && targeting.preview.y === y;
    if (same && targeting.ok) {
      this.clearTargeting();
      await this.sendMapCast({ type: "castAdventureSpell", heroId: targeting.heroId, spell: targeting.spell, target: { x, y } });
      return;
    }
    const check = adventureSpellCheck(this.host.state, targeting.heroId, targeting.spell, { x, y });
    useMagicUI.setState({ targeting: { ...targeting, preview: { x, y }, ok: check.ok } });
    this.host.showMapSpell({ x, y }, check.ok);
    if (check.ok) {
      setStatus(t.magic.target.mapOk);
      audio.play("click", 0.4);
    } else this.refuse(t.magic.target.mapRefused(adventureReason(check.reason)));
  }

  /** The town list: a tap picks a town. */
  chooseTown(townId: number): void {
    const list = this.ui.townList;
    if (!list || !list.towns.includes(townId)) return;
    useMagicUI.setState({ townList: { ...list, picked: townId } });
    audio.play("click", 0.4);
  }

  /** The town list's the go button: casts the town jump to the picked town. */
  async confirmTown(): Promise<void> {
    const list = this.ui.townList;
    if (!list || list.picked === null) return;
    useMagicUI.setState({ townList: null });
    await this.sendMapCast({ type: "castAdventureSpell", heroId: list.heroId, spell: list.spell, townId: list.picked });
  }

  private async sendMapCast(cmd: Extract<Command, { type: "castAdventureSpell" }>): Promise<void> {
    const result = await this.host.runResult(cmd);
    if (!result.ok) {
      setStatus(adventureReason(result.reason));
      toast(adventureReason(result.reason));
      return;
    }
    setStatus("");
    const hero = this.host.state.heroes.find((h) => h.id === cmd.heroId);
    if (hero && result.events.some((e) => e.type === "heroMoved")) this.host.centerOnTile(hero.x, hero.y);
  }

  // ---------------------------------------------------------------------------
  // The guild

  /** the buy-book button in the mage guild; resolves with the refusal's text, or null when bought. */
  async buyBook(townId: number, heroId: number): Promise<string | null> {
    const result = await this.host.runResult({ type: "buySpellBook", townId, heroId });
    if (result.ok) return null;
    return result.reason === "resources" ? t.magic.bookRefused.resources : t.magic.bookRefused.rule;
  }

  // ---------------------------------------------------------------------------
  // Leaving

  private clearTargeting(): void {
    const targeting = this.ui.targeting;
    if (!targeting) return;
    useMagicUI.setState({ targeting: null });
    if (targeting.kind === "battle") {
      this.host.showBattleSpell(null);
      sayBattle("", null);
      return;
    }
    this.host.showMapSpell(null, false);
    setStatus("");
  }

  /** the cancel button: leaves targeting, the town list and the book. */
  cancel(): void {
    const busy = this.ui.targeting !== null;
    this.clearTargeting();
    useMagicUI.setState({ book: null, townList: null, info: null });
    if (busy) toast(t.magic.target.cancelled);
  }

  /** Battle over or a new world: everything closes silently. */
  reset(): void {
    this.clearTargeting();
    useMagicUI.setState({ book: null, townList: null, info: null });
  }

  /** `hex`: the hex of the battle that was refused. */
  private refuse(text: string | null, hex: Hex | null = null): void {
    audio.play("error", 0.3);
    haptic("error");
    if (text && hex) sayBattle(text, hex);
    else if (text) setStatus(text);
  }
}

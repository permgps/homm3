// Draws a tactical battle inside the map renderer's PixiJS application.
// Like MapRenderer it knows no rules: it shows a BattleState, highlights what
// it is told to, plays animations for battle events and reports the hex under
// the pointer.
//
// Creatures and war machines are the painted animations of
// public/assets/creatures: the scene loads the battlefield atlas and the atlases
// of the creatures present when it is built (`ready`), not at app start, and lets
// them go when it is destroyed (figureLoader.ts). Each unit is a BattleFigure
// (battle/battleFigure.ts); the left-facing frames are their own art (`_l`), so
// the light stays at the top left. The animations advance on the scene's tick,
// scaled by `speed`. Each side's hero stands on the strip beside its edge as the mounted
// figure of its class from the battlefield atlas, its banner tinted with the
// side's colour.
import { AnimatedSprite, Container, Graphics, Sprite, Text, TilingSprite, type Texture, type Ticker } from "pixi.js";
import { SIEGE_LAYOUTS, SPELLS, TOWER_HP, bannerBearer, hasAbility, hash2, hexesAt, occupiedHexes, stackDef, type BattleState, type BattleUnit, type Hex, type PlayerColor, type Side, type SpellDef, type WarMachineId } from "../game";
import {
  BANNER_TEXT_COLORS,
  BATTLEFIELD_ATLAS,
  BATTLE_BANNER_ATLAS,
  BATTLE_PAINTED_ATLAS,
  BATTLE_RELIEF_ATLAS,
  GROUND_TEXTURE_TILES,
  MACHINE_ANIMATIONS,
  PLAYER_COLORS,
  PROJECTILES,
  SIEGE_FRAMES,
  SCHOOL_COLORS,
  SPELL_EFFECTS,
  SPELL_OBSTACLE_COLORS,
  SPELL_OBSTACLE_FRAMES,
  SPELL_TARGET_COLORS,
  reachFill,
  STRIKE_HELPER_COLORS,
  TERRAIN_ROCKS,
  TERRAIN_TREES,
  TOWER_PROJECTILE,
  creatureFigures,
  frame,
} from "./sprites";
import { BadgeLayers, BattleBadge, badgeScale, type BadgeMark } from "./battleBadge";
import { BattleBanners, type StackPlace } from "./battleBanner";
import { FigureLease, loadFigure, readyFigure, type AtlasArt } from "./figureLoader";
import { drawBattleRelief } from "./battleRelief";
import { BattleAim, type AimView } from "./battle/battleAim";
import { BattleFigure, SHADOW_ALPHA, type FigureAction } from "./battle/battleFigure";
import { BattleZones, type ZoneMarks } from "./battle/battleZones";
import { FallenBodies, leavesBody, onStones } from "./battle/fallen";
import { FieldView, type BattleFit, type FieldPlace, type FreePart } from "./battle/fieldView";
import { playBreath } from "./effects/breathJets";
import { playSpellEffect, type EffectId } from "./effects/spellEffects";
import type { GroundTextures } from "./TerrainLayer";

/** The display objects under a container, itself not counted. */
function countObjects(c: Container): number {
  return c.children.reduce((n, ch) => n + 1 + countObjects(ch as Container), 0);
}

/** Hex radius (centre to corner) in field pixels. */
const R = 32;
const HEX_W = Math.sqrt(3) * R;
const ROW_H = 1.5 * R;
const MARGIN = 28;
/** The strip beside each side's edge where its hero stands (outside the hexes, as the heroes stand off the field). */
const HERO_STRIP = 46;
/** Scale of a hero's painted figure (a 256 px battle frame): about a hex long and 80 field px tall with its banner. */
const HERO_SCALE = 1;
/** Distance of a hero's foot from its side's edge: the figure stays clear of the margin a phone trims (COMPACT_MARGIN). */
const HERO_X = MARGIN * 0.5 + HERO_STRIP / 2 + 10;
/** A finger this near (screen px) to the middle of a marker means it, also from beside the field. */
const AIM_TOUCH_PX = 22;
/** Margin kept around the hexes on phones, where every pixel counts. */
const COMPACT_MARGIN = 6;
export type { BattleFit } from "./battle/fieldView";
const SIDE_COLORS = [0x3b82f6, 0xc0392b];
const FONT = ["Alegreya", "Georgia", "serif"];

export type HoverKind = "move" | "attack" | "shoot" | "heal" | "info" | "none";

/** A hero drawn beside its side's edge: the sprite name and the hero's name. */
export interface BattleHeroView {
  sprite: string;
  name: string;
  /** The colour of the player it fights for: its banner on the field has it. */
  color: PlayerColor | null;
}

/** The pseudo hex a pointer on a hero's strip reports: x −1 for side 0, x −2 for side 1 (never a field hex). */
const HERO_HEX: [Hex, Hex] = [
  { x: -1, y: -1 },
  { x: -2, y: -1 },
];

/** The longest the playback waits for the figure of a creature summoned in the middle of a battle. */
const SUMMON_WAIT_MS = 1000;
/** Frames per second of the burning-ground loop. */
const FIRE_FPS = 9;
/** The least height between two floating texts that would cover each other. */
const FLOAT_LINE = 18;

interface Tween {
  step(deltaMS: number): boolean;
}

/** What is heard and said at the moments of a blow, a shot, a breath or a spell. */
export interface StrikeCues {
  /** The thing leaves: the arrow, the jet, the spell. */
  release?(): void;
  /** The blow lands. */
  hit?(): void;
}

interface UnitView {
  id: number;
  unit: BattleUnit;
  side: Side;
  root: Container;
  badge: BattleBadge;
  figure: BattleFigure;
  /** The creatures left as far as the action has been played; a wiped-out stack shows no number. */
  count: number;
  /** The way the stack stands on its hexes as far as the action has been played; the state already has the end of it. */
  facing: Side;
  /** Settles when the body is built. */
  dressed: Promise<void>;
}

export class BattleScene {
  readonly root = new Container();
  private field = new Container();
  private groundLayer = new Container();
  private reliefLayer = new Container();
  private gridG = new Graphics();
  private zoneG = new Graphics();
  private hoverG = new Graphics();
  /** Outlined targets of a controlled machine (the tent's hurt stacks, the catapult's parts), with labels. */
  private targetLayer = new Container();
  /** The fortification of a siege: walls, gate, tower (rebuilt on sync). */
  private siegeLayer = new Container();
  /** The two heroes beside the edges. */
  private heroLayer = new Container();
  private heroViews: (Container | null)[] = [null, null];
  /** What each side's hero view shows (its figure is added once the battlefield atlas has loaded). */
  private heroes: (BattleHeroView | null)[] = [null, null];
  /** Spell obstacles the player's side sees (its own, or revealed ones). */
  private obstacleG = new Graphics();
  /** Spell targeting: valid hexes, the previewed hex, the units a cast reaches. */
  private spellG = new Graphics();
  /** The stacks that help an aimed strike: their outlined hexes under the figures, the arrowheads toward the target above them. */
  private helperG = new Graphics();
  private helperMarksG = new Graphics();
  private unitLayer = new Container({ sortableChildren: true });
  private badges = new BadgeLayers();
  private banners = new BattleBanners(BattleScene.center, R);
  private fallen = new FallenBodies();
  private zones = new BattleZones(BattleScene.center, R);
  /** The aimed strike; the figure of its ghost is the stack's own, turned as it will stand. */
  private aimed = new BattleAim(BattleScene.center, R, (unitId, look) => {
    const figure = this.views.get(unitId)?.figure;
    return figure ? { texture: figure.frames("idle", look)?.[0] ?? null, body: figure.body } : null;
  });
  private fxLayer = new Container();
  /** The floating texts on their way up. */
  private floats = new Set<Text>();
  /** Painted spell obstacles over their hex tint. */
  private obstacleLayer = new Container();
  private views = new Map<number, UnitView>();
  private tweens: Tween[] = [];
  /** Every playing AnimatedSprite: advanced by tick(). */
  private anims = new Set<AnimatedSprite>();
  /** The creatures and machines whose own figure could not be loaded, each told once. */
  private standIns = new Set<string>();
  /** A stack's own figure could not be loaded, and another stands in for it. */
  onStandIn: ((unit: BattleUnit) => void) | null = null;
  /** The end of a breath or a spell that goes on while its hits are shown: the next action waits for it. */
  private tail: Promise<void> = Promise.resolve();
  /** The battlefield atlas (machines, siege, obstacles, projectiles) once loaded. */
  private battlefield: AtlasArt | null = null;
  private destroyed = false;
  private animSpeed = 1;
  private time = 0;
  private battle: BattleState;
  speed = 1;
  /** Settles when the painted art of the units present (and the battlefield) has loaded. */
  readonly ready: Promise<void>;

  constructor(
    /** Texture of a painted tree or rock kind; `pick` in [0, 1) chooses the variant. */
    private tex: (name: string, pick?: number) => Texture,
    private ground: GroundTextures,
    battle: BattleState,
    /** Holds the atlases of this battle. */
    private lease = new FigureLease(),
    /** What the badge of a stack says of its level; its words come from outside, the scene knows none. */
    private markOf: (unit: BattleUnit) => BadgeMark | null = () => null,
  ) {
    this.battle = battle;
    this.view = new FieldView({ width: this.fieldW, height: this.fieldH, hex: HEX_W, trim: MARGIN - COMPACT_MARGIN });
    this.field.addChild(
      this.groundLayer,
      this.reliefLayer,
      this.gridG,
      this.fallen.ground,
      this.obstacleG,
      this.zones.ground,
      this.zoneG,
      this.spellG,
      this.banners.outline,
      this.helperG,
      this.aimed.ground,
      this.hoverG,
      this.zones.marks,
      this.obstacleLayer,
      this.siegeLayer,
      this.fallen.stones,
      this.targetLayer,
      this.heroLayer,
      this.unitLayer,
      this.banners,
      this.badges.marks,
      this.badges.numbers,
      this.aimed.marks,
      this.helperMarksG,
      this.fxLayer,
    );
    this.unitLayer.addChild(this.aimed.figure);
    this.root.addChild(this.field);
    this.buildGround();
    this.drawGrid();
    this.drawSpellObstacles();
    this.drawSiege();
    for (const u of battle.units) if (u.count > 0) this.addUnit(u);
    const bodies = battle.units.filter((u) => u.count <= 0).map((u) => this.layDown(u));
    // One lookup for the 3D-painted pieces (machines, fire, projectiles, heroes) and the painted stills (siege, obstacles).
    const field = Promise.all([this.lease.load(BATTLEFIELD_ATLAS), this.lease.load(BATTLE_PAINTED_ATLAS)]).then(([figures, stills]) => {
      if (this.destroyed || !figures) return;
      this.battlefield = stills
        ? { ...figures, textures: { ...figures.textures, ...stills.textures }, animations: { ...figures.animations, ...stills.animations } }
        : figures;
      this.drawSpellObstacles();
      this.drawSiege();
      this.dressHero(0);
      this.dressHero(1);
    });
    const relief = battle.relief.length
      ? this.lease.load(BATTLE_RELIEF_ATLAS).then((art) => {
          if (art && !this.destroyed) drawBattleRelief(this.reliefLayer, battle, art.textures, BattleScene.center, 2 * R);
        })
      : null;
    this.banners.sync(BattleScene.bearers(battle));
    const banner = battle.sides.some((s) => s.banner) ? this.lease.load(BATTLE_BANNER_ATLAS).then((art) => (art && !this.destroyed ? this.banners.dress(art.textures) : undefined)) : null;
    this.ready = Promise.all([field, relief, banner, ...bodies, ...[...this.views.values()].map((v) => v.dressed)]).then(() => undefined);
    // Dev builds only: the leak check of the spell effects reads the effects layer from outside.
    if (import.meta.env.DEV) (globalThis as { __battleScene?: { fxCount(): number } }).__battleScene = { fxCount: () => countObjects(this.fxLayer) };
  }

  // ---------------------------------------------------------------------------
  // Painted art

  /**
   * Dresses the figure of a stack with the best figure that loads: its own, that of the base of its line, else a
   * token. `patience`: after so long what is in memory already stands in, until the figure comes.
   */
  private async dress(body: BattleFigure, u: BattleUnit, patience?: number): Promise<void> {
    const list = u.machine ? [MACHINE_ANIMATIONS[u.machine as WarMachineId]] : creatureFigures(u.creature);
    const color = SIDE_COLORS[u.side];
    const loading = loadFigure(this.lease, list).then((figure) => {
      if (this.destroyed) return;
      body.wear(figure, color);
      const name = u.machine ?? u.creature;
      if (figure?.art === list[0] || this.standIns.has(name)) return;
      this.standIns.add(name);
      this.onStandIn?.(u);
    });
    if (patience === undefined) return loading;
    let worn = false;
    void loading.then(() => (worn = true));
    await Promise.race([loading, this.tween(patience * this.speed, () => {})]);
    if (!worn && !this.destroyed) body.wear(readyFigure(this.lease, list), color);
  }

  /** Removes a unit's view and its animation; false: it has none. */
  private dropView(id: number): boolean {
    const v = this.views.get(id);
    if (!v) return false;
    v.figure.drop();
    v.root.destroy({ children: true });
    return this.views.delete(id);
  }

  /**
   * A fallen stack lies on its hexes: in the figure it fell in, or, in a battle that was loaded or when its own had
   * not come yet, in one that is dressed for it.
   */
  private async layDown(u: BattleUnit, fell?: BattleFigure): Promise<void> {
    if (!leavesBody(u) || this.fallen.spotOf(u.id)) return;
    const body = fell ?? this.figureOf(u);
    const hexes = occupiedHexes(u);
    this.fallen.lay(u.id, body, this.footOf(u), onStones(this.battle.siege, hexes, this.battle.width));
    if (!fell) await this.dress(body, u);
  }

  /**
   * `count` creatures of a stack rise: a fallen one gets up from its body and stands. While an action is played nothing
   * else makes a body stand, a strike of the fallen stack neither.
   */
  async rise(unitId: number, count: number): Promise<void> {
    const v = this.views.get(unitId);
    if (v) return void (v.count += count);
    await this.quiet();
    const u = this.battle.units.find((x) => x.id === unitId);
    if (u && !this.destroyed) await this.addUnit(u, { count }).dressed;
  }

  /** Resolves once `cond` holds (checked every tick) or the scene is torn down. */
  private until(cond: () => boolean): Promise<void> {
    return new Promise((resolve) => {
      this.tweens.push({
        step: () => {
          if (!cond()) return true;
          resolve();
          return false;
        },
      });
    });
  }

  /** Waits until the playing action comes to its marked frame, ends or is replaced. */
  private untilMark(v: UnitView, action: FigureAction, playing: Promise<void>): Promise<void> {
    let over = false;
    void playing.then(() => (over = true));
    return this.until(() => over || v.figure.atMark(action));
  }

  /** The figures are there and the action before is over. */
  private async quiet(): Promise<void> {
    await this.ready;
    await this.tail;
  }

  /** Back to the stance (or the held defence), facing the unit's own way. */
  private rest(v: UnitView): void {
    if (this.views.get(v.id) !== v) return;
    const u = this.battle.units.find((x) => x.id === v.id);
    v.figure.rest(u ? (u.facing === 1 ? 1 : -1) : undefined);
  }

  /** A projectile flies along an arc from `from` to `to`; the painted frame turns along the arc. */
  private async fly(frame: string | undefined, from: { x: number; y: number }, to: { x: number; y: number }, arc: number, ms: number, spin = false): Promise<void> {
    const tex = frame ? this.battlefield?.textures[frame] : undefined;
    let p: Container;
    if (tex) p = new Sprite({ texture: tex, anchor: 0.5 });
    else {
      const g = new Graphics().moveTo(-9, 0).lineTo(9, 0).stroke({ width: 2.5, color: 0x3a2412 });
      g.poly([9, -4, 15, 0, 9, 4]).fill(0xd8d8d8);
      p = g;
    }
    this.fxLayer.addChild(p);
    const at = (t: number) => ({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t - Math.sin(t * Math.PI) * arc });
    await this.tween(ms, (t) => {
      const a = at(t);
      const b = at(Math.min(1, t + 0.02));
      p.position.set(a.x, a.y);
      p.rotation = spin ? t * Math.PI * 4 : Math.atan2(b.y - a.y, b.x - a.x);
    });
    p.destroy();
  }

  // ---------------------------------------------------------------------------
  // Geometry

  static center(h: Hex): { x: number; y: number } {
    return { x: MARGIN + HERO_STRIP + HEX_W / 2 + h.x * HEX_W + (h.y & 1 ? HEX_W / 2 : 0), y: MARGIN + R + h.y * ROW_H };
  }

  /** Centre of a set of hexes: a one-hex unit's hex, or the middle between a two-hex unit's head and tail. */
  static centerOf(hexes: Hex[]): { x: number; y: number } {
    const cs = hexes.map((h) => BattleScene.center(h));
    return { x: cs.reduce((s, c) => s + c.x, 0) / cs.length, y: cs.reduce((s, c) => s + c.y, 0) / cs.length };
  }

  private get fieldW(): number {
    return MARGIN * 2 + HERO_STRIP * 2 + HEX_W * (this.battle.width + 0.5);
  }

  private get fieldH(): number {
    return MARGIN * 2 + ROW_H * (this.battle.height - 1) + R * 2;
  }

  /** Fits the field into the screen (fieldView.ts). */
  layout(width: number, height: number, fit: BattleFit = "desktop"): void {
    this.view.layout(width, height, fit);
    this.placeField();
    this.backdropSize = { width, height };
    this.drawBackdrop();
  }

  // ---------------------------------------------------------------------------
  // The view: a pinch enlarges the field and a drag pans it, an aimed strike brings a small field closer

  private readonly view: FieldView;

  /** Puts the field where the view says. */
  private placeField(): void {
    const { x, y, scale } = this.view.place;
    const scaled = scale !== this.field.scale.x;
    this.field.position.set(x, y);
    this.field.scale.set(scale);
    if (scaled) this.scaleBadges();
  }

  /** How many times the field is enlarged over its fitted view (1: fitted). */
  get zoom(): number {
    return this.view.zoom;
  }

  /** The player zooms the field by `factor` around a screen point. */
  zoomAt(factor: number, sx: number, sy: number): boolean {
    const changed = this.view.zoomAt(factor, sx, sy);
    if (changed) this.placeField();
    return changed;
  }

  /** The player drags an enlarged field by a screen offset. */
  panBy(dx: number, dy: number): void {
    if (this.view.panBy(dx, dy)) this.placeField();
  }

  /** Where the field stands on the screen now. */
  fieldPlace(): FieldPlace {
    return this.view.place;
  }

  /** The nearest place the field may take with its edges at those of the free part of the screen; `loose`: a short field anywhere in it. */
  clampField(place: FieldPlace, free: FreePart, loose: boolean): FieldPlace {
    return this.view.clamp(place, free, loose);
  }

  /** Moves the field smoothly to a place in the free part of the screen, until `releaseField`. */
  focusField(place: FieldPlace, free: FreePart): void {
    this.view.focus(place, free);
  }

  /** How many times the player has moved the field. */
  get fieldMoves(): number {
    return this.view.moves;
  }

  /** The view before `focusField` returns, unless the player has moved the field. */
  releaseField(): void {
    this.view.release();
  }

  private backdropSize = { width: 0, height: 0 };
  private backdrop = new Graphics();

  private drawBackdrop(): void {
    if (!this.backdrop.parent) this.root.addChildAt(this.backdrop, 0);
    const { width, height } = this.backdropSize;
    this.backdrop.clear().rect(0, 0, width, height).fill(0x0b0906);
  }

  /**
   * The hex under a screen point, with the exact point `at` (in widths of a hex from the middle of the hex (0, 0)) and
   * how near to a centre a finger means it (`reach`, in the same unit). A point beside the field that is near a marker of the aim is on the marker's hex.
   */
  hexAt(sx: number, sy: number): { hex: Hex; at: { x: number; y: number }; reach: number } | null {
    const p = this.field.toLocal({ x: sx, y: sy });
    const zero = BattleScene.center({ x: 0, y: 0 });
    const at = { x: (p.x - zero.x) / HEX_W, y: (p.y - zero.y) / HEX_W };
    const near = AIM_TOUCH_PX / this.field.scale.x;
    const hitOf = (hex: Hex) => ({ hex, at, reach: near / HEX_W });
    // A hero's strip beside the edge reports the hero (its card opens on a tap or a long-press).
    const left = p.x >= 0 && p.x < MARGIN + HERO_STRIP;
    const right = p.x > this.fieldW - MARGIN - HERO_STRIP && p.x <= this.fieldW;
    const side = p.y < 0 || p.y > this.fieldH ? null : left && this.heroViews[0] ? 0 : right && this.heroViews[1] ? 1 : null;
    const hex = side === null ? this.nearestHex(p) : null;
    if (hex) return hitOf(hex);
    const marker = this.aimed.markerAt(p, near);
    if (marker) return hitOf(marker);
    return side === null ? null : hitOf(HERO_HEX[side]);
  }

  /** The hex a field point lies on, or null beside the field. */
  private nearestHex(p: { x: number; y: number }): Hex | null {
    let best: Hex | null = null;
    let least = R;
    for (let y = 0; y < this.battle.height; y++)
      for (let x = 0; x < this.battle.width; x++) {
        const c = BattleScene.center({ x, y });
        const distance = Math.hypot(c.x - p.x, c.y - p.y);
        if (distance <= least) [best, least] = [{ x, y }, distance];
      }
    return best;
  }

  /** The height on the screen, in its pixels, of the middle of a hex as the field is panned and zoomed now. */
  hexScreenY(h: Hex): number {
    return this.field.position.y + BattleScene.center(h).y * this.field.scale.y;
  }

  /** A hex on the screen as the field is panned and zoomed now: its middle and its radius, in screen pixels. */
  hexSpot(h: Hex): { x: number; y: number; r: number } {
    return { x: this.field.position.x + BattleScene.center(h).x * this.field.scale.x, y: this.hexScreenY(h), r: R * this.field.scale.x };
  }

  /** The side whose hero a hit reports (hexAt's pseudo hex of a hero strip), or null for a field hex. */
  heroSide(h: Hex): Side | null {
    return h.x === HERO_HEX[0].x && h.y === HERO_HEX[0].y ? 0 : h.x === HERO_HEX[1].x && h.y === HERO_HEX[1].y ? 1 : null;
  }

  // ---------------------------------------------------------------------------
  // Static scene

  private buildGround(): void {
    const texture = this.ground[this.battle.terrain === "water" ? "grass" : this.battle.terrain];
    // Same texel density as the adventure map: one texture spans GROUND_TEXTURE_TILES map tiles.
    const k = (GROUND_TEXTURE_TILES * 64) / texture.width;
    this.groundLayer.addChild(new TilingSprite({ texture, width: this.fieldW, height: this.fieldH, tileScale: { x: k, y: k } }));

    // Decorations around the edge of the field.
    const trees = TERRAIN_TREES[this.battle.terrain];
    const rocks = TERRAIN_ROCKS[this.battle.terrain];
    const decor = [...trees, rocks.small, ...trees, rocks.big, "bush"];
    for (let i = 0; i < 26; i++) {
      const top = i % 2 === 0;
      const x = hash2(i, 3, 11) * this.fieldW;
      const y = top ? 4 + hash2(i, 5, 11) * 10 : this.fieldH - 2 - hash2(i, 5, 11) * 8;
      const name = decor[i % decor.length];
      const s = new Sprite(this.tex(name, hash2(i, 7, 11)));
      s.scale.set(0.55);
      s.position.set(x, y + (top ? 16 : 0));
      s.alpha = 0.95;
      this.groundLayer.addChild(s);
    }

    // Obstacles.
    for (const i of this.battle.obstacles) {
      const h = { x: i % this.battle.width, y: Math.floor(i / this.battle.width) };
      const c = BattleScene.center(h);
      const tree = trees.length ? trees[Math.floor(hash2(h.x, h.y, 5) * trees.length)] : rocks.small;
      const name = hash2(h.x, h.y, 3) < 0.5 ? rocks.big : hash2(h.x, h.y, 4) < 0.6 ? tree : rocks.small;
      const s = new Sprite(this.tex(name, hash2(h.x, h.y, 6)));
      s.scale.set(0.85);
      s.position.set(c.x, c.y + R * 0.35);
      s.zIndex = c.y;
      this.unitLayer.addChild(s);
    }

    // A soft darkening so units stand out against the ground.
    this.groundLayer.addChild(new Graphics().rect(0, 0, this.fieldW, this.fieldH).fill({ color: 0x000000, alpha: 0.18 }));
  }

  private hexPath(g: Graphics, h: Hex, inset = 0): Graphics {
    const c = BattleScene.center(h);
    const r = R - inset;
    const pts: number[] = [];
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 180) * (60 * k - 30);
      pts.push(c.x + r * Math.cos(a), c.y + r * Math.sin(a));
    }
    return g.poly(pts);
  }

  private drawGrid(): void {
    const g = this.gridG;
    for (let y = 0; y < this.battle.height; y++)
      for (let x = 0; x < this.battle.width; x++) this.hexPath(g, { x, y }, 1).stroke({ width: 1.5, color: 0x1a120a, alpha: 0.35 });
  }

  // ---------------------------------------------------------------------------
  // Units

  private figureOf(u: BattleUnit): BattleFigure {
    return new BattleFigure(u.facing === 1 ? 1 : -1, Math.floor(hash2(u.id, u.side, 0) * 6), this.anims, () => this.speed);
  }

  private addUnit(u: BattleUnit, { count = u.count, patience }: { count?: number; patience?: number } = {}): UnitView {
    this.fallen.raise(u.id);
    const root = new Container();
    const color = SIDE_COLORS[u.side];
    const figure = this.figureOf(u);
    figure.guarding = u.defending;

    const base = new Graphics().ellipse(0, 0, R * 0.62, R * 0.3).fill({ color: 0x000000, alpha: 0.3 });
    base.ellipse(0, 0, R * 0.62, R * 0.3).stroke({ width: 3, color, alpha: 0.9 });
    root.addChild(base);
    root.addChild(figure.body);

    const badge = new BattleBadge(this.badges);
    badge.scale.set(badgeScale(this.field.scale.x));
    root.addChild(badge);
    const view: UnitView = {
      id: u.id,
      unit: u,
      side: u.side,
      root,
      badge,
      figure,
      count,
      facing: u.facing,
      dressed: Promise.resolve(),
    };
    // The body is built once its atlas has loaded.
    view.dressed = this.dress(figure, u, patience);
    this.views.set(u.id, view);
    this.refreshBadge(u);
    this.place(u);
    this.unitLayer.addChild(root);
    return view;
  }

  private refreshBadge(u: BattleUnit): void {
    const v = this.views.get(u.id);
    if (!v) return;
    v.badge.visible = v.count > 0;
    v.badge.show({ count: v.count, side: u.side, mark: this.markOf(u), spell: u.effects.some((e) => e.source.kind === "spell") });
  }

  /** The badges keep a readable size on the screen whatever the scale of the field (battleBadge.ts). */
  private scaleBadges(): void {
    for (const v of this.views.values()) v.badge.scale.set(badgeScale(this.field.scale.x));
    this.banners.rescale(this.field.scale.x);
    this.zones.rescale(this.field.scale.x);
    this.aimed.rescale(this.field.scale.x);
  }

  /** The point its figure stands or lies on: the middle of all the hexes a unit occupies, a little toward the viewer. */
  private footOf(u: BattleUnit): { x: number; y: number } {
    const c = BattleScene.centerOf(occupiedHexes(u));
    return { x: c.x, y: c.y + R * 0.35 };
  }

  /** Puts a unit over all the hexes it occupies; its count badge sits on the side it looks toward. */
  private place(u: BattleUnit): void {
    const v = this.views.get(u.id);
    if (!v) return;
    const foot = this.footOf(u);
    v.unit = u;
    v.root.position.set(foot.x, foot.y);
    v.root.zIndex = foot.y - R * 0.35 + 1;
    this.stand(v, u);
  }

  /** The stack has turned round where it stands: a two-hex one keeps its two hexes, and the badge goes to the other side. */
  private stand(v: UnitView, u: BattleUnit): void {
    v.facing = u.facing;
    v.badge.position.set(u.facing === 1 ? R * 0.55 : -R * 0.55, R * 0.12);
  }

  /** The battle whose events are shown from now on: its list holds every stack they name. */
  follow(b: BattleState): void {
    this.battle = b;
  }

  /**
   * Puts every unit where the state says, the fallen lying (no animation); draws units that joined (summoned) and the
   * spell obstacles. The end of the battle takes back those raised for it only: they stay as the player saw them.
   */
  sync(b: BattleState): void {
    this.battle = b;
    for (const u of b.units) {
      if (u.count <= 0) {
        if (b.winner === null && this.dropView(u.id)) void this.layDown(u);
        continue;
      }
      const v = this.views.get(u.id) ?? this.addUnit(u);
      if (b.winner === null || u.lowestCount === undefined) v.count = u.count;
      this.place(u);
      this.refreshBadge(u);
      if (v.figure.guarding !== u.defending) {
        v.figure.guarding = u.defending;
        this.rest(v);
      }
    }
    this.banners.sync(BattleScene.bearers(b));
    this.drawSpellObstacles();
    this.drawSiege();
  }

  // ---------------------------------------------------------------------------
  // The heroes' banners (battleBanner.ts)

  /** The stack that carries each side's banner. */
  private static bearers = (b: BattleState): [number | null, number | null] => [bannerBearer(b, 0)?.id ?? null, bannerBearer(b, 1)?.id ?? null];

  private stackPlace = (unitId: number): StackPlace | null => {
    const v = this.views.get(unitId);
    return v ? { x: v.root.x, y: v.root.y, look: v.figure.look, hexes: this.battle.units.find((u) => u.id === unitId)?.size ?? 1 } : null;
  };

  /** Outlines the hexes a banner reaches (none: clears). */
  showBanner(hexes: Hex[]): void {
    this.banners.show(hexes);
  }

  async animateBannerPass(side: Side, unitId: number): Promise<void> {
    await this.ready;
    await this.banners.pass(side, unitId, this.stackPlace(unitId), (ms, step) => this.tween(ms, step));
  }

  async animateBannerFall(side: Side, text: string): Promise<void> {
    await this.ready;
    const at = this.banners.placeOf(side);
    this.floatText(at.x, at.y - 60, text, BANNER_TEXT_COLORS.fallen);
    await this.banners.fall(side, (ms, step) => this.tween(ms, step));
  }

  // ---------------------------------------------------------------------------
  // Heroes and the siege

  /** Draws each side's hero on the strip beside its edge (null: a side without a hero). */
  setHeroes(heroes: (BattleHeroView | null)[]): void {
    for (const side of [0, 1] as const) {
      this.heroViews[side]?.destroy({ children: true });
      this.heroViews[side] = null;
      const h = heroes[side] ?? null;
      this.heroes[side] = h;
      if (!h) continue;
      this.banners.setColor(side, h.color ? PLAYER_COLORS[h.color] : SIDE_COLORS[side]);
      const view = new Container();
      const x = side === 0 ? HERO_X : this.fieldW - HERO_X;
      const y = MARGIN + R + ROW_H * 1.2;
      const plate = new Graphics().ellipse(0, 0, HERO_STRIP * 0.62, HERO_STRIP * 0.22).fill({ color: 0x000000, alpha: 0.35 });
      plate.ellipse(0, 0, HERO_STRIP * 0.62, HERO_STRIP * 0.22).stroke({ width: 3, color: SIDE_COLORS[side], alpha: 0.95 });
      view.addChild(plate);
      view.position.set(x, y);
      this.heroLayer.addChild(view);
      this.heroViews[side] = view;
      this.dressHero(side);
    }
  }

  /**
   * Adds the painted figure to a side's hero view once the battlefield atlas has
   * loaded: the baked shadow, the horse and rider facing the field (`_l` for the
   * right-hand side, its own art) and the banner tinted with the side's colour.
   */
  private dressHero(side: Side): void {
    const view = this.heroViews[side];
    const h = this.heroes[side];
    const art = this.battlefield;
    if (!view || view.destroyed || !h || !art || view.children.length > 1) return;
    const name = frame(h.sprite);
    const sfx = side === 1 ? "_l" : "";
    const body = art.textures[`${name}${sfx}`];
    if (!body) return;
    const piece = (tex: Texture | undefined): Sprite | null => {
      if (!tex) return null;
      const s = new Sprite(tex);
      s.scale.set(HERO_SCALE);
      view.addChild(s);
      return s;
    };
    const shadow = piece(art.textures[`${name}_shadow${sfx}`]);
    if (shadow) shadow.alpha = SHADOW_ALPHA;
    piece(body);
    const flag = piece(art.textures[`${name}_flag${sfx}`]);
    if (flag) flag.tint = SIDE_COLORS[side];
  }

  /** The hero leaves the field (a retreat or a surrender): it fades out toward its edge. */
  async animateHeroLeaves(side: Side): Promise<void> {
    const v = this.heroViews[side];
    if (!v) return;
    const x0 = v.x;
    await this.tween(600, (t) => {
      v.x = x0 + (side === 0 ? -1 : 1) * t * HERO_STRIP * 0.6;
      v.alpha = 1 - t;
    });
    v.visible = false;
  }

  /**
   * The fortification from SiegeState and its layout: wall segments intact,
   * damaged (fewer hp) or in rubble, the gate (shut or broken), the fixed wall
   * pieces, the tower and any moat hexes; small pips show each part's hp.
   */
  private drawSiege(): void {
    for (const c of this.siegeLayer.removeChildren()) c.destroy({ children: true });
    const siege = this.battle.siege;
    if (!siege) return;
    const layout = SIEGE_LAYOUTS.standard;
    const at = (i: number): Hex => ({ x: i % this.battle.width, y: Math.floor(i / this.battle.width) });
    // Plinths, moat and rubble under the sprites; hp pips and cracks over them.
    const g = new Graphics();
    const top = new Graphics();
    this.siegeLayer.addChild(g);
    for (const i of siege.moat) this.hexPath(g, at(i), 2).fill({ color: 0x2b4a6b, alpha: 0.55 });
    const stone = (h: Hex, color: number, alpha = 1) => this.hexPath(g, h, 3).fill({ color, alpha }).stroke({ width: 2, color: 0x2a2219, alpha: 0.9 });
    for (const i of layout.fixed ?? []) stone(at(i), 0x8a8172);
    const pips = (h: Hex, hp: number, max: number) => {
      const c = BattleScene.center(h);
      for (let k = 0; k < max; k++) {
        top.circle(c.x - ((max - 1) * 7) / 2 + k * 7, c.y + R * 0.62, 2.6).fill(k < hp ? 0xe9c46a : 0x3a2f24).stroke({ width: 1, color: 0x1a120a });
      }
    };
    // The painted piece (from the battlefield atlas, once loaded) over its shadow, anchored on the hex.
    const piece = (h: Hex, frame: string) => {
      const art = this.battlefield;
      const tex = art?.textures[SIEGE_FRAMES[frame]];
      if (!art || !tex) return;
      const c = BattleScene.center(h);
      const shadow = art.textures[`${SIEGE_FRAMES[frame]}_shadow`];
      if (shadow) {
        const sh = new Sprite(shadow);
        sh.alpha = SHADOW_ALPHA;
        sh.position.set(c.x, c.y + R * 0.1);
        this.siegeLayer.addChild(sh);
      }
      const s = new Sprite(tex);
      s.position.set(c.x, c.y + R * 0.1);
      this.siegeLayer.addChild(s);
    };
    const part = (h: Hex, frame: string, broken: string, hp: number, max: number) => {
      if (hp <= 0) {
        piece(h, broken);
        return;
      }
      stone(h, 0x9b9282);
      piece(h, frame);
      pips(h, hp, max);
    };
    for (const w of siege.walls) for (const i of w.hexes) part(at(i), w.hp < w.maxHp ? "wallDamaged" : "wall", "rubble", w.hp, w.maxHp);
    for (const i of siege.gate.hexes) part(at(i), siege.gate.hp < siege.gate.maxHp ? "gateDamaged" : "gate", "gateDamaged", siege.gate.hp, siege.gate.maxHp);
    for (const tw of layout.towers) {
      const tower = siege.towers.find((x) => x.id === tw.id);
      const hp = tower ? (tower.alive ? tower.hp : 0) : -1;
      if (tower) part(at(tw.hex), hp < TOWER_HP ? "towerDamaged" : "tower", "rubble", hp, TOWER_HP);
    }
    this.siegeLayer.addChild(top);
  }

  /** Outlines the targets of a controlled machine; a label (the catapult's hit chance) is drawn under the hex. */
  markTargets(targets: { hex: Hex; label?: string }[]): void {
    for (const c of this.targetLayer.removeChildren()) c.destroy({ children: true });
    if (targets.length === 0) return;
    const g = new Graphics();
    this.targetLayer.addChild(g);
    for (const tg of targets) {
      this.hexPath(g, tg.hex, 4).stroke({ width: 2.5, color: 0x8fdc8f, alpha: 0.9 });
      if (!tg.label) continue;
      const c = BattleScene.center(tg.hex);
      const label = new Text({
        text: tg.label,
        style: { fontFamily: FONT, fontSize: 13, fontWeight: "700", fill: 0xfff6dc, stroke: { color: 0x1a0d0a, width: 4 }, padding: 4 },
        anchor: 0.5,
        resolution: 2,
      });
      label.position.set(c.x, c.y - R * 0.95);
      this.targetLayer.addChild(label);
    }
  }

  /** Tactics phase: the strip of allowed columns of the side, and the picked stack. */
  showTactics(side: Side, columns: number, picked: number | null): void {
    const g = this.zoneG;
    g.clear();
    const w = this.battle.width;
    for (let y = 0; y < this.battle.height; y++)
      for (let x = 0; x < w; x++) {
        const inStrip = side === 0 ? x < columns : x >= w - columns;
        if (inStrip) this.hexPath(g, { x, y }, 2).fill({ color: 0x8fdc8f, alpha: 0.16 }).stroke({ width: 1.5, color: 0x8fdc8f, alpha: 0.55 });
      }
    const u = picked === null ? undefined : this.battle.units.find((x) => x.id === picked);
    if (u) for (const h of occupiedHexes(u)) this.hexPath(g, h, 2).fill({ color: 0xe9c46a, alpha: 0.25 }).stroke({ width: 2.5, color: 0xffd76a });
  }

  /** The field point of a siege part (its first hex, or the tower's layout hex). */
  private partPoint(id: string): { x: number; y: number } | null {
    const siege = this.battle.siege;
    if (!siege) return null;
    const w = this.battle.width;
    const i = id === "gate" ? siege.gate.hexes[0] : (siege.walls.find((x) => x.id === id)?.hexes[0] ?? SIEGE_LAYOUTS.standard.towers.find((x) => x.id === id)?.hex);
    return i === undefined ? null : BattleScene.center({ x: i % w, y: Math.floor(i / w) });
  }

  /** A catapult stone arcs from the attackers' edge to the struck part; a miss lands beside its aim. */
  async animateCatapult(aim: string, struck: string, hit: boolean): Promise<void> {
    await this.ready;
    const to = this.partPoint(struck) ?? this.partPoint(aim);
    if (!to) return;
    const catapult = this.battle.units.find((u) => u.machine === "catapult" && u.count > 0);
    const fromHex = catapult ? { x: catapult.x, y: catapult.y } : { x: 0, y: 5 };
    const from = BattleScene.center(fromHex);
    // The catapult's arm swings; the stone leaves at the top of the swing.
    const v = catapult ? this.views.get(catapult.id) : undefined;
    let shot: Promise<void> = Promise.resolve();
    if (v?.figure.anim) {
      shot = v.figure.play("shoot");
      await this.untilMark(v, "shoot", shot);
    }
    const start = v ? { x: v.root.x, y: v.root.y - 56 } : from;
    const dist = Math.hypot(to.x - start.x, to.y - start.y);
    await this.fly(MACHINE_ANIMATIONS.catapult.projectile ?? PROJECTILES.stone, start, to, dist * 0.35, 300 + dist * 0.5, true);
    this.floatText(to.x, to.y - 20, hit ? "✦" : "·", hit ? 0xffd0c0 : 0xbfb6a0);
    await Promise.all([shot, this.tween(200, () => {})]);
    if (v?.figure.anim) this.rest(v);
  }

  /** An arrow flies from the town's tower to the unit. */
  async animateTowerShot(tower: string, targetId: number): Promise<void> {
    await this.ready;
    const from = this.partPoint(tower);
    const v = this.views.get(targetId);
    if (!from || !v) return;
    const to = { x: v.root.x, y: v.root.y - 22 };
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    await this.fly(TOWER_PROJECTILE, { x: from.x, y: from.y - 60 }, to, dist * 0.08, 120 + dist * 0.6);
  }

  /** The spell obstacles side 0 sees: its own and the revealed ones of the enemy. */
  private drawSpellObstacles(): void {
    const g = this.obstacleG;
    g.clear();
    for (const c of this.obstacleLayer.removeChildren()) {
      if (c instanceof AnimatedSprite) this.anims.delete(c);
      c.destroy({ children: true });
    }
    const art = this.battlefield;
    for (const o of this.battle.spellObstacles ?? []) {
      if (o.side !== 0 && !o.revealed) continue;
      const h = { x: o.hex % this.battle.width, y: Math.floor(o.hex / this.battle.width) };
      const color = SPELL_OBSTACLE_COLORS[o.obstacle] ?? 0xbfb6a0;
      const look = SPELL_OBSTACLE_FRAMES[o.obstacle];
      const c = BattleScene.center(h);
      // The hex keeps a faint tint of the obstacle's colour under its painted art.
      const frames = look && art ? (look.animated ? art.animations[look.frame] : art.textures[look.frame] ? [art.textures[look.frame]] : undefined) : undefined;
      if (!look || !art || !frames?.length) {
        this.hexPath(g, h, 3).fill({ color, alpha: 0.45 }).stroke({ width: 2, color, alpha: 0.95 });
        continue;
      }
      this.hexPath(g, h, 3).fill({ color, alpha: 0.14 }).stroke({ width: 1.5, color, alpha: 0.6 });
      const shadow = look.shadow ? art.textures[look.shadow] : undefined;
      if (shadow) {
        const sh = new Sprite(shadow);
        sh.alpha = SHADOW_ALPHA;
        sh.position.set(c.x, c.y);
        this.obstacleLayer.addChild(sh);
      }
      if (look.animated) {
        // The burning loop keeps its phase across redraws.
        const anim = new AnimatedSprite({ textures: frames, autoUpdate: false, updateAnchor: true });
        anim.animationSpeed = (FIRE_FPS * this.speed) / 60;
        anim.gotoAndPlay(Math.floor(this.time * FIRE_FPS + hash2(h.x, h.y, 9) * frames.length) % frames.length);
        anim.position.set(c.x, c.y);
        this.anims.add(anim);
        this.obstacleLayer.addChild(anim);
      } else {
        const s = new Sprite(frames[0]);
        s.position.set(c.x, c.y);
        this.obstacleLayer.addChild(s);
      }
    }
  }

  /** Spell targeting: the valid hexes, the previewed hex and the units the cast would reach (null clears). */
  setSpellPreview(preview: { valid: Hex[]; hex: Hex | null; affected: number[] } | null): void {
    const g = this.spellG;
    g.clear();
    if (!preview) return;
    const c = SPELL_TARGET_COLORS;
    for (const h of preview.valid) this.hexPath(g, h, 4).fill({ color: c.valid, alpha: 0.16 });
    for (const id of preview.affected) {
      const u = this.battle.units.find((x) => x.id === id);
      if (u) for (const h of occupiedHexes(u)) this.hexPath(g, h, 2).fill({ color: c.affected, alpha: 0.38 }).stroke({ width: 3, color: c.affected, alpha: 0.95 });
    }
    if (preview.hex) this.hexPath(g, preview.hex, 2).stroke({ width: 3.5, color: c.preview, alpha: 1 });
  }

  // ---------------------------------------------------------------------------
  // Highlights

  /** Marks the active unit and the hexes it can reach. */
  showTurn(activeId: number, reach: Hex[], playerControlled: boolean): void {
    const g = this.zoneG;
    g.clear();
    if (playerControlled) for (const h of reach) this.hexPath(g, h, 2).fill(reachFill(this.battle.terrain));
    const u = this.battle.units.find((x) => x.id === activeId);
    if (u) for (const h of occupiedHexes(u)) this.hexPath(g, h, 2).fill({ color: 0xe9c46a, alpha: 0.25 }).stroke({ width: 2.5, color: 0xffd76a });
    // A zoomed view brings the player's acting stack onto the screen when it is off it.
    if (!u || !playerControlled) return;
    this.view.keepInView(BattleScene.centerOf(occupiedHexes(u)));
    this.placeField();
  }

  clearTurn(): void {
    this.zoneG.clear();
    this.markTargets([]);
    this.hoverG.clear();
    this.spellG.clear();
    this.markHelpers([], null);
    this.zones.clear();
    this.showAim(null);
  }

  /** The aimed strike: the ghost, the arrow or the line of a shot, the markers and the outlines (null: none). */
  showAim(view: AimView | null): void {
    this.aimed.show(view, this.battle.units);
  }

  /** The enemy zones of the player's turn and where a move is cut short (null: none). */
  showZones(marks: ZoneMarks | null): void {
    this.zones.showZones(marks);
  }

  /** The way of a move of the unit with the head hexes `hexes` (null: none), and the stacks outlined as holders of a zone. */
  showWay(unitId: number, hexes: Hex[] | null, flies: boolean, holders: number[]): void {
    const u = this.battle.units.find((x) => x.id === unitId);
    this.zones.showWay(u && hexes ? { points: [{ x: u.x, y: u.y }, ...hexes].map((h) => BattleScene.centerOf(hexesAt(u.size, u.facing, h))), flies } : null);
    this.zones.showHolders(this.battle.units.filter((x) => x.count > 0 && holders.includes(x.id)).map((x) => occupiedHexes(x)));
  }

  /** The hexes an enemy can get to (none: clears). */
  showThreat(hexes: Hex[]): void {
    this.zones.showThreat(hexes);
  }

  /**
   * Marks the stacks that help an aimed strike on the target (none: clears):
   * every hex of each is outlined, and an arrowhead on its side of the target points
   * at it, so the mark differs from the other highlights by shape too.
   */
  markHelpers(ids: number[], targetId: number | null): void {
    this.helperG.clear();
    this.helperMarksG.clear();
    const target = this.battle.units.find((u) => u.id === targetId);
    if (!target) return;
    const { line, edge } = STRIKE_HELPER_COLORS;
    for (const id of ids) {
      const u = this.battle.units.find((x) => x.id === id);
      if (!u) continue;
      const hexes = occupiedHexes(u);
      for (const h of hexes) this.hexPath(this.helperG, h, 3).stroke({ width: 6, color: edge, alpha: 0.55 });
      for (const h of hexes) this.hexPath(this.helperG, h, 3).fill({ color: line, alpha: 0.16 }).stroke({ width: 3, color: line, alpha: 1 });
      this.arrowhead(hexes.map(BattleScene.center), occupiedHexes(target).map(BattleScene.center));
    }
  }

  /** A slim arrowhead across the edge between the two nearest hex centres, pointing from the first group to the second. */
  private arrowhead(from: { x: number; y: number }[], to: { x: number; y: number }[]): void {
    const pairs = from.flatMap((a) => to.map((b) => ({ a, dx: b.x - a.x, dy: b.y - a.y, d: Math.hypot(b.x - a.x, b.y - a.y) })));
    const { a, dx, dy, d } = pairs.reduce((m, p) => (p.d < m.d ? p : m));
    if (d === 0) return;
    // Along the line between the centres (ux, uy) and across it.
    const [ux, uy] = [dx / d, dy / d];
    const at = (along: number, across: number): [number, number] => [a.x + ux * along - uy * across, a.y + uy * along + ux * across];
    const points = [at(d * 0.34, -R * 0.18), at(d * 0.42, 0), at(d * 0.34, R * 0.18), at(d * 0.7, 0)].flat();
    this.helperMarksG.poly(points).fill({ color: STRIKE_HELPER_COLORS.line }).stroke({ width: 2, color: STRIKE_HELPER_COLORS.edge, alpha: 0.9 });
  }

  setHover(hex: Hex | null, kind: HoverKind, from?: Hex | null): void {
    const g = this.hoverG;
    g.clear();
    if (!hex) return;
    const color = kind === "attack" || kind === "shoot" ? 0xff5a3c : kind === "move" ? 0xfff3c4 : kind === "heal" ? 0x8fdc8f : 0xbfb6a0;
    if (from) this.hexPath(g, from, 3).fill({ color: 0xfff3c4, alpha: 0.25 }).stroke({ width: 2, color: 0xfff3c4, alpha: 0.8 });
    this.hexPath(g, hex, 3).stroke({ width: 2.5, color, alpha: kind === "none" ? 0.35 : 0.9 });
  }

  // ---------------------------------------------------------------------------
  // Animations

  private tween(durationMS: number, fn: (t: number) => void): Promise<void> {
    const d = Math.max(1, durationMS / this.speed);
    let t = 0;
    return new Promise((resolve) => {
      this.tweens.push({
        step: (dt) => {
          t = Math.min(1, t + dt / d);
          fn(t);
          if (t >= 1) resolve();
          return t < 1;
        },
      });
    });
  }

  async animateMove(unitId: number, path: Hex[]): Promise<void> {
    await this.quiet();
    const v = this.views.get(unitId);
    if (!v || path.length === 0) return;
    const { figure } = v;
    // The path lists head hexes; a two-hex unit is drawn between its head and tail. It turns round only when it strikes.
    const u = this.battle.units.find((x) => x.id === unitId);
    const def = u && stackDef(u.creature, u.path);
    const flies = !!def && hasAbility(def, "flying");
    let prev = { x: v.root.x, y: v.root.y };
    const steps = path.map((h) => {
      const c = u ? BattleScene.centerOf(hexesAt(u.size, v.facing, h)) : BattleScene.center(h);
      const from = prev;
      prev = { x: c.x, y: c.y + R * 0.35 };
      const length = Math.hypot(prev.x - from.x, prev.y - from.y);
      // A step may lead over several hexes: a flight, the way back after a strike, a stack placed or carried by a spell.
      return { from, to: prev, length, hexes: Math.max(1, Math.round(length / HEX_W)) };
    });
    const hexMs = figure.hexTime(HEX_W, steps.reduce((n, s) => n + s.hexes, 0));
    let gone = 0;
    for (const { from, to, length, hexes } of steps) {
      const flight = flies && hexes > 1;
      const ms = flight ? figure.flightTime(HEX_W, hexes) : hexMs * hexes;
      // The figure faces the way it steps.
      if (to.x !== from.x) figure.turn(to.x < from.x ? -1 : 1);
      await this.tween(ms, (t) => {
        if (v.root.destroyed) return;
        v.root.position.set(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
        if (flight) figure.fly(ms * t);
        else figure.walk(gone + length * t);
        if (!figure.anim) figure.body.y = -Math.sin(t * Math.PI) * 5;
        v.root.zIndex = v.root.y;
      });
      gone += length;
    }
    this.rest(v);
  }

  /** The stack takes up its defence: it holds the last frame until its next turn. */
  animateDefend(unitId: number): void {
    this.views.get(unitId)?.figure.defend();
  }

  /** A stack appears in the middle of the battle: the playback waits a little for its figure, then something stands in until it comes. */
  async animateSummon(unitId: number): Promise<void> {
    await this.quiet();
    const u = this.battle.units.find((x) => x.id === unitId);
    if (u && !this.views.has(unitId) && !this.fallen.spotOf(unitId)) await this.addUnit(u, { patience: SUMMON_WAIT_MS }).dressed;
  }

  /**
   * The attack (melee) or the shot with its projectile along an arc, then the
   * target's hit: flash, floating numbers, new count; then both stand idle.
   * The cues come at the marked frame of the atlas (a shot: the release there, the hit where it lands), without a mark at the start.
   * An attacker that has fallen in the middle of its own blow strikes the others lying: only what the blow does is shown.
   */
  async animateStrike(attackerId: number, target: BattleUnit, ranged: boolean, damage: number, killed: number, cues: StrikeCues = {}): Promise<void> {
    await this.quiet();
    const a = this.views.get(attackerId);
    const v = this.views.get(target.id);
    if (!a || !v) {
      cues.hit?.();
      return this.showBlow(target, damage, killed);
    }
    const from = { x: a.root.x, y: a.root.y - 22 };
    const to = { x: v.root.x, y: v.root.y - 22 };
    if (to.x !== a.root.x) a.figure.turn(to.x < a.root.x ? -1 : 1);
    if (!ranged) {
      // A melee blow finds both turned to each other.
      const striker = this.battle.units.find((x) => x.id === attackerId);
      if (striker) this.stand(a, striker);
      this.stand(v, target);
      if (v.figure.look !== (target.facing === 1 ? 1 : -1)) this.rest(v);
    }

    const { anim, art } = a.figure;
    const action = ranged ? "shoot" : "attack";
    const marked = a.figure.marked(action);
    if (!marked) cues.hit?.();
    let strike: Promise<void> = Promise.resolve();
    if (anim && (!ranged || art?.shoot)) {
      strike = a.figure.play(action);
      await this.untilMark(a, action, strike);
    }
    if (ranged) {
      if (marked) cues.release?.();
      const start = anim ? { x: a.root.x + a.figure.look * R * 0.45, y: a.root.y - 34 } : from;
      const dist = Math.hypot(to.x - start.x, to.y - start.y);
      await this.fly(art?.projectile, start, to, dist * 0.12, 120 + dist * 0.6, art?.projectile === PROJECTILES.stone);
    } else if (!anim) {
      const { body } = a.figure;
      const dx = (to.x - from.x) * 0.3;
      const dy = (to.y - from.y) * 0.3;
      await this.tween(150, (t) => body.position.set(dx * t, dy * t));
      void this.tween(150, (t) => body.destroyed || body.position.set(dx * (1 - t), dy * (1 - t)));
    }
    if (marked) cues.hit?.();

    await Promise.all([strike, this.showBlow(target, damage, killed)]);
    if (anim) this.rest(a);
  }

  /** What a blow does: the target recoils, the damage rises over it (over its body, when it lies), its badge says how many are left. */
  private async showBlow(target: BattleUnit, damage: number, killed: number): Promise<void> {
    const v = this.views.get(target.id);
    const at = v?.root ?? this.fallen.spotOf(target.id);
    if (!at) return;
    this.floatText(at.x, at.y - 36, killed > 0 ? `−${damage}  (−${killed})` : `−${damage}`, 0xffd0c0);
    if (v) v.count = Math.max(0, v.count - killed);
    this.refreshBadge(target);
    await Promise.all([this.flinch(target.id, !!v && v.count > 0), this.tween(200, () => {})]);
  }

  /** A stack is hit: it recoils (its own animation unless it fell), flashes and shakes, and goes back to its stance. */
  async flinch(unitId: number, lives = (this.battle.units.find((u) => u.id === unitId)?.count ?? 0) > 0): Promise<void> {
    const v = this.views.get(unitId);
    if (!v) return;
    const { figure } = v;
    figure.tint = 0xff8080;
    void this.tween(260, (t) => {
      if (figure.body.destroyed) return;
      figure.body.x = Math.sin(t * Math.PI * 6) * 3 * (1 - t);
      if (t >= 1) figure.tint = 0xffffff;
    });
    if (!figure.anim || !lives) return;
    await figure.play("hit");
    if (figure.action === "hit") this.rest(v);
  }

  /** The death animation; the figure stays lying where it fell. One that has no such movement, and one that leaves no body, fades out. */
  async animateDeath(unitId: number): Promise<void> {
    await this.ready;
    const v = this.views.get(unitId);
    if (!v) return;
    const { figure, unit } = v;
    v.count = 0;
    this.refreshBadge(unit);
    figure.turn(unit.facing === 1 ? 1 : -1);
    await figure.play("death");
    const lies = leavesBody(unit) && figure.frames("death") !== null;
    if (!lies)
      await this.tween(350, (t) => {
        v.root.alpha = 1 - t;
        if (!figure.anim) figure.body.rotation = (figure.body.scale.x < 0 ? -1 : 1) * t * 1.2;
      });
    if (this.views.get(unitId) !== v) return;
    void this.layDown(unit, lies ? figure : undefined);
    this.dropView(unitId);
  }

  /**
   * Plays the particle-and-flash effect of a battle spell (SPELL_EFFECTS) over the hexes it reaches, in the
   * colour of its school, at the scene's pace; resolves when what it does may be shown. A creature that casts makes its
   * movement first, and the spell leaves at the marked frame.
   */
  async playSpellEffect(spellId: string, targets: Hex[], casterId: number | null = null, cues: StrikeCues = {}): Promise<void> {
    await this.quiet();
    const v = casterId === null ? undefined : this.views.get(casterId);
    const marked = v?.figure.marked("cast") ?? false;
    if (v && marked) {
      const pose = v.figure.play("cast");
      this.tail = pose.then(() => (v.figure.action === "cast" ? this.rest(v) : undefined));
      await this.untilMark(v, "cast", pose);
    }
    cues.release?.();
    const effect: EffectId | undefined = SPELL_EFFECTS[spellId];
    if (!effect || this.destroyed) return;
    const school = (SPELLS as Record<string, SpellDef | undefined>)[spellId]?.schools[0];
    const color = school ? SCHOOL_COLORS[school] : 0xffffff;
    const over = playSpellEffect(this.fxLayer, effect, targets.map((h) => BattleScene.center(h)), { color, speed: this.speed });
    // A bolt that jumps from one to the next has to come first; the others are at once where they act.
    if (marked && effect !== "chain") this.tail = Promise.all([this.tail, over]).then(() => undefined);
    else await over;
  }

  /**
   * The breather turns to the line and breathes along the hexes from the marked frame of its breath (without one: an
   * attack pose, the jet at once); resolves when the breath has come to the end of the line.
   */
  async animateBreath(unitId: number, element: string, hexes: Hex[], cues: StrikeCues = {}): Promise<void> {
    await this.quiet();
    const v = this.views.get(unitId);
    if (!v || hexes.length === 0 || this.destroyed) return cues.release?.();
    const line = hexes.map((h) => BattleScene.center(h));
    const end = line[line.length - 1];
    if (end.x !== v.root.x) v.figure.turn(end.x < v.root.x ? -1 : 1);
    const marked = v.figure.marked("breath");
    const action = marked ? "breath" : "attack";
    const pose = v.figure.play(action);
    if (marked) await this.untilMark(v, action, pose);
    if (this.destroyed) return;
    cues.release?.();
    // The jet leaves the mouth of the marked frame, or without one from before the first hex, whose own middle it passes,
    // and ends a little past the last one.
    const [first, next] = [line[0], line[1] ?? { x: line[0].x * 2 - v.root.x, y: line[0].y * 2 - (v.root.y - R * 0.35) }];
    const d = Math.hypot(next.x - first.x, next.y - first.y) || 1;
    const [ux, uy] = [(next.x - first.x) / d, (next.y - first.y) / d];
    const mouth = marked ? v.figure.art?.mouth : undefined;
    const from = mouth ? { x: v.root.x + v.figure.look * mouth[0], y: v.root.y - mouth[1] } : { x: first.x - ux * R * 1.3, y: first.y - uy * R * 1.3 };
    await new Promise<void>((landed) => {
      const jet = playBreath(this.fxLayer, element, from, { x: end.x + ux * R * 0.5, y: end.y + uy * R * 0.5 }, { width: HEX_W, speed: this.speed, landed: marked ? landed : undefined });
      this.tail = Promise.all([jet, pose]).then(() => {
        if (v.figure.action === action) this.rest(v);
        landed();
      });
    });
  }

  pulse(unitId: number, color: number, text: string): void {
    const at = this.views.get(unitId)?.root ?? this.fallen.spotOf(unitId);
    if (at) this.floatText(at.x, at.y - 50, text, color);
  }

  private floatText(x: number, y: number, text: string, color: number): void {
    const t = new Text({
      text,
      style: { fontFamily: FONT, fontSize: 16, fontWeight: "700", fill: color, stroke: { color: 0x1a0d0a, width: 4 }, padding: 4 },
      anchor: 0.5,
      resolution: 2,
    });
    // Numbers of one strike at stacks that stand side by side do not cover each other: the later one goes higher.
    for (const other of [...this.floats].sort((a, b) => b.y - a.y)) if (Math.abs(other.x - x) < (other.width + t.width) / 2 && Math.abs(other.y - y) < FLOAT_LINE) y = other.y - FLOAT_LINE;
    this.floats.add(t);
    t.position.set(x, y);
    this.fxLayer.addChild(t);
    void this.tween(900, (k) => {
      t.y = y - k * 26;
      t.alpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
    }).then(() => (this.floats.delete(t), t.destroy()));
  }

  // ---------------------------------------------------------------------------
  // Frame loop

  tick(deltaMS: number): void {
    this.time += deltaMS / 1000;
    // A new pace (auto battle, the speed setting) applies to what is playing.
    if (this.speed !== this.animSpeed) {
      for (const a of this.anims) a.animationSpeed *= this.speed / this.animSpeed;
      this.animSpeed = this.speed;
    }
    const ticker = { deltaTime: deltaMS / (1000 / 60) } as Ticker;
    for (const a of this.anims) if (!a.destroyed) a.update(ticker);
    if (this.view.step(deltaMS)) this.placeField();
    if (this.tweens.length) this.tweens = this.tweens.filter((tw) => tw.step(deltaMS));
    this.banners.follow(this.stackPlace);
  }

  destroy(): void {
    this.destroyed = true;
    if (import.meta.env.DEV) delete (globalThis as { __battleScene?: unknown }).__battleScene;
    this.tweens = [];
    for (const v of this.views.values()) v.figure.finish();
    this.views.clear();
    for (const a of this.anims) if (!a.destroyed) a.destroy();
    this.anims.clear();
    this.root.destroy({ children: true });
    // Nothing draws from the atlases any more.
    this.lease.release();
  }
}

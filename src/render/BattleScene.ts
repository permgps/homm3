// Draws a tactical battle inside the map renderer's PixiJS application.
// Like MapRenderer it knows no rules: it shows a BattleState, highlights what
// it is told to, plays animations for battle events and reports the hex under
// the pointer.
//
// Creatures and war machines are the painted animations of
// public/assets/creatures (scripts/paint-creatures.mjs): the scene loads the
// battlefield atlas and the faction atlases of the creatures present when it is
// built (`ready`), not at app start. Each unit is an AnimatedSprite over its
// baked shadow; the left-facing frames are their own art (`_l`), so the light
// stays at the top left. The animations advance on the scene's tick, scaled by
// `speed`. Each side's hero stands on the strip beside its edge as the mounted
// figure of its class from the battlefield atlas, its banner tinted with the
// side's colour.
import { AnimatedSprite, Assets, Container, Graphics, Sprite, Text, TilingSprite, type Spritesheet, type Texture, type Ticker } from "pixi.js";
import { SIEGE_LAYOUTS, SPELLS, TOWER_HP, bannerBearer, hash2, hexesAt, occupiedHexes, veteranRank, type BattleState, type BattleUnit, type Hex, type PlayerColor, type Side, type SpellDef, type WarMachineId } from "../game";
import {
  BANNER_TEXT_COLORS,
  BATTLEFIELD_ATLAS,
  BATTLE_BANNER_ATLAS,
  BATTLE_PAINTED_ATLAS,
  BATTLE_RELIEF_ATLAS,
  CREATURE_ANIMATIONS,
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
  frame,
  type CreatureAnimations,
} from "./sprites";
import { BadgeLayers, BattleBadge, badgeScale } from "./battleBadge";
import { BattleBanners, type StackPlace } from "./battleBanner";
import { missingTexture } from "./missingTexture";
import { drawBattleRelief } from "./battleRelief";
import { BattleZones, type ZoneMarks } from "./battle/battleZones";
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
/** Margin kept around the hexes on phones, where every pixel counts. */
const COMPACT_MARGIN = 6;
/** Hex width (screen px) of the most enlarged phone view: above the 44 px touch target. */
const MAX_HEX_PX = 60;
/** A pinch that leaves the field within this factor of its fitted view snaps back to the fit. */
const ZOOM_SNAP = 1.03;

/** How the field is fitted: desktop (centered, full margin), compact (thin margin), portrait (thin, top-aligned). */
export type BattleFit = "desktop" | "compact" | "portrait";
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

const BASE = import.meta.env.BASE_URL;

/** Frames per second of each painted animation at speed 1. */
const FPS = { idle: 7, move: 14, attack: 12, hit: 12, death: 10, shoot: 12 } as const;
type Action = keyof typeof FPS;
/** Opacity of the baked shadows (visual study: 45 %). */
const SHADOW_ALPHA = 0.45;
/** The frame of a shoot animation on which the projectile leaves. */
const RELEASE_FRAME = 3;
/** Frames per second of the burning-ground loop. */
const FIRE_FPS = 9;

interface Tween {
  step(deltaMS: number): boolean;
}

/** A loaded atlas: the textures and animations of all its pages. */
interface AtlasArt {
  textures: Record<string, Texture>;
  animations: Record<string, Texture[]>;
}

interface UnitView {
  id: number;
  side: Side;
  root: Container;
  body: Container;
  badge: BattleBadge;
  /** The painted art, once its atlas has loaded (null: no art, an empty body). */
  anim: AnimatedSprite | null;
  shadow: Sprite | null;
  art: CreatureAnimations | null;
  sheet: AtlasArt | null;
  /** The facing drawn: 1 right, −1 left. */
  look: 1 | -1;
  action: Action | null;
  /** Resolves the promise of the playing one-shot animation (when another replaces it). */
  done: (() => void) | null;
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
  private zones = new BattleZones(BattleScene.center, R);
  private fxLayer = new Container();
  /** Painted spell obstacles over their hex tint. */
  private obstacleLayer = new Container();
  private views = new Map<number, UnitView>();
  private tweens: Tween[] = [];
  /** Every playing AnimatedSprite: advanced by tick(). */
  private anims = new Set<AnimatedSprite>();
  private atlases = new Map<string, Promise<AtlasArt | null>>();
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
  ) {
    this.battle = battle;
    this.field.addChild(
      this.groundLayer,
      this.reliefLayer,
      this.gridG,
      this.obstacleG,
      this.zones.ground,
      this.zoneG,
      this.spellG,
      this.banners.outline,
      this.helperG,
      this.hoverG,
      this.zones.marks,
      this.obstacleLayer,
      this.siegeLayer,
      this.targetLayer,
      this.heroLayer,
      this.unitLayer,
      this.banners,
      this.badges.stars,
      this.badges.numbers,
      this.helperMarksG,
      this.fxLayer,
    );
    this.root.addChild(this.field);
    this.buildGround();
    this.drawGrid();
    this.drawSpellObstacles();
    this.drawSiege();
    for (const u of battle.units) if (u.count > 0) this.addUnit(u);
    // One lookup for the 3D-painted pieces (machines, fire, projectiles, heroes) and the painted stills (siege, obstacles).
    const field = Promise.all([this.loadAtlas(BATTLEFIELD_ATLAS), this.loadAtlas(BATTLE_PAINTED_ATLAS)]).then(([figures, stills]) => {
      if (this.destroyed || !figures) return;
      this.battlefield = stills
        ? { textures: { ...figures.textures, ...stills.textures }, animations: { ...figures.animations, ...stills.animations } }
        : figures;
      this.drawSpellObstacles();
      this.drawSiege();
      this.dressHero(0);
      this.dressHero(1);
    });
    const relief = battle.relief.length
      ? this.loadAtlas(BATTLE_RELIEF_ATLAS).then((art) => {
          if (art && !this.destroyed) drawBattleRelief(this.reliefLayer, battle, art.textures, BattleScene.center, 2 * R);
        })
      : null;
    this.banners.sync(BattleScene.bearers(battle));
    const banner = battle.sides.some((s) => s.banner) ? this.loadAtlas(BATTLE_BANNER_ATLAS).then((art) => (art && !this.destroyed ? this.banners.dress(art.textures) : undefined)) : null;
    this.ready = Promise.all([field, relief, banner, ...[...this.views.values()].map((v) => v.dressed)]).then(() => undefined);
    // Dev builds only: the leak check of the spell effects reads the effects layer from outside.
    if (import.meta.env.DEV) (globalThis as { __battleScene?: { fxCount(): number } }).__battleScene = { fxCount: () => countObjects(this.fxLayer) };
  }

  // ---------------------------------------------------------------------------
  // Painted art

  /** Loads a painted atlas (all its pages) once; null when it fails (the bodies stay empty). */
  private loadAtlas(atlas: string): Promise<AtlasArt | null> {
    let p = this.atlases.get(atlas);
    if (!p) {
      p = Assets.load<Spritesheet>({ src: `${BASE}assets/${atlas}.json`, data: { textureOptions: { autoGenerateMipmaps: true, scaleMode: "linear" } } }).then(
        (sheet) => {
          const art: AtlasArt = { textures: {}, animations: {} };
          for (const page of [sheet, ...(sheet.linkedSheets ?? [])]) {
            Object.assign(art.textures, page.textures);
            Object.assign(art.animations, page.animations);
          }
          return art;
        },
        (err: unknown) => {
          console.warn(`Atlas ${atlas} failed to load`, err);
          return null;
        },
      );
      this.atlases.set(atlas, p);
    }
    return p;
  }

  private static artOf(u: BattleUnit): CreatureAnimations | null {
    return (u.machine ? MACHINE_ANIMATIONS[u.machine as WarMachineId] : CREATURE_ANIMATIONS[u.creature]) ?? null;
  }

  /** The textures of an animation in the view's facing. */
  private framesOf(v: UnitView, name: string): Texture[] | null {
    const a = v.sheet?.animations;
    if (!a) return null;
    return (v.look < 0 ? a[`${name}_l`] : undefined) ?? a[name] ?? null;
  }

  /**
   * Plays one of the view's animations from frame `start`. A loop resolves at
   * once; a one-shot when it ends or another animation replaces it.
   */
  private play(v: UnitView, action: Action, loop = false, start = 0): Promise<void> {
    const anim = v.anim;
    const name = v.art?.[action] ?? v.art?.idle;
    const frames = name ? this.framesOf(v, name) : null;
    if (!anim || anim.destroyed || !frames?.length) return Promise.resolve();
    const prev = v.done;
    v.done = null;
    prev?.();
    anim.textures = frames;
    anim.loop = loop;
    anim.animationSpeed = (FPS[action] * this.speed) / 60;
    anim.onComplete = undefined;
    v.action = action;
    return new Promise((resolve) => {
      if (!loop) {
        const finish = () => {
          if (v.done === finish) v.done = null;
          anim.onComplete = undefined;
          resolve();
        };
        v.done = finish;
        anim.onComplete = finish;
      } else resolve();
      anim.gotoAndPlay(start % frames.length);
    });
  }

  /** Back to the idle loop, facing the unit's own way. */
  private idle(v: UnitView): void {
    const u = this.battle.units.find((x) => x.id === v.id);
    if (u) this.turn(v, u.facing === 1 ? 1 : -1);
    void this.play(v, "idle", true, Math.floor(hash2(v.id, v.side, 0) * 6));
  }

  /** Turns a view to a facing; a playing loop continues on the same frame. */
  private turn(v: UnitView, look: 1 | -1): void {
    if (v.look === look) return;
    v.look = look;
    if (v.shadow && v.sheet && v.art) {
      const id = v.art.idle.slice(0, -"_idle".length);
      const t = v.sheet.textures[look < 0 ? `${id}_shadow_l` : `${id}_shadow`];
      if (t) v.shadow.texture = t;
    }
    if (!v.anim) {
      v.body.scale.x = look;
      return;
    }
    if (v.action && v.anim.loop) void this.play(v, v.action, true, v.anim.currentFrame);
  }

  /** Builds a view's body: the painted animation over its shadow (an empty body without art). */
  private async dress(v: UnitView, u: BattleUnit): Promise<void> {
    const art = BattleScene.artOf(u);
    const sheet = art ? await this.loadAtlas(art.atlas) : null;
    if (this.destroyed || v.root.destroyed) return;
    const idle = art && sheet ? sheet.animations[v.look < 0 ? `${art.idle}_l` : art.idle] : undefined;
    if (art && sheet && idle?.length) {
      const id = art.idle.slice(0, -"_idle".length);
      const shadowTex = sheet.textures[v.look < 0 ? `${id}_shadow_l` : `${id}_shadow`];
      if (shadowTex) {
        v.shadow = new Sprite(shadowTex);
        v.shadow.alpha = SHADOW_ALPHA;
        v.body.addChild(v.shadow);
      }
      const anim = new AnimatedSprite({ textures: idle, autoUpdate: false, updateAnchor: true });
      v.body.addChild(anim);
      v.anim = anim;
      v.art = art;
      v.sheet = sheet;
      this.anims.add(anim);
      this.idle(v);
      return;
    }
    // No painted art (an unknown id or an atlas that failed to load): an empty body.
    v.body.addChild(new Sprite(missingTexture(art?.idle ?? `${u.machine ?? u.creature}_idle`)));
  }

  /** Removes a unit's view and its animation. */
  private dropView(id: number): void {
    const v = this.views.get(id);
    if (!v) return;
    if (v.anim) this.anims.delete(v.anim);
    v.done?.();
    v.root.destroy({ children: true });
    this.views.delete(id);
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

  /** Waits until a playing shoot reaches its release frame (or ends). */
  private untilRelease(v: UnitView, shot: Promise<void>): Promise<void> {
    let over = false;
    void shot.then(() => (over = true));
    return this.until(() => over || !v.anim || v.anim.destroyed || v.anim.currentFrame >= RELEASE_FRAME);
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

  /**
   * Fits the field into the screen; on phones the outer margin is trimmed. A phone view that was zoomed in
   * keeps its zoom and the field point at the screen centre (a resize or rotation), clamped to the new fit.
   */
  layout(width: number, height: number, fit: BattleFit = "desktop"): void {
    const trim = fit === "desktop" ? 0 : MARGIN - COMPACT_MARGIN;
    const coreW = this.fieldW - trim * 2;
    const coreH = this.fieldH - trim * 2;
    const s = Math.min(width / coreW, height / coreH, 1.6);
    const zoom = this.view.zoomable && fit !== "desktop" ? this.field.scale.x / this.view.scale : 1;
    const centre = this.field.toLocal({ x: this.view.width / 2, y: this.view.height / 2 });
    this.view = { scale: s, width, height, trim, top: fit === "portrait", zoomable: fit !== "desktop" };
    this.field.scale.set(s);
    this.field.position.set((width - coreW * s) / 2 - trim * s, (fit === "portrait" ? 0 : (height - coreH * s) / 2) - trim * s);
    if (zoom > 1) {
      const z = Math.min(s * zoom, this.maxScale);
      this.field.scale.set(z);
      this.field.position.set(width / 2 - centre.x * z, height / 2 - centre.y * z);
      this.clampView();
    }
    this.scaleBadges();
    this.backdropSize = { width, height };
    this.drawBackdrop();
  }

  // ---------------------------------------------------------------------------
  // Zoom and pan on phones: the fitted view is the smallest; a pinch enlarges the field up to a hex of
  // MAX_HEX_PX screen px, and a drag pans the enlarged field within the screen. The desktop view stays fitted.

  /** The fitted view of the last layout(): its scale, the screen size and how the field is aligned. */
  private view = { scale: 1, width: 0, height: 0, trim: 0, top: false, zoomable: false };

  /** The largest field scale: a hex MAX_HEX_PX screen px wide (never below the fit). */
  private get maxScale(): number {
    return Math.max(this.view.scale, MAX_HEX_PX / HEX_W);
  }

  /** How many times the field is enlarged over its fitted view (1: fitted). */
  get zoom(): number {
    return this.field.scale.x / this.view.scale;
  }

  /**
   * Zooms the field by `factor` around a screen point (the point stays under the fingers), between the fitted
   * view and MAX_HEX_PX; close to the fit it snaps back to the fitted view. False on the desktop view.
   */
  zoomAt(factor: number, sx: number, sy: number): boolean {
    if (!this.view.zoomable || !(factor > 0)) return false;
    const s0 = this.field.scale.x;
    let s = Math.max(this.view.scale, Math.min(this.maxScale, s0 * factor));
    if (s <= this.view.scale * ZOOM_SNAP) s = this.view.scale;
    if (s === s0) return false;
    const p = this.field.position;
    this.field.position.set(sx - ((sx - p.x) / s0) * s, sy - ((sy - p.y) / s0) * s);
    this.field.scale.set(s);
    this.scaleBadges();
    this.clampView();
    return true;
  }

  /** Moves an enlarged field by a screen offset, clamped so the field keeps covering the screen. */
  panBy(dx: number, dy: number): void {
    if (!this.view.zoomable || this.zoom <= 1) return;
    this.field.position.set(this.field.position.x + dx, this.field.position.y + dy);
    this.clampView();
  }

  /**
   * Keeps the field on the screen: along an axis where the trimmed field is longer than the screen its edges
   * stay outside the screen; where it is shorter, it is placed as the fitted view places it.
   */
  private clampView(): void {
    const { width, height, trim, top } = this.view;
    const s = this.field.scale.x;
    const axis = (pos: number, length: number, screen: number, start: boolean): number => {
      const size = (length - trim * 2) * s;
      const edge = pos + trim * s;
      const placed = size <= screen ? (start ? 0 : (screen - size) / 2) : Math.min(0, Math.max(screen - size, edge));
      return placed - trim * s;
    };
    this.field.position.set(axis(this.field.position.x, this.fieldW, width, false), axis(this.field.position.y, this.fieldH, height, top));
  }

  private backdropSize = { width: 0, height: 0 };
  private backdrop = new Graphics();

  private drawBackdrop(): void {
    if (!this.backdrop.parent) this.root.addChildAt(this.backdrop, 0);
    const { width, height } = this.backdropSize;
    this.backdrop.clear().rect(0, 0, width, height).fill(0x0b0906);
  }

  /**
   * The hex under a screen point, plus its neighbours ordered by how close
   * they are to the pointer (used to pick the side to attack from).
   */
  hexAt(sx: number, sy: number): { hex: Hex; byPointer: Hex[] } | null {
    const p = this.field.toLocal({ x: sx, y: sy });
    // A hero's strip beside the edge reports the hero (its card opens on a tap or a long-press).
    if (p.y >= 0 && p.y <= this.fieldH) {
      if (p.x >= 0 && p.x < MARGIN + HERO_STRIP && this.heroViews[0]) return { hex: HERO_HEX[0], byPointer: [] };
      if (p.x > this.fieldW - MARGIN - HERO_STRIP && p.x <= this.fieldW && this.heroViews[1]) return { hex: HERO_HEX[1], byPointer: [] };
    }
    let best: Hex | null = null;
    let bestD = Infinity;
    for (let y = 0; y < this.battle.height; y++) {
      for (let x = 0; x < this.battle.width; x++) {
        const c = BattleScene.center({ x, y });
        const d = (c.x - p.x) ** 2 + (c.y - p.y) ** 2;
        if (d < bestD) {
          bestD = d;
          best = { x, y };
        }
      }
    }
    if (!best || bestD > R * R) return null;
    const around: Hex[] = [];
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const h = { x: best.x + dx, y: best.y + dy };
        if ((dx || dy) && h.x >= 0 && h.y >= 0 && h.x < this.battle.width && h.y < this.battle.height) around.push(h);
      }
    const dist = (h: Hex) => {
      const c = BattleScene.center(h);
      return (c.x - p.x) ** 2 + (c.y - p.y) ** 2;
    };
    around.sort((a, b) => dist(a) - dist(b));
    return { hex: best, byPointer: around };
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

  private addUnit(u: BattleUnit): void {
    const root = new Container();
    const body = new Container();
    const color = SIDE_COLORS[u.side];

    const base = new Graphics().ellipse(0, 0, R * 0.62, R * 0.3).fill({ color: 0x000000, alpha: 0.3 });
    base.ellipse(0, 0, R * 0.62, R * 0.3).stroke({ width: 3, color, alpha: 0.9 });
    root.addChild(base);
    root.addChild(body);

    const badge = new BattleBadge(this.badges);
    badge.scale.set(badgeScale(this.field.scale.x));
    root.addChild(badge);
    const view: UnitView = {
      id: u.id,
      side: u.side,
      root,
      body,
      badge,
      anim: null,
      shadow: null,
      art: null,
      sheet: null,
      look: u.facing === 1 ? 1 : -1,
      action: null,
      done: null,
      dressed: Promise.resolve(),
    };
    // The body is built once its atlas has loaded.
    view.dressed = this.dress(view, u);
    this.views.set(u.id, view);
    this.refreshBadge(u);
    this.place(u);
    this.unitLayer.addChild(root);
  }

  private refreshBadge(u: BattleUnit): void {
    this.views.get(u.id)?.badge.show({ count: u.count, side: u.side, stars: veteranRank(u.exp), spell: u.effects.some((e) => e.source.kind === "spell") });
  }

  /** The badges keep a readable size on the screen whatever the scale of the field (battleBadge.ts). */
  private scaleBadges(): void {
    for (const v of this.views.values()) v.badge.scale.set(badgeScale(this.field.scale.x));
    this.banners.rescale(this.field.scale.x);
    this.zones.rescale(this.field.scale.x);
  }

  /** Puts a unit over all the hexes it occupies; its count badge sits on the side it looks toward. */
  private place(u: BattleUnit): void {
    const v = this.views.get(u.id);
    if (!v) return;
    const c = BattleScene.centerOf(occupiedHexes(u));
    v.root.position.set(c.x, c.y + R * 0.35);
    v.root.zIndex = c.y + 1;
    v.badge.position.set(u.facing === 1 ? R * 0.55 : -R * 0.55, R * 0.12);
  }

  /** Puts every unit where the state says (no animation); draws units that joined (summoned) and the spell obstacles. */
  sync(b: BattleState): void {
    this.battle = b;
    for (const u of b.units) {
      if (u.count <= 0) {
        this.dropView(u.id);
        continue;
      }
      if (!this.views.has(u.id)) this.addUnit(u);
      this.place(u);
      this.refreshBadge(u);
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
    return v ? { x: v.root.x, y: v.root.y, look: v.look, hexes: this.battle.units.find((u) => u.id === unitId)?.size ?? 1 } : null;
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
    if (v?.anim) {
      shot = this.play(v, "shoot");
      await this.untilRelease(v, shot);
    }
    const start = v ? { x: v.root.x, y: v.root.y - 56 } : from;
    const dist = Math.hypot(to.x - start.x, to.y - start.y);
    await this.fly(MACHINE_ANIMATIONS.catapult.projectile ?? PROJECTILES.stone, start, to, dist * 0.35, 300 + dist * 0.5, true);
    this.floatText(to.x, to.y - 20, hit ? "✦" : "·", hit ? 0xffd0c0 : 0xbfb6a0);
    await Promise.all([shot, this.tween(200, () => {})]);
    if (v?.anim) this.idle(v);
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
    // A zoomed phone view brings the player's acting stack onto the screen when it is off it.
    if (u && playerControlled) this.keepInView(BattleScene.centerOf(occupiedHexes(u)));
  }

  /** Pans an enlarged field so a field point lies at least a hex inside the screen (centred when it was not). */
  private keepInView(c: { x: number; y: number }): void {
    if (!this.view.zoomable || this.zoom <= 1) return;
    const s = this.field.scale.x;
    const x = this.field.position.x + c.x * s;
    const y = this.field.position.y + c.y * s;
    const m = HEX_W * s;
    const { width, height } = this.view;
    if (x >= m && x <= width - m && y >= m && y <= height - m) return;
    this.panBy(width / 2 - x, height / 2 - y);
  }

  clearTurn(): void {
    this.zoneG.clear();
    this.markTargets([]);
    this.hoverG.clear();
    this.spellG.clear();
    this.markHelpers([], null);
    this.zones.clear();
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
    await this.ready;
    const v = this.views.get(unitId);
    if (!v || path.length === 0) return;
    // The path lists head hexes; a two-hex unit is drawn between its head and tail.
    const u = this.battle.units.find((x) => x.id === unitId);
    let prev = { x: v.root.x, y: v.root.y };
    void this.play(v, "move", true);
    for (const h of path) {
      const c = u ? BattleScene.centerOf(hexesAt(u.size, u.facing, h)) : BattleScene.center(h);
      const to = { x: c.x, y: c.y + R * 0.35 };
      const from = prev;
      // The figure faces the way it steps.
      if (to.x !== from.x) this.turn(v, to.x < from.x ? -1 : 1);
      await this.tween(120, (t) => {
        v.root.position.set(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
        if (!v.anim) v.body.y = -Math.sin(t * Math.PI) * 5;
        v.root.zIndex = v.root.y;
      });
      prev = to;
    }
    if (v.anim) this.idle(v);
    else v.body.scale.x = 1;
  }

  /**
   * The attack (melee) or the shot with its projectile along an arc, then the
   * target's hit: flash, floating numbers, new count; then both stand idle.
   */
  async animateStrike(attackerId: number, target: BattleUnit, ranged: boolean, damage: number, killed: number): Promise<void> {
    await this.ready;
    const a = this.views.get(attackerId);
    const v = this.views.get(target.id);
    if (!a || !v) return;
    const from = { x: a.root.x, y: a.root.y - 22 };
    const to = { x: v.root.x, y: v.root.y - 22 };
    if (to.x !== a.root.x) this.turn(a, to.x < a.root.x ? -1 : 1);

    let strike: Promise<void> = Promise.resolve();
    if (ranged) {
      if (a.anim && a.art?.shoot) {
        strike = this.play(a, "shoot");
        await this.untilRelease(a, strike);
      }
      const start = a.anim ? { x: a.root.x + a.look * R * 0.45, y: a.root.y - 34 } : from;
      const dist = Math.hypot(to.x - start.x, to.y - start.y);
      await this.fly(a.art?.projectile, start, to, dist * 0.12, 120 + dist * 0.6, a.art?.projectile === PROJECTILES.stone);
    } else if (a.anim) {
      // The blow lands half way through the attack.
      strike = this.play(a, "attack");
      let over = false;
      void strike.then(() => (over = true));
      const anim = a.anim;
      await this.until(() => over || anim.destroyed || anim.currentFrame >= Math.floor(anim.totalFrames / 2));
    } else {
      const dx = (to.x - from.x) * 0.3;
      const dy = (to.y - from.y) * 0.3;
      await this.tween(150, (t) => a.body.position.set(dx * t, dy * t));
      void this.tween(150, (t) => a.body.position.set(dx * (1 - t), dy * (1 - t)));
    }

    // The hit: the target recoils (its own animation unless it fell), flashes and shakes.
    const hit = v.anim && target.count > 0 ? this.play(v, "hit") : Promise.resolve();
    const sprite = (v.anim ?? v.body.children.find((c) => c instanceof Sprite)) as Sprite | undefined;
    if (sprite) sprite.tint = 0xff8080;
    void this.tween(260, (t) => {
      v.body.x = Math.sin(t * Math.PI * 6) * 3 * (1 - t);
      if (t >= 1 && sprite && !sprite.destroyed) sprite.tint = 0xffffff;
    });
    this.floatText(to.x, to.y - 14, killed > 0 ? `−${damage}  (−${killed})` : `−${damage}`, 0xffd0c0);
    this.refreshBadge(target);
    await Promise.all([strike, hit, this.tween(200, () => {})]);
    if (a.anim && this.views.get(attackerId) === a) this.idle(a);
    if (v.anim && target.count > 0 && this.views.get(target.id) === v) this.idle(v);
  }

  /** The death animation (the figure ends on the ground), then it fades out. */
  async animateDeath(unitId: number): Promise<void> {
    await this.ready;
    const v = this.views.get(unitId);
    if (!v) return;
    if (v.anim) await this.play(v, "death");
    await this.tween(350, (t) => {
      v.root.alpha = 1 - t;
      if (!v.anim) v.body.rotation = (v.body.scale.x < 0 ? -1 : 1) * t * 1.2;
    });
    if (this.views.get(unitId) === v) this.dropView(unitId);
  }

  /**
   * Plays the particle-and-flash effect of a battle spell (SPELL_EFFECTS) over the hexes it reaches, in the
   * colour of its school, at the scene's pace; resolves when the effect has destroyed everything it made.
   */
  async playSpellEffect(spellId: string, targets: Hex[]): Promise<void> {
    const effect: EffectId | undefined = SPELL_EFFECTS[spellId];
    if (!effect || this.destroyed) return;
    const school = (SPELLS as Record<string, SpellDef | undefined>)[spellId]?.schools[0];
    const color = school ? SCHOOL_COLORS[school] : 0xffffff;
    await playSpellEffect(this.fxLayer, effect, targets.map((h) => BattleScene.center(h)), { color, speed: this.speed });
  }

  pulse(unitId: number, color: number, text: string): void {
    const v = this.views.get(unitId);
    if (v) this.floatText(v.root.x, v.root.y - 50, text, color);
  }

  private floatText(x: number, y: number, text: string, color: number): void {
    const t = new Text({
      text,
      style: { fontFamily: FONT, fontSize: 16, fontWeight: "700", fill: color, stroke: { color: 0x1a0d0a, width: 4 }, padding: 4 },
      anchor: 0.5,
      resolution: 2,
    });
    t.position.set(x, y);
    this.fxLayer.addChild(t);
    void this.tween(900, (k) => {
      t.y = y - k * 26;
      t.alpha = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
    }).then(() => t.destroy());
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
    if (this.tweens.length) this.tweens = this.tweens.filter((tw) => tw.step(deltaMS));
    this.banners.follow(this.stackPlace);
  }

  destroy(): void {
    this.destroyed = true;
    if (import.meta.env.DEV) delete (globalThis as { __battleScene?: unknown }).__battleScene;
    this.tweens = [];
    for (const v of this.views.values()) v.done?.();
    this.views.clear();
    // The atlases' textures are shared (Assets cache): only the display objects go.
    for (const a of this.anims) if (!a.destroyed) a.destroy();
    this.anims.clear();
    this.root.destroy({ children: true });
  }
}

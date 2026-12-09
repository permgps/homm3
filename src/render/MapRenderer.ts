// Draws the adventure map with PixiJS. Knows nothing about rules: it is told
// what to show (state, selected hero, planned path) and reports input back.
import { AlphaFilter, AnimatedSprite, Application, Assets, Container, Graphics, Sprite, Texture, type Spritesheet } from "pixi.js";
import {
  CREATURES,
  RESOURCE_IDS,
  hash2,
  artifactDef,
  inBounds,
  isExplored,
  isGarrisonHero,
  visibleArmy,
  visibleObjects,
  type BattleState,
  type GameState,
  type Hero,
  type Hex,
  type MapObject,
  type PlannedStep,
  type Point,
} from "../game";
import { BattleScene, type BattleFit } from "./BattleScene";
import { Camera } from "./Camera";
import { GestureTracker, type GestureEvent, type PointerKind } from "./gestures";
import {
  CHEST_SPRITE,
  DWELLING_SPRITES,
  GROUND_TEXTURES,
  HEROES_ATLAS,
  HERO_WALK,
  MAP_ARTIFACT_SPRITES,
  MAP_FLAG,
  MAP_OBJECTS_ATLAS,
  MAP_OBJECT_SPRITES,
  MAP_SPELL_COLORS,
  MINE_SPRITES,
  MONSTER_SPRITES,
  NEUTRAL_COLOR,
  PILE_SPRITES,
  PLAYER_COLORS,
  TILE,
  TOWN_ART,
  frame,
  isPainted,
  isRelief,
  isTree,
  paintedFrame,
  stepDir,
  type Dir8,
} from "./sprites";
import { TerrainLayer, type GroundTextures } from "./TerrainLayer";

const BASE = import.meta.env.BASE_URL;
const ICON_NAMES = [...RESOURCE_IDS];

/** A painted atlas with its linked pages merged: textures and animations by name. */
interface PaintedAtlas {
  textures: Record<string, Texture>;
  animations: Record<string, Texture[]>;
}

/** Frames per second of the map's loops (flags, sails, water, idling monsters). */
const LOOP_FPS = 6;
/** Scale of a wandering monster's battle figure on the map. */
const MONSTER_SCALE = 0.75;
/** Scale of a mounted hero on the map. */
const HERO_SCALE = 1;

/** Loads a painted spritesheet and merges its linked pages (atlas.mjs splits big atlases). */
async function loadPainted(path: string): Promise<PaintedAtlas> {
  const sheet = await Assets.load<Spritesheet>({ src: `${BASE}assets/${path}.json`, data: { textureOptions: { autoGenerateMipmaps: true, scaleMode: "linear" } } });
  const out: PaintedAtlas = { textures: {}, animations: {} };
  for (const s of [sheet, ...(sheet.linkedSheets ?? [])]) {
    Object.assign(out.textures, s.textures);
    Object.assign(out.animations, s.animations);
  }
  return out;
}

/**
 * The player whose eyes the map shows: the human player, also while a computer player moves (its fog, the
 * objects it sees); the current player when no human plays.
 */
function viewerOf(state: GameState): number {
  return state.players.find((p) => p.isHuman)?.id ?? state.currentPlayer;
}

export type PathTargetKind = "move" | "visit" | "attack";

export interface BattleHit {
  hex: Hex;
  /** Neighbouring hexes, closest to the pointer first. */
  byPointer: Hex[];
}

export interface BattleInput {
  /** Mouse hover (touch has no hover). */
  onHover(hit: BattleHit | null): void;
  /** Mouse click: 0 left (act), 2 right (info). */
  onClick(hit: BattleHit, button: number): void;
  /** Finger tap: preview first, act on a confirming tap. Falls back to a left click. */
  onTap?(hit: BattleHit): void;
  /** Finger long-press: unit info. Falls back to a right click. */
  onLongPress?(hit: BattleHit): void;
}

export interface RendererCallbacks {
  onTileClick(x: number, y: number): void;
  onTileInfo(x: number, y: number, screenX: number, screenY: number): void;
  onTileHover(tile: Point | null): void;
  onCameraChange(): void;
  /** A long-press was recognised (for a short vibration). */
  onLongPress?(): void;
}

interface Tween {
  /** Returns false when finished. */
  step(deltaMS: number): boolean;
}

interface ObjectView {
  key: string;
  root: Container;
  /** Cast shadows of the object, in the shared shadow layer. */
  shade: Container | null;
}

/** Ground points of 1–3 trees within one tile, relative to its bottom centre. */
const TREE_SLOTS: [number, number][][] = [
  [],
  [[0, -26]],
  [
    [-14, -36],
    [13, -12],
  ],
  [
    [-17, -44],
    [16, -36],
    [-1, -10],
  ],
];

export class MapRenderer {
  readonly app = new Application();
  camera!: Camera;
  /** Seconds since start; drives idle animations. */
  private time = 0;
  private initPromise: Promise<void> | null = null;
  private destroyed = false;
  private host!: HTMLElement;
  private cb!: RendererCallbacks;
  private sheet!: Spritesheet;
  private icons: Record<string, Texture> = {};

  private world = new Container({ isRenderGroup: true });
  private terrainLayer = new Container();
  /** Tree shadows: flattened by one AlphaFilter so overlapping shadows don't stack. */
  private shadowLayer = new Container({ filters: [new AlphaFilter({ alpha: 0.42 })] });
  private nature!: Spritesheet;
  private relief!: Spritesheet;
  /** The painted heroes and map objects (scripts/paint-heroes.mjs, scripts/paint-map-objects.mjs). */
  private heroArt!: PaintedAtlas;
  private objectArt!: PaintedAtlas;
  /** The direction each hero on the map faces (its last step; east before the first). */
  private facing = new Map<number, Dir8>();
  private terrain: TerrainLayer | null = null;
  private ground!: GroundTextures;
  private gridG = new Graphics();
  private entityLayer = new Container({ sortableChildren: true });
  private pathG = new Graphics();
  private hoverG = new Graphics();
  /** The previewed tile of a map jump (spell targeting). */
  private spellG = new Graphics();
  /** Objects a reveal shows beyond the fog: drawn above it. */
  private revealLayer = new Container({ sortableChildren: true });
  private fogCanvas = document.createElement("canvas");
  private fogSprite: Sprite | null = null;

  private objectViews = new Map<number, ObjectView>();
  private heroViews = new Map<number, Container>();
  private animated: { node: Container; kind: "bob" | "flicker" | "pulse"; phase: number; baseY: number }[] = [];
  private tweens: Tween[] = [];
  private state: GameState | null = null;
  private playerColors: number[] = [];

  /** Last mouse position over the canvas (hover, edge scrolling). Touch has no hover. */
  private pointer = { x: 0, y: 0, inside: false };
  private gestures = new GestureTracker();
  /** Device of the last pointer event: edge scrolling and hover follow the mouse only. */
  private lastPointer: PointerKind = "mouse";
  private maxResolution = 2;
  private battleFit: BattleFit = "desktop";
  private keys = new Set<string>();
  private hoverTile: Point | null = null;
  edgeScroll = true;
  private cleanup: (() => void)[] = [];
  private battle: { scene: BattleScene; input: BattleInput } | null = null;

  init(host: HTMLElement, cb: RendererCallbacks): Promise<void> {
    this.host = host;
    this.cb = cb;
    this.initPromise = this.doInit();
    return this.initPromise;
  }

  private async doInit(): Promise<void> {
    await this.app.init({
      resizeTo: this.host,
      background: 0x07080b,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, this.maxResolution),
    });
    if (this.destroyed) return;
    this.host.appendChild(this.app.canvas);
    this.app.canvas.style.display = "block";

    const observer = new ResizeObserver(() => this.app.queueResize());
    observer.observe(this.host);
    this.cleanup.push(() => observer.disconnect());

    this.sheet = await Assets.load<Spritesheet>(`${BASE}assets/atlas/medieval@2x.json`);
    // A missing icon must not break the map: fall back to an empty texture.
    const icons = await Promise.allSettled(
      ICON_NAMES.map((n) => Assets.load<Texture>({ src: `${BASE}assets/icons/${n}.svg`, data: { resolution: 2 } })),
    );
    ICON_NAMES.forEach((n, i) => {
      const r = icons[i];
      if (r.status === "fulfilled") this.icons[n] = r.value;
      else {
        console.warn(`Icon ${n} failed to load`, r.reason);
        this.icons[n] = Texture.WHITE;
      }
    });
    const groundEntries = Object.entries(GROUND_TEXTURES) as [keyof GroundTextures, string][];
    const ground = await Promise.all(
      groundEntries.map(([, file]) =>
        Assets.load<Texture>({
          src: `${BASE}assets/${file}`,
          data: { addressMode: "repeat", autoGenerateMipmaps: true, scaleMode: "linear", maxAnisotropy: 8 },
        }),
      ),
    );
    this.ground = Object.fromEntries(groundEntries.map(([k], i) => [k, ground[i]])) as GroundTextures;
    [this.nature, this.relief] = await Promise.all(
      ["nature", "relief"].map((name) =>
        Assets.load<Spritesheet>({
          src: `${BASE}assets/${name}/${name}.json`,
          data: { textureOptions: { autoGenerateMipmaps: true, scaleMode: "linear" } },
        }),
      ),
    );
    [this.heroArt, this.objectArt] = await Promise.all([loadPainted(HEROES_ATLAS), loadPainted(MAP_OBJECTS_ATLAS)]);
    if (this.destroyed) return;

    this.gridG.visible = false;
    this.world.addChild(this.terrainLayer, this.gridG, this.shadowLayer, this.entityLayer, this.pathG, this.hoverG, this.spellG);
    this.app.stage.addChild(this.world);
    this.camera = new Camera(this.world, 1, 1);
    this.camera.resize(this.app.screen.width, this.app.screen.height);
    this.app.renderer.on("resize", (w: number, h: number) => {
      this.camera.resize(w, h);
      this.camera.apply();
      this.battle?.scene.layout(w, h, this.battleFit);
      this.cb.onCameraChange();
    });

    this.bindInput();
    this.app.ticker.add((t) => this.tick(t.deltaMS));
  }

  destroy(): void {
    this.destroyed = true;
    for (const fn of this.cleanup) fn();
    this.initPromise?.then(() => {
      this.app.destroy({ removeView: true, releaseGlobalResources: true }, { children: true });
    });
  }

  // ---------------------------------------------------------------------------
  // Building the scene

  /** Full rebuild for a new or loaded game. */
  setState(state: GameState): void {
    this.state = state;
    this.playerColors = state.players.map((p) => PLAYER_COLORS[p.color]);
    this.terrain?.destroy();
    this.terrain = null;
    for (const v of this.objectViews.values()) this.destroyView(v);
    for (const v of this.heroViews.values()) v.destroy({ children: true });
    this.objectViews.clear();
    this.heroViews.clear();
    this.facing.clear();
    this.animated = [];
    this.tweens = [];

    const forest = new Uint8Array(state.map.width * state.map.height);
    for (const o of state.objects)
      if (o.kind === "obstacle" && o.sprites.some((n) => isTree(n) && n !== "bush")) forest[o.y * state.map.width + o.x] = 1;
    this.terrain = new TerrainLayer(state.map, this.ground, forest);
    this.terrainLayer.addChild(this.terrain.mesh);
    this.drawGrid(state);
    this.buildFog(state);
    this.syncObjects(state);
    this.syncHeroes(state, null);

    this.camera.setWorldSize(state.map.width * TILE, state.map.height * TILE);
    this.camera.apply();
  }

  private drawGrid(state: GameState): void {
    const g = this.gridG;
    g.clear();
    const { width, height } = state.map;
    for (let x = 0; x <= width; x++) g.moveTo(x * TILE, 0).lineTo(x * TILE, height * TILE);
    for (let y = 0; y <= height; y++) g.moveTo(0, y * TILE).lineTo(width * TILE, y * TILE);
    g.stroke({ width: 1, color: 0x000000, alpha: 0.18 });
  }

  setGridVisible(visible: boolean): void {
    this.gridG.visible = visible;
  }

  // ---------------------------------------------------------------------------
  // Fog of war: one pixel block per tile in a small canvas, stretched with
  // linear filtering so that the edges come out soft for free.

  private static readonly FOG_PX = 2;

  private buildFog(state: GameState): void {
    const { width, height } = state.map;
    this.fogCanvas.width = width * MapRenderer.FOG_PX;
    this.fogCanvas.height = height * MapRenderer.FOG_PX;
    if (this.fogSprite) {
      this.fogSprite.texture.destroy(true);
      this.fogSprite.destroy();
    }
    const texture = Texture.from(this.fogCanvas);
    texture.source.scaleMode = "linear";
    this.fogSprite = new Sprite(texture);
    this.fogSprite.width = width * TILE;
    this.fogSprite.height = height * TILE;
    this.world.addChild(this.fogSprite, this.revealLayer, this.spellG);
    this.updateFog(state);
  }

  updateFog(state: GameState): void {
    if (!this.fogSprite) return;
    const { width, height } = state.map;
    const px = MapRenderer.FOG_PX;
    const ctx = this.fogCanvas.getContext("2d")!;
    const img = ctx.createImageData(width * px, height * px);
    const explored = state.players[viewerOf(state)].explored;
    for (let y = 0; y < height * px; y++) {
      for (let x = 0; x < width * px; x++) {
        const tile = Math.floor(y / px) * width + Math.floor(x / px);
        const o = (y * width * px + x) * 4;
        img.data[o] = 6;
        img.data[o + 1] = 7;
        img.data[o + 2] = 10;
        img.data[o + 3] = explored[tile] ? 0 : 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    this.fogSprite.texture.source.update();
  }

  // ---------------------------------------------------------------------------
  // Objects

  /**
   * Creates, updates and removes object views to match what the human player
   * sees (visibleObjects): objects on explored tiles under the fog layer, the
   * ones a reveal shows beyond the fog above it.
   */
  syncObjects(state: GameState): void {
    this.state = state;
    const alive = new Set<number>();
    const viewer = viewerOf(state);
    const visible = new Set(visibleObjects(state, viewer));
    const player = state.players[viewer];
    for (const obj of state.objects) {
      if (!visible.has(obj.id)) continue;
      alive.add(obj.id);
      const beyondFog = !!player && !isExplored(state.map, player, obj.x, obj.y);
      const key = `${this.objectKey(state, obj)}${beyondFog ? ":revealed" : ""}`;
      const existing = this.objectViews.get(obj.id);
      if (existing && existing.key === key) continue;
      if (existing) this.destroyView(existing);
      const shade = new Container();
      const root = this.buildObject(obj, shade);
      root.position.set(obj.x * TILE + TILE / 2, obj.y * TILE + TILE);
      root.zIndex = obj.y * TILE + TILE - (obj.kind === "decor" ? 40 : 0);
      (beyondFog ? this.revealLayer : this.entityLayer).addChild(root);
      if (shade.children.length) {
        shade.position.copyFrom(root.position);
        this.shadowLayer.addChild(shade);
      } else shade.destroy();
      this.objectViews.set(obj.id, { key, root, shade: shade.destroyed ? null : shade });
    }
    for (const [id, view] of this.objectViews) {
      if (!alive.has(id)) {
        this.destroyView(view);
        this.objectViews.delete(id);
      }
    }
  }

  private destroyView(view: ObjectView): void {
    this.animated = this.animated.filter((a) => !isDescendant(a.node, view.root));
    view.root.destroy({ children: true });
    view.shade?.destroy({ children: true });
  }

  /** A painted tree, bush or rock with its cast shadow; (x, y) is the foot, relative to the object. */
  private addPainted(parent: Container, shade: Container, kind: string, x: number, y: number, pick: number, scale: number): Sprite {
    const name = paintedFrame(kind, pick);
    const sheet = isRelief(kind) ? this.relief : this.nature;
    const s = new Sprite(sheet.textures[name]);
    s.position.set(x, y);
    s.scale.set(scale);
    parent.addChild(s);
    const sh = new Sprite(sheet.textures[`${name}_shadow`]);
    sh.position.set(x, y);
    sh.scale.set(scale);
    shade.addChild(sh);
    return s;
  }

  /**
   * A frame of the map-objects atlas with its cast shadow (`<frame>_shadow`, or `shadow`) in the shadow
   * layer; `anim` swaps the still frame for that looping animation (started at `phase` in [0, 1)).
   */
  private addArt(parent: Container, shade: Container, name: string, o: { anim?: string; shadow?: string; x?: number; y?: number; scale?: number; phase?: number } = {}): Container {
    const body = this.artSprite(name, o.anim, o.phase ?? 0);
    body.position.set(o.x ?? 0, o.y ?? 0);
    body.scale.set(o.scale ?? 1);
    parent.addChild(body);
    const shadow = this.objectArt.textures[o.shadow ?? `${name}_shadow`];
    if (shadow) {
      const sh = new Sprite(shadow);
      sh.position.copyFrom(body.position);
      sh.scale.set(o.scale ?? 1);
      shade.addChild(sh);
    }
    return body;
  }

  /** A still frame of the map-objects atlas, or its looping animation when `anim` names one. */
  private artSprite(name: string, anim?: string, phase = 0): Sprite {
    const frames = anim ? this.objectArt.animations[anim] : undefined;
    if (frames?.length) {
      const a = new AnimatedSprite({ textures: frames, animationSpeed: LOOP_FPS / 60 });
      a.gotoAndPlay(Math.floor(phase * frames.length) % frames.length);
      return a;
    }
    return new Sprite(this.objectArt.textures[name] ?? Texture.EMPTY);
  }

  /** An owner's flag cloth (a looping animation of light grey frames) tinted with the owner's colour. */
  private ownerFlag(anim: string, owner: number | null, phase: number): Sprite {
    const s = this.artSprite(anim, anim, phase);
    s.tint = this.ownerColor(owner);
    return s;
  }

  /** Texture by semantic name; painted kinds take a variant pick in [0, 1). */
  texture(name: string, pick = 0): Texture {
    if (!isPainted(name)) return this.sheet.textures[frame(name)];
    return (isRelief(name) ? this.relief : this.nature).textures[paintedFrame(name, pick)];
  }

  private sprite(name: string, height?: number, anchorY = 1): Sprite {
    const s = new Sprite(this.sheet.textures[frame(name)]);
    s.anchor.set(0.5, anchorY);
    if (height) s.scale.set(height / s.texture.height);
    return s;
  }

  private shadow(w: number, h: number): Graphics {
    return new Graphics().ellipse(0, -6, w, h).fill({ color: 0x000000, alpha: 0.22 });
  }

  private ownerColor(owner: number | null): number {
    return owner === null ? NEUTRAL_COLOR : (this.playerColors[owner] ?? NEUTRAL_COLOR);
  }

  private flag(color: number, height = 34): Graphics {
    return new Graphics()
      .rect(-1.5, -height, 3, height)
      .fill(0x4a3320)
      .poly([1.5, -height, 20, -height + 6, 1.5, -height + 12])
      .fill(color)
      .stroke({ width: 1.5, color: 0x1b1410, alpha: 0.8 });
  }

  private buildObject(obj: MapObject, shade: Container): Container {
    const c = new Container();
    switch (obj.kind) {
      case "obstacle": {
        const n = obj.sprites.length;
        if (obj.w || obj.h) {
          // Big relief: one sprite anchored at the centre of its footprint.
          // The root sits at the bottom of the bottom-left tile.
          const w = obj.w ?? 1;
          const h = obj.h ?? 1;
          this.addPainted(c, shade, obj.sprites[0], (w / 2 - 0.5) * TILE, -(h / 2) * TILE, hash2(obj.x, obj.y, 31), 1);
          break;
        }
        if (obj.sprites.every(isPainted)) {
          const slots = TREE_SLOTS[Math.min(3, n)];
          obj.sprites.slice(0, 3).forEach((name, i) => {
            const [sx, sy] = slots[i];
            const jx = (hash2(obj.x, obj.y, i + 21) - 0.5) * 12;
            const jy = (hash2(obj.x, obj.y, i + 23) - 0.5) * 8;
            const scale = (isTree(name) && name !== "bush" ? 0.82 : 0.95) + hash2(obj.x, obj.y, i + 25) * 0.3;
            this.addPainted(c, shade, name, sx + jx, sy + jy, hash2(obj.x, obj.y, i + 27), scale);
          });
          c.children.sort((a, b) => a.y - b.y);
          break;
        }
        obj.sprites.forEach((name, i) => {
          if (isPainted(name)) {
            this.addPainted(c, shade, name, (i - (n - 1) / 2) * 18, -14 - (i % 2) * 12, hash2(obj.x, obj.y, i + 27), 0.9);
            return;
          }
          const s = this.sprite(name);
          s.scale.set((TILE * 0.85) / Math.max(s.texture.width, s.texture.height));
          const spread = n === 1 ? 0 : 16;
          s.x = (i - (n - 1) / 2) * spread + (hash2(obj.x, obj.y, i + 3) - 0.5) * 10;
          s.y = -6 - (i % 2) * 10 + (hash2(obj.x, obj.y, i + 5) - 0.5) * 6;
          c.addChild(s);
        });
        c.children.sort((a, b) => a.y - b.y);
        break;
      }
      case "decor": {
        if (isPainted(obj.sprite)) {
          this.addPainted(c, shade, obj.sprite, (hash2(obj.x, obj.y, 1) - 0.5) * 24, -14 - hash2(obj.x, obj.y, 2) * 20, hash2(obj.x, obj.y, 3), 0.75);
          break;
        }
        const s = this.sprite(obj.sprite);
        s.scale.set(Math.min(1, 26 / Math.max(s.texture.width, s.texture.height)));
        s.x = (hash2(obj.x, obj.y, 1) - 0.5) * 24;
        s.y = -14 - hash2(obj.x, obj.y, 2) * 20;
        c.addChild(s);
        break;
      }
      case "town": {
        // The faction's town (three tiles wide, its gate on the visit tile) with its owner flags tinted.
        const mapFrame = TOWN_ART[obj.faction]?.mapFrame ?? "";
        this.addArt(c, shade, mapFrame);
        c.addChild(this.ownerFlag(`${mapFrame}_flag`, obj.owner, hash2(obj.x, obj.y, 7)));
        break;
      }
      case "mine": {
        const def = MINE_SPRITES[obj.resource];
        c.addChild(this.shadow(TILE * 0.5, 9));
        const b = this.sprite(def.building, 50);
        if (def.tint) b.tint = def.tint;
        c.addChild(b);
        if (def.prop) {
          const p = this.sprite(def.prop);
          p.scale.set(22 / Math.max(p.texture.width, p.texture.height));
          p.position.set(20, 2);
          c.addChild(p);
        }
        const f = this.flag(this.ownerColor(obj.owner), 30);
        f.position.set(-22, -36);
        c.addChild(f);
        break;
      }
      case "pile": {
        const def = PILE_SPRITES[obj.resource];
        const s = this.sprite(def.sprite);
        s.scale.set(30 / Math.max(s.texture.width, s.texture.height));
        s.y = -14;
        if (def.tint) s.tint = def.tint;
        c.addChild(this.shadow(18, 6), s, this.badge(obj.resource, -50));
        break;
      }
      case "chest": {
        this.addArt(c, shade, CHEST_SPRITE, { y: -4 });
        break;
      }
      case "visitable": {
        // A visitable object: its type's painted frame (looping where it moves); an unknown type gets a plain marker.
        const art = MAP_OBJECT_SPRITES[obj.type];
        if (art) this.addArt(c, shade, art.frame, { anim: art.anim, phase: hash2(obj.x, obj.y, 5) });
        else c.addChild(new Graphics().circle(0, -18, 14).fill(0x6a4f8a).stroke({ width: 2, color: 0x241830 }));
        break;
      }
      case "dwelling": {
        // A creature dwelling of the creature's faction and tier, with the owner's flag (unowned: neutral grey).
        const def = CREATURES[obj.creature];
        const name = def ? DWELLING_SPRITES[def.faction]?.[def.tier] : undefined;
        if (name) this.addArt(c, shade, name);
        const pole = this.addArt(c, shade, MAP_FLAG.pole, { x: -TILE * 0.45, y: -2, scale: 0.7 });
        const cloth = this.ownerFlag(MAP_FLAG.anim, obj.owner, hash2(obj.x, obj.y, 7));
        cloth.position.copyFrom(pole.position);
        cloth.scale.set(0.7);
        c.addChild(cloth);
        break;
      }
      case "artifact": {
        // An artifact lying on the map, drawn by its class; the guard is no figure, the info card names it.
        const cls = artifactDef(obj.artifact)?.class;
        const name = cls ? MAP_ARTIFACT_SPRITES[cls] : undefined;
        if (name) this.addArt(c, shade, name, { y: -4 });
        break;
      }
      case "campfire": {
        const s = this.sprite("campfire", 30);
        s.y = -10;
        c.addChild(this.shadow(16, 5), s);
        this.animated.push({ node: s, kind: "flicker", phase: hash2(obj.x, obj.y, 1) * 6, baseY: s.y });
        break;
      }
      case "monster": {
        // The creature's painted figure idling, 1–3 of them by the stack's size, each at its own phase.
        const anim = MONSTER_SPRITES[obj.creature];
        const n = this.monsterFigures(this.state, obj.id);
        const offsets = [
          [0, -4],
          [-16, -16],
          [16, -16],
        ].slice(0, n);
        offsets.sort((a, b) => a[1] - b[1]);
        offsets.forEach(([ox, oy], i) => {
          if (anim) this.addArt(c, shade, anim, { anim, shadow: `monster_${obj.creature}_shadow`, x: ox, y: oy, scale: MONSTER_SCALE, phase: hash2(obj.x, obj.y, 11 + i) });
          else {
            const s = this.sprite(monsterSprite(obj.creature), 40);
            s.position.set(ox, oy);
            c.addChild(s);
          }
        });
        break;
      }
    }
    return c;
  }

  /** Floating resource icon above a pile. */
  private badge(resource: string, y: number): Container {
    const b = new Container();
    const bg = new Graphics().circle(0, 0, 11).fill({ color: 0x1a140e, alpha: 0.75 }).stroke({ width: 1.5, color: 0xe9c46a });
    const icon = new Sprite(this.icons[resource]);
    icon.anchor.set(0.5);
    icon.width = 15;
    icon.height = 15;
    b.addChild(bg, icon);
    b.y = y;
    this.animated.push({ node: b, kind: "bob", phase: Math.random() * 6, baseY: y });
    return b;
  }

  // ---------------------------------------------------------------------------
  // Heroes

  syncHeroes(state: GameState, selectedId: number | null): void {
    const alive = new Set<number>();
    for (const hero of state.heroes) {
      // A hero leading a town's garrison is inside the town: not drawn on the map.
      if (isGarrisonHero(state, hero.id)) continue;
      alive.add(hero.id);
      let view = this.heroViews.get(hero.id);
      if (!view) {
        view = this.buildHero(hero);
        this.entityLayer.addChild(view);
        this.heroViews.set(hero.id, view);
      }
      view.position.set(hero.x * TILE + TILE / 2, hero.y * TILE + TILE - 4);
      view.zIndex = hero.y * TILE + TILE + 1;
      const ring = view.getChildByLabel("ring");
      if (ring) ring.visible = hero.id === selectedId;
    }
    for (const [id, view] of this.heroViews) {
      if (!alive.has(id)) {
        view.destroy({ children: true });
        this.heroViews.delete(id);
      }
    }
  }

  /** The mounted hero of its class: shadow, figure and the owner's flag in step with the walk, facing `dir`. */
  private buildHero(hero: Hero): Container {
    const c = new Container();
    const ring = new Graphics().ellipse(0, -4, 24, 9).stroke({ width: 3, color: 0xffe9a0 });
    ring.label = "ring";
    this.animated.push({ node: ring, kind: "pulse", phase: 0, baseY: 0 });
    const body = new Container();
    body.label = "body";
    body.scale.set(HERO_SCALE);
    const shadow = new Sprite();
    shadow.label = "shadow";
    shadow.alpha = 0.42;
    const figure = new Sprite();
    figure.label = "figure";
    const flag = new Sprite();
    flag.label = "flag";
    flag.tint = this.playerColors[hero.owner] ?? NEUTRAL_COLOR;
    body.addChild(shadow, figure, flag);
    c.addChild(ring, body);
    this.setHeroPose(c, hero.classId, this.facing.get(hero.id) ?? "e", 0);
    return c;
  }

  /** Shows walk frame `k` of the hero's class facing `dir` (frame 0 is the standing pose). */
  private setHeroPose(view: Container, classId: string, dir: Dir8, k: number): void {
    const art = HERO_WALK[classId] ?? Object.values(HERO_WALK)[0];
    const body = view.getChildByLabel("body") as Container | null;
    if (!art || !body) return;
    const walk = this.heroArt.animations[art.walk[dir]] ?? [];
    const flag = this.heroArt.animations[art.flag[dir]] ?? [];
    const i = walk.length ? k % walk.length : 0;
    const show = (label: string, texture: Texture | undefined) => {
      const sprite = body.getChildByLabel(label) as Sprite;
      sprite.texture = texture ?? Texture.EMPTY;
      // A sprite takes its texture's anchor (the hooves) only when created with it.
      if (texture?.defaultAnchor) sprite.anchor.copyFrom(texture.defaultAnchor);
    };
    show("shadow", this.heroArt.textures[art.shadow[dir]]);
    show("figure", walk[i]);
    show("flag", flag[i]);
  }

  /**
   * Slides a hero one tile, the camera keeping it in view; resolves when the animation ends. Another player's
   * hero is animated only when the human player has explored the tile it leaves or enters: a move in the fog
   * is not shown (the next syncHeroes just places it).
   */
  animateHeroStep(heroId: number, from: Point, to: Point, durationMS: number): Promise<void> {
    const view = this.heroViews.get(heroId);
    if (!view) return Promise.resolve();
    const state = this.state;
    const viewer = state ? viewerOf(state) : -1;
    const owner = state?.heroes.find((h) => h.id === heroId)?.owner;
    if (state && owner !== viewer) {
      const player = state.players[viewer];
      if (!player || !(isExplored(state.map, player, from.x, from.y) || isExplored(state.map, player, to.x, to.y))) return Promise.resolve();
    }
    // The figure turns to the step's direction and plays one walk cycle per step.
    const hero = state?.heroes.find((h) => h.id === heroId);
    const dir = stepDir(to.x - from.x, to.y - from.y) ?? this.facing.get(heroId) ?? "e";
    this.facing.set(heroId, dir);
    const classId = hero?.classId ?? "";
    const frames = this.heroArt.animations[HERO_WALK[classId]?.walk[dir] ?? ""]?.length ?? 8;
    const x0 = from.x * TILE + TILE / 2;
    const y0 = from.y * TILE + TILE - 4;
    const x1 = to.x * TILE + TILE / 2;
    const y1 = to.y * TILE + TILE - 4;
    let t = 0;
    return new Promise((resolve) => {
      this.tweens.push({
        step: (dt) => {
          t = Math.min(1, t + dt / durationMS);
          view.position.set(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
          view.zIndex = view.y + 5;
          this.setHeroPose(view, classId, dir, t >= 1 ? 0 : Math.floor(t * frames));
          this.camera.keepInView(view.x, view.y - TILE / 2, 0.3);
          if (t >= 1) {
            resolve();
            return false;
          }
          return true;
        },
      });
    });
  }

  /** How many figures a wandering stack shows (1–3), from its size as the human player sees it (visibleArmy). */
  private monsterFigures(state: GameState | null, monsterId: number): number {
    const view = state ? visibleArmy(state, viewerOf(state), { kind: "monster", monsterId })[0] : undefined;
    const size = view?.count ?? 0;
    return size >= 20 ? 3 : size >= 8 ? 2 : 1;
  }

  /** A view's identity: it is rebuilt when this changes (owner colour, stack figures). */
  private objectKey(state: GameState, obj: MapObject): string {
    switch (obj.kind) {
      case "town":
      case "mine":
      case "dwelling":
        return `${obj.kind}:${obj.owner}`;
      case "monster":
        return `monster:${this.monsterFigures(state, obj.id)}`;
      default:
        return obj.kind;
    }
  }

  // ---------------------------------------------------------------------------
  // Path and hover

  /** Map spell targeting: marks the previewed tile, green when the jump may go there, red when not (null clears). */
  showSpellTarget(tile: Point | null, ok: boolean): void {
    const g = this.spellG;
    g.clear();
    if (!tile) return;
    const color = ok ? MAP_SPELL_COLORS.ok : MAP_SPELL_COLORS.refused;
    g.roundRect(tile.x * TILE + 3, tile.y * TILE + 3, TILE - 6, TILE - 6, 8).fill({ color, alpha: 0.28 }).stroke({ width: 4, color, alpha: 0.95 });
    g.circle(tile.x * TILE + TILE / 2, tile.y * TILE + TILE / 2, 10).stroke({ width: 3, color: 0xffffff, alpha: 0.8 });
  }

  showPath(steps: PlannedStep[] | null, target: PathTargetKind = "move"): void {
    const g = this.pathG;
    g.clear();
    if (!steps || steps.length === 0) return;
    const c = (v: number) => v * TILE + TILE / 2;
    const colorOf = (turn: number) => (turn === 0 ? 0x7be36b : 0xe8704a);

    for (let i = 0; i < steps.length - 1; i++) {
      const p = steps[i];
      const n = steps[i + 1];
      const angle = Math.atan2(n.y - p.y, n.x - p.x);
      const pts = [
        [11, 0],
        [-7, -8],
        [-3, 0],
        [-7, 8],
      ].map(([x, y]) => [c(p.x) + x * Math.cos(angle) - y * Math.sin(angle), c(p.y) + x * Math.sin(angle) + y * Math.cos(angle)]);
      g.poly(pts.flat()).fill(colorOf(p.turn)).stroke({ width: 2, color: 0x14200f, alpha: 0.85 });
    }

    const last = steps[steps.length - 1];
    const cx = c(last.x);
    const cy = c(last.y);
    const color = target === "attack" ? 0xff4b3a : colorOf(last.turn);
    if (target === "attack") {
      g.moveTo(cx - 12, cy - 12).lineTo(cx + 12, cy + 12).moveTo(cx + 12, cy - 12).lineTo(cx - 12, cy + 12);
      g.stroke({ width: 7, color: 0x1a0d0a, cap: "round" });
      g.moveTo(cx - 12, cy - 12).lineTo(cx + 12, cy + 12).moveTo(cx + 12, cy - 12).lineTo(cx - 12, cy + 12);
      g.stroke({ width: 4, color, cap: "round" });
    } else if (target === "visit") {
      g.circle(cx, cy, 13).stroke({ width: 6, color: 0x14200f, alpha: 0.85 });
      g.circle(cx, cy, 13).stroke({ width: 3, color });
    } else {
      g.moveTo(cx - 9, cy - 9).lineTo(cx + 9, cy + 9).moveTo(cx + 9, cy - 9).lineTo(cx - 9, cy + 9);
      g.stroke({ width: 7, color: 0x14200f, cap: "round", alpha: 0.85 });
      g.moveTo(cx - 9, cy - 9).lineTo(cx + 9, cy + 9).moveTo(cx + 9, cy - 9).lineTo(cx - 9, cy + 9);
      g.stroke({ width: 4, color, cap: "round" });
    }
  }

  private drawHover(): void {
    const g = this.hoverG;
    g.clear();
    if (!this.hoverTile) return;
    g.roundRect(this.hoverTile.x * TILE + 2, this.hoverTile.y * TILE + 2, TILE - 4, TILE - 4, 6).stroke({
      width: 2,
      color: 0xfff3c4,
      alpha: 0.55,
    });
  }

  centerOnTile(x: number, y: number, smooth = false): void {
    this.camera.centerOn(x * TILE + TILE / 2, y * TILE + TILE / 2, smooth);
    this.camera.apply();
    this.cb.onCameraChange();
  }

  /** Visible area in tile units (for the minimap). */
  viewRect(): { x: number; y: number; w: number; h: number } {
    return {
      x: this.camera.x / TILE,
      y: this.camera.y / TILE,
      w: this.camera.visibleW / TILE,
      h: this.camera.visibleH / TILE,
    };
  }

  // ---------------------------------------------------------------------------
  // Frame loop

  private tick(deltaMS: number): void {
    this.time += deltaMS / 1000;
    this.terrain?.setTime(this.time);
    this.handleGestures(this.gestures.poll(performance.now()));
    if (this.battle) {
      this.battle.scene.tick(deltaMS);
      return;
    }
    let moved = this.camera.update(deltaMS);

    // Keyboard and edge scrolling.
    const speed = (900 * deltaMS) / 1000;
    let vx = 0;
    let vy = 0;
    if (this.keys.has("ArrowLeft")) vx -= 1;
    if (this.keys.has("ArrowRight")) vx += 1;
    if (this.keys.has("ArrowUp")) vy -= 1;
    if (this.keys.has("ArrowDown")) vy += 1;
    if (this.edgeScroll && this.lastPointer === "mouse" && this.pointer.inside && !this.gestures.pressed) {
      const m = 12;
      const { width, height } = this.app.screen;
      if (this.pointer.x < m) vx -= 1;
      if (this.pointer.x > width - m) vx += 1;
      if (this.pointer.y < m) vy -= 1;
      if (this.pointer.y > height - m) vy += 1;
    }
    if (vx || vy) {
      this.camera.panBy(Math.sign(vx) * speed, Math.sign(vy) * speed);
      moved = true;
    }

    if (this.tweens.length) this.tweens = this.tweens.filter((tw) => tw.step(deltaMS));

    for (const a of this.animated) {
      const t = this.time * 2 + a.phase;
      if (a.kind === "bob") a.node.y = a.baseY + Math.sin(t) * 2.5;
      else if (a.kind === "flicker") {
        a.node.scale.y = a.node.scale.x * (1 + Math.sin(t * 6) * 0.06 + Math.sin(t * 9.3) * 0.04);
        a.node.alpha = 0.9 + Math.sin(t * 7) * 0.1;
      } else a.node.alpha = 0.75 + Math.sin(t * 1.6) * 0.25;
    }

    if (moved) {
      this.camera.apply();
      this.cb.onCameraChange();
      this.updateHoverFromPointer();
    }
  }

  // ---------------------------------------------------------------------------
  // Input

  private tileAtScreen(sx: number, sy: number): Point | null {
    if (!this.state) return null;
    const w = this.camera.screenToWorld(sx, sy);
    const x = Math.floor(w.x / TILE);
    const y = Math.floor(w.y / TILE);
    return inBounds(this.state.map, x, y) ? { x, y } : null;
  }

  /** Mouse hover follows the pointer; a tapped tile stays highlighted until the next tap. */
  private updateHoverFromPointer(): void {
    if (this.lastPointer !== "mouse") return;
    this.setHoverTile(this.pointer.inside ? this.tileAtScreen(this.pointer.x, this.pointer.y) : null);
  }

  private setHoverTile(tile: Point | null): void {
    const same = tile && this.hoverTile && tile.x === this.hoverTile.x && tile.y === this.hoverTile.y;
    if (same || (!tile && !this.hoverTile)) return;
    this.hoverTile = tile;
    this.drawHover();
    this.cb.onTileHover(tile);
  }

  /** Turns recognised gestures into camera moves and map / battle input. */
  private handleGestures(events: GestureEvent[]): void {
    for (const e of events) {
      if (this.battle) this.battleGesture(e, this.battle);
      else this.mapGesture(e);
    }
  }

  private mapGesture(e: GestureEvent): void {
    switch (e.type) {
      case "tap": {
        if (e.button !== 0) return;
        const tile = this.tileAtScreen(e.x, e.y);
        if (!tile) return;
        // Touch has no hover: the tap shows the tile's description first.
        if (e.pointerType !== "mouse") this.setHoverTile(tile);
        this.cb.onTileClick(tile.x, tile.y);
        return;
      }
      case "info": {
        const tile = this.tileAtScreen(e.x, e.y);
        if (!tile) return;
        if (e.via === "longPress") this.cb.onLongPress?.();
        const r = this.app.canvas.getBoundingClientRect();
        this.cb.onTileInfo(tile.x, tile.y, e.x + r.left, e.y + r.top);
        return;
      }
      case "pan":
        this.moveCamera(() => this.camera.panBy(-e.dx, -e.dy));
        return;
      case "pinch":
        this.moveCamera(() => {
          this.camera.zoomAt(e.scale, e.x, e.y);
          this.camera.panBy(-e.dx, -e.dy);
        });
        return;
      case "panStart":
      case "panEnd":
      case "cancel":
        return;
    }
  }

  private battleGesture(e: GestureEvent, battle: { scene: BattleScene; input: BattleInput }): void {
    // Phones: a pinch zooms the field around the fingers and a drag pans the enlarged field (the scene ignores
    // both on the desktop view). Neither is a tap, so neither moves, attacks or casts.
    if (e.type === "pinch") {
      battle.scene.zoomAt(e.scale, e.x, e.y);
      battle.scene.panBy(e.dx, e.dy);
      return;
    }
    if (e.type === "pan") {
      battle.scene.panBy(e.dx, e.dy);
      return;
    }
    if (e.type !== "tap" && e.type !== "info") return;
    const hit = battle.scene.hexAt(e.x, e.y);
    if (!hit) return;
    const { input } = battle;
    if (e.type === "tap") {
      if (e.pointerType === "mouse") input.onClick(hit, e.button);
      else if (input.onTap) input.onTap(hit);
      else input.onClick(hit, 0);
      return;
    }
    if (e.via === "rightButton") input.onClick(hit, 2);
    else if (input.onLongPress) {
      this.cb.onLongPress?.();
      input.onLongPress(hit);
    } else input.onClick(hit, 2);
  }

  private moveCamera(move: () => void): void {
    move();
    this.camera.apply();
    this.cb.onCameraChange();
    this.updateHoverFromPointer();
  }

  private bindInput(): void {
    const canvas = this.app.canvas;
    const local = (e: PointerEvent | WheelEvent | MouseEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const feed = (e: PointerEvent, type: "down" | "move" | "up" | "cancel") => {
      const p = local(e);
      const pointerType: PointerKind = e.pointerType === "touch" || e.pointerType === "pen" ? e.pointerType : "mouse";
      this.handleGestures(this.gestures.feed({ id: e.pointerId, type, x: p.x, y: p.y, t: e.timeStamp, pointerType, button: e.button }));
    };
    const trackMouse = (e: PointerEvent) => {
      this.lastPointer = e.pointerType === "touch" || e.pointerType === "pen" ? e.pointerType : "mouse";
      if (this.lastPointer !== "mouse") {
        this.pointer.inside = false;
        return false;
      }
      const p = local(e);
      Object.assign(this.pointer, { x: p.x, y: p.y, inside: true });
      return true;
    };

    const onDown = (e: PointerEvent) => {
      trackMouse(e);
      canvas.setPointerCapture(e.pointerId);
      feed(e, "down");
    };
    const onMove = (e: PointerEvent) => {
      const mouse = trackMouse(e);
      feed(e, "move");
      if (!mouse) return;
      if (this.battle) this.battle.input.onHover(this.battle.scene.hexAt(this.pointer.x, this.pointer.y));
      else this.updateHoverFromPointer();
    };
    const onUp = (e: PointerEvent) => {
      trackMouse(e);
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      feed(e, "up");
    };
    const onCancel = (e: PointerEvent) => feed(e, "cancel");
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      this.pointer.inside = false;
      if (this.battle) {
        this.battle.input.onHover(null);
        return;
      }
      this.updateHoverFromPointer();
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (this.battle) return;
      const p = local(e);
      this.moveCamera(() => this.camera.zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, p.x, p.y));
    };
    const onContext = (e: Event) => e.preventDefault();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.startsWith("Arrow")) {
        this.keys.add(e.key);
        e.preventDefault();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.key);
    const onBlur = () => {
      this.keys.clear();
      this.gestures.reset();
    };

    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("pointercancel", onCancel);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    canvas.addEventListener("contextmenu", onContext);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    this.cleanup.push(() => {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("contextmenu", onContext);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    });
  }

  // ---------------------------------------------------------------------------
  // Battle mode: the map is hidden and the battle scene takes the canvas.

  enterBattle(b: BattleState, input: BattleInput): BattleScene {
    this.exitBattle();
    this.gestures.reset();
    const scene = new BattleScene((name, pick) => this.texture(name, pick), this.ground, b);
    scene.layout(this.app.screen.width, this.app.screen.height, this.battleFit);
    this.app.stage.addChild(scene.root);
    this.world.visible = false;
    this.hoverTile = null;
    this.drawHover();
    this.battle = { scene, input };
    return scene;
  }

  exitBattle(): void {
    if (!this.battle) return;
    this.battle.scene.destroy();
    this.battle = null;
    this.gestures.reset();
    this.world.visible = true;
    this.updateHoverFromPointer();
  }

  /** How the battlefield is fitted for the screen layout. */
  setBattleLayout(layout: "desktop" | "compact-landscape" | "portrait"): void {
    const fit: BattleFit = layout === "desktop" ? "desktop" : layout === "portrait" ? "portrait" : "compact";
    if (fit === this.battleFit) return;
    this.battleFit = fit;
    this.battle?.scene.layout(this.app.screen.width, this.app.screen.height, fit);
  }

  /** Zoom range of the map camera; the current zoom is clamped into it. */
  setZoomLimits(min: number, max: number): void {
    this.camera.setZoomLimits(min, max);
    this.camera.apply();
    this.cb.onCameraChange();
  }

  /** Sets the map zoom, keeping the screen center in place. */
  setZoom(zoom: number): void {
    const { width, height } = this.app.screen;
    this.moveCamera(() => this.camera.zoomAt(zoom / this.camera.zoom, width / 2, height / 2));
  }

  /** Caps the canvas pixel density (phones trade sharpness for GPU time). */
  setMaxResolution(max: number): void {
    this.maxResolution = max;
    const res = Math.min(window.devicePixelRatio || 1, max);
    if (this.app.renderer.resolution === res) return;
    this.app.renderer.resize(this.app.screen.width, this.app.screen.height, res);
  }

  /** Sets the CSS cursor over the map. */
  setCursor(cursor: string): void {
    if (this.app.canvas) this.app.canvas.style.cursor = cursor;
  }
}

function monsterSprite(creature: string): string {
  return CREATURES[creature]?.sprite ?? "unitGreySoldier";
}

function isDescendant(node: Container, root: Container): boolean {
  for (let n: Container | null = node; n; n = n.parent) if (n === root) return true;
  return false;
}

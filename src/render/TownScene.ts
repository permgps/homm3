// The town panorama (PixiJS): a backdrop and every active building of the town
// at its place; a tap on a building reports its id, a long press (or a right
// click) asks for its card. It knows no rules and no texts: the screen tells it
// which buildings stand and what to label them. Created when the town screen
// opens and destroyed when it closes: the faction's town atlas (painted
// panorama, buildings, their loops) is loaded when a town of that faction is
// shown, never at app start, and unloaded with the scene.
import { AnimatedSprite, Application, Assets, Container, FillGradient, Graphics, Rectangle, Sprite, Text, type Spritesheet, type Texture } from "pixi.js";
import { BUILDING_SPRITES, FACTION_COLORS, TOWN_ART, TOWN_PANORAMA_FRAME, TOWN_VIEW, type BuildingSprite } from "./sprites";

const BASE = import.meta.env.BASE_URL;
const FONT = ["Alegreya", "Georgia", "serif"];

/** How long a press must last to ask for a building's card (ms). */
const HOLD_MS = 500;
/** A pointer that travels farther than this (px) is scrolling, not pressing. */
const MOVE_PX = 10;
/** A new building rises into place over this long (ms). */
const APPEAR_MS = 450;
/** Size of the plain shape standing for a building without art, in view units. */
const BUILDING_BOX = 92;
/** Frames per second of the buildings' loops (flags, smoke, water). */
const LOOP_FPS = 6;

/** A town atlas: its textures and animations, linked pages merged. */
interface TownAtlas {
  url: string;
  textures: Record<string, Texture>;
  animations: Record<string, Texture[]>;
}

/**
 * Of the active buildings, the ones to draw: the highest built level of each chain. The levels of
 * a chain share their spot (x, and y one unit forward per level, so z / 10 is the chain's row).
 */
function topOfChains(ids: string[], sprites: Record<string, BuildingSprite>): string[] {
  const top = new Map<string, string>();
  for (const id of ids) {
    const s = sprites[id];
    const key = s ? `${s.x}:${Math.floor(s.z / 10)}` : id;
    const other = top.get(key);
    if (!other || (sprites[other]?.z ?? 0) < (s?.z ?? 0)) top.set(key, id);
  }
  return [...top.values()];
}

export interface TownSceneCallbacks {
  /** A tap on a building. */
  onBuilding(building: string): void;
  /** A long press or a right click on a building. */
  onInfo(building: string): void;
}

/** What the scene draws. */
export interface TownSceneInput {
  faction: string;
  /** The active buildings of the town (built and not replaced). */
  buildings: string[];
  /** Label of each building (its name). */
  names: Record<string, string>;
  /** A building that was just built: it fades and rises into place. */
  appeared?: string | null;
}

export class TownScene {
  private readonly app = new Application();
  private host: HTMLElement | null = null;
  private cb: TownSceneCallbacks | null = null;
  private atlas: TownAtlas | null = null;
  private loading: string | null = null;
  private ready = false;
  private initPromise: Promise<void> | null = null;
  private destroyed = false;
  private observer: ResizeObserver | null = null;

  private readonly backdrop = new Graphics();
  private readonly world = new Container({ sortableChildren: true });
  private input: TownSceneInput | null = null;
  private appearing: { node: Container; startedAt: number; baseY: number } | null = null;
  private elapsed = 0;

  /** Creates the canvas inside `host`. Resolves when the scene is ready to draw. */
  init(host: HTMLElement, cb: TownSceneCallbacks): Promise<void> {
    this.host = host;
    this.cb = cb;
    this.initPromise = this.doInit();
    return this.initPromise;
  }

  private async doInit(): Promise<void> {
    const host = this.host!;
    await this.app.init({
      resizeTo: host,
      background: 0x0b0906,
      antialias: true,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    });
    if (this.destroyed) return;
    host.appendChild(this.app.canvas);
    this.app.canvas.style.display = "block";
    this.app.canvas.style.touchAction = "manipulation";
    this.observer = new ResizeObserver(() => this.app.queueResize());
    this.observer.observe(host);

    this.app.stage.addChild(this.backdrop, this.world);
    this.app.renderer.on("resize", () => this.layout());
    this.app.ticker.add((tick) => this.tick(tick.deltaMS));
    this.ready = true;
    this.redraw();
  }

  /** Loads the faction's town atlas (all its pages), then draws. */
  private async loadAtlas(faction: string): Promise<void> {
    const art = TOWN_ART[faction];
    if (!art || this.loading === faction) return;
    this.loading = faction;
    const url = `${BASE}assets/${art.panorama}.json`;
    const sheet = await Assets.load<Spritesheet>({
      src: url,
      data: { cachePrefix: `${art.panorama}/`, textureOptions: { autoGenerateMipmaps: true, scaleMode: "linear" } },
    });
    if (this.destroyed || this.loading !== faction) {
      if (this.atlas?.url !== url) void Assets.unload(url);
      return;
    }
    const textures: Record<string, Texture> = {};
    const animations: Record<string, Texture[]> = {};
    for (const s of [sheet, ...(sheet.linkedSheets ?? [])]) {
      Object.assign(textures, s.textures);
      Object.assign(animations, s.animations);
    }
    const previous = this.atlas;
    this.atlas = { url, textures, animations };
    this.redraw();
    if (previous && previous.url !== url) void Assets.unload(previous.url);
  }

  /** Shows the town: its backdrop and buildings. Safe to call before `init` has resolved. */
  setTown(input: TownSceneInput): void {
    this.input = input;
    if (this.ready && !this.destroyed) this.redraw();
  }

  destroy(): void {
    this.destroyed = true;
    const done = () => {
      this.observer?.disconnect();
      this.observer = null;
      this.app.destroy({ removeView: true }, { children: true });
      if (this.atlas) void Assets.unload(this.atlas.url);
      this.atlas = null;
    };
    // Destroying before init has resolved throws; wait for it.
    if (this.initPromise) void this.initPromise.then(done, done);
  }

  // ---------------------------------------------------------------------------

  private redraw(): void {
    const input = this.input;
    if (!input || !this.ready) return;
    const art = TOWN_ART[input.faction];
    const atlasUrl = art ? `${BASE}assets/${art.panorama}.json` : null;
    if (atlasUrl && this.atlas?.url !== atlasUrl) {
      void this.loadAtlas(input.faction);
      return;
    }
    const atlas = this.atlas;
    for (const child of this.world.removeChildren()) child.destroy({ children: true });
    this.appearing = null;

    const panorama = atlas?.textures[TOWN_PANORAMA_FRAME];
    if (panorama) {
      // The backdrop: anchored at its top left, TOWN_VIEW wide at the atlas scale.
      const back = new Sprite(panorama);
      back.zIndex = -1;
      this.world.addChild(back);
    }

    const sprites = BUILDING_SPRITES[input.faction] ?? {};
    for (const id of topOfChains(input.buildings, sprites)) {
      const place = sprites[id];
      const texture = place && atlas ? atlas.textures[place.frame] : undefined;
      const node = new Container();
      node.label = id;
      if (place) node.position.set(place.x, place.y);
      node.zIndex = place?.z ?? 0;
      if (texture) {
        // The frame carries its anchor (the foot) and is drawn at the atlas scale.
        const body = new Sprite(texture);
        node.addChild(body);
        const loop = place?.anim ? atlas?.animations[place.anim] : undefined;
        if (loop?.length) {
          const anim = new AnimatedSprite({ textures: loop, autoPlay: true, animationSpeed: LOOP_FPS / 60 });
          node.addChild(anim);
        }
        // Taps land on the painted part of the frame, not on its empty margin.
        const trim = texture.trim ?? texture.frame;
        const orig = texture.orig;
        const anchor = texture.defaultAnchor ?? { x: 0, y: 0 };
        node.hitArea = new Rectangle(trim.x - anchor.x * orig.width, trim.y - anchor.y * orig.height, trim.width, trim.height);
      } else {
        // A building without art: a plain shape standing for it.
        node.addChild(new Graphics().roundRect(-BUILDING_BOX / 2, -BUILDING_BOX * 0.7, BUILDING_BOX, BUILDING_BOX * 0.7, 6).fill(0x6b5233).stroke({ width: 2, color: 0xe9c46a }));
      }
      const label = new Text({
        text: input.names[id] ?? id,
        style: { fontFamily: FONT, fontSize: 13, fontWeight: "700", fill: 0xfff6dc, stroke: { color: 0x1a1008, width: 3 }, align: "center" },
        anchor: { x: 0.5, y: 1 },
        resolution: 2,
      });
      label.position.set(0, 2);
      node.addChild(label);
      this.bindInput(node, id);
      this.world.addChild(node);
      if (input.appeared === id) {
        node.alpha = 0;
        this.appearing = { node, startedAt: this.elapsed, baseY: node.y };
      }
    }
    this.layout();
  }

  /** Tap, long press and right click of one building. */
  private bindInput(node: Container, id: string): void {
    node.eventMode = "static";
    node.cursor = "pointer";
    let timer: ReturnType<typeof setTimeout> | null = null;
    let fired = false;
    let start: { x: number; y: number } | null = null;
    const clear = () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    };
    node.on("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      fired = false;
      start = { x: e.global.x, y: e.global.y };
      clear();
      timer = setTimeout(() => {
        timer = null;
        fired = true;
        this.cb?.onInfo(id);
      }, HOLD_MS);
    });
    node.on("globalpointermove", (e) => {
      if (start && Math.hypot(e.global.x - start.x, e.global.y - start.y) > MOVE_PX) clear();
    });
    node.on("pointerup", clear);
    node.on("pointerupoutside", clear);
    node.on("pointercancel", clear);
    node.on("pointertap", (e) => {
      if (e.button !== 0) return;
      if (fired) {
        fired = false;
        return;
      }
      this.cb?.onBuilding(id);
    });
    node.on("rightclick", (e) => {
      e.preventDefault?.();
      fired = true;
      this.cb?.onInfo(id);
    });
    node.on("pointerover", () => (node.alpha = this.appearing?.node === node ? node.alpha : 0.82));
    node.on("pointerout", () => (node.alpha = this.appearing?.node === node ? node.alpha : 1));
  }

  /** Fits the drawing space into the canvas and paints the backdrop over all of it. */
  private layout(): void {
    const { width: w, height: h } = this.app.screen;
    if (w === 0 || h === 0) return;
    const scale = Math.min(w / TOWN_VIEW.width, h / TOWN_VIEW.height);
    const x = (w - TOWN_VIEW.width * scale) / 2;
    const y = (h - TOWN_VIEW.height * scale) / 2;
    this.world.scale.set(scale);
    this.world.position.set(x, y);
    const color = this.input ? (FACTION_COLORS[this.input.faction] ?? 0x8a7a50) : 0x8a7a50;
    const sky = new FillGradient({ type: "linear", start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 0x23324a }, { offset: 1, color: 0x6c7f8c }], textureSpace: "local" });
    this.backdrop.clear();
    this.backdrop.rect(0, 0, w, h).fill(sky);
    const horizon = y + TOWN_VIEW.height * scale * 0.2;
    this.backdrop.rect(0, horizon, w, h - horizon).fill(0x2f3d22);
    this.backdrop.rect(0, horizon, w, h - horizon).fill({ color, alpha: 0.16 });
    this.backdrop.rect(0, horizon, w, 3).fill({ color: 0xe9c46a, alpha: 0.5 });
  }

  private tick(deltaMS: number): void {
    this.elapsed += deltaMS;
    const a = this.appearing;
    if (!a) return;
    const k = Math.min(1, (this.elapsed - a.startedAt) / APPEAR_MS);
    a.node.alpha = k;
    a.node.y = a.baseY + (1 - k) * 18;
    if (k >= 1) this.appearing = null;
  }
}

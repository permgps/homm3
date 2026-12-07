// The town panorama (PixiJS): a backdrop and every active building of the town
// at its place; a tap on a building reports its id, a long press (or a right
// click) asks for its card. It knows no rules and no texts: the screen tells it
// which buildings stand and what to label them. Created when the town screen
// opens and destroyed when it closes; it shares the map's atlas through Assets.
import { Application, Assets, Container, FillGradient, Graphics, Sprite, Text, type Spritesheet } from "pixi.js";
import { BUILDING_SPRITES, FACTION_COLORS, TOWN_ART, TOWN_LAYOUT, TOWN_VIEW, frame } from "./sprites";

const BASE = import.meta.env.BASE_URL;
const FONT = ["Alegreya", "Georgia", "serif"];

/** How long a press must last to ask for a building's card (ms). */
const HOLD_MS = 500;
/** A pointer that travels farther than this (px) is scrolling, not pressing. */
const MOVE_PX = 10;
/** A new building rises into place over this long (ms). */
const APPEAR_MS = 450;
/** The longest side of a building sprite in view units. */
const BUILDING_BOX = 92;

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
  private sheet: Spritesheet | null = null;
  private initPromise: Promise<void> | null = null;
  private destroyed = false;
  private observer: ResizeObserver | null = null;

  private readonly backdrop = new Graphics();
  private readonly watermark = new Container();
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

    this.sheet = await Assets.load<Spritesheet>(`${BASE}assets/atlas/medieval@2x.json`);
    if (this.destroyed) return;

    this.app.stage.addChild(this.backdrop, this.watermark, this.world);
    this.app.renderer.on("resize", () => this.layout());
    this.app.ticker.add((tick) => this.tick(tick.deltaMS));
    this.redraw();
  }

  /** Shows the town: its backdrop and buildings. Safe to call before `init` has resolved. */
  setTown(input: TownSceneInput): void {
    this.input = input;
    if (this.sheet && !this.destroyed) this.redraw();
  }

  destroy(): void {
    this.destroyed = true;
    const done = () => {
      this.observer?.disconnect();
      this.observer = null;
      this.app.destroy({ removeView: true }, { children: true });
    };
    // Destroying before init has resolved throws; wait for it.
    if (this.initPromise) void this.initPromise.then(done, done);
  }

  // ---------------------------------------------------------------------------

  private redraw(): void {
    const input = this.input;
    const sheet = this.sheet;
    if (!input || !sheet) return;
    for (const child of this.world.removeChildren()) child.destroy({ children: true });
    for (const child of this.watermark.removeChildren()) child.destroy({ children: true });
    this.appearing = null;

    const art = TOWN_ART[input.faction];
    const panorama = art ? sheet.textures[frame(art.panorama)] : undefined;
    if (panorama) {
      const mark = new Sprite(panorama);
      mark.anchor.set(0.5);
      mark.position.set(TOWN_VIEW.width / 2, TOWN_VIEW.height / 2);
      mark.scale.set((TOWN_VIEW.height * 0.9) / Math.max(mark.texture.width, mark.texture.height));
      mark.alpha = 0.12;
      mark.tint = FACTION_COLORS[input.faction] ?? 0xffffff;
      this.watermark.addChild(mark);
    }

    const layout = TOWN_LAYOUT[input.faction] ?? {};
    const sprites = BUILDING_SPRITES[input.faction] ?? {};
    for (const id of input.buildings) {
      const place = layout[id];
      const texture = sprites[id] ? sheet.textures[frame(sprites[id])] : undefined;
      const node = new Container();
      node.label = id;
      if (place) node.position.set(place.x, place.y);
      node.zIndex = place?.y ?? 0;
      if (texture) {
        const body = new Sprite(texture);
        body.anchor.set(0.5, 1);
        body.scale.set(BUILDING_BOX / Math.max(texture.width, texture.height));
        node.addChild(body);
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
    for (const layer of [this.world, this.watermark]) {
      layer.scale.set(scale);
      layer.position.set(x, y);
    }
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

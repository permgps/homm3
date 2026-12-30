// How the battlefield lies on the screen: the fitted view, the zoom and the pan of a finger, and the closer view of an
// aimed strike, after which the former one returns. Pure numbers; the scene puts the field where it says.
// docs/mechanics/battle-interface.md#aiming-a-strike

/** The part of the screen nothing lies over. */
export interface FreePart {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** How the field is fitted: desktop (centred, full margin), compact (thin margin), portrait (thin, at the top). */
export type BattleFit = "desktop" | "compact" | "portrait";

/** Where the field stands: a field point p is drawn at (x + p.x · scale, y + p.y · scale). */
export interface FieldPlace {
  x: number;
  y: number;
  scale: number;
}

export interface FieldSize {
  width: number;
  height: number;
  /** The width of a hex. */
  hex: number;
  /** What a phone trims from the margin around the hexes, on each side. */
  trim: number;
}

/** Hex width (screen px) of the most enlarged view: above the 44 px touch target. */
export const MAX_HEX_PX = 60;
/** The largest scale of a fitted field. */
const MAX_FIT = 1.6;
/** A pinch that leaves the field within this factor of its fitted view snaps back to the fit. */
const ZOOM_SNAP = 1.03;
/** How long the field takes to come closer to a clash and to go back. */
const GLIDE_MS = 260;

export class FieldView {
  place: FieldPlace = { x: 0, y: 0, scale: 1 };
  private screen = { width: 0, height: 0 };
  private fit = { scale: 1, trim: 0, top: false };
  private glide: { from: FieldPlace; to: FieldPlace; t: number } | null = null;
  /** The view before the field came closer by itself: its zoom and the field point in the middle of the screen. */
  private home: { zoom: number; x: number; y: number } | null = null;

  /** While the field stands under an aim: its edges stop at those of the free part, so that no row is left under a bar. */
  private free: FreePart | null = null;
  /** How many times the player has moved the field. */
  moves = 0;

  constructor(private readonly field: FieldSize) {}

  /** Fits the field into the screen. A view that was zoomed in keeps its zoom and the field point in the middle (a resize or a rotation). */
  layout(width: number, height: number, fit: BattleFit): void {
    const [zoom, middle] = [this.zoom, this.middle(this.glide?.to ?? this.place)];
    const trim = fit === "desktop" ? 0 : this.field.trim;
    this.screen = { width, height };
    this.fit = { scale: Math.min(width / (this.field.width - trim * 2), height / (this.field.height - trim * 2), MAX_FIT), trim, top: fit === "portrait" };
    this.glide = null;
    this.free = null;
    this.place = zoom > 1 ? this.around(middle, zoom) : this.clamp({ x: 0, y: 0, scale: this.fit.scale });
  }

  /** How many times the field is enlarged over its fitted view (1: fitted). */
  get zoom(): number {
    return (this.glide?.to ?? this.place).scale / this.fit.scale;
  }

  private get maxScale(): number {
    return Math.max(this.fit.scale, MAX_HEX_PX / this.field.hex);
  }

  private middle({ x, y, scale }: FieldPlace): { x: number; y: number } {
    return { x: (this.screen.width / 2 - x) / scale, y: (this.screen.height / 2 - y) / scale };
  }

  /** The view with this zoom and this field point in the middle of the screen, as far as the field allows. */
  private around(point: { x: number; y: number }, zoom: number): FieldPlace {
    const scale = Math.min(this.fit.scale * zoom, this.maxScale);
    return this.clamp({ scale, x: this.screen.width / 2 - point.x * scale, y: this.screen.height / 2 - point.y * scale });
  }

  /**
   * The nearest view that keeps the field on the screen: along an axis where the trimmed field is longer than the
   * screen its edges stay outside the screen; where it is shorter, it is placed as the fitted view places it. With a
   * `free` part the same holds for that part instead of the screen; there a shorter field may also stand anywhere in it
   * (`loose`), to make room for a window beside what is aimed at.
   */
  clamp({ x, y, scale: asked }: FieldPlace, free: FreePart | null = this.free, loose = free !== null): FieldPlace {
    const { trim, top } = this.fit;
    const scale = Math.max(this.fit.scale, Math.min(this.maxScale, asked));
    const { left, top: upper, right, bottom } = free ?? { left: 0, top: 0, right: this.screen.width, bottom: this.screen.height };
    const axis = (at: number, length: number, from: number, to: number, start: boolean): number => {
      const size = (length - trim * 2) * scale;
      const fitted = size <= to - from;
      const asks = at + trim * scale;
      const placed = !fitted ? Math.min(from, Math.max(to - size, asks)) : loose ? Math.max(from, Math.min(to - size, asks)) : start ? from : (from + to - size) / 2;
      return placed - trim * scale;
    };
    return { scale, x: axis(x, this.field.width, left, right, false), y: axis(y, this.field.height, upper, bottom, top) };
  }

  /** The player moves the field: it stops gliding, and the view the player leaves stays after the aim. */
  private take(): void {
    this.glide = null;
    this.home = null;
    this.moves++;
  }

  /**
   * Zooms by `factor` around a screen point (it stays under the fingers), between the fitted view and MAX_HEX_PX; close
   * to the fit it snaps back to the fitted view. True when the view has changed.
   */
  zoomAt(factor: number, sx: number, sy: number): boolean {
    if (!(factor > 0)) return false;
    const { x, y, scale: s0 } = this.place;
    let scale = Math.max(this.fit.scale, Math.min(this.maxScale, s0 * factor));
    if (scale <= this.fit.scale * ZOOM_SNAP) scale = this.fit.scale;
    if (scale === s0) return false;
    this.take();
    this.place = this.clamp({ scale, x: sx - ((sx - x) / s0) * scale, y: sy - ((sy - y) / s0) * scale });
    return true;
  }

  /** Moves an enlarged field by a screen offset. True when the view has changed. */
  panBy(dx: number, dy: number): boolean {
    if (this.place.scale <= this.fit.scale || (dx === 0 && dy === 0)) return false;
    this.take();
    this.place = this.clamp({ ...this.place, x: this.place.x + dx, y: this.place.y + dy });
    return true;
  }

  /** Brings a field point at least a hex inside an enlarged view: to its middle when it was not. */
  keepInView(point: { x: number; y: number }): void {
    if (this.zoom <= 1) return;
    if (this.glide) this.place = this.glide.to;
    this.glide = null;
    const { x, y, scale } = this.place;
    const [sx, sy, edge] = [x + point.x * scale, y + point.y * scale, this.field.hex * scale];
    if (sx >= edge && sx <= this.screen.width - edge && sy >= edge && sy <= this.screen.height - edge) return;
    this.place = this.around(point, this.zoom);
  }

  /** The field comes closer by itself, within the free part of the screen; `release` takes it back. */
  focus(place: FieldPlace, free: FreePart | null = null): void {
    this.home ??= { zoom: this.zoom, ...this.middle(this.glide?.to ?? this.place) };
    this.free = free;
    this.glide = { from: this.place, to: this.clamp(place), t: 0 };
  }

  /** Back to the view before `focus`; a view the player has moved since stays, and only comes back onto the whole screen. */
  release(): void {
    const { home } = this;
    if (!home && !this.free) return;
    this.home = null;
    this.free = null;
    const now = this.glide?.to ?? this.place;
    this.glide = { from: this.place, to: !home ? this.clamp(now) : home.zoom > 1 ? this.around(home, home.zoom) : this.clamp({ x: 0, y: 0, scale: this.fit.scale }), t: 0 };
  }

  /** A frame of the glide; true while the view changes. */
  step(deltaMS: number): boolean {
    if (!this.glide) return false;
    const { from, to } = this.glide;
    const t = (this.glide.t = Math.min(1, this.glide.t + deltaMS / GLIDE_MS));
    const k = t * t * (3 - 2 * t);
    const mix = (a: number, b: number) => a + (b - a) * k;
    this.place = t >= 1 ? to : { x: mix(from.x, to.x), y: mix(from.y, to.y), scale: mix(from.scale, to.scale) };
    if (t >= 1) this.glide = null;
    return true;
  }
}

// Camera over the world container: position (world px, top-left of the view),
// zoom, clamping, smooth follow.
import type { Container } from "pixi.js";

/** Zoom range with a mouse on a large screen. */
export const DESKTOP_ZOOM = { min: 0.5, max: 1.6 } as const;
/** Phones: wider range, and a closer default so tiles stay finger-sized. */
export const COMPACT_ZOOM = { min: 0.4, max: 2.0 } as const;
/** Phones start at 48 CSS px per tile: a comfortable tap target that still shows the area around the hero. */
export const COMPACT_DEFAULT_ZOOM = 0.75;

export class Camera {
  x = 0;
  y = 0;
  zoom = 1;
  viewW = 800;
  viewH = 600;
  minZoom: number = DESKTOP_ZOOM.min;
  maxZoom: number = DESKTOP_ZOOM.max;
  private target: { x: number; y: number } | null = null;
  private world: Container;
  private worldW: number;
  private worldH: number;

  constructor(world: Container, worldW: number, worldH: number) {
    this.world = world;
    this.worldW = worldW;
    this.worldH = worldH;
  }

  setWorldSize(w: number, h: number): void {
    this.worldW = w;
    this.worldH = h;
    this.clamp();
  }

  /** New view size; the world point at the view center stays at the center (rotation, panels). */
  resize(w: number, h: number): void {
    this.x += (this.viewW - w) / 2 / this.zoom;
    this.y += (this.viewH - h) / 2 / this.zoom;
    if (this.target) {
      this.target.x += (this.viewW - w) / 2 / this.zoom;
      this.target.y += (this.viewH - h) / 2 / this.zoom;
    }
    this.viewW = w;
    this.viewH = h;
    this.clamp();
  }

  setZoomLimits(min: number, max: number): void {
    this.minZoom = min;
    this.maxZoom = max;
    this.zoom = Math.min(max, Math.max(min, this.zoom));
    this.clamp();
  }

  /** Visible world size in world pixels. */
  get visibleW(): number {
    return this.viewW / this.zoom;
  }

  get visibleH(): number {
    return this.viewH / this.zoom;
  }

  panBy(dxScreen: number, dyScreen: number): void {
    this.target = null;
    this.x += dxScreen / this.zoom;
    this.y += dyScreen / this.zoom;
    this.clamp();
  }

  /** Zoom keeping the world point under (sx, sy) fixed on screen. */
  zoomAt(factor: number, sx: number, sy: number): void {
    const wx = this.x + sx / this.zoom;
    const wy = this.y + sy / this.zoom;
    this.zoom = Math.min(this.maxZoom, Math.max(this.minZoom, this.zoom * factor));
    this.x = wx - sx / this.zoom;
    this.y = wy - sy / this.zoom;
    this.clamp();
  }

  centerOn(wx: number, wy: number, smooth = false): void {
    const x = wx - this.visibleW / 2;
    const y = wy - this.visibleH / 2;
    if (smooth) {
      this.target = { x, y };
    } else {
      this.target = null;
      this.x = x;
      this.y = y;
      this.clamp();
    }
  }

  /** Recenter only if the point is near the screen edge. */
  keepInView(wx: number, wy: number, marginRatio = 0.25): void {
    const mx = this.visibleW * marginRatio;
    const my = this.visibleH * marginRatio;
    const out = wx < this.x + mx || wx > this.x + this.visibleW - mx || wy < this.y + my || wy > this.y + this.visibleH - my;
    if (out) this.centerOn(wx, wy, true);
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    return { x: this.x + sx / this.zoom, y: this.y + sy / this.zoom };
  }

  /** Advances smooth movement; returns true if the camera moved. */
  update(deltaMS: number): boolean {
    if (!this.target) return false;
    const k = 1 - Math.pow(0.001, deltaMS / 450);
    this.x += (this.target.x - this.x) * k;
    this.y += (this.target.y - this.y) * k;
    if (Math.abs(this.target.x - this.x) < 0.5 && Math.abs(this.target.y - this.y) < 0.5) {
      this.x = this.target.x;
      this.y = this.target.y;
      this.target = null;
    }
    this.clamp();
    return true;
  }

  apply(): void {
    this.world.scale.set(this.zoom);
    this.world.position.set(Math.round(-this.x * this.zoom), Math.round(-this.y * this.zoom));
  }

  private clamp(): void {
    const pad = 96;
    const maxX = this.worldW - this.visibleW + pad;
    const maxY = this.worldH - this.visibleH + pad;
    this.x = maxX < -pad ? (this.worldW - this.visibleW) / 2 : Math.min(Math.max(this.x, -pad), maxX);
    this.y = maxY < -pad ? (this.worldH - this.visibleH) / 2 : Math.min(Math.max(this.y, -pad), maxY);
  }
}

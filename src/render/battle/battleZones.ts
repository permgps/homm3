// The zones of the enemy on the battlefield, where a move is cut short, the way of a move, the stacks that will stop it,
// and where an enemy can get. It draws the hexes it is told to and knows no rule; every mark has a form of its own, so
// that none is told from another by colour alone. docs/mechanics/battle-zones.md#showing-zones
import { Graphics } from "pixi.js";
import type { Hex } from "../../game";
import { badgeScale } from "../battleBadge";
import { outlineEdges } from "../battleBanner";
import { BATTLE_ZONE_COLORS as COLORS } from "../sprites";

export interface Point {
  x: number;
  y: number;
}

/** What the turn of the player's stack shows. */
export interface ZoneMarks {
  /** The hexes of the enemy's zones. */
  zone: readonly Hex[];
  /** The hexes the holders of those zones stand on: inside the outline, not hatched. */
  held: readonly Hex[];
  /** The hexes the stack can enter where its move will be cut short. */
  cut: readonly Hex[];
}

/** The most the lines grow on a small field. */
const MAX_SCALE = 1.8;
/** The saw's teeth on one edge of a hex, their depth and the distance of the line from the edge (parts of the radius). */
const TEETH = 3;
const TOOTH = 0.2;
const INSET = 0.12;

/** The part of the line x + y = c (from the centre) inside a hexagon of this radius, or null when it misses it. */
export function hatchChord(c: number, radius: number): [Point, Point] | null {
  const corners = Array.from({ length: 6 }, (_, k) => ({ x: radius * Math.cos((Math.PI / 180) * (60 * k - 30)), y: radius * Math.sin((Math.PI / 180) * (60 * k - 30)) }));
  const ends = corners.flatMap((a, k): Point[] => {
    const b = corners[(k + 1) % 6];
    const [da, db] = [a.x + a.y - c, b.x + b.y - c];
    if (da * db >= 0) return [];
    const share = da / (da - db);
    return [{ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share }];
  });
  return ends.length === 2 ? [ends[0], ends[1]] : null;
}

/** The points of a saw-toothed line along an outer edge from `a` to `b`, its teeth toward the inside of the group (outlineEdges goes round a hex one way, so the inside is always on the same hand). */
export function sawEdge([a, b]: readonly [Point, Point], radius: number): Point[] {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const [dx, dy] = [(b.x - a.x) / length, (b.y - a.y) / length];
  const at = (along: number, inside: number): Point => ({ x: a.x + dx * along - dy * inside, y: a.y + dy * along + dx * inside });
  return Array.from({ length: TEETH * 2 + 1 }, (_, i) => at((length * i) / (TEETH * 2), radius * (INSET + (i % 2) * TOOTH)));
}

/** Points along the way at even steps: straight from hex to hex, or for a flyer one arc over everything between. */
export function wayPoints(way: readonly Point[], flies: boolean, step: number): Point[] {
  const out: Point[] = [];
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1], way[i]];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const rise = flies ? Math.min(90, length * 0.35) : 0;
    const n = Math.max(2, Math.round((length + rise) / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n - Math.sin((Math.PI * k) / n) * rise });
  }
  return out;
}

const NONE: ZoneMarks = { zone: [], held: [], cut: [] };

export class BattleZones {
  /** The zones: over the ground, under every other mark. */
  readonly ground = new Graphics();
  /** The hexes where a move is cut short, the holders, the way and the hexes of an enemy: over the outlines, under the figures. */
  readonly marks = new Graphics();
  private zones = NONE;
  private way: { points: readonly Point[]; flies: boolean } | null = null;
  private holders: readonly (readonly Hex[])[] = [];
  private threat: readonly Hex[] = [];
  private scale = 1;

  constructor(
    private readonly center: (h: Hex) => Point,
    private readonly radius: number,
  ) {}

  /** The marks of a turn (null: none). */
  showZones(marks: ZoneMarks | null): void {
    this.zones = marks ?? NONE;
    this.drawGround();
    this.drawMarks();
  }

  /** Outlines the stacks that hold a zone, each as its hexes. */
  showHolders(stacks: readonly (readonly Hex[])[]): void {
    this.holders = stacks;
    this.drawMarks();
  }

  /** The way of a move from where the stack stands (null: none). */
  showWay(way: { points: readonly Point[]; flies: boolean } | null): void {
    if (this.way === null && way === null) return;
    this.way = way;
    this.drawMarks();
  }

  /** Where an enemy can get; the zones step back while it is shown. */
  showThreat(hexes: readonly Hex[]): void {
    this.threat = hexes;
    this.ground.alpha = hexes.length > 0 ? 0.3 : 1;
    this.drawMarks();
  }

  clear(): void {
    this.zones = NONE;
    this.way = null;
    this.holders = [];
    this.showThreat([]);
    this.drawGround();
  }

  /** Keeps the lines in sight on a field drawn at `field` screen px per field px. */
  rescale(field: number): void {
    const scale = Math.min(MAX_SCALE, badgeScale(field));
    if (scale === this.scale) return;
    this.scale = scale;
    this.drawGround();
    this.drawMarks();
  }

  private drawGround(): void {
    const [g, R, s] = [this.ground.clear(), this.radius, this.scale];
    const { zone, held } = this.zones;
    const chords = [-0.8, 0, 0.8].flatMap((c) => hatchChord(c * R, R * 0.92) ?? []);
    for (const h of zone) {
      const c = this.center(h);
      for (let i = 0; i < chords.length; i += 2) g.moveTo(c.x + chords[i].x, c.y + chords[i].y).lineTo(c.x + chords[i + 1].x, c.y + chords[i + 1].y);
    }
    if (zone.length > 0) g.stroke({ width: 1.6 * s, color: COLORS.zone, alpha: 0.6 });
    const saw = outlineEdges([...zone, ...held], this.center, R).map((edge) => sawEdge(edge, R));
    const lines = (width: number, color: number, alpha: number) => {
      for (const [first, ...rest] of saw) {
        g.moveTo(first.x, first.y);
        for (const p of rest) g.lineTo(p.x, p.y);
      }
      if (saw.length > 0) g.stroke({ width: width * s, color, alpha, join: "round", cap: "round" });
    };
    lines(4.2, COLORS.edge, 0.55);
    lines(1.8, COLORS.zone, 0.9);
  }

  private drawMarks(): void {
    const [g, R, s] = [this.marks.clear(), this.radius, this.scale];
    // Two bars, the sign of a stop.
    if (this.threat.length === 0)
      for (const h of this.zones.cut) {
        const c = this.center(h);
        const [w, tall, gap] = [R * 0.13 * s, R * 0.46 * s, R * 0.1 * s];
        for (const x of [c.x - gap - w, c.x + gap]) g.rect(x, c.y - tall / 2, w, tall).fill({ color: COLORS.cut, alpha: 0.95 }).stroke({ width: 1.5 * s, color: COLORS.edge, alpha: 0.85 });
      }
    // Where an enemy can get: a diamond in every hex, and a thin line around them all.
    if (this.threat.length > 0) {
      const edges = outlineEdges(this.threat, this.center, R);
      for (const [a, b] of edges) g.moveTo(a.x, a.y).lineTo(b.x, b.y);
      g.stroke({ width: 4 * s, color: COLORS.edge, alpha: 0.7, cap: "round" });
      for (const [a, b] of edges) g.moveTo(a.x, a.y).lineTo(b.x, b.y);
      g.stroke({ width: 1.8 * s, color: COLORS.threat, cap: "round" });
      for (const h of this.threat) {
        const [c, r] = [this.center(h), R * 0.24 * s];
        g.poly([c.x, c.y - r, c.x + r, c.y, c.x, c.y + r, c.x - r, c.y]).fill({ color: COLORS.threat, alpha: 0.85 }).stroke({ width: 1.5 * s, color: COLORS.edge, alpha: 0.85 });
      }
    }
    // A stack that holds a zone: a double line round its hexes.
    for (const hexes of this.holders) {
      for (const [radius, width] of [
        [R * 0.95, 3],
        [R * 0.76, 1.8],
      ]) {
        const edges = outlineEdges(hexes, this.center, R).map(([a, b]) => this.toward(hexes, a, b, radius / R));
        for (const [a, b] of edges) g.moveTo(a.x, a.y).lineTo(b.x, b.y);
        g.stroke({ width: (width + 2.6) * s, color: COLORS.edge, alpha: 0.75, cap: "round" });
        for (const [a, b] of edges) g.moveTo(a.x, a.y).lineTo(b.x, b.y);
        g.stroke({ width: width * s, color: COLORS.holder, cap: "round" });
      }
    }
    if (this.way) {
      const dots = wayPoints(this.way.points, this.way.flies, R * 0.42);
      for (const p of dots) g.circle(p.x, p.y, 3.4 * s).fill({ color: COLORS.path }).stroke({ width: 1.6 * s, color: COLORS.edge, alpha: 0.9 });
      const end = this.way.points.at(-1)!;
      g.circle(end.x, end.y, 7 * s).fill({ color: COLORS.path }).stroke({ width: 2 * s, color: COLORS.edge, alpha: 0.9 });
    }
  }

  /** An outer edge drawn toward the middle of the stack's hexes. */
  private toward(hexes: readonly Hex[], a: Point, b: Point, share: number): [Point, Point] {
    const centers = hexes.map(this.center);
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const c = centers.reduce((m, p) => (Math.hypot(p.x - mid.x, p.y - mid.y) < Math.hypot(m.x - mid.x, m.y - mid.y) ? p : m));
    const pull = (p: Point): Point => ({ x: c.x + (p.x - c.x) * share, y: c.y + (p.y - c.y) * share });
    return [pull(a), pull(b)];
  }
}

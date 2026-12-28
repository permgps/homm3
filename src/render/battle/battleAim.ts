// An aimed strike on the battlefield: the half-transparent figure of the stack where it will stand, the arrow from it to
// the target (a dashed line for a shot), the markers of the other places, the sign of the type over the target and the
// outlines of everyone who will be hit. It draws what it is told and knows no rule; every mark has a form of its own.
// docs/mechanics/battle-interface.md#aiming-a-strike
import { Container, Graphics, GraphicsPath, Sprite, Text, type Texture } from "pixi.js";
import { hexStep, occupiedHexes, type AimedStrike, type BattleUnit, type Hex } from "../../game";
import { badgeScale } from "../battleBadge";
import { placeLabels } from "./aimLabels";
import { outlineEdges } from "../battleBanner";
import { BATTLE_AIM_COLORS as COLORS, STRIKE_GLYPHS } from "../sprites";
import type { Point } from "./battleZones";

export interface AimView {
  unitId: number;
  /** Null: a line on which there is nobody to strike. */
  targetId: number | null;
  type: AimedStrike;
  /** The stack as it will stand (its head first); null: a shot, made from where it stands. */
  ghost: { hexes: readonly Hex[]; facing: 0 | 1 } | null;
  /** The other places to strike from, each as the hexes of the body. */
  markers: readonly (readonly Hex[])[];
  /** Everyone else the strike hits. */
  hits: readonly { unitId: number; own: boolean }[];
  /** A strike along a line of hexes. */
  line?: {
    hexes: readonly Hex[];
    /** There is an enemy on it. */
    open: boolean;
    /** The markers of the directions, each on the first hex of its line; `edge`: an enemy stands there, so the marker is at the far edge of the hex. */
    marks: readonly { hex: Hex; direction: number; open: boolean; chosen: boolean; edge: boolean }[];
    /** What is written over every stack on the line. */
    labels: readonly { unitId: number; own: boolean; text: string }[];
  };
}

/** The first frame of a stack's figure looking to a side, and the figure on the field. */
type FigureOf = (unitId: number, look: 1 | -1) => { texture: Texture | null; body: Container } | null;

const GHOST_ALPHA = 0.7;
/** The most the marks grow on a small field. */
const MAX_SCALE = 1.8;
const LABEL_FONT = ["Helvetica Neue", "Arial", "sans-serif"];
/** The box the glyphs of the types are drawn in (STRIKE_GLYPHS). */
const GLYPH_BOX = 24;

const mean = (points: readonly Point[]): Point => ({ x: points.reduce((n, p) => n + p.x, 0) / points.length, y: points.reduce((n, p) => n + p.y, 0) / points.length });

/** The two nearest points of two groups. */
export function nearestPair(from: readonly Point[], to: readonly Point[]): [Point, Point] {
  const pairs = from.flatMap((a) => to.map((b) => ({ a, b, d: Math.hypot(b.x - a.x, b.y - a.y) })));
  const { a, b } = pairs.reduce((m, p) => (p.d < m.d ? p : m));
  return [a, b];
}

/** An arrow along a line from `a` to `b`: it begins and ends at these parts of the way. */
export function arrowPoints(a: Point, b: Point, start: number, end: number, width: number): Point[] {
  const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const [ux, uy] = [(b.x - a.x) / d, (b.y - a.y) / d];
  const at = (along: number, across: number): Point => ({ x: a.x + ux * along - uy * across, y: a.y + uy * along + ux * across });
  const [tail, tip] = [d * start, d * end];
  const neck = tip - width * 1.7;
  return [at(tail, -width / 2), at(neck, -width / 2), at(neck, -width * 1.3), at(tip, 0), at(neck, width * 1.3), at(neck, width / 2), at(tail, width / 2)];
}

/** A spot at `distance` from `c` with nothing of `busy` within `room`, over it if it can be; else the freest one. */
export function freeSpot(c: Point, distance: number, busy: readonly Point[], room: number): Point {
  const spots = [[0, -1], [1, 0], [-1, 0], [0, 1]].map(([x, y]) => ({ x: c.x + x * distance, y: c.y + y * distance }));
  const free = (p: Point) => Math.min(Infinity, ...busy.map((o) => Math.hypot(o.x - p.x, o.y - p.y)));
  return spots.find((p) => free(p) >= room) ?? spots.reduce((best, p) => (free(p) > free(best) ? p : best));
}

export class BattleAim {
  /** The outlines: under the figures. */
  readonly ground = new Graphics();
  /** The ghost: among the figures. */
  readonly figure = new Container();
  /** The arrow, the markers and the signs: over the figures. */
  readonly marks = new Container();
  private readonly lines = new Graphics();
  private readonly glyph = new Graphics();
  /** The damage over the stacks on a line. */
  private readonly labels = new Container();
  private view: AimView | null = null;
  private units: readonly BattleUnit[] = [];
  private scale = 1;
  /** The stack's own figure, put out while the ghost stands in its place. */
  private hidden: Container | null = null;

  constructor(
    private readonly center: (h: Hex) => Point,
    private readonly radius: number,
    private readonly figureOf: FigureOf,
  ) {
    this.marks.addChild(this.lines, this.glyph, this.labels);
  }

  show(view: AimView | null, units: readonly BattleUnit[]): void {
    if (this.view === null && view === null) return;
    this.view = view;
    this.units = units;
    this.drawGhost();
    this.draw();
  }

  /** Keeps the lines in sight on a field drawn at `field` screen px per field px. */
  rescale(field: number): void {
    const scale = Math.min(MAX_SCALE, badgeScale(field));
    if (scale === this.scale) return;
    this.scale = scale;
    this.draw();
  }

  /** The hex of the place whose marker (or ghost) has its middle nearest to a field point, within `reach`. */
  markerAt(p: Point, reach: number): Hex | null {
    const bodies = this.view?.ghost ? [this.view.ghost.hexes, ...this.view.markers] : [];
    const spots = [...bodies.map((hexes) => ({ hexes, c: mean(hexes.map(this.center)) })), ...(this.view?.line?.marks ?? []).map((m) => ({ hexes: [m.hex], c: this.markSpot(m) }))];
    let best: { hex: Hex; d: number } | null = null;
    for (const { hexes, c } of spots) {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d <= reach && (!best || d < best.d)) best = { hex: hexes[0], d };
    }
    return best?.hex ?? null;
  }

  /** Where the marker of a direction stands: in the middle of its hex, or on the far edge of one an enemy stands on. */
  private markSpot({ hex, direction, edge }: { hex: Hex; direction: number; edge: boolean }): Point {
    const c = this.center(hex);
    return edge ? mean([c, this.center(hexStep(hex, direction))]) : c;
  }

  private hexesOf(unitId: number | null): Hex[] {
    const unit = this.units.find((u) => u.id === unitId);
    return unit ? occupiedHexes(unit) : [];
  }

  private drawGhost(): void {
    for (const c of this.figure.removeChildren()) c.destroy();
    if (this.hidden && !this.hidden.destroyed) this.hidden.visible = true;
    this.hidden = null;
    const { view } = this;
    if (!view?.ghost) return;
    const { hexes, facing } = view.ghost;
    const own = this.figureOf(view.unitId, facing === 1 ? 1 : -1);
    if (!own?.texture) return;
    const ghost = new Sprite(own.texture);
    ghost.alpha = GHOST_ALPHA;
    this.figure.addChild(ghost);
    const c = mean(hexes.map(this.center));
    this.figure.position.set(c.x, c.y + this.radius * 0.35);
    this.figure.zIndex = c.y + 1;
    const now = this.hexesOf(view.unitId);
    if (now.every((h) => hexes.some((g) => g.x === h.x && g.y === h.y))) {
      own.body.visible = false;
      this.hidden = own.body;
    }
  }

  /** The line round a group of hexes, on a dark edge; `dashed`: in strokes. */
  private outline(hexes: readonly Hex[], color: number, width: number, dashed = false): void {
    const [g, s] = [this.ground, this.scale];
    const edges = outlineEdges(hexes, this.center, this.radius);
    const trace = () => {
      for (const [a, b] of edges)
        for (const [from, to] of dashed ? [[0.08, 0.42], [0.58, 0.92]] : [[0, 1]]) g.moveTo(a.x + (b.x - a.x) * from, a.y + (b.y - a.y) * from).lineTo(a.x + (b.x - a.x) * to, a.y + (b.y - a.y) * to);
    };
    trace();
    g.stroke({ width: (width + 3) * s, color: COLORS.edge, alpha: 0.75, cap: "round" });
    trace();
    g.stroke({ width: width * s, color, cap: "round" });
  }

  private draw(): void {
    const { view, lines, glyph, scale: s, radius: R } = this;
    this.ground.clear();
    lines.clear();
    glyph.clear();
    for (const c of this.labels.removeChildren()) c.destroy();
    if (!view) return;
    if (view.line) return this.drawLine(view, view.line);
    const target = this.hexesOf(view.targetId);
    if (target.length === 0) return;

    for (const { unitId, own } of view.hits) this.outline(this.hexesOf(unitId), own ? COLORS.own : COLORS.hit, 3, !own);
    this.outline(target, COLORS.target, 3.5);
    if (view.ghost) this.outline(view.ghost.hexes, COLORS.place, 2.4);

    const middle = mean(target.map(this.center));
    /** Points along the arrow or the line. */
    const tail: Point[] = [];
    if (view.ghost) {
      const [a, b] = nearestPair(view.ghost.hexes.map(this.center), target.map(this.center));
      lines.poly(arrowPoints(a, b, 0.22, 0.86, R * 0.24)).fill({ color: COLORS.target }).stroke({ width: 2.5 * s, color: COLORS.edge, join: "round" });
      tail.push(a, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    } else this.shotLine(mean(this.hexesOf(view.unitId).map(this.center)), middle);

    for (const body of view.markers) {
      const c = mean(body.map(this.center));
      lines.circle(c.x, c.y, 9 * s).fill({ color: COLORS.place, alpha: 0.95 }).stroke({ width: 3 * s, color: COLORS.edge });
      lines.circle(c.x, c.y, 3.4 * s).fill({ color: COLORS.edge });
    }

    // An own stack that will be hit: an exclamation mark over it.
    for (const { unitId, own } of view.hits) {
      if (!own) continue;
      const c = mean(this.hexesOf(unitId).map(this.center));
      const y = c.y - R * 1.15;
      lines.poly([c.x, y - 13 * s, c.x + 13 * s, y + 9 * s, c.x - 13 * s, y + 9 * s]).fill({ color: COLORS.own }).stroke({ width: 2.5 * s, color: COLORS.edge, join: "round" });
      lines.rect(c.x - 1.5 * s, y - 6 * s, 3 * s, 8 * s).circle(c.x, y + 5 * s, 1.8 * s).fill({ color: COLORS.edge });
    }

    // What with: the sign of the type beside the target, where it hides neither a marker nor the arrow.
    const busy = [...view.markers.map((body) => mean(body.map(this.center))), ...tail];
    const { x, y } = freeSpot(middle, R * 1.25, busy, 21 * s);
    lines.circle(x, y, 12 * s).fill({ color: COLORS.edge }).stroke({ width: 2 * s, color: COLORS.target });
    glyph.path(new GraphicsPath(STRIKE_GLYPHS[view.type])).fill({ color: COLORS.place });
    const k = (16 * s) / GLYPH_BOX;
    glyph.scale.set(k);
    glyph.position.set(x - (GLYPH_BOX * k) / 2, y - (GLYPH_BOX * k) / 2);
  }

  /** A strike along a line: its hexes lit with an arrowhead in each, everyone on it outlined with the damage above, and the markers of the directions. */
  private drawLine(view: AimView, { hexes, open, marks, labels }: NonNullable<AimView["line"]>): void {
    const { ground, lines, scale: s, radius: R } = this;
    const color = open ? COLORS.target : COLORS.closed;
    if (hexes.length > 0) {
      for (const h of hexes) {
        const c = this.center(h);
        ground.poly(Array.from({ length: 6 }, (_, i) => ({ x: c.x + (R - 2) * Math.sin((i * Math.PI) / 3), y: c.y + (R - 2) * Math.cos((i * Math.PI) / 3) })));
      }
      ground.fill({ color, alpha: open ? 0.42 : 0.3 });
      this.outline(hexes, color, 3, !open);
    }
    for (const { unitId, own } of view.hits) this.outline(this.hexesOf(unitId), own ? COLORS.own : COLORS.hit, 3, !own);
    if (open) this.outline(this.hexesOf(view.targetId), COLORS.hit, 3, true);

    const middle = mean(this.hexesOf(view.unitId).map(this.center));
    for (const mark of marks) {
      const c = this.markSpot(mark);
      const [dx, dy] = [c.x - middle.x, c.y - middle.y];
      const d = Math.hypot(dx, dy) || 1;
      const at = (along: number, across: number): Point => ({ x: c.x + ((dx * along - dy * across) / d) * s, y: c.y + ((dy * along + dx * across) / d) * s });
      const alpha = mark.open ? 0.95 : 0.85;
      lines.circle(c.x, c.y, (mark.chosen ? 13 : 11) * s).fill({ color: mark.chosen ? COLORS.target : mark.open ? COLORS.place : COLORS.closed, alpha }).stroke({ width: 3 * s, color: mark.chosen ? COLORS.place : COLORS.edge, alpha });
      // An arrow points along an open direction; a closed one has a bar across it.
      if (mark.open) lines.poly([at(7, 0), at(-4, -5.5), at(-4, 5.5)]).fill({ color: COLORS.edge });
      else lines.poly([at(-1.5, -5.5), at(1.5, -5.5), at(1.5, 5.5), at(-1.5, 5.5)]).fill({ color: COLORS.edge, alpha: 0.8 });
    }

    const boxes = labels.map(({ unitId, own, text }) => {
      const c = mean(this.hexesOf(unitId).map(this.center));
      const label = new Text({
        text: own ? `! ${text}` : text,
        style: { fontFamily: LABEL_FONT, fontSize: 14, fontWeight: "700", fill: own ? COLORS.own : COLORS.place, stroke: { color: COLORS.edge, width: 4 }, padding: 4 },
        anchor: 0.5,
        resolution: 3,
      });
      label.scale.set(s);
      this.labels.addChild(label);
      return { label, x: c.x, y: c.y - R * 1.05, width: label.width, height: label.height * 0.8 };
    });
    placeLabels(boxes).forEach((y, i) => boxes[i].label.position.set(boxes[i].x, y));
  }

  /** The dashed line of a shot with its head at the target. */
  private shotLine(a: Point, b: Point): void {
    const { lines, scale: s, radius: R } = this;
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const [ux, uy] = [(b.x - a.x) / d, (b.y - a.y) / d];
    const [start, end] = [R * 0.7, d - R * 0.85];
    const trace = () => {
      for (let k = start; k < end - R * 0.3; k += R * 0.62) {
        const to = Math.min(k + R * 0.34, end - R * 0.3);
        lines.moveTo(a.x + ux * k, a.y + uy * k).lineTo(a.x + ux * to, a.y + uy * to);
      }
    };
    trace();
    lines.stroke({ width: 7 * s, color: COLORS.edge, alpha: 0.8, cap: "round" });
    trace();
    lines.stroke({ width: 3.6 * s, color: COLORS.target, cap: "round" });
    const tip = (along: number) => ({ x: a.x + ux * along, y: a.y + uy * along });
    lines.poly(arrowPoints(tip(end - R * 0.5), tip(end + R * 0.15), 0, 1, R * 0.24)).fill({ color: COLORS.target }).stroke({ width: 2.5 * s, color: COLORS.edge, join: "round" });
  }
}

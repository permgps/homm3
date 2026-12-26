// The heroes' banners on the battlefield (docs/mechanics/battle-banner.md): a small painted gonfalon in the player's
// colour that stands beside the stack which carries it and goes where the stack goes, and the outline of the hexes it
// reaches. The gonfalon hangs from a crossbar, so that nobody takes it for the flag of a hero's figure beside the field
// or for the weapon of a creature. It only shows what the scene tells it.
import { Container, Graphics, Sprite, type Texture } from "pixi.js";
import type { Hex, Side } from "../game";
import { badgeScale } from "./battleBadge";
import { BANNER_FRAMES, BANNER_OUTLINE_COLORS, NO_TINT } from "./sprites";

/** Height of the flag in field pixels at its natural size: a head above most figures. */
const FLAG_HEIGHT = 58;
/** The most a flag is enlarged on a small field: beside a stack it must not cover the next one. */
const MAX_SCALE = 1.5;
/** The parts of a hex's edge that are drawn light: two dashes on the dark line. */
const DASHES = [
  [0.1, 0.42],
  [0.58, 0.9],
] as const;

/** Runs `step` with 0…1 over a time at the pace of the battle. */
export type Tween = (durationMS: number, step: (t: number) => void) => Promise<void>;
/** Where a stack stands (its foot) and which way it looks. */
export type StackPlace = { x: number; y: number; look: 1 | -1; hexes: number };

interface Point {
  x: number;
  y: number;
}

/** The outer edges of a group of hexes, each as its two ends: an edge between two hexes of the group is left out. */
export function outlineEdges(hexes: readonly Hex[], center: (h: Hex) => Point, radius: number): [Point, Point][] {
  const key = (p: Point) => `${Math.round(p.x)},${Math.round(p.y)}`;
  const inside = new Set(hexes.map((h) => key(center(h))));
  const step = Math.sqrt(3) * radius;
  return hexes.flatMap((h) => {
    const c = center(h);
    const corner = (k: number): Point => ({ x: c.x + radius * Math.cos((Math.PI / 180) * (60 * k - 30)), y: c.y + radius * Math.sin((Math.PI / 180) * (60 * k - 30)) });
    return [0, 1, 2, 3, 4, 5].flatMap((k): [Point, Point][] => {
      const beyond = { x: c.x + step * Math.cos((Math.PI / 3) * k), y: c.y + step * Math.sin((Math.PI / 3) * k) };
      return inside.has(key(beyond)) ? [] : [[corner(k), corner(k + 1)]];
    });
  });
}

/** One banner: the pole and the cloth, which alone takes the player's colour; its origin is the foot of the pole. */
class Flag extends Container {
  bearer: number | null = null;
  /** Moved by an animation, not by its bearer. */
  free = false;
  color: number = NO_TINT;
  private cloth: Sprite | null = null;

  dress(textures: Record<string, Texture>): void {
    if (this.cloth) return;
    const [pole, cloth] = [textures[BANNER_FRAMES.pole], textures[BANNER_FRAMES.cloth]];
    if (!pole || !cloth) return;
    for (const texture of [pole, cloth]) {
      const s = new Sprite({ texture, anchor: { x: 0.5, y: 1 } });
      s.scale.set(FLAG_HEIGHT / texture.height);
      this.addChild(s);
      if (texture === cloth) this.cloth = s;
    }
    this.paint();
  }

  paint(): void {
    if (this.cloth) this.cloth.tint = this.color;
  }
}

export class BattleBanners extends Container {
  /** The outline of the radius; the scene lays it under the figures. */
  readonly outline = new Graphics();
  private readonly flags = [new Flag(), new Flag()] as const;
  private shown: readonly Hex[] = [];
  private enlarged = 1;

  constructor(
    private readonly center: (h: Hex) => Point,
    private readonly radius: number,
  ) {
    super();
    for (const flag of this.flags) {
      flag.visible = false;
      this.addChild(flag);
    }
  }

  /** The painted flag, once its atlas has loaded. */
  dress(textures: Record<string, Texture>): void {
    for (const flag of this.flags) flag.dress(textures);
  }

  setColor(side: Side, color: number): void {
    this.flags[side].color = color;
    this.flags[side].paint();
  }

  /** Who carries each side's banner now (null: nobody). */
  sync(bearers: readonly [number | null, number | null]): void {
    this.flags.forEach((flag, side) => {
      flag.bearer = bearers[side];
      flag.visible = flag.bearer !== null;
    });
  }

  /** Every frame: a flag stands beside its bearer, on the side away from the number. A bearer without a place (it has just died) leaves it standing. */
  follow(placeOf: (unitId: number) => StackPlace | null): void {
    for (const flag of this.flags) {
      const at = flag.bearer === null || flag.free ? null : placeOf(flag.bearer);
      if (at) this.put(flag, at);
    }
  }

  private put(flag: Container, at: StackPlace): void {
    const aside = this.radius * (at.hexes > 1 ? 1.45 : 0.75);
    flag.position.set(at.x - at.look * aside, at.y + 1);
  }

  /** Keeps the flags and the outline in sight on a field drawn at `field` screen px per field px. */
  rescale(field: number): void {
    this.enlarged = Math.min(MAX_SCALE, badgeScale(field));
    for (const flag of this.flags) flag.scale.set(this.enlarged);
    this.show(this.shown);
  }

  /** Outlines the hexes a banner reaches (none: clears): light dashes on a dark line, told from the ground without colours. */
  show(hexes: readonly Hex[]): void {
    this.shown = hexes;
    const g = this.outline.clear();
    const edges = outlineEdges(hexes, this.center, this.radius);
    if (edges.length === 0) return;
    for (const [a, b] of edges) g.moveTo(a.x, a.y).lineTo(b.x, b.y);
    g.stroke({ width: 6 * this.enlarged, color: BANNER_OUTLINE_COLORS.edge, alpha: 0.75, cap: "round" });
    for (const [a, b] of edges) {
      for (const [from, to] of DASHES) g.moveTo(a.x + (b.x - a.x) * from, a.y + (b.y - a.y) * from).lineTo(a.x + (b.x - a.x) * to, a.y + (b.y - a.y) * to);
    }
    g.stroke({ width: 2.6 * this.enlarged, color: BANNER_OUTLINE_COLORS.line });
  }

  /** The flag goes over to another stack. */
  async pass(side: Side, unitId: number, to: StackPlace | null, tween: Tween): Promise<void> {
    const flag = this.flags[side];
    flag.bearer = unitId;
    if (!to) return;
    const from = { x: flag.x, y: flag.y };
    this.put(flag, to);
    const goal = { x: flag.x, y: flag.y };
    flag.free = true;
    await tween(420, (t) => flag.position.set(from.x + (goal.x - from.x) * t, from.y + (goal.y - from.y) * t - Math.sin(t * Math.PI) * 26));
    flag.free = false;
  }

  /** The flag falls over where it stands and fades. */
  async fall(side: Side, tween: Tween): Promise<void> {
    const flag = this.flags[side];
    if (!flag.visible) return;
    flag.free = true;
    const way = side === 0 ? -1 : 1;
    // It leans slowly and then drops.
    await tween(620, (t) => (flag.rotation = way * t * t * 1.5));
    await tween(380, (t) => (flag.alpha = 1 - t));
    Object.assign(flag, { visible: false, alpha: 1, rotation: 0, free: false, bearer: null });
  }

  /** Where the banner of the side stands. */
  placeOf(side: Side): Point {
    return { x: this.flags[side].x, y: this.flags[side].y };
  }
}

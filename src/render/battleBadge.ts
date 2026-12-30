// The badge of a stack on the battlefield: its number on a plate of the side's colour, its level with the sign of its
// stage on a dark plate above it and a gem for the spells on it. Drawn in field pixels; on a small field it is enlarged
// so that both keep a readable size on the screen, and it is drawn above all the figures: neither the figure nor the
// level of the row below covers a number.
// On the field of a phone two plates of a readable size would hide a one-hex figure and touch those of the next row.
// There one low plate with the number stands at the feet, and of the level only the stage is left, a golden tick on the
// plate's upper edge for each: level and sign are in the turn queue and on the stack's card, and here again once the
// field is zoomed in.
import { Container, Graphics, RenderLayer, Text } from "pixi.js";
import { BADGE_COLORS, SPELL_TARGET_COLORS } from "./sprites";

/** The number's font size in field pixels. */
export const BADGE_FONT_PX = 13;
/** The least size of the number on the screen (CSS px): below it a 2 cannot be told from a 1. */
export const MIN_BADGE_PX = 11;
/** The figures of these fonts are all as high as a capital; those of Alegreya are old-style, its 1 and 2 as low as an x. */
const DIGITS = ["Helvetica Neue", "Arial", "sans-serif"];
/** Low, so that the level of a stack stays in sight under the badge of a stack in the next row of hexes. */
const HEIGHT = 15;
/** The sign of a stage has serifs: three strokes of a III stay apart from the 1 of a level. */
const SIGN = ["Georgia", "Times New Roman", "serif"];
/** The height of the plate of the level, and how far it goes under the one of the number. */
const MARK_HEIGHT = 14;
const OVERLAP = 1;
const GAP = 3;

/** A badge enlarged more than this stands on a field too small for two plates over a figure. */
const FULL_UP_TO = 1.2;
/** The low plate: as high as its figures and their margin. */
export const COMPACT_HEIGHT = 11.5;
/** Its middle from the foot of the figure, in field px whatever the scale: a little ahead of it, where a stack of the
 *  next row that stands half a hex aside hides least of a figure. */
const COMPACT_AT = { ahead: 6, down: 5 };
/** A tick of the stage, and the step from one to the next. */
const TICK = { width: 4, height: 2.5, step: 5.5 };

/** How many times the badge is enlarged in a field drawn at `field` screen px per field px. */
export function badgeScale(field: number): number {
  return Math.max(1, MIN_BADGE_PX / (BADGE_FONT_PX * field));
}

/** How much of the badge has room at this enlargement: both plates, or only the low one with the number. */
export function badgeRoom(scale: number): "full" | "compact" {
  return scale > FULL_UP_TO ? "compact" : "full";
}

const ROMAN: Record<string, number> = { I: 1, V: 5, X: 10 };

/** The stage a sign stands for: "III" is 3, "" is 0. */
export function stageOfSign(sign: string): number {
  const values = [...sign].map((c) => ROMAN[c] ?? 0);
  return values.reduce((sum, v, i) => sum + (v < (values[i + 1] ?? 0) ? -v : v), 0);
}

/** The level of a stack and the sign of its stage, "" for a base creature. */
export interface BadgeMark {
  level: number;
  sign: string;
}

export interface BadgeLook {
  count: number;
  side: 0 | 1;
  /** None for a war machine and a summoned stack. */
  mark: BadgeMark | null;
  /** A spell acts on the stack. */
  spell: boolean;
}

/** Where the badges of a field are drawn: the numbers over the levels, both over the figures. */
export class BadgeLayers {
  readonly marks = new RenderLayer();
  readonly numbers = new RenderLayer();
}

const label = (fontFamily: string[], fill: number): Text => new Text({ text: "", style: { fontFamily, fontSize: BADGE_FONT_PX, fontWeight: "700", fill }, anchor: 0.5, resolution: 3 });

export class BattleBadge extends Container {
  private readonly mark = new Container();
  private readonly markPlate = new Graphics();
  private readonly level = label(DIGITS, BADGE_COLORS.level);
  private readonly sign = label(SIGN, BADGE_COLORS.sign);
  private readonly face = new Container();
  private readonly plate = new Graphics();
  private readonly number = label(DIGITS, BADGE_COLORS.number);

  private look: BadgeLook | null = null;
  /** The enlargement and the shift the plates were last laid out for. */
  private laid = { scale: 0, x: 0, y: 0 };

  constructor(layers: BadgeLayers) {
    super();
    this.face.addChild(this.plate, this.number);
    this.mark.addChild(this.markPlate, this.level, this.sign);
    this.addChild(this.mark, this.face);
    layers.marks.attach(this.mark);
    layers.numbers.attach(this.face);
    // The scene moves and enlarges the badge: laid out anew only when that has changed.
    this.onRender = () => this.fit();
  }

  show(look: BadgeLook): void {
    this.look = look;
    this.lay();
  }

  private fit(): void {
    const { scale, x, y } = this.laid;
    if (scale !== this.scale.x || x !== this.x || y !== this.y) this.lay();
  }

  private lay(): void {
    if (!this.look) return;
    this.laid = { scale: this.scale.x, x: this.x, y: this.y };
    this.number.text = String(this.look.count);
    if (badgeRoom(this.scale.x) === "full") this.layFull(this.look);
    else this.layCompact(this.look);
  }

  private layFull({ side, mark, spell }: BadgeLook): void {
    this.face.position.set(0, 0);
    this.mark.position.set(0, 0);
    const w = Math.max(20, this.number.width + 9);
    const top = -HEIGHT / 2;
    this.plate
      .clear()
      .roundRect(-w / 2, top, w, HEIGHT, 4)
      .fill(BADGE_COLORS.plates[side])
      .stroke({ width: 1.5, color: BADGE_COLORS.edge });
    this.showMark(mark, top - MARK_HEIGHT / 2 + OVERLAP);
    // The gem has the corner away from the level.
    if (spell) this.plate.circle(w / 2, HEIGHT / 2, 5).fill(SPELL_TARGET_COLORS.effect).stroke({ width: 1.5, color: BADGE_COLORS.spellEdge });
  }

  /** The number alone at the feet. The scene puts the badge to the side the stack looks at; the low plate has its own place. */
  private layCompact({ side, mark, spell }: BadgeLook): void {
    const at = { x: (Math.sign(this.x) * COMPACT_AT.ahead - this.x) / this.scale.x, y: (COMPACT_AT.down - this.y) / this.scale.y };
    this.face.position.copyFrom(at);
    this.mark.position.copyFrom(at);
    const w = Math.max(14, this.number.width + 4);
    const top = -COMPACT_HEIGHT / 2;
    this.plate
      .clear()
      .roundRect(-w / 2, top, w, COMPACT_HEIGHT, 3)
      .fill(BADGE_COLORS.plates[side])
      .stroke({ width: 1, color: BADGE_COLORS.edge, alignment: 1 });
    if (spell) this.plate.circle(w / 2 - 1, -top - 1, 3).fill(SPELL_TARGET_COLORS.effect).stroke({ width: 1, color: BADGE_COLORS.spellEdge });
    this.showTicks(stageOfSign(mark?.sign ?? ""), top);
  }

  /** A tick for every stage, side by side on the upper edge of the plate. */
  private showTicks(stage: number, top: number): void {
    this.mark.visible = stage > 0;
    this.level.visible = false;
    this.sign.visible = false;
    this.markPlate.clear();
    if (stage === 0) return;
    const w = (stage - 1) * TICK.step + TICK.width;
    this.markPlate.roundRect(-w / 2 - 1, top - TICK.height, w + 2, TICK.height + 1, 1).fill(BADGE_COLORS.mark);
    for (let i = 0; i < stage; i++) this.markPlate.rect(-w / 2 + i * TICK.step, top - TICK.height + 0.75, TICK.width, TICK.height - 0.75).fill(BADGE_COLORS.sign);
  }

  /** The level and the sign side by side, both on one plate around the middle line `y`. */
  private showMark(mark: BadgeMark | null, y: number): void {
    this.mark.visible = mark !== null;
    if (!mark) return;
    this.level.visible = true;
    this.level.text = String(mark.level);
    this.sign.text = mark.sign;
    this.sign.visible = mark.sign !== "";
    const signWidth = mark.sign ? this.sign.width + GAP : 0;
    const w = this.level.width + signWidth + 6;
    this.level.position.set(-signWidth / 2, y);
    this.sign.position.set((this.level.width + GAP) / 2, y);
    this.markPlate.clear().roundRect(-w / 2, y - MARK_HEIGHT / 2, w, MARK_HEIGHT, 3).fill(BADGE_COLORS.mark);
  }
}

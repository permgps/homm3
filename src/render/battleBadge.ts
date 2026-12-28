// The badge of a stack on the battlefield: its number on a plate of the side's colour, its level with the sign of its
// stage on a dark plate above it and a gem for the spells on it. Drawn in field pixels; on a small field it is enlarged
// so that both keep a readable size on the screen, and it is drawn above all the figures: neither the figure nor the
// level of the row below covers a number.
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

/** How many times the badge is enlarged in a field drawn at `field` screen px per field px. */
export function badgeScale(field: number): number {
  return Math.max(1, MIN_BADGE_PX / (BADGE_FONT_PX * field));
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

  constructor(layers: BadgeLayers) {
    super();
    this.face.addChild(this.plate, this.number);
    this.mark.addChild(this.markPlate, this.level, this.sign);
    this.addChild(this.mark, this.face);
    layers.marks.attach(this.mark);
    layers.numbers.attach(this.face);
  }

  show({ count, side, mark, spell }: BadgeLook): void {
    this.number.text = String(count);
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

  /** The level and the sign side by side, both on one plate around the middle line `y`. */
  private showMark(mark: BadgeMark | null, y: number): void {
    this.mark.visible = mark !== null;
    if (!mark) return;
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

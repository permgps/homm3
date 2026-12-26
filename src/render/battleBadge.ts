// The badge of a stack on the battlefield: its number on a plate of the side's colour, the stars of its veteran rank
// above it and a gem for the spells on it. Drawn in field pixels; on a small field it is enlarged so that the number
// keeps a readable size on the screen, and it is drawn above all the figures: neither the figure nor the stars of the
// row below cover a number.
import { Container, Graphics, RenderLayer, Text } from "pixi.js";
import { BADGE_COLORS, SPELL_TARGET_COLORS } from "./sprites";

/** The number's font size in field pixels. */
export const BADGE_FONT_PX = 13;
/** The least size of the number on the screen (CSS px): below it a 2 cannot be told from a 1. */
export const MIN_BADGE_PX = 11;
/** The figures of these fonts are all as high as a capital; those of Alegreya are old-style, its 1 and 2 as low as an x. */
const DIGITS = ["Helvetica Neue", "Arial", "sans-serif"];
/** Low, so that the stars of a stack stay in sight under the badge of a stack in the next row of hexes. */
const HEIGHT = 15;
const STAR_R = 5.3;
const STAR_STEP = 9;

/** How many times the badge is enlarged in a field drawn at `field` screen px per field px. */
export function badgeScale(field: number): number {
  return Math.max(1, MIN_BADGE_PX / (BADGE_FONT_PX * field));
}

export interface BadgeLook {
  count: number;
  side: 0 | 1;
  /** Stars of the veteran rank. */
  stars: number;
  /** A spell acts on the stack. */
  spell: boolean;
}

/** Where the badges of a field are drawn: the numbers over the stars, both over the figures. */
export class BadgeLayers {
  readonly stars = new RenderLayer();
  readonly numbers = new RenderLayer();
}

export class BattleBadge extends Container {
  private readonly stars = new Graphics();
  private readonly face = new Container();
  private readonly plate = new Graphics();
  private readonly number = new Text({
    text: "",
    style: { fontFamily: DIGITS, fontSize: BADGE_FONT_PX, fontWeight: "700", fill: BADGE_COLORS.number },
    anchor: 0.5,
    resolution: 3,
  });

  constructor(layers: BadgeLayers) {
    super();
    this.face.addChild(this.plate, this.number);
    this.addChild(this.stars, this.face);
    layers.stars.attach(this.stars);
    layers.numbers.attach(this.face);
  }

  show({ count, side, stars, spell }: BadgeLook): void {
    this.number.text = String(count);
    const w = Math.max(20, this.number.width + 9);
    const top = -HEIGHT / 2;
    this.plate
      .clear()
      .roundRect(-w / 2, top, w, HEIGHT, 4)
      .fill(BADGE_COLORS.plates[side])
      .stroke({ width: 1.5, color: BADGE_COLORS.edge });
    this.stars.clear();
    for (let i = 0; i < stars; i++) {
      this.stars
        .star((i - (stars - 1) / 2) * STAR_STEP, top - STAR_R + 1, 5, STAR_R, STAR_R * 0.48)
        .stroke({ width: 2.4, color: BADGE_COLORS.starEdge, join: "round" })
        .fill(BADGE_COLORS.star);
    }
    // The gem has the corner away from the stars.
    if (spell) this.plate.circle(w / 2, HEIGHT / 2, 5).fill(SPELL_TARGET_COLORS.effect).stroke({ width: 1.5, color: BADGE_COLORS.spellEdge });
  }
}

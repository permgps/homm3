// Emblem glyphs: our own simple signs drawn as signed distance shapes
// (emboss.mjs) — arrows, flames, drops, shields, eyes, wings and the like —
// that the icon and class-emblem painters raise from medallions and plaques.
// Every glyph is centred on (0, 0) and fits about ±0.5 frame units; `k`
// scales it. Shapes only: the painters choose heights and materials.
//
// Exports
//   G       glyph builders by name: G.<name>(k = 1, …) -> shape. Names: arrow,
//           bolt, flame, drop, snowflake, star, shield, eye, iris, wing, wings,
//           skull, sun, crescent, hourglass, waves, rock, heart, plus, sword,
//           swords, axe, axes, door, tower, mirror, mask, spikedBall, wall,
//           horseshoe, clover, hexagons, mountain, boot, book, scroll, anchor,
//           wheel, banner, spyglass, coins, bow, lamp, crown, chalice, cloud,
//           swirl, chain, tree, burst, target, hand, feather, gem, rings, ripple,
//           figure, slash, cross, arrowsIn, icicle, meteor, tornado, house, key,
//           brokenSword, tear, smile, fist, column, ankh, potion, leaf, hammer.
import { arc, box, circle, cut, ellipse, inter, move, poly, ring, scale, seg, star, turn, union } from "./emboss.mjs";

const S = (shape, k) => (k === 1 ? shape : scale(shape, k));

export const G = {
  arrow: (k = 1, a = -Math.PI / 4) =>
    S(turn(union(seg(-0.42, 0, 0.22, 0, 0.045), poly([[0.18, -0.15], [0.46, 0], [0.18, 0.15]]), poly([[-0.46, -0.14], [-0.3, -0.02], [-0.22, -0.02], [-0.36, -0.14]]), poly([[-0.46, 0.14], [-0.3, 0.02], [-0.22, 0.02], [-0.36, 0.14]])), a), k),
  bolt: (k = 1) => S(poly([[0.08, -0.5], [-0.24, 0.04], [-0.02, 0.04], [-0.12, 0.5], [0.26, -0.08], [0.04, -0.08], [0.16, -0.5]]), k),
  flame: (k = 1) =>
    S(union(circle(0, 0.16, 0.26), poly([[-0.25, 0.1], [-0.06, -0.24], [0, -0.5], [0.12, -0.2], [0.25, 0.1]]), poly([[0.1, 0.0], [0.32, -0.3], [0.26, 0.08]]), poly([[-0.12, 0.0], [-0.3, -0.18], [-0.24, 0.12]])), k),
  drop: (k = 1) => S(union(circle(0, 0.14, 0.28), poly([[-0.25, 0.04], [0, -0.48], [0.25, 0.04]])), k),
  snowflake: (k = 1) => {
    const arm = union(seg(0, 0, 0, -0.46, 0.05), seg(0, -0.28, -0.13, -0.4, 0.035), seg(0, -0.28, 0.13, -0.4, 0.035));
    return S(union(...[0, 1, 2, 3, 4, 5].map((i) => turn(arm, (i * Math.PI) / 3)), circle(0, 0, 0.1)), k);
  },
  star: (k = 1, n = 5, inner = 0.2) => S(star(0, 0, inner, 0.48, n), k),
  shield: (k = 1) => S(poly([[-0.38, -0.42], [0.38, -0.42], [0.38, 0.02], [0.2, 0.3], [0, 0.48], [-0.2, 0.3], [-0.38, 0.02]]), k),
  eye: (k = 1) => S(inter(circle(0, 0.36, 0.56), circle(0, -0.36, 0.56)), k),
  iris: (k = 1) => S(circle(0, 0, 0.17), k),
  wing: (k = 1) =>
    S(union(ellipse(-0.05, -0.18, 0.38, 0.13), turn(ellipse(0.02, 0.0, 0.34, 0.1), 0.25), turn(ellipse(0.06, 0.16, 0.28, 0.09), 0.45), turn(ellipse(0.08, 0.3, 0.2, 0.07), 0.65)), k),
  wings: (k = 1) => S(union(move(scale(G.wing(1), 0.7), -0.2, 0), move(scale((u, v) => G.wing(1)(-u, v), 0.7), 0.2, 0), ellipse(0, 0.02, 0.08, 0.2)), k),
  skull: (k = 1) =>
    S(cut(union(circle(0, -0.08, 0.34), box(0, 0.26, 0.2, 0.14, 0.05)), union(circle(-0.13, -0.04, 0.09), circle(0.13, -0.04, 0.09), poly([[0, 0.08], [-0.05, 0.18], [0.05, 0.18]]), box(-0.07, 0.36, 0.02, 0.06), box(0.07, 0.36, 0.02, 0.06))), k),
  sun: (k = 1) => S(union(circle(0, 0, 0.22), cut(star(0, 0, 0.26, 0.5, 12), circle(0, 0, 0.27))), k),
  crescent: (k = 1) => S(cut(circle(0, 0, 0.42), circle(0.18, -0.1, 0.36)), k),
  hourglass: (k = 1) => S(union(poly([[-0.28, -0.4], [0.28, -0.4], [0.03, 0], [0.28, 0.4], [-0.28, 0.4], [-0.03, 0]]), box(0, -0.44, 0.34, 0.05, 0.02), box(0, 0.44, 0.34, 0.05, 0.02)), k),
  waves: (k = 1) => S(union(...[-0.24, 0, 0.24].map((y) => union(arc(-0.2, y + 0.08, 0.2, 0.045, -Math.PI, 0), arc(0.2, y - 0.08, 0.2, 0.045, 0, Math.PI)))), k),
  rock: (k = 1) => S(poly([[-0.42, 0.3], [-0.34, -0.1], [-0.12, -0.36], [0.16, -0.3], [0.4, -0.04], [0.44, 0.3]]), k),
  heart: (k = 1) => S(union(circle(-0.18, -0.12, 0.22), circle(0.18, -0.12, 0.22), poly([[-0.38, -0.04], [0.38, -0.04], [0, 0.44]])), k),
  plus: (k = 1) => S(union(box(0, 0, 0.12, 0.42, 0.03), box(0, 0, 0.42, 0.12, 0.03)), k),
  sword: (k = 1, a = -Math.PI / 4) =>
    S(turn(union(poly([[-0.04, -0.5], [0.04, -0.5], [0.06, -0.42], [0.06, 0.16], [-0.06, 0.16], [-0.06, -0.42]]), box(0, 0.2, 0.22, 0.04, 0.02), box(0, 0.34, 0.035, 0.12), circle(0, 0.48, 0.06)), a), k),
  swords: (k = 1) => S(union(G.sword(0.95, -Math.PI / 4), G.sword(0.95, Math.PI / 4)), k),
  axe: (k = 1, a = -0.5) => S(turn(union(seg(0, -0.4, 0, 0.48, 0.045), cut(circle(0.22, -0.24, 0.24), circle(0.5, -0.24, 0.2)), box(0.06, -0.24, 0.08, 0.08)), a), k),
  axes: (k = 1) => S(union(G.axe(0.9, -0.5), (u, v) => G.axe(0.9, -0.5)(-u, v)), k),
  door: (k = 1) => S(cut(union(box(0, 0.12, 0.3, 0.34), circle(0, -0.2, 0.3)), union(box(0, 0.16, 0.18, 0.3), circle(0, -0.14, 0.18))), k),
  tower: (k = 1) =>
    S(union(box(0, 0.12, 0.22, 0.36), ...[-0.18, 0, 0.18].map((x) => box(x, -0.3, 0.06, 0.08)), box(0, -0.2, 0.26, 0.04)), k),
  mirror: (k = 1) => S(union(ring(ellipse(0, -0.12, 0.27, 0.34), 0.05), seg(0, 0.24, 0, 0.48, 0.05)), k),
  mask: (k = 1) => S(cut(union(ellipse(0, -0.02, 0.44, 0.26), poly([[-0.1, 0.18], [0.1, 0.18], [0, 0.36]])), union(ellipse(-0.18, -0.04, 0.11, 0.07), ellipse(0.18, -0.04, 0.11, 0.07))), k),
  spikedBall: (k = 1) => S(union(circle(0, 0, 0.28), star(0, 0, 0.28, 0.48, 10)), k),
  wall: (k = 1) => {
    const bricks = [];
    for (let r = 0; r < 4; r++) for (let c = -2; c <= 2; c++) bricks.push(box(c * 0.2 + (r % 2 ? 0.1 : 0), -0.3 + r * 0.2, 0.085, 0.085, 0.02));
    return S(inter(union(...bricks), box(0, 0, 0.44, 0.4)), k);
  },
  horseshoe: (k = 1) => S(union(arc(0, -0.04, 0.3, 0.09, -Math.PI * 1.2, Math.PI * 0.2), circle(-0.24, 0.24, 0.08), circle(0.24, 0.24, 0.08)), k),
  clover: (k = 1) => S(union(circle(0, -0.22, 0.16), circle(-0.2, -0.02, 0.16), circle(0.2, -0.02, 0.16), circle(0, 0.16, 0.14), seg(0.02, 0.1, 0.2, 0.46, 0.035)), k),
  hexagons: (k = 1) => {
    const hex = (x, y) => turn(star(x, y, 0.15, 0.15, 3, 0), Math.PI / 6, x, y);
    return S(union(hex(0, -0.2), hex(-0.18, 0.1), hex(0.18, 0.1)), k);
  },
  mountain: (k = 1) => S(poly([[-0.48, 0.34], [-0.16, -0.28], [0, -0.08], [0.16, -0.38], [0.48, 0.34]]), k),
  boot: (k = 1) => S(poly([[-0.2, -0.46], [0.08, -0.46], [0.1, 0.12], [0.44, 0.24], [0.44, 0.42], [-0.22, 0.42]]), k),
  book: (k = 1) => S(union(turn(box(-0.2, 0, 0.19, 0.3, 0.03), 0.12, -0.2, 0), turn(box(0.2, 0, 0.19, 0.3, 0.03), -0.12, 0.2, 0)), k),
  scroll: (k = 1) => S(union(box(0, 0, 0.3, 0.26, 0.02), circle(-0.3, -0.26, 0.1), circle(0.3, 0.26, 0.1), box(-0.3, 0, 0.07, 0.26), box(0.3, 0, 0.07, 0.26)), k),
  anchor: (k = 1) => S(union(seg(0, -0.34, 0, 0.36, 0.05), ring(circle(0, -0.4, 0.08), 0.03), box(0, -0.2, 0.22, 0.04, 0.02), arc(0, 0.06, 0.34, 0.05, 0.25, Math.PI - 0.25), poly([[0.28, 0.1], [0.42, 0.18], [0.3, 0.28]]), poly([[-0.28, 0.1], [-0.42, 0.18], [-0.3, 0.28]])), k),
  wheel: (k = 1) => S(union(ring(circle(0, 0, 0.38), 0.06), circle(0, 0, 0.09), ...[0, 1, 2, 3].map((i) => turn(seg(0, -0.38, 0, 0.38, 0.035), (i * Math.PI) / 4))), k),
  banner: (k = 1) => S(union(seg(-0.28, -0.46, -0.28, 0.48, 0.035), poly([[-0.26, -0.42], [0.38, -0.4], [0.24, -0.18], [0.38, 0.02], [-0.26, 0.0]]), circle(-0.28, -0.48, 0.05)), k),
  spyglass: (k = 1) => S(turn(union(seg(-0.42, 0, 0.42, 0, 0.07, 0.13), box(-0.12, 0, 0.03, 0.12), box(0.16, 0, 0.03, 0.15)), -0.5), k),
  coins: (k = 1) => S(union(...[0.24, 0.1, -0.04, -0.18].map((y, i) => ellipse((i % 2) * 0.04 - 0.02, y, 0.3, 0.1)), ellipse(0.02, -0.3, 0.3, 0.12)), k),
  bow: (k = 1) => S(union(arc(-0.38, 0, 0.5, 0.045, -1.0, 1.0), seg(0.06, -0.42, 0.06, 0.42, 0.012), turn(union(seg(-0.36, 0, 0.34, 0, 0.025), poly([[0.3, -0.08], [0.46, 0], [0.3, 0.08]])), 0)), k),
  lamp: (k = 1) => S(union(ellipse(0, 0.12, 0.34, 0.16), poly([[0.24, 0.06], [0.48, -0.06], [0.3, 0.16]]), seg(-0.3, 0.1, -0.44, -0.04, 0.04), circle(0.44, -0.2, 0.08), box(0, 0.3, 0.16, 0.05)), k),
  crown: (k = 1) => S(union(poly([[-0.4, 0.24], [-0.4, -0.2], [-0.2, 0.02], [0, -0.32], [0.2, 0.02], [0.4, -0.2], [0.4, 0.24]]), box(0, 0.28, 0.4, 0.07, 0.02)), k),
  chalice: (k = 1) => S(union(poly([[-0.3, -0.36], [0.3, -0.36], [0.2, -0.04], [-0.2, -0.04]]), seg(0, -0.04, 0, 0.3, 0.05), ellipse(0, 0.34, 0.22, 0.07)), k),
  cloud: (k = 1) => S(union(circle(-0.2, 0.06, 0.18), circle(0.04, -0.08, 0.24), circle(0.26, 0.08, 0.16), box(0, 0.14, 0.34, 0.1, 0.08)), k),
  swirl: (k = 1) => S(union(arc(0, 0, 0.4, 0.045, -0.3, Math.PI * 1.2), arc(0.04, 0.02, 0.26, 0.04, Math.PI * 0.7, Math.PI * 2.1), arc(0, 0, 0.12, 0.035, -0.5, Math.PI)), k),
  chain: (k = 1) => S(union(...[-0.28, 0, 0.28].map((x, i) => turn(ring(ellipse(x, 0, 0.17, 0.1), 0.035), i % 2 ? 0 : 0, x, 0))), k),
  tree: (k = 1) => S(union(box(0, 0.26, 0.06, 0.22), circle(0, -0.16, 0.24), circle(-0.22, -0.02, 0.17), circle(0.22, -0.02, 0.17), circle(0, -0.36, 0.14)), k),
  burst: (k = 1) => S(union(circle(0, 0, 0.18), star(0, 0, 0.2, 0.5, 8, 0.2)), k),
  target: (k = 1) => S(union(ring(circle(0, 0, 0.36), 0.04), ring(circle(0, 0, 0.18), 0.04), circle(0, 0, 0.06), seg(-0.48, 0, -0.26, 0, 0.03), seg(0.26, 0, 0.48, 0, 0.03), seg(0, -0.48, 0, -0.26, 0.03), seg(0, 0.26, 0, 0.48, 0.03)), k),
  hand: (k = 1) => S(union(box(0, 0.16, 0.2, 0.22, 0.08), ...[-0.15, -0.05, 0.05, 0.15].map((x, i) => seg(x, 0, x, -0.36 + Math.abs(i - 1.5) * 0.05, 0.05)), seg(-0.18, 0.12, -0.36, -0.04, 0.05)), k),
  feather: (k = 1) => S(turn(union(ellipse(0, 0, 0.13, 0.42), seg(0, 0.3, 0, 0.5, 0.02)), 0.5), k),
  gem: (k = 1) => S(poly([[-0.34, -0.1], [-0.18, -0.3], [0.18, -0.3], [0.34, -0.1], [0, 0.4]]), k),
  rings: (k = 1) => S(union(ring(circle(-0.14, 0, 0.24), 0.05), ring(circle(0.14, 0, 0.24), 0.05)), k),
  ripple: (k = 1) => S(union(ring(circle(0, 0, 0.42), 0.035), ring(circle(0, 0, 0.27), 0.035), circle(0, 0, 0.1)), k),
  figure: (k = 1) => S(union(circle(0, -0.3, 0.13), poly([[-0.22, 0.44], [-0.14, -0.12], [0.14, -0.12], [0.22, 0.44]]), seg(-0.14, -0.08, -0.32, 0.16, 0.05), seg(0.14, -0.08, 0.32, 0.16, 0.05)), k),
  slash: (k = 1) => S(seg(-0.36, 0.36, 0.36, -0.36, 0.06), k),
  cross: (k = 1) => S(union(seg(-0.34, -0.34, 0.34, 0.34, 0.08), seg(-0.34, 0.34, 0.34, -0.34, 0.08)), k),
  arrowsIn: (k = 1) => S(union(...[0, 1, 2, 3].map((i) => turn(union(seg(0, -0.48, 0, -0.24, 0.04), poly([[-0.1, -0.26], [0.1, -0.26], [0, -0.12]])), (i * Math.PI) / 2 + Math.PI / 4)), circle(0, 0, 0.07)), k),
  icicle: (k = 1) => S(union(poly([[-0.14, -0.44], [0.14, -0.44], [0.02, 0.48]]), poly([[0.12, -0.38], [0.32, -0.38], [0.22, 0.06]]), poly([[-0.32, -0.38], [-0.12, -0.38], [-0.22, 0.14]])), k),
  meteor: (k = 1) => S(union(circle(0.16, 0.16, 0.2), poly([[0.0, 0.0], [-0.46, -0.4], [0.3, 0.02]]), poly([[0.0, 0.04], [-0.36, -0.46], [0.02, 0.28]])), k),
  tornado: (k = 1) => S(union(...[0, 1, 2, 3, 4].map((i) => ellipse(0.06 * Math.sin(i * 1.3), -0.36 + i * 0.18, 0.38 - i * 0.065, 0.06))), k),
  house: (k = 1) => S(union(box(0, 0.16, 0.3, 0.24), poly([[-0.42, -0.06], [0, -0.42], [0.42, -0.06]])), k),
  key: (k = 1) => S(union(ring(circle(-0.24, 0, 0.16), 0.05), seg(-0.08, 0, 0.44, 0, 0.045), box(0.32, 0.1, 0.03, 0.08), box(0.42, 0.1, 0.03, 0.08)), k),
  brokenSword: (k = 1) => S(turn(union(poly([[-0.06, -0.2], [0.06, -0.26], [0.06, 0.16], [-0.06, 0.16]]), poly([[-0.05, -0.32], [0.05, -0.38], [0.02, -0.5], [-0.05, -0.46]]), box(0, 0.2, 0.22, 0.04, 0.02), box(0, 0.34, 0.035, 0.12), circle(0, 0.48, 0.06)), -Math.PI / 4), k),
  tear: (k = 1) => S(union(G.drop(0.6), move(G.drop(0.45), 0.24, 0.24), move(G.drop(0.4), -0.24, 0.18)), k),
  smile: (k = 1) => S(union(ring(circle(0, 0, 0.42), 0.04), arc(0, 0.02, 0.24, 0.05, 0.3, Math.PI - 0.3), circle(-0.14, -0.14, 0.06), circle(0.14, -0.14, 0.06)), k),
  fist: (k = 1) => S(union(box(0, -0.06, 0.26, 0.2, 0.1), box(0, 0.26, 0.15, 0.2, 0.04), ...[-0.18, -0.06, 0.06, 0.18].map((x) => circle(x, -0.24, 0.07))), k),
  column: (k = 1) => S(union(box(0, 0, 0.13, 0.34), box(0, -0.38, 0.22, 0.05, 0.02), box(0, 0.38, 0.22, 0.05, 0.02)), k),
  ankh: (k = 1) => S(union(ring(ellipse(0, -0.24, 0.14, 0.18), 0.05), seg(0, -0.06, 0, 0.46, 0.05), seg(-0.26, 0.02, 0.26, 0.02, 0.05)), k),
  potion: (k = 1) => S(union(circle(0, 0.14, 0.3), box(0, -0.24, 0.08, 0.14), box(0, -0.4, 0.12, 0.04, 0.02)), k),
  leaf: (k = 1) => S(turn(union(inter(circle(-0.22, 0, 0.42), circle(0.22, 0, 0.42)), seg(0, 0.36, 0, 0.5, 0.03)), 0.6), k),
  hammer: (k = 1) => S(turn(union(seg(0, -0.2, 0, 0.48, 0.045), box(0, -0.3, 0.26, 0.12, 0.03)), -0.5), k),
};

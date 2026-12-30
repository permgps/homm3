// The aim of a strike before it is made: what with, whom and from where. A pure state with two sets of inputs, those of
// the mouse and those of a finger; it knows no rule of the battle and asks the context what is open. View state: never
// saved. docs/mechanics/battle-interface.md#aiming-a-strike
import type { AimedStrike, Hex, StrikeChoice, StrikePlace } from "../../game";

export interface AimState {
  /** The type the player has chosen; null: the default one. */
  type: AimedStrike | null;
  /** The enemy aimed at; null: nobody, or a direction was chosen by itself (a marker, the pointer). */
  targetId: number | null;
  place: StrikePlace | null;
  /** A move hex touched before the target: the aim starts from it when the target can be struck from there. */
  from: Hex | null;
}

/** A point of the field; the unit is the width of a hex (hexPoint). */
export interface Point {
  x: number;
  y: number;
}

/** A place open for a strike, as the aim weighs it against the others. */
export interface AimPlace {
  place: StrikePlace;
  /** The centre of the acting body when it stands there. */
  centre: Point;
  /** The hexes that body covers. */
  covers: readonly Hex[];
  /** The mean damage to all enemies hit less the mean damage to own stacks hit. */
  readonly worth: number;
  /** The length of the way there. */
  steps: number;
  /** The index of the head's hex: decides between equals. */
  index: number;
}

/** One of the lines a breath may go along; its `centre` is that of its first hex, `covers` that hex, `index` its direction. */
export interface AimLine extends AimPlace {
  place: { direction: number };
  hexes: readonly Hex[];
  /** The enemies on it, the nearest first; none: it is closed. */
  enemies: readonly number[];
}

/** What the aim asks the battle; the answers do not change while the player chooses. */
export interface AimContext {
  defaultType: AimedStrike;
  /** Can the type be chosen now? */
  open: (type: AimedStrike) => boolean;
  /** The places from which the target can be struck; none: it cannot. */
  places: (type: AimedStrike, targetId: number) => readonly AimPlace[];
  /** The centre of the target's body. */
  centre: (targetId: number) => Point;
  /** The lines of a strike along a line, those with at least one hex, by their direction. */
  lines: () => readonly AimLine[];
  /** The centre of the hex the lines go out from. */
  mouth: Point;
}

export type AimInput =
  /** Mouse: it points at an enemy (null: at none) from the point `at`; a strike along a line looks at the point alone. */
  | { kind: "pointer"; targetId: number | null; at: Point }
  /** Finger: it touches an enemy, */
  | { kind: "tapTarget"; targetId: number }
  /** a place of the target aimed at (its marker, or the ghost itself), or the marker of a line, */
  | { kind: "tapMarker"; place: StrikePlace }
  /** or anything else; the hex when the stack can walk there. */
  | { kind: "tapHex"; hex: Hex | null }
  /** A click, or «Ударить». */
  | { kind: "confirm" }
  | { kind: "cancel" }
  /** A button of «Чем бить»; null: back to the default type. */
  | { kind: "chooseType"; type: AimedStrike | null }
  /** Something else takes the field: a window, a spell, the banner. */
  | { kind: "drop" }
  | { kind: "endTurn" };

/** A finger on the field. */
export interface Touch {
  hex: Hex;
  at: Point;
  /** How far from a centre a finger still means it. */
  reach: number;
  /** The enemy on the hex. */
  enemyId: number | null;
  /** The stack can walk to the hex. */
  walkable: boolean;
}

export const NO_AIM: AimState = { type: null, targetId: null, place: null, from: null };

/** Another place is taken only when the pointer is nearer to its direction by this many degrees. */
export const AIM_SWITCH_MARGIN = 5;

type Step = { aim: AimState; act: StrikeChoice | null };

/** The type the stack strikes with now. */
export const strikeType = (aim: AimState, ctx: AimContext): AimedStrike => (aim.type && ctx.open(aim.type) ? aim.type : ctx.defaultType);

/** A shot is made from where the stack stands: it has no other places, no ghost and no markers. */
export const choosesPlace = (type: AimedStrike): boolean => type !== "shoot";

/** A strike along a line is aimed by its direction, with or without a target. */
export const goesByLine = (type: AimedStrike): boolean => type === "lineBreath";

/** The line chosen now, or null. */
export const chosenLine = (aim: AimState, ctx: AimContext): AimLine | null => (goesByLine(strikeType(aim, ctx)) && ctx.lines().find((l) => samePlace(l.place, aim.place))) || null;

/** Nothing is aimed at; the chosen type stays. */
const dropped = (aim: AimState): AimState => ({ ...NO_AIM, type: aim.type });

const samePlace = (a: StrikePlace, b: StrikePlace | null): boolean =>
  b !== null && ("from" in a ? "from" in b && a.from.x === b.from.x && a.from.y === b.from.y : "direction" in b && a.direction === b.direction);

const find = (places: readonly AimPlace[], place: StrikePlace | null): AimPlace | undefined => places.find((p) => samePlace(p.place, place));

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

const first = (places: readonly AimPlace[], before: (a: AimPlace, b: AimPlace) => number): AimPlace => places.reduce((best, p) => ((before(p, best) || p.index - best.index) < 0 ? p : best));

/** The place a finger gets first: the higher worth, then the shorter way. */
const bestPlace = (places: readonly AimPlace[]): AimPlace => first(places, (a, b) => b.worth - a.worth || a.steps - b.steps);

/** The angle between the directions from `centre` to two points, in degrees. */
function angle(centre: Point, a: Point, b: Point): number {
  const d = Math.abs(Math.atan2(a.y - centre.y, a.x - centre.x) - Math.atan2(b.y - centre.y, b.x - centre.x));
  return (Math.min(d, 2 * Math.PI - d) * 180) / Math.PI;
}

/** The place on the side of the pointer; `present` gives way only to one nearer by the margin. */
function pointedPlace(places: readonly AimPlace[], centre: Point, at: Point, present: AimPlace | undefined): AimPlace {
  if (distance(centre, at) < 1e-6) return present ?? bestPlace(places);
  const off = (p: AimPlace) => angle(centre, p.centre, at);
  // Angles equal but for the rounding are equal.
  const nearest = first(places, (a, b) => (Math.abs(off(a) - off(b)) < 1e-6 ? 0 : off(a) - off(b)));
  return present && off(nearest) >= off(present) - AIM_SWITCH_MARGIN ? present : nearest;
}

/** What a finger on the field means to the aim. */
export function touchInput(aim: AimState, touch: Touch, ctx: AimContext): AimInput {
  if (touch.enemyId !== null) return { kind: "tapTarget", targetId: touch.enemyId };
  const type = strikeType(aim, ctx);
  if (goesByLine(type) || (aim.targetId !== null && choosesPlace(type))) {
    const far = (p: AimPlace) => distance(p.centre, touch.at);
    const places = goesByLine(type) ? ctx.lines() : ctx.places(type, aim.targetId!);
    const meant = places.filter((p) => far(p) <= touch.reach || p.covers.some((h) => h.x === touch.hex.x && h.y === touch.hex.y));
    if (meant.length > 0) return { kind: "tapMarker", place: first(meant, (a, b) => far(a) - far(b)).place };
  }
  return { kind: "tapHex", hex: touch.walkable ? touch.hex : null };
}

/** The strike as it is shown now, or null when nothing is aimed at; of a direction chosen by itself the nearest enemy on the line stands for all. */
export function aimedStrike(aim: AimState, ctx: AimContext): StrikeChoice | null {
  const targetId = aim.targetId ?? chosenLine(aim, ctx)?.enemies[0] ?? null;
  return targetId !== null && aim.place ? { type: strikeType(aim, ctx), targetId, place: aim.place } : null;
}

function pointAt(aim: AimState, targetId: number | null, at: Point, ctx: AimContext): AimState {
  const type = strikeType(aim, ctx);
  if (goesByLine(type)) {
    // The pointer turns the breath whatever it is over; a closed line is shown as closed.
    const lines = ctx.lines();
    return lines.length === 0 ? dropped(aim) : { ...dropped(aim), place: pointedPlace(lines, ctx.mouth, at, chosenLine(aim, ctx) ?? undefined).place };
  }
  const places = targetId === null ? [] : ctx.places(type, targetId);
  if (targetId === null || places.length === 0) return dropped(aim);
  const present = aim.targetId === targetId ? find(places, aim.place) : undefined;
  return { ...dropped(aim), targetId, place: (choosesPlace(type) ? pointedPlace(places, ctx.centre(targetId), at, present) : places[0]).place };
}

/** The first touch of a target: from the hex touched before it when that is one of the places, else from the best one. */
function aimAt(aim: AimState, targetId: number, ctx: AimContext): AimState {
  if (goesByLine(strikeType(aim, ctx))) {
    // The present direction stays when it hits the target too.
    const places = ctx.places(strikeType(aim, ctx), targetId);
    return places.length > 0 ? { ...dropped(aim), targetId, place: (find(places, aim.place) ?? bestPlace(places)).place } : dropped(aim);
  }
  const told = aim.from && find(ctx.places("melee", targetId), { from: aim.from });
  if (told) return { type: strikeType(aim, ctx) === "melee" ? aim.type : "melee", targetId, place: told.place, from: aim.from };
  const places = ctx.places(strikeType(aim, ctx), targetId);
  return places.length > 0 ? { ...dropped(aim), targetId, place: bestPlace(places).place } : dropped(aim);
}

function chooseType(aim: AimState, type: AimedStrike | null, ctx: AimContext): AimState {
  if (type !== null && !ctx.open(type)) return aim;
  const chosen = { ...aim, type };
  // A type that does not choose a side is a newer word than the hex touched before the target.
  const next = strikeType(chosen, ctx) === "melee" ? chosen : { ...chosen, from: null };
  if (strikeType(next, ctx) === strikeType(aim, ctx)) return next;
  if (aim.targetId === null) return { ...next, place: null };
  return aimAt(next, aim.targetId, ctx);
}

/** The aim after an input, and the strike to make when the input was its confirmation. */
export function aimReduce(aim: AimState, input: AimInput, ctx: AimContext): Step {
  const to = (next: AimState): Step => ({ aim: next, act: null });
  switch (input.kind) {
    case "pointer":
      return to(pointAt(aim, input.targetId, input.at, ctx));
    case "tapTarget":
      return input.targetId === aim.targetId ? { aim, act: aimedStrike(aim, ctx) } : to(aimAt(aim, input.targetId, ctx));
    case "tapMarker": {
      if (goesByLine(strikeType(aim, ctx))) {
        const line = ctx.lines().find((l) => samePlace(l.place, input.place));
        return to(!line || line.enemies.length === 0 || samePlace(line.place, aim.place) ? aim : { ...dropped(aim), place: line.place });
      }
      const meant = aim.targetId === null ? undefined : find(ctx.places(strikeType(aim, ctx), aim.targetId), input.place);
      // A marker is a newer word about where to stand than the hex touched before the target.
      return to(!meant || samePlace(meant.place, aim.place) ? aim : { ...aim, place: meant.place, from: null });
    }
    case "tapHex":
      // While a strike is aimed, a touch elsewhere only cancels.
      return to(aim.place === null ? { ...aim, from: input.hex } : dropped(aim));
    case "confirm":
      return { aim, act: aimedStrike(aim, ctx) };
    case "chooseType":
      return to(chooseType(aim, input.type, ctx));
    case "cancel":
    case "drop":
      return to(dropped(aim));
    case "endTurn":
      return to(NO_AIM);
  }
}

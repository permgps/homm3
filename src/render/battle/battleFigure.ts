// The figure of one stack on the battlefield: the painted animation over its shadow, which way it looks, what it plays
// and at which frame its blow lands. Without an atlas a plain token stands in its place. It knows no rules.
// docs/mechanics/visual-study.md#marked-frames-and-the-walk
import { AnimatedSprite, Container, Graphics, Sprite, type Texture } from "pixi.js";
import type { Figure } from "../figureLoader";

/** Frames per second at speed 1 of an atlas that does not say its own. */
const FPS = { idle: 7, move: 14, attack: 12, hit: 12, death: 10, shoot: 12, defend: 12, breath: 12, cast: 12 } as const;
export type FigureAction = keyof typeof FPS;
/** Opacity of the baked shadows (visual study: 45 %). */
export const SHADOW_ALPHA = 0.45;
/** The frame of a shot on which the thing leaves, in an atlas without marks. */
const RELEASE_FRAME = 3;
/** The time of one cycle of the walk at speed 1: longer is slower, shorter makes the legs flicker. */
const WALK_CYCLE_MS = 330;
/** The longest a whole way takes at speed 1; a figure on a long way hurries. */
const WAY_MS = 1500;
/** The time a hex takes a figure whose atlas does not say how far a step goes; nobody is faster. */
const HEX_MS = 120;
/** What a flight takes above its first hex at speed 1: this times (√hexes − 1), so that every hex more adds less. */
const FLIGHT_ROOT_MS = 400;

export class BattleFigure {
  readonly body = new Container();
  /** The drawn figure; null: a token, or nothing yet. */
  anim: AnimatedSprite | null = null;
  action: FigureAction | null = null;
  /** The stack defends: at rest it holds the last frame of its defence. */
  guarding = false;
  /** The stack has fallen: the figure holds the last frame of its death. */
  private lying = false;
  private worn: Figure | null = null;
  private shadow: Sprite | null = null;
  private token: Graphics | null = null;
  /** Resolves the promise of the playing one-shot (when another replaces it). */
  private done: (() => void) | null = null;

  constructor(
    /** The facing drawn: 1 right, −1 left. */
    public look: 1 | -1,
    /** The frame the stance begins with, so that stacks do not breathe in step. */
    private readonly phase: number,
    /** Every playing animation: the scene advances them. */
    private readonly playing: Set<AnimatedSprite>,
    private readonly speed: () => number,
  ) {}

  /** Puts a figure on, in place of what was there; null: the token in this colour. What went on goes on. */
  wear(figure: Figure | null, color: number): void {
    if (this.body.destroyed) return;
    const walking = this.action === "move";
    this.finish();
    if (this.anim) this.playing.delete(this.anim);
    for (const old of [this.anim, this.shadow, this.token]) old?.destroy();
    this.anim = this.shadow = this.token = null;
    this.worn = figure;
    if (!figure) {
      if (this.lying) return;
      this.token = pawn(color);
      this.body.addChild(this.token);
      return;
    }
    const shadow = this.shadowFrame();
    if (shadow) {
      this.shadow = new Sprite(shadow);
      this.shadow.alpha = SHADOW_ALPHA;
      this.body.addChild(this.shadow);
    }
    this.anim = new AnimatedSprite({ textures: this.frames("idle")!, autoUpdate: false, updateAnchor: true });
    this.body.addChild(this.anim);
    this.playing.add(this.anim);
    if (this.lying) this.lie();
    else if (walking) void this.play("move", true);
    else this.rest();
  }

  /** The names of the figure put on. */
  get art() {
    return this.worn?.art ?? null;
  }

  /** The frames of an action looking to a side; null: the figure has none. */
  frames(action: FigureAction, look: 1 | -1 = this.look): Texture[] | null {
    const name = this.worn?.art[action];
    const all = this.worn?.sheet.animations;
    const frames = name && all ? ((look < 0 ? all[`${name}_l`] : undefined) ?? all[name]) : undefined;
    return frames?.length ? frames : null;
  }

  private shadowFrame(): Texture | undefined {
    const id = this.worn?.art.idle.slice(0, -"_idle".length);
    return this.worn?.sheet.textures[this.look < 0 ? `${id}_shadow_l` : `${id}_shadow`];
  }

  /** Plays an action from frame `start` (the stance, when it has no such action). A loop resolves at once; a one-shot when it ends or another replaces it. */
  play(action: FigureAction, loop = false, start = 0): Promise<void> {
    const anim = this.anim;
    const frames = this.frames(action) ?? this.frames("idle");
    if (!anim || anim.destroyed || !frames) return Promise.resolve();
    this.finish();
    anim.textures = frames;
    anim.loop = loop;
    anim.animationSpeed = ((this.worn?.sheet.fps[action] ?? FPS[action]) * this.speed()) / 60;
    anim.onComplete = undefined;
    this.action = action;
    return new Promise((resolve) => {
      if (loop) resolve();
      else {
        this.done = resolve;
        anim.onComplete = () => this.finish();
      }
      anim.gotoAndPlay(start % frames.length);
    });
  }

  /** Whoever waits for the end of the playing one-shot waits no longer. */
  finish(): void {
    const done = this.done;
    this.done = null;
    if (this.anim && !this.anim.destroyed) this.anim.onComplete = undefined;
    done?.();
  }

  /** The stance, or the held end of the defence, looking to `look`. */
  rest(look: 1 | -1 = this.look): void {
    this.turn(look);
    const held = this.guarding ? this.frames("defend") : null;
    if (!held || !this.anim) return void this.play("idle", true, this.phase);
    this.finish();
    this.anim.textures = held;
    this.anim.loop = false;
    this.anim.gotoAndStop(held.length - 1);
    this.action = "defend";
  }

  /** The stack takes up its defence and stays in it until `guarding` is taken back. */
  defend(): void {
    this.guarding = true;
    if (this.frames("defend")) void this.play("defend");
  }

  /** The figure stays lying in the last frame of its death and costs no step of its own any more; one without that movement is not seen. */
  lie(): void {
    this.lying = true;
    this.finish();
    const frames = this.frames("death");
    this.body.visible = frames !== null;
    if (!this.anim || !frames) return;
    this.anim.textures = frames;
    this.anim.loop = false;
    this.anim.gotoAndStop(frames.length - 1);
    this.action = "death";
    this.playing.delete(this.anim);
  }

  /** Turns to a side; a playing loop goes on from the same frame. */
  turn(look: 1 | -1): void {
    if (this.look === look) return;
    this.look = look;
    const shadow = this.shadowFrame();
    if (this.shadow && shadow) this.shadow.texture = shadow;
    if (!this.anim) this.body.scale.x = look;
    else if (this.action && this.anim.loop) void this.play(this.action, true, this.anim.currentFrame);
  }

  /** The atlas says at which frame of the action the blow lands or the thing leaves. */
  marked(action: FigureAction): boolean {
    return this.worn?.sheet.marks[action] !== undefined && this.frames(action) !== null;
  }

  /** The playing action has come to its marked frame (without a mark: a shot to its fourth frame, a blow half way). */
  atMark(action: FigureAction): boolean {
    const anim = this.anim;
    if (!anim || anim.destroyed || this.action !== action) return true;
    return anim.currentFrame >= (this.worn?.sheet.marks[action] ?? (action === "attack" ? Math.floor(anim.totalFrames / 2) : RELEASE_FRAME));
  }

  /** How long a hex of `width` takes on a way of `count` hexes at speed 1. */
  hexTime(width: number, count: number): number {
    const stride = this.worn?.sheet.stride;
    if (!stride || !this.frames("move")) return HEX_MS;
    return Math.max(HEX_MS, Math.min((width / stride) * WALK_CYCLE_MS, WAY_MS / count));
  }

  /** How long a flight over `hexes` hexes of `width` takes at speed 1: it grows with the root of the distance from the time of one hex. */
  flightTime(width: number, hexes: number): number {
    return Math.min(WAY_MS, this.hexTime(width, 1) + FLIGHT_ROOT_MS * (Math.sqrt(hexes) - 1));
  }

  /** The figure has been in the air for `ms` at speed 1. Nothing touches the ground, so the wings beat by the time, a beat in the time of a cycle of the walk. */
  fly(ms: number): void {
    this.walk((ms / WALK_CYCLE_MS) * (this.worn?.sheet.stride ?? 0));
  }

  /** The figure has come `distance` field pixels: the frame of its walk that belongs there, so that its feet do not slide. An atlas that does not know its stride walks by the clock. */
  walk(distance: number): void {
    const frames = this.frames("move");
    const stride = this.worn?.sheet.stride;
    if (!this.anim || !frames || !stride) {
      if (this.action !== "move") void this.play("move", true);
      return;
    }
    if (this.action !== "move" || this.anim.textures !== frames) {
      this.finish();
      this.anim.textures = frames;
      this.anim.loop = false;
      this.action = "move";
    }
    this.anim.gotoAndStop(Math.floor((distance / stride) * frames.length) % frames.length);
  }

  set tint(color: number) {
    const drawn = this.anim ?? this.token;
    if (drawn && !drawn.destroyed) drawn.tint = color;
  }

  /** The figure leaves the field. */
  drop(): void {
    if (this.anim) this.playing.delete(this.anim);
    this.finish();
  }
}

/** The plain token: a pawn of the side's colour on its plate. */
function pawn(color: number): Graphics {
  const edge = { width: 2.5, color: 0x1a120a };
  return new Graphics()
    .poly([-15, 0, -8, -10, -5, -30, 5, -30, 8, -10, 15, 0])
    .fill(color)
    .stroke(edge)
    .circle(0, -38, 11)
    .fill(color)
    .stroke(edge);
}

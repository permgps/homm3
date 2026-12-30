// The wandering packs of the adventure map. A pack stands on the map at once with the figure of its line's base from the
// map's own atlas; the stance of its creature comes from a small atlas of its own and takes that place without a jump:
// the same foot, the same phase, and the size as near as the other shape allows (standIns.ts). Only the stances of the packs on the map are in memory.
// docs/mechanics/visual-study.md#loading-per-screen-our-value
import { AnimatedSprite, Sprite, type Container, type Texture } from "pixi.js";
import { figures, type AtlasArt, type FigureStore } from "../figureLoader";
import { MONSTER_SPRITES, mapStance } from "../sprites";
import { STAND_INS } from "./standIns";

/** Scale of a pack's figures on the map. */
const PACK_SCALE = 0.75;
/** Frames per second of a loop whose atlas does not say. */
const IDLE_FPS = 6;
/** Feet of the figures of a pack, from the back to the front, by how many it shows. */
const PLACES: Record<number, readonly (readonly [number, number])[]> = {
  1: [[0, -4]],
  2: [[-16, -16], [0, -4]],
  3: [[-16, -16], [16, -16], [0, -4]],
};

/** One pack on the map: its figures and their shadows. */
export interface PackView {
  creature: string;
  bodies: AnimatedSprite[];
  shadows: Sprite[];
}

/** The pictures of a stance: the loop, its shadow, its pace and its scale on the map. */
interface Look {
  frames: Texture[];
  shadow: Texture | undefined;
  fps: number;
  /** The scale across and up on top of PACK_SCALE, and how far below its point of support the figure is drawn (standIns.ts). */
  fit: { x: number; y: number; foot: number };
}

/** A stance is drawn as it was painted. */
const AS_PAINTED: Look["fit"] = { x: 1, y: 1, foot: 0 };

/** What the map's own atlas offers until a stance is there. */
interface StandIns {
  textures: Record<string, Texture>;
  animations: Record<string, Texture[]>;
}

const lookOf = (creature: string, art: AtlasArt | null): Look | null => {
  const stance = mapStance(creature);
  const frames = art?.animations[stance.idle];
  return frames?.length ? { frames, shadow: art?.textures[stance.shadow], fps: art?.fps.idle ?? IDLE_FPS, fit: AS_PAINTED } : null;
};

/** Gives a sprite a picture in its size and on its foot; the place of the sprite stays (it takes the anchor of a picture only when it is made). */
function redress(sprite: Sprite, texture: Texture, { x, y, foot }: Look["fit"]): void {
  sprite.texture = texture;
  sprite.scale.set(PACK_SCALE * x, PACK_SCALE * y);
  const anchor = texture.defaultAnchor ?? sprite.anchor;
  sprite.anchor.set(anchor.x, anchor.y - foot / (y * texture.orig.height));
}

/** The shadow lies on the ground under the feet: it is as wide as its figure, but does not grow with its height. */
const lying = ({ x, foot }: Look["fit"]): Look["fit"] => ({ x, y: x, foot });

function wear(view: PackView, look: Look): void {
  for (const body of view.bodies) {
    const phase = (body.currentFrame + 0.5) / body.totalFrames;
    body.textures = look.frames;
    redress(body, look.frames[0], look.fit);
    body.animationSpeed = look.fps / 60;
    body.gotoAndPlay(Math.floor(phase * look.frames.length));
  }
  for (const shadow of view.shadows) if (look.shadow) redress(shadow, look.shadow, lying(look.fit));
}

export class PackStances {
  private readonly views = new Map<number, PackView>();
  /** The creatures whose stances this map holds in the store. */
  private readonly held = new Set<string>();

  constructor(private readonly store: FigureStore = figures) {}

  /** The stance of a creature, once this map holds it and it is in memory. */
  private look(creature: string): Look | null {
    return this.held.has(creature) ? lookOf(creature, this.store.ready(mapStance(creature).atlas)) : null;
  }

  /** Draws a pack of `n` figures (1–3) into `parent` and their shadows into `shade`; `phase(i)` in [0, 1) starts the loop of each. */
  build(id: number, creature: string, n: number, parent: Container, shade: Container, standIns: StandIns, phase: (i: number) => number): void {
    const name = MONSTER_SPRITES[creature] ?? "";
    const present: Look = { frames: standIns.animations[name] ?? [], shadow: standIns.textures[name.replace(/_idle$/, "_shadow")], fps: IDLE_FPS, fit: STAND_INS[creature] ?? AS_PAINTED };
    const look = this.look(creature) ?? present;
    if (!look.frames.length) return;
    const view: PackView = { creature, bodies: [], shadows: [] };
    (PLACES[n] ?? PLACES[1]).forEach(([x, y], i) => {
      const body = new AnimatedSprite({ textures: look.frames, animationSpeed: look.fps / 60 });
      body.gotoAndPlay(Math.floor(phase(i) * look.frames.length) % look.frames.length);
      const shadow = new Sprite(look.shadow);
      for (const [sprite, layer, fit] of [[body, parent, look.fit], [shadow, shade, lying(look.fit)]] as const) {
        sprite.position.set(x, y);
        redress(sprite, sprite.texture, fit);
        layer.addChild(sprite);
      }
      view.bodies.push(body);
      view.shadows.push(shadow);
    });
    this.views.set(id, view);
  }

  /** The view of a pack is gone from the map. */
  drop(id: number): void {
    this.views.delete(id);
  }

  /** Loads the stances of the packs now on the map and lets go those of which no pack is left. Call it after every change of the views. */
  sync(): void {
    const used = new Set([...this.views.values()].map((v) => v.creature));
    for (const creature of this.held) {
      if (used.has(creature)) continue;
      this.held.delete(creature);
      this.store.give(mapStance(creature).atlas);
    }
    for (const creature of used) {
      if (this.held.has(creature)) continue;
      this.held.add(creature);
      void this.store.take(mapStance(creature).atlas).then(() => {
        // The packs may have gone while the file was on its way; without a stance the stand-in stays.
        const look = this.look(creature);
        if (look) for (const view of this.views.values()) if (view.creature === creature) wear(view, look);
      });
    }
  }

  /** Lets every stance go. Destroy the views first. */
  release(): void {
    this.views.clear();
    this.sync();
  }
}

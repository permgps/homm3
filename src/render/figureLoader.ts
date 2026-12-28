// Loads the painted atlases a battle needs and lets them go after it. Everyone who draws from an atlas holds it through
// a FigureLease; the atlas of nobody's lease is unloaded, its pictures in video memory with it.
// docs/mechanics/visual-study.md#loading-per-screen-our-value
import { Assets, type Spritesheet, type Texture } from "pixi.js";
import type { CreatureAnimations } from "./sprites";

/** A loaded atlas: the textures and animations of all its pages, and what it says about its animations by their short names. */
export interface AtlasArt {
  textures: Record<string, Texture>;
  animations: Record<string, Texture[]>;
  /** The frame of the hit (attack) or of the release (shoot, breath, cast), counted from 0. */
  marks: Partial<Record<string, number>>;
  /** Frames per second at speed 1. */
  fps: Partial<Record<string, number>>;
  /** Field pixels the figure covers in one cycle of its walk without sliding; null: not known. */
  stride: number | null;
}

/** Where atlases come from (the tests put their own in its place). */
export interface AtlasSource {
  load(atlas: string): Promise<AtlasArt>;
  unload(atlas: string): Promise<void>;
}

const urlOf = (atlas: string): string => `${import.meta.env.BASE_URL}assets/${atlas}.json`;
const pagesOf = new Map<string, string[]>();

/** The files under public/assets, through the PixiJS assets. */
const files: AtlasSource = {
  async load(atlas) {
    const url = urlOf(atlas);
    // Frames of one name lie in several atlases (a creature's own and its faction's), so each atlas names its own.
    const data = { cachePrefix: `${atlas}/`, textureOptions: { autoGenerateMipmaps: true, scaleMode: "linear" } };
    const sheet = await Assets.load<Spritesheet>({ src: url, data }, { strategy: "retry", retryCount: 2, retryDelay: 400 });
    const meta = sheet.data.meta as { related_multi_packs?: string[] } & Partial<Pick<AtlasArt, "marks" | "fps" | "stride">>;
    pagesOf.set(atlas, (meta.related_multi_packs ?? []).map((name) => url.slice(0, url.lastIndexOf("/") + 1) + name));
    const art: AtlasArt = { textures: {}, animations: {}, marks: meta.marks ?? {}, fps: meta.fps ?? {}, stride: meta.stride ?? null };
    for (const page of [sheet, ...(sheet.linkedSheets ?? [])]) {
      Object.assign(art.textures, page.textures);
      Object.assign(art.animations, page.animations);
    }
    return art;
  },
  async unload(atlas) {
    await Assets.unload(urlOf(atlas));
    // Assets.unload leaves the linked pages of a sheet in memory.
    await Assets.loader.unload(pagesOf.get(atlas) ?? []);
    pagesOf.delete(atlas);
  },
};

interface Held {
  users: number;
  art: Promise<AtlasArt | null>;
  /** The atlas once it is in memory. */
  ready: AtlasArt | null;
}

/** The atlases in memory, each with the number of leases that hold it. */
export class FigureStore {
  private readonly held = new Map<string, Held>();
  /** The atlases on their way out: a new load of one waits for that, or it would get pictures about to be destroyed. */
  private readonly leaving = new Map<string, Promise<void>>();

  constructor(private readonly source: AtlasSource) {}

  /** The atlas, loaded once for all who hold it; null when it cannot be loaded. */
  take(atlas: string): Promise<AtlasArt | null> {
    const held = this.held.get(atlas) ?? this.fetch(atlas);
    held.users++;
    return held.art;
  }

  private fetch(atlas: string): Held {
    const gone = this.leaving.get(atlas);
    const file = gone ? gone.then(() => this.source.load(atlas)) : this.source.load(atlas);
    const held: Held = { users: 0, ready: null, art: Promise.resolve(null) };
    held.art = file.then(
      (art) => (held.ready = art),
      (err: unknown) => {
        console.warn(`Atlas ${atlas} failed to load`, err);
        return null;
      },
    );
    this.held.set(atlas, held);
    return held;
  }

  /** One holder less: the last one unloads the atlas. */
  give(atlas: string): void {
    const held = this.held.get(atlas);
    if (!held || --held.users > 0) return;
    this.held.delete(atlas);
    const gone = held.art
      .then((art) => (art ? this.source.unload(atlas) : undefined))
      .catch((err: unknown) => console.warn(`Atlas ${atlas} failed to unload`, err))
      .then(() => {
        if (this.leaving.get(atlas) === gone) this.leaving.delete(atlas);
      });
    this.leaving.set(atlas, gone);
  }

  /** The atlas, if it is in memory already. */
  ready(atlas: string): AtlasArt | null {
    return this.held.get(atlas)?.ready ?? null;
  }
}

/** What one screen holds of a store. */
export class FigureLease {
  private readonly atlases = new Map<string, Promise<AtlasArt | null>>();

  constructor(private readonly store: FigureStore = figures) {}

  load(atlas: string): Promise<AtlasArt | null> {
    let art = this.atlases.get(atlas);
    if (!art) this.atlases.set(atlas, (art = this.store.take(atlas)));
    return art;
  }

  ready(atlas: string): AtlasArt | null {
    return this.atlases.has(atlas) ? this.store.ready(atlas) : null;
  }

  /** Lets everything go. Destroy the sprites that show it first. */
  release(): void {
    for (const atlas of this.atlases.keys()) this.store.give(atlas);
    this.atlases.clear();
  }
}

/** A figure that can be drawn: its animation names and the atlas that holds them. */
export interface Figure {
  art: CreatureAnimations;
  sheet: AtlasArt;
}

const drawable = (art: CreatureAnimations, sheet: AtlasArt | null): Figure | null => (sheet?.animations[art.idle]?.length ? { art, sheet } : null);

/** The first figure of the list whose atlas loads; null: none does. A later one is asked for only when those before it have failed. */
export async function loadFigure(lease: FigureLease, figures: readonly CreatureAnimations[]): Promise<Figure | null> {
  for (const art of figures) {
    const figure = drawable(art, await lease.load(art.atlas));
    if (figure) return figure;
  }
  return null;
}

/** The first figure of the list that is in memory already. */
export function readyFigure(lease: FigureLease, figures: readonly CreatureAnimations[]): Figure | null {
  for (const art of figures) {
    const figure = drawable(art, lease.ready(art.atlas));
    if (figure) return figure;
  }
  return null;
}

/** The atlases of the game. */
export const figures = new FigureStore(files);

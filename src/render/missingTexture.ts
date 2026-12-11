import { Texture } from "pixi.js";

const warned = new Set<string>();

/** Stands in for a painted frame that is missing at runtime: an empty texture, with one warning per name in development. */
export function missingTexture(name: string): Texture {
  if (import.meta.env.DEV && !warned.has(name)) {
    warned.add(name);
    console.warn(`Missing painted frame: ${name}`);
  }
  return Texture.EMPTY;
}

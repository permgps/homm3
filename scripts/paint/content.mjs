// The content tables of the game for the art scripts under plain Node. Node strips
// the types itself, but the game's modules import each other without an extension
// ("./stages", "../core"), which Node does not resolve: a failed relative import is
// tried again as <spec>.ts and then as <spec>/index.ts.
//
// Exports
//   importGame(path) -> Promise<module>   `path` from src/game, e.g. "content/buildings.ts"
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (!specifier.startsWith(".")) throw error;
      for (const end of [".ts", "/index.ts"]) {
        try {
          return nextResolve(specifier + end, context);
        } catch {
          // The next ending, or the first error below.
        }
      }
      throw error;
    }
  },
});

export const importGame = (path) => import(new URL(`../../src/game/${path}`, import.meta.url).href);

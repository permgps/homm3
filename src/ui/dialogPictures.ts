// The painted picture in the header of a generic dialog (Overlays.tsx
// EventDialog), for the dialogs that name one thing: the info card of a map
// tile (the object on it: a visitable object, a dwelling, a chest, an artifact,
// a monster, a town) and the encounter with a neutral stack (its creature).
// The map info card is opened by the controller; MapView notes which tile it
// was for, keyed by the dialog object the store then holds.
import { controller } from "../app/controller";
import { objectAt, objectIconKey } from "../app/describe";
import type { Dialog } from "../app/store";
import { useUI } from "../app/store";
import { tileIndex } from "../game";
import { t } from "../i18n";
import type { AtlasRef } from "../render/sprites";
import { artifactPic, creaturePic, objectPic, townPic, type PictureKind } from "./pictures";

const tileOf = new WeakMap<Dialog, { x: number; y: number }>();

/** Opens the info card of a tile (controller.onTileInfo) and notes the tile for its picture. */
export function showTileInfo(x: number, y: number): void {
  const before = useUI.getState().dialog;
  controller.onTileInfo(x, y);
  const dialog = useUI.getState().dialog;
  const game = useUI.getState().game;
  // A hero on the tile gets the hero's card instead, which names no object.
  const hero = game ? controller.world.occ.heroAt[tileIndex(game.map, x, y)] !== -1 : true;
  if (dialog && dialog !== before && !hero) tileOf.set(dialog, { x, y });
}

/** Titles of the dialogs of a neutral stack met on the map (src/app/presenters/adventure.ts). */
const ENCOUNTER_TITLES = new Set([t.events.encounterTitle, t.events.joinTitle, t.events.joinForGoldTitle, t.events.fleeTitle]);

export function dialogPicture(dialog: Dialog): { image: AtlasRef; kind: PictureKind } | null {
  const game = useUI.getState().game;
  if (!game) return null;
  const tile = tileOf.get(dialog);
  if (tile) {
    const obj = objectAt(controller.world, tileIndex(game.map, tile.x, tile.y));
    const key = objectIconKey(obj);
    if (key) return { image: objectPic(key), kind: "icon" };
    if (obj?.kind === "artifact") return { image: artifactPic(obj.artifact), kind: "icon" };
    if (obj?.kind === "monster") return { image: creaturePic(obj.creature), kind: "small" };
    if (obj?.kind === "town") return { image: townPic(obj.faction), kind: "icon" };
    return null;
  }
  if (ENCOUNTER_TITLES.has(dialog.title)) {
    // The stack that reacted to the hero now: the core keeps its reaction until the answer.
    const heroId = useUI.getState().selectedHeroId;
    const monster = game.objects.find((o) => o.kind === "monster" && o.pendingReaction !== null && o.pendingReaction.day === game.day && (heroId === null || o.pendingReaction.heroId === heroId));
    if (monster?.kind === "monster") return { image: creaturePic(monster.creature), kind: "small" };
  }
  return null;
}

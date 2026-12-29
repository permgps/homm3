// The painted picture of each thing the interface shows (PaintedImage draws
// them) and their display sizes per layout. Unknown ids get an empty frame,
// which PaintedImage draws as an empty box of the same size.
import type { Layout } from "../app/layout";
import { useUI } from "../app/store";
import { BANNER_ICON, CLASS_ICONS, ICONS, PAINTED_ICONS_ATLAS, PORTRAITS, MEDAL_ICONS, RANK_ICONS, TOWN_LIST_PICS, markIcon, type AtlasRef } from "../render/sprites";

const NONE: AtlasRef = { atlas: PAINTED_ICONS_ATLAS, frame: "" };

export const creaturePic = (id: string): AtlasRef => PORTRAITS.creatures[id] ?? NONE;
/** A hero's portrait by its HeroDef id (Hero.defId). */
export const heroPic = (defId: string): AtlasRef => PORTRAITS.heroes[defId] ?? NONE;
export const classPic = (classId: string): AtlasRef => CLASS_ICONS[classId] ?? NONE;
/** The hero's banner handed over in a battle. */
export const bannerPic: AtlasRef = BANNER_ICON;
/** A medal of a won game. */
export const medalPic = (medal: keyof typeof MEDAL_ICONS): AtlasRef => MEDAL_ICONS[medal];
/** A title by its RANK_TITLES key. */
export const rankPic = (id: string): AtlasRef => RANK_ICONS[id] ?? NONE;
/** The raising of the fallen has its card among the spells of a stack and shows the picture of the spell that does the same. */
export const spellPic = (id: string): AtlasRef => ICONS.spells[id === "reviveAlly" ? "resurrection" : id] ?? NONE;
export const artifactPic = (id: string): AtlasRef => ICONS.artifacts[id] ?? NONE;
export const machinePic = (id: string): AtlasRef => ICONS.machines[id] ?? NONE;
/** A map object's card picture: a MAP_OBJECTS type, `dwelling` or `chest`. */
export const objectPic = (key: string): AtlasRef => ICONS.objects[key] ?? NONE;
/** A town by its faction. */
export const townPic = (faction: string): AtlasRef => ICONS.towns[faction] ?? NONE;
/** A town's picture in the town list (2:1, covers the slot). */
export const townListPic = (faction: string): AtlasRef => TOWN_LIST_PICS[faction] ?? NONE;
/** A hero screen mark by its SPRITES key: `primary<Skill>`, `slot<SlotId>` (an empty paper-doll slot), `specialty<Kind>`. */
export const markPic = (key: string): AtlasRef => markIcon(key);

/**
 * large portrait (hero screen, creature card, recruit), small portrait (army rows, tavern list), icon (skills,
 * spells, artifacts, machines, objects), title (the choice of a title) or list (the hero and town list slots of the side panel and the drawer).
 */
export type PictureKind = "large" | "small" | "icon" | "title" | "list";

/** Display sizes of the painted pictures per layout (docs/mechanics/visual-study.md § Display sizes). */
const PICTURE_SIZES: Record<PictureKind, Record<Layout, number>> = {
  large: { desktop: 96, "compact-landscape": 64, portrait: 80 },
  small: { desktop: 56, "compact-landscape": 44, portrait: 48 },
  icon: { desktop: 48, "compact-landscape": 44, portrait: 44 },
  title: { desktop: 72, "compact-landscape": 60, portrait: 72 },
  // Fits inside the list slot's 7 px frame: 54 px panel slot (desktop), 58 px drawer slot (touch layouts).
  list: { desktop: 40, "compact-landscape": 44, portrait: 44 },
};

/** The CSS size of a painted picture of `kind` in the current layout. */
export function usePictureSize(kind: PictureKind): number {
  const layout = useUI((s) => s.layout);
  return PICTURE_SIZES[kind][layout];
}

/** A battle unit's picture: its war machine's icon or its creature's portrait. */
export const unitPic = (u: { creature: string; machine: string | null }): AtlasRef => (u.machine ? machinePic(u.machine) : creaturePic(u.creature));

// Proper names written into a new game's state (towns, heroes). They are
// generated world data like a scenario's names, not interface text, so they
// live here rather than in i18n. All names are our own.
import type { HeroDefId } from "./heroes";

export const TOWN_NAMES = { home: "Вельдхейм", far: "Морозная Твердыня" } as const;

export const HERO_NAMES = ["Эльдра Вейн", "Торвальд Крейн"] as const;

/** Names of the heroes of HEROES, by HeroDefId. */
export const HERO_DEF_NAMES: Record<HeroDefId, string> = {
  orderMarshalVane: "Эльдра Вейн",
  orderChaplainCrane: "Торвальд Крейн",
  forestHunterCrane: "Эльдра Крейн",
  forestSeerVane: "Торвальд Вейн",
};

// Proper names written into a new game's state (towns, heroes). They are
// generated world data like a scenario's names, not interface text, so they
// live here rather than in i18n. All names are our own.
import type { HeroDefId } from "./heroes";

export const TOWN_NAMES = { home: "Вельдхейм", far: "Морозная Твердыня" } as const;

/** Names the generator gives its towns, in order: the first player's town first. All our own. */
export const GENERATED_TOWN_NAMES: readonly string[] = [
  TOWN_NAMES.home,
  TOWN_NAMES.far,
  "Серебряный Брод",
  "Ольховый Дол",
  "Каменная Застава",
  "Ясноград",
  "Туманный Яр",
  "Лисья Падь",
  "Медовый Холм",
  "Северный Острог",
  "Дубравник",
  "Рассветная Гавань",
];

export const HERO_NAMES = ["Эльдра Вейн", "Торвальд Крейн"] as const;

/** Names of the heroes of HEROES, by HeroDefId: our own invented names. */
export const HERO_DEF_NAMES: Record<HeroDefId, string> = {
  orderMarshalVane: "Эльдра Вейн",
  orderChaplainCrane: "Торвальд Крейн",
  orderMarshalBrand: "Ратмир Бранд",
  orderMarshalHolt: "Ивета Холт",
  orderMarshalCole: "Бертольд Коул",
  orderChaplainLark: "Агния Ларк",
  orderChaplainReed: "Феликс Рид",
  orderChaplainHale: "Мирена Хейл",
  forestHunterCrane: "Ольгерд Крейн",
  forestSeerVane: "Велимир Вейн",
  forestHunterThorn: "Ярослава Торн",
  forestHunterFen: "Дамир Фен",
  forestHunterBriar: "Злата Брайр",
  forestSeerMoss: "Всеслав Мосс",
  forestSeerRowan: "Лада Роуэн",
  forestSeerWren: "Остромир Рен",
};

// Russian strings: names of game content and every message the shell shows.
// Keys are content ids from game/content; templates are functions so that
// numbers and word forms stay next to the text. Another locale is another
// file with the same shape (see Strings in ./index.ts).
import type { BonusSource, BonusType, FactionId, HeroClassId, HeroDefId, PlayerColor, PrimarySkills, ResourceId, SkillId, SlotId, TerrainId } from "../game";

const resources: Record<ResourceId, string> = {
  gold: "Золото",
  wood: "Древесина",
  ore: "Руда",
  crystal: "Кристаллы",
  gems: "Самоцветы",
  sulfur: "Сера",
  mercury: "Ртуть",
};

export const ru = {
  terrain: {
    grass: "Луга",
    dirt: "Пустошь",
    sand: "Пески",
    rough: "Каменистые земли",
    snow: "Снега",
    swamp: "Топи",
    water: "Вода",
    lava: "Огненные земли",
    subterranean: "Пещерные земли",
  } satisfies Record<TerrainId, string>,

  relief: {
    mountain: "Горы",
    peak: "Горы",
    snowMountain: "Снежные горы",
    snowPeak: "Снежные горы",
    mesa: "Столовая скала",
    volcano: "Вулкан",
    hills: "Холмы",
    crater: "Кратер",
    lavaCrater: "Огненный кратер",
    stalagmites: "Сталагмиты",
  } as Record<string, string>,

  resources,

  mines: {
    gold: "Золотой прииск",
    wood: "Лесопилка",
    ore: "Рудная шахта",
    crystal: "Кристальная пещера",
    gems: "Самоцветный карьер",
    sulfur: "Серный источник",
    mercury: "Алхимическая лаборатория",
  } satisfies Record<ResourceId, string>,

  creatures: {
    militia: "Ополченцы",
    archer: "Лучники",
    swordsman: "Мечники",
    bandit: "Разбойники",
    cultist: "Культисты",
    sentinel: "Каменные стражи",
    marauder: "Мародёры",
    warden: "Хранители рощи",
    boneWarrior: "Костяной воин",
  } as Record<string, string>,

  factions: {
    order: "Орден Зари",
    forest: "Лесной союз",
  } as Record<FactionId, string>,

  heroClasses: {
    marshal: "Маршал",
    chaplain: "Капеллан",
    hunter: "Охотник",
    seer: "Ведун",
  } as Record<HeroClassId, string>,

  heroes: {
    bio: {
      orderMarshalVane:
        "Выросла в пограничной крепости и с юности водила дозоры вдоль трактов. Её мечники держат строй даже тогда, когда другие уже бегут.",
      orderChaplainCrane:
        "Бывший лекарь при монастырской больнице. Верит, что вовремя перевязанная рана выигрывает больше сражений, чем острый клинок.",
      forestHunterCrane:
        "Знает каждую звериную тропу на болотах и умеет вести отряд так быстро, что враг замечает его лишь у самых ворот.",
      forestSeerVane:
        "Отшельник с берегов тихих озёр. Говорят, он читает погоду по кругам на воде и всегда знает, где в горах выходят наружу кристаллы.",
    } as Record<HeroDefId, string>,
  },

  primary: {
    attack: "Атака",
    defense: "Защита",
    power: "Сила магии",
    knowledge: "Знания",
  } satisfies Record<keyof PrimarySkills, string>,

  /** Artifacts: a name and what the artifact does (the stage-1 table holds the spell book only). */
  artifacts: {
    spellbook: {
      name: "Книга заклинаний",
      description: "Без неё герой не может творить заклинания. Её нельзя передать другому герою или убрать в рюкзак.",
    },
  } as Record<string, { name: string; description: string }>,

  /** The places of a hero's paper doll. */
  slots: {
    head: "Голова",
    neck: "Шея",
    shoulders: "Плечи",
    torso: "Торс",
    rightHand: "Правая рука",
    leftHand: "Левая рука",
    ring1: "Кольцо",
    ring2: "Кольцо",
    feet: "Ноги",
    misc1: "Прочее",
    misc2: "Прочее",
    misc3: "Прочее",
    misc4: "Прочее",
    misc5: "Прочее",
    ballista: "Баллиста",
    ammoCart: "Повозка",
    firstAidTent: "Палатка",
    catapult: "Катапульта",
    spellbook: "Книга",
  } satisfies Record<SlotId, string>,

  /** Value classes of artifacts. */
  artifactClasses: {
    treasure: "Сокровище",
    minor: "Малый",
    major: "Великий",
    relic: "Реликвия",
  },

  /** What a hero's specialty does: one template per kind. */
  specialties: {
    creature: (creature: string) =>
      `Мастер отряда «${creature}»: скорость +1, а атака и защита этих существ и их улучшенной формы растут по мере роста уровня героя.`,
    resource: (resource: string, perDay: number) => `Приносит ${perDay} ед. ресурса «${resource}» в день.`,
    skill: (skill: string) => `Мастер навыка «${skill}»: его действие усиливается на 5% за каждый уровень героя.`,
    spell: (spell: string) => `Знаток заклинания «${spell}»: оно действует сильнее с ростом уровня героя.`,
    speed: (value: number) => `Все существа в армии героя быстрее на ${value}.`,
    warMachine: (machine: string) => `Мастер машины «${machine}»: её атака и защита растут с каждыми пятью уровнями героя.`,
    kinds: {
      creature: "Существо",
      resource: "Ресурс",
      skill: "Навык",
      spell: "Заклинание",
      speed: "Скорость",
      warMachine: "Боевая машина",
    },
    machines: { ballista: "баллиста", ammoCart: "повозка с припасами", firstAidTent: "палатка лекаря", catapult: "катапульта" } as Record<string, string>,
  },

  /** A hero's own messages and dialogs. */
  hero: {
    levelUp: {
      title: (name: string, level: number) => `${name} — уровень ${level}`,
      /** The primary skill a level-up raised: «+1» after its name. */
      plusOne: "+1",
      prompt: "Чему научиться?",
      /** Skill level words: basic, advanced, expert. */
      levelWords: ["базовый", "продвинутый", "эксперт"] as const,
      newSkill: "новый навык",
      confirm: "Продолжить путь",
    },
    screen: {
      title: (name: string) => `Герой: ${name}`,
      tabs: { hero: "Герой", artifacts: "Артефакты", army: "Армия" },
      open: "Герой",
      close: "Закрыть",
      level: (level: number) => `Уровень ${level}`,
      stats: "Первичные навыки",
      experience: "Опыт",
      experienceCard: (level: number, exp: number, next: number | null) =>
        next === null ? `Уровень ${level}, опыт ${exp}. Это высший уровень.` : `Уровень ${level}, опыт ${exp}. До следующего уровня не хватает ${next - exp}.`,
      mana: "Магия",
      manaValue: (mana: number, max: number) => `${mana} / ${max}`,
      manaCard: (mana: number, max: number) => `Запас магии: ${mana} из ${max}. С новым днём он пополняется.`,
      morale: "Боевой дух",
      luck: "Удача",
      breakdownTitle: (what: string) => `Из чего складывается: ${what.toLowerCase()}`,
      breakdownEmpty: "Ничего не влияет",
      breakdownTotal: "Итого",
      sourceKinds: {
        skill: "Навык",
        artifact: "Артефакт",
        specialty: "Особенность героя",
        spell: "Заклинание",
        building: "Постройка",
        terrain: "Местность",
        object: "Объект",
        creature: "Существо",
        hero: "Сам герой",
        faction: "Фракция",
      } satisfies Record<BonusSource["kind"], string>,
      bonusTypes: {
        attack: "Атака",
        defense: "Защита",
        spellPower: "Сила магии",
        knowledge: "Знания",
        speed: "Скорость существ",
        hp: "Здоровье существ",
        morale: "Боевой дух",
        luck: "Удача",
        manaMax: "Запас магии",
        manaMaxPercent: "Запас магии, %",
        manaRegen: "Восстановление магии",
        movementLand: "Движение по суше",
        movementLandPercent: "Движение по суше, %",
        movementSea: "Движение по морю",
        magicResistance: "Сопротивление магии, %",
        spellDamagePercent: "Урон заклинаний, %",
        meleeDamagePercent: "Урон в ближнем бою, %",
        rangedDamagePercent: "Урон выстрелов, %",
        damageReductionPercent: "Ослабление урона, %",
        schoolLevel: "Уровень школы магии",
        spellCostReduction: "Скидка на заклинания",
        spellDuration: "Длительность заклинаний",
        scoutingRadius: "Обзор",
        experiencePercent: "Опыт, %",
        goldPerDay: "Золото в день",
        resourcePerDay: "Ресурс в день",
        necromancyPercent: "Поднятие павших, %",
        eagleEyeChance: "Шанс перенять заклинание, %",
        surrenderCostPercent: "Цена сдачи, %",
        neutralJoin: "Присоединение нейтралов",
        terrainPenaltyReduction: "Штраф местности",
        tacticsColumns: "Столбцы тактики",
        firstAidHeal: "Лечение палаткой",
        artilleryControl: "Управление баллистой",
        ballisticsControl: "Управление катапультой",
        immunity: "Невосприимчивость",
        skillEffectPercent: "Сила навыка, %",
        spellSpecialtyPercent: "Сила заклинания, %",
        learnSpellLevel: "Уровень изучаемых заклинаний",
        eagleEyeSpellLevel: "Уровень перенимаемых заклинаний",
        scholarSpellLevel: "Уровень обмена заклинаниями",
      } satisfies Record<BonusType, string>,
      skills: "Вторичные навыки",
      skillEmpty: "Свободное место",
      specialty: "Особенность",
      doll: "Артефакты героя",
      backpack: "Рюкзак",
      backpackEmpty: "Рюкзак пуст",
      backpackDrop: "Убрать в рюкзак",
      slotEmpty: "пусто",
      slotLocked: "занято частью сборного артефакта",
      slotLockedShort: "занято",
      machineEmpty: "Боевая машина: пока нет",
      picked: (what: string) => `Выбрано: ${what}. Коснитесь места назначения; ещё раз коснитесь выбранного, чтобы отменить.`,
      pickedStack: (creature: string, count: number) => `${creature}, ${count}`,
      artifactCard: {
        class: "Класс",
        value: "Цена",
        slot: "Куда надевается",
        parts: "Из чего собран",
        bonuses: "Что даёт",
        noBonuses: "Бонусов нет",
        disassemble: "Разобрать",
        unknown: "Неизвестный артефакт",
      },
      slotKinds: {
        head: "голова",
        neck: "шея",
        shoulders: "плечи",
        torso: "торс",
        hand: "рука",
        ring: "кольцо",
        feet: "ноги",
        misc: "любое прочее место",
        spellbook: "книга заклинаний",
      },
      assembled: (name: string) => `Собрано: ${name}`,
      disassembled: (name: string) => `Разобрано: ${name}`,
      cannotPlace: "Сюда это не положить",
      army: "Армия",
      armyEmpty: "Свободное место",
      stackCard: (creature: string, count: number) => `${creature}: ${count}`,
      split: "Разделить",
      splitHint: "Сначала выберите отряд, в котором больше одного существа",
      splitFull: "В армии нет свободных мест",
      dismiss: "Уволить",
      dismissBlocked: "Последнего героя без города уволить нельзя",
      dismissTitle: (name: string) => `Уволить героя ${name}?`,
      dismissText: "Герой покинет вашу службу вместе со своей армией и артефактами.",
      dismissConfirm: "Уволить",
      dismissCancel: "Отмена",
      cardClose: "Понятно",
      splitDialog: {
        title: "Разделить отряд",
        stay: "Остаётся",
        move: "Переходит",
        half: "Половина",
        max: "Макс",
        minus: "Меньше",
        plus: "Больше",
        confirm: "Разделить",
        cancel: "Отмена",
        slider: "Сколько существ перейдёт в новый отряд",
      },
    },
    manaRestored: (name: string, amount: number) => `${name}: магия восполнена, +${amount}`,
    creaturesRaised: (name: string, creature: string, count: number) => `${name} поднимает павших: ${creature}, ${count}`,
  },

  /** Secondary skills: a name and what each level (basic, advanced, expert) does, as short labels. */
  skills: {
    pathfinding: {
      name: "Следопытство",
      levels: [
        "Трудная местность: −25 очков хода за шаг.",
        "Трудная местность: −50 очков хода за шаг.",
        "Трудная местность: −75 очков хода за шаг.",
      ],
    },
    archery: {
      name: "Меткость",
      levels: [
        "Урон выстрелов армии +10%.",
        "Урон выстрелов армии +25%.",
        "Урон выстрелов армии +50%.",
      ],
    },
    logistics: {
      name: "Снабжение",
      levels: [
        "Очки хода на суше +10%.",
        "Очки хода на суше +20%.",
        "Очки хода на суше +30%.",
      ],
    },
    scouting: {
      name: "Разведка",
      levels: [
        "Обзор героя +1 клетка.",
        "Обзор героя +2 клетки.",
        "Обзор героя +3 клетки.",
      ],
    },
    diplomacy: {
      name: "Дипломатия",
      levels: [
        "Бродячие отряды сговорчивее; цена сдачи −20%.",
        "Бродячие отряды ещё сговорчивее; цена сдачи −40%.",
        "Бродячие отряды сговорчивее всего; цена сдачи −60%.",
      ],
    },
    navigation: {
      name: "Мореходство",
      levels: [
        "Очки хода на воде +750.",
        "Очки хода на воде +1500.",
        "Очки хода на воде +2250.",
      ],
    },
    leadership: {
      name: "Командование",
      levels: [
        "Боевой дух армии +1.",
        "Боевой дух армии +2.",
        "Боевой дух армии +3.",
      ],
    },
    wisdom: {
      name: "Мудрость",
      levels: [
        "Можно учить заклинания до 3-го круга.",
        "Можно учить заклинания до 4-го круга.",
        "Можно учить заклинания всех пяти кругов.",
      ],
    },
    mysticism: {
      name: "Созерцание",
      levels: [
        "Восстановление магии +1 очко в день.",
        "Восстановление магии +2 очка в день.",
        "Восстановление магии +3 очка в день.",
      ],
    },
    luck: {
      name: "Удача",
      levels: [
        "Удача армии +1.",
        "Удача армии +2.",
        "Удача армии +3.",
      ],
    },
    ballistics: {
      name: "Осадное дело",
      levels: [
        "Катапульта под рукой героя бьёт точнее.",
        "Катапульта: два выстрела за ход, ещё точнее.",
        "Катапульта: два выстрела за ход, наибольший урон стенам.",
      ],
    },
    eagleEye: {
      name: "Зоркость",
      levels: [
        "Шанс 40% перенять увиденное в бою заклинание 1–2-го круга.",
        "Шанс 50% перенять увиденное в бою заклинание до 3-го круга.",
        "Шанс 60% перенять увиденное в бою заклинание до 4-го круга.",
      ],
    },
    necromancy: {
      name: "Некромантия",
      levels: [
        "После победы 10% павших врагов встают в армию.",
        "После победы 20% павших врагов встают в армию.",
        "После победы 30% павших врагов встают в армию.",
      ],
    },
    estates: {
      name: "Хозяйство",
      levels: [
        "Доход казны +125 золота в день.",
        "Доход казны +250 золота в день.",
        "Доход казны +500 золота в день.",
      ],
    },
    fireMagic: {
      name: "Магия огня",
      levels: [
        "Огненные чары: ступень мастерства 1 из 3.",
        "Огненные чары: ступень мастерства 2 из 3.",
        "Огненные чары: ступень мастерства 3 из 3.",
      ],
    },
    airMagic: {
      name: "Магия воздуха",
      levels: [
        "Воздушные чары: ступень мастерства 1 из 3.",
        "Воздушные чары: ступень мастерства 2 из 3.",
        "Воздушные чары: ступень мастерства 3 из 3.",
      ],
    },
    waterMagic: {
      name: "Магия воды",
      levels: [
        "Водные чары: ступень мастерства 1 из 3.",
        "Водные чары: ступень мастерства 2 из 3.",
        "Водные чары: ступень мастерства 3 из 3.",
      ],
    },
    earthMagic: {
      name: "Магия земли",
      levels: [
        "Земные чары: ступень мастерства 1 из 3.",
        "Земные чары: ступень мастерства 2 из 3.",
        "Земные чары: ступень мастерства 3 из 3.",
      ],
    },
    scholar: {
      name: "Книжность",
      levels: [
        "При встрече герои делятся заклинаниями до 2-го круга.",
        "При встрече герои делятся заклинаниями до 3-го круга.",
        "При встрече герои делятся заклинаниями до 4-го круга.",
      ],
    },
    tactics: {
      name: "Тактика",
      levels: [
        "Расстановка перед боем на 3 колонках.",
        "Расстановка перед боем на 5 колонках.",
        "Расстановка перед боем на 7 колонках.",
      ],
    },
    artillery: {
      name: "Артиллерия",
      levels: [
        "Баллиста под рукой героя: шанс двойного урона 50%.",
        "Баллиста: два выстрела, шанс двойного урона 75%.",
        "Баллиста: два выстрела, урон всегда двойной.",
      ],
    },
    learning: {
      name: "Обучение",
      levels: [
        "Опыт героя +5%.",
        "Опыт героя +10%.",
        "Опыт героя +15%.",
      ],
    },
    offense: {
      name: "Натиск",
      levels: [
        "Урон в ближнем бою +10%.",
        "Урон в ближнем бою +20%.",
        "Урон в ближнем бою +30%.",
      ],
    },
    armorer: {
      name: "Броня",
      levels: [
        "Получаемый армией урон −5%.",
        "Получаемый армией урон −10%.",
        "Получаемый армией урон −15%.",
      ],
    },
    intelligence: {
      name: "Интеллект",
      levels: [
        "Запас магии +25%.",
        "Запас магии +50%.",
        "Запас магии ×2.",
      ],
    },
    sorcery: {
      name: "Чародейство",
      levels: [
        "Урон боевых заклинаний героя +5%.",
        "Урон боевых заклинаний героя +10%.",
        "Урон боевых заклинаний героя +15%.",
      ],
    },
    resistance: {
      name: "Стойкость",
      levels: [
        "Шанс армии отразить вражеские чары 5%.",
        "Шанс армии отразить вражеские чары 10%.",
        "Шанс армии отразить вражеские чары 20%.",
      ],
    },
    firstAid: {
      name: "Лекарское дело",
      levels: [
        "Палатка лекаря лечит до 50 здоровья.",
        "Палатка лекаря лечит до 75 здоровья.",
        "Палатка лекаря лечит до 100 здоровья.",
      ],
    },
  } satisfies Record<SkillId, { name: string; levels: [string, string, string] }>,

  /** Words for neutral stack size tiers (index = tier from stackSizeTier). */
  stackSizes: ["Горстка", "Группа", "Отряд", "Толпа", "Полчище", "Тьма"],

  playerColors: {
    blue: "Синие",
    red: "Красные",
    green: "Зелёные",
    orange: "Оранжевые",
    purple: "Фиолетовые",
    teal: "Бирюзовые",
    pink: "Розовые",
    tan: "Бежевые",
  } satisfies Record<PlayerColor, string>,

  objects: {
    chest: "Сундук с сокровищами",
    campfire: "Брошенный лагерь",
    forest: "Лес",
    rocks: "Скалы",
  },

  common: {
    close: "Закрыть",
    cancel: "Отмена",
    continue: "Продолжить",
    great: "Отлично",
    none: "нет",
  },

  map: {
    unexplored: "Неизведанные земли",
    road: "дорога",
    neutralOwner: "ничья",
    guarded: "охраняется",
    reachToday: "дойдём сегодня",
    daysOnRoute: (days: number) => `в пути дней: ${days}`,
    heroLevelShort: (name: string, level: number) => `${name}, ур. ${level}`,
    noWay: "Туда не пройти",
    noMpToday: "У героя не осталось очков движения на сегодня",
    routeBlocked: "Путь преграждён",
    heroResting: (name: string) => `${name} отдыхает`,
    heroAwake: (name: string) => `${name} снова в строю`,
  },

  saves: {
    saved: "Игра сохранена",
    loaded: "Игра загружена",
    broken: "Не удалось прочитать сохранение",
    incompatible: "Это сохранение осталось от прежней версии игры, открыть его нельзя",
  },

  events: {
    pickup: (amount: number, resource: ResourceId) => `+${amount} ${resources[resource]}`,
    campfire: (gold: number, amount: number, resource: ResourceId) =>
      `Брошенный лагерь: +${gold} золота, +${amount} ${resources[resource]}`,
    chestTitle: "Сундук с сокровищами",
    chestText: "Вы нашли сундук. Забрать золото или раздать его солдатам за опыт?",
    chestGold: (gold: number) => `${gold} золота`,
    chestExp: (exp: number) => `${exp} опыта`,
    mineCaptured: (income: number, resource: ResourceId) =>
      `Шахта переходит под ваш флаг. Доход: +${income} ${resources[resource].toLowerCase()} в день.`,
    townCaptured: (income: number) => `Город переходит под ваш контроль. Доход: +${income} золота в день.`,
    encounterTitle: "Нападение!",
    encounterText: (creature: string, sizeWord: string, count: number) =>
      `${creature} (${sizeWord.toLowerCase()}, ~${count}) преграждают путь.`,
    fight: "В бой",
    quickFight: "Быстрый бой",
    retreat: "Отступить",
    allHeroesLostTitle: "Все герои пали",
    allHeroesLostText: "У вас не осталось героев. Начните новую карту или загрузите сохранение.",
    newMap: "Новая карта",
    heroFell: (name: string) => `${name} пал в бою`,
    goldGained: (amount: number) => `+${amount} золота`,
    newDay: (month: number, week: number, day: number) => `Месяц ${month}, неделя ${week}, день ${day}`,
    newWeekTitle: (week: number) => `Неделя ${week}`,
    newWeekText: "Начинается новая неделя. Отряды нейтральных существ пополнились.",
    income: (parts: string[]) => `Доход: ${parts.join(", ")}`,
    incomePart: (amount: number, resource: ResourceId) => `+${amount} ${resources[resource].toLowerCase()}`,
  },

  turn: {
    endTitle: "Завершить ход?",
    idleHeroes: (names: string[]) => `Герои ещё не ходили сегодня: ${names.join(", ")}.`,
    end: "Завершить",
  },

  info: {
    hero: (level: number, exp: number, mp: number, maxMp: number, army: string) =>
      `Уровень ${level}, опыт ${exp}\nОчки движения: ${mp} / ${maxMp}\n\nАрмия:\n${army}`,
    armySlot: (creature: string, count: number) => `${creature}: ${count}`,
    town: (owner: string) =>
      `Владелец: ${owner}.\n\nЭкран города (постройки, найм существ, гильдия магов) — следующий этап разработки.`,
    neutralTown: "нейтральный",
  },

  battle: {
    victoryTitle: "Победа!",
    defeatTitle: "Поражение",
    victoryText: (hero: string, exp: number, ours: string, theirs: string) =>
      `${hero} одерживает победу. Опыт: +${exp}.\n\nВаши потери: ${ours}.\nПотери врага: ${theirs}.`,
    defeatText: (hero: string, theirs: string) => `${hero} пал в бою, армия героя уничтожена.\n\nПотери врага: ${theirs}.`,
    loss: (creature: string, count: number) => `${creature}: ${count}`,
    toMap: "На карту",
    round: (n: number) => `Раунд ${n}`,
    strike: (who: string, verb: "retaliate" | "shoot" | "attack", whom: string, damage: number, killed: number) => {
      const v = verb === "retaliate" ? "отвечают" : verb === "shoot" ? "стреляют в" : "атакуют";
      const target = verb === "retaliate" ? "" : ` ${whom}`;
      return `${who} ${v}${target}: урон ${damage}${killed ? `, погибло ${killed}` : ""}.`;
    },
    died: (who: string) => `${who} уничтожены.`,
    waits: (who: string) => `${who} выжидают.`,
    defends: (who: string) => `${who} занимают оборону.`,
    waitBadge: "Ждёт",
    defendBadge: "Защита",
    unitHint: (who: string, count: number) => `${who}: ${count} · ПКМ — подробнее`,
    unitHintTouch: (who: string, count: number) => `${who}: ${count} · удержание — подробнее`,
    outOfReach: (who: string) => `${who}: не дотянуться`,
    shoot: (preview: string, shots: number) => `Выстрел: ${preview} · стрел: ${shots}`,
    attack: (preview: string) => `Атаковать: ${preview}`,
    moveHere: "Переместиться сюда",
    preview: (who: string, lo: number, hi: number, kills: string) => `${who} (урон ${lo}–${hi}, погибнет ${kills})`,
    unitInfo: {
      count: (n: number) => `Численность: ${n}`,
      attackDefense: (attack: number, defense: string) => `Атака: ${attack}   Защита: ${defense}`,
      defending: (defense: number, bonus: number) => `${defense} (+${bonus} в обороне)`,
      damageSpeed: (min: number, max: number, speed: number) => `Урон: ${min}–${max}   Скорость: ${speed}`,
      health: (hp: number, max: number) => `Здоровье: ${hp} / ${max}`,
      shots: (left: number, max: number) => `Стрелы: ${left} / ${max}`,
      canRetaliate: "Может ответить на удар в этом раунде",
      retaliated: "Ответный удар уже использован",
    },
  },

  /** Labels of the React interface. */
  ui: {
    locale: "ru-RU",
    heroMoving: "Герой в пути… (щелчок — остановить)",
    resourceIncome: (name: string, income: number) => `${name}: +${income} в день`,
    date: (month: number, week: number, day: number) => `Месяц: ${month}, Неделя: ${week}, День: ${day}`,
    dateShort: (month: number, week: number, day: number) => `М${month} Н${week} Д${day}`,
    resourceInfo: (name: string, amount: string, income: number) => `${name}: ${amount} (+${income} в день)`,
    side: {
      heroes: "Герои",
      towns: "Города",
      up: "Вверх",
      down: "Вниз",
      kingdom: "Обзор королевства (K)",
      underground: "Поверхность / подземелье — подземелий пока нет",
      quests: "Журнал заданий — заданий пока нет",
      wake: "Разбудить героя (Z)",
      sleep: "Отправить героя спать (Z)",
      move: "Идти по маршруту (M)",
      spellbook: "Книга заклинаний — магии пока нет",
      adventureOptions: "Параметры приключения (A)",
      systemOptions: "Системные параметры (O, Esc)",
      nextHeroTitle: "Следующий герой (H)",
      nextHero: "След. герой",
      endTurnTitle: "Конец хода (E)",
      endTurn: "Конец хода",
      heroSlot: (name: string, asleep: boolean, mp: number, maxMp: number) =>
        `${name}${asleep ? " (спит)" : ""} — очки движения ${mp} / ${maxMp}`,
      levelExp: (level: number, exp: number) => `Уровень ${level} · опыт ${exp}`,
      movePoints: (mp: number, maxMp: number) => `Очки хода ${mp} / ${maxMp}`,
      asleep: "Герой спит: «Следующий герой» его пропускает",
      route: (steps: number, days: number) => `Маршрут: ${steps} шаг. · ${days === 1 ? "дойдёт сегодня" : `дней в пути: ${days}`}`,
      noRoute: "Маршрут не задан",
      mapSeed: (seed: number) => `Карта #${seed}`,
      pickHero: "Выберите героя, чтобы увидеть его отряд",
      centerOnHero: "Показать героя на карте (Пробел)",
    },
    /** Phone layouts: action bar and slide-over panel. */
    mobile: {
      actions: "Команды",
      panel: "Панель",
      panelTitle: "Панель приключения",
      move: "Идти",
      nextHero: "Герой",
      endTurn: "Конец хода",
      menu: "Меню",
      fullscreen: "Экран",
      fullscreenOnTitle: "Во весь экран",
      fullscreenOffTitle: "Выйти из полноэкранного режима",
      cmd: {
        kingdom: "Королевство",
        sleep: "Спать",
        wake: "Разбудить",
        adventureOptions: "Приключение",
        systemOptions: "Система",
      },
    },
    kingdom: {
      title: "Обзор королевства",
      heroes: "Герои",
      heroLine: (level: number, exp: number, mp: number, maxMp: number, asleep: boolean) =>
        `Уровень ${level} · опыт ${exp} · ход ${mp}/${maxMp}${asleep ? " · спит" : ""}`,
      noHeroes: "Героев нет",
      towns: "Города",
      noTowns: "Городов нет",
      resources: "Ресурсы",
      mines: "Шахты",
      perDay: "В день",
      stock: "Запас",
    },
    battle: {
      title: (round: number) => `Бой · раунд ${round}`,
      over: "Бой окончен",
      queue: "Очередь ходов",
      wait: "Ждать",
      defend: "Защита",
      auto: "Автобой",
      autoOn: "Автобой: вкл",
      log: "Журнал",
      help: "ЛКМ — действие · ПКМ — сведения об отряде",
      touchHelp: "Касание — прицел, второе касание — действие · удержание — сведения",
      hp: (hp: number, max: number) => `♥ ${hp}/${max}`,
      openLog: "Журнал боя",
      rotateHint: "Поверните телефон для удобного боя",
      unitCard: (name: string, count: number) => `${name} × ${count}: сведения об отряде`,
      attack: "Атака",
      defense: "Защита",
      damage: "Урон",
      health: "Здоровье",
      speed: "Скорость",
      shots: "Стрелы",
    },
    settings: {
      system: "Системные параметры",
      adventure: "Параметры приключения",
      defaults: "По умолчанию",
      sound: "Звук",
      music: "Музыка",
      sfx: "Звуки",
      muteAll: "Выключить весь звук",
      haptics: "Вибрация при касаниях",
      screen: "Экран",
      fullscreenOn: "Во весь экран",
      fullscreenOff: "Выйти из полноэкранного режима",
      installHint: "Чтобы играть во весь экран, добавьте игру на экран «Домой» (Поделиться → На экран «Домой»).",
      game: "Игра",
      save: "Сохранить",
      load: "Загрузить",
      saveHotkey: "клавиша S",
      loadHotkey: "клавиша L",
      newMap: "Новая карта",
      map: "Карта",
      showGrid: "Показывать сетку",
      heroPace: "Скорость героя",
      battle: "Бой",
      battlePace: "Скорость анимации",
      pace: { slow: "Медленно", normal: "Обычно", fast: "Быстро" },
    },
  },
};

// Russian strings: names of game content and every message the shell shows.
// Keys are content ids from game/content; templates are functions so that
// numbers and word forms stay next to the text. Another locale is another
// file with the same shape (see Strings in ./index.ts).
import type { AbilityId, ArmyMoraleSource, BattleTactic, BonusSource, BonusType, BuildCheck, Difficulty, ErrandDifficulty, ErrandId, ErrandOutcome, FactionId, HeroClassId, HeroDefId, LandsGoalId, MapDensity, Medal, PlayerColor, PrimarySkills, RankTitleId, Rejection, ResourceId, School, SkillId, SlotId, SpellId, TerrainId, VisitableType, WarMachineId } from "../game";

/** What speed is, for its own number and for everything that raises or lowers it: nobody should wait for one more hex. */
const SPEED_NOTE = "Скорость решает, кто ходит раньше; сколько клеток отряд пройдёт, говорит «Ход».";

/** The rows without the fifth guild level (a tree whose guild stops at level 4). */
function withoutGuild5<T>(rows: Record<string, T>): Record<string, T> {
  const { mageGuild5: _guild5, ...rest } = rows;
  return rest;
}

/** Names and descriptions of the buildings every town tree has (the faction trees add their own). */
const commonBuildings: Record<string, { name: string; description: string }> = {
  villageHall: { name: "Управа", description: "С неё начинается каждое поселение; она собирает налоги." },
  townHall: { name: "Ратуша", description: "Совет горожан ведёт дела города, и казна растёт быстрее." },
  cityHall: { name: "Магистрат", description: "Чиновники большого города собирают налоги со всей округи." },
  capitol: { name: "Капитолий", description: "Средоточие власти всей державы; второго такого здания в ней не возвести." },
  fort: { name: "Форт", description: "Каменные стены с воротами защищают город при осаде." },
  citadel: { name: "Цитадель", description: "Ров и главная башня делают оборону крепче, а жилища — многолюднее." },
  castle: { name: "Замок", description: "Неприступные стены с башнями вдвое умножают прирост жилищ." },
  tavern: { name: "Таверна", description: "Здесь путники делятся новостями, а герои ищут службу." },
  marketplace: { name: "Рынок", description: "Торговцы меняют одни ресурсы на другие." },
  blacksmith: { name: "Кузница", description: "Мастера собирают боевые машины для армии." },
  mageGuild1: { name: "Гильдия магов 1", description: "Первый ярус гильдии: здесь учат простейшим заклинаниям." },
  mageGuild2: { name: "Гильдия магов 2", description: "Второй ярус гильдии открывает героям новые заклинания." },
  mageGuild3: { name: "Гильдия магов 3", description: "Третий ярус гильдии хранит заклинания серьёзной силы." },
  mageGuild4: { name: "Гильдия магов 4", description: "Четвёртый ярус гильдии бережёт редкие и могучие чары." },
  mageGuild5: { name: "Гильдия магов 5", description: "Вершина гильдии, где хранится самая сильная магия." },
};

/** The texts of one task of an errand: what is asked, and what is told when the hero is back. */
export interface ErrandStepText {
  name: string;
  /** One or two sentences. */
  description: string;
  success: string;
  nothing: string;
  wound: string;
}
export interface ErrandText {
  name: string;
  steps: ErrandStepText[];
}

/** The numbers of a kind of relief as its texts name them: whole percents without a sign, speed points. */
export interface ReliefNumbers {
  shotFrom: number;
  shotAt: number;
  meleeAt: number;
  cost: number;
}

/** The texts of one kind of battlefield relief (ru.battle.relief). */
export interface ReliefText {
  name: string;
  effect: (n: ReliefNumbers, home: string) => string;
  under: (n: ReliefNumbers, home: string) => string;
  term: (percent: string, gain: boolean) => string;
}

/** A single errand: its only step bears its name. */
const errand = (name: string, texts: Omit<ErrandStepText, "name">): ErrandText => ({ name, steps: [{ name, ...texts }] });

/** The form of a word for a count: 1, 2–4, or more. */
function counted(n: number, one: string, few: string, many: string): string {
  const [last, tens] = [n % 10, n % 100];
  if (last === 1 && tens !== 11) return one;
  return last >= 2 && last <= 4 && (tens < 12 || tens > 14) ? few : many;
}

/** "день", "дня" or "дней" for a count of days. */
function turnsWord(n: number): string {
  const tens = n % 100;
  const last = n % 10;
  if (tens >= 11 && tens <= 14) return "ходов";
  if (last === 1) return "ход";
  if (last >= 2 && last <= 4) return "хода";
  return "ходов";
}

function daysWord(n: number): string {
  const tens = n % 100;
  const last = n % 10;
  if (tens >= 11 && tens <= 14) return "дней";
  if (last === 1) return "день";
  if (last >= 2 && last <= 4) return "дня";
  return "дней";
}

const resources: Record<ResourceId, string> = {
  gold: "Золото",
  wood: "Древесина",
  ore: "Руда",
  crystal: "Кристаллы",
  gems: "Самоцветы",
  sulfur: "Сера",
  mercury: "Ртуть",
};

/**
 * A stack or a war machine as the battle log names it: «отряд «Вепрь»», «машину «Баллиста»». The names of creatures are of
 * every gender and number, so a verb agrees with the word before the name, never with the name.
 */
const FIGHTER = {
  stack: { who: "отряд", whom: "отряд", ofWhom: "отряда", toWhom: "отряду", withWhom: "отрядом" },
  machine: { who: "машина", whom: "машину", ofWhom: "машины", toWhom: "машине", withWhom: "машиной" },
} as const;

const isMachine = (name: string): boolean => Object.values(ru.warMachines).some((m) => m.name === name);

function fighter(name: string, form: keyof typeof FIGHTER.stack = "who"): string {
  return `${FIGHTER[isMachine(name) ? "machine" : "stack"][form]} «${name}»`;
}

/** The same at the beginning of a line. */
function Fighter(name: string): string {
  const text = fighter(name);
  return text[0].toUpperCase() + text.slice(1);
}

const killedPart = (killed: number): string => (killed ? `, погибло ${killed}` : "");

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
    // Summoned spirits (only a summon spell brings them).
    airSpirit: "Дух воздуха",
    fireSpirit: "Дух огня",
    earthSpirit: "Дух земли",
    waterSpirit: "Дух воды",
    // Order, line after line.
    slinger: "Пращник",
    hurler: "Метатель",
    shieldSlinger: "Пращник-щитник",
    accurateHurler: "Меткий метатель",
    watchSlinger: "Дозорный пращник",
    fireHurler: "Огнеметатель",
    slingerForeman: "Старшина пращников",
    shieldbearer: "Щитоносец",
    spearman: "Копейщик",
    ironclad: "Латник",
    halberdier: "Алебардист",
    lineGuard: "Страж строя",
    duellist: "Поединщик",
    unbreakable: "Несокрушимый",
    wolfhound: "Волкодав",
    warhound: "Боевой пёс",
    watchdog: "Сторожевой пёс",
    dawnHound: "Гончая зари",
    chainDog: "Цепной пёс",
    sunHound: "Солнечный пёс",
    houndLeader: "Вожак своры",
    crossbowman: "Арбалетчик",
    siegeCrossbowman: "Осадный арбалетчик",
    heavyCrossbowman: "Тяжёлый арбалетчик",
    masterCrossbowman: "Мастер-арбалетчик",
    paviseBearer: "Павезник",
    dawnCrossbowman: "Арбалетчик зари",
    shooterCaptain: "Капитан стрелков",
    standardBearer: "Знаменосец",
    vanguardBearer: "Передовой знаменосец",
    guardCaptain: "Капитан стражи",
    commander: "Командор",
    bannerKeeper: "Хранитель знамени",
    lineMarshal: "Маршал строя",
    dawnVoice: "Голос зари",
    templar: "Храмовник",
    paladin: "Паладин",
    oathkeeper: "Хранитель обета",
    dawnKnight: "Рыцарь зари",
    faithShield: "Щит веры",
    punishingKnight: "Карающий рыцарь",
    lightbearer: "Светоносец",
    sunLion: "Солнечный лев",
    giantLion: "Гигантский лев",
    guardianLion: "Лев-страж",
    fireManeLion: "Огненногривый лев",
    stoneManeLion: "Каменногривый лев",
    skyLion: "Небесный лев",
    bulwarkLion: "Лев-оплот",
    // Forest.
    hornetSwarm: "Рой шершней",
    poisonSwarm: "Ядовитый рой",
    royalSwarm: "Королевский рой",
    bloodSwarm: "Кровавый рой",
    denseSwarm: "Густой рой",
    stormSwarm: "Грозовой рой",
    eternalSwarm: "Вечный рой",
    falconer: "Сокольник",
    masterFalconer: "Мастер-сокольник",
    forestFalconer: "Лесной сокольник",
    eagler: "Орлятник",
    watchFalconer: "Дозорный сокольник",
    hawkMaster: "Ястребиный мастер",
    birdLord: "Повелитель птиц",
    boar: "Вепрь",
    tusker: "Секач",
    bristleback: "Щетинник",
    ironBoar: "Железный вепрь",
    seasonedBoar: "Матёрый вепрь",
    giantBoar: "Вепрь-исполин",
    indomitableBoar: "Неукротимый вепрь",
    brownBear: "Бурый медведь",
    rogueBear: "Шатун",
    stoneBear: "Каменный медведь",
    caveBear: "Пещерный медведь",
    sleepingMountain: "Спящая гора",
    ancientBear: "Древний медведь",
    mossBear: "Мшистый медведь",
    druid: "Друид",
    thornDruid: "Друид терний",
    archdruid: "Верховный друид",
    thunderDruid: "Друид грозы",
    groveKeeper: "Хранитель рощи",
    stormDruid: "Друид бури",
    forestSpeaker: "Говорящий с лесом",
    werewolf: "Оборотень",
    packLeader: "Вожак стаи",
    moonWerewolf: "Лунный оборотень",
    greyHunter: "Серый охотник",
    oldWerewolf: "Старый оборотень",
    werewolfPrince: "Князь оборотней",
    cursedLeader: "Проклятый вожак",
    emeraldSerpent: "Изумрудный змей",
    fangedSerpent: "Клыкастый змей",
    ancientSerpent: "Древний змей",
    stormSerpent: "Змей бури",
    scalySerpent: "Чешуйчатый змей",
    progenitorSerpent: "Змей-прародитель",
    eternitySerpent: "Змей вечности",
  } as Record<string, string>,

  /** One line on every creature: what sets it apart from the others. */
  creatureNotes: {
    militia: "Ополчение с пиками: разбегом его строй не сломать.",
    archer: "Лёгкий стрелок. Издали опасен, вплотную слаб.",
    swordsman: "Обученный боец: за раунд отвечает на два удара.",
    bandit: "Налетает, бьёт и отбегает туда, откуда пришёл.",
    cultist: "Мечет огонь издали и не теряется, когда враг подошёл вплотную.",
    sentinel: "Ожившая каменная фигура: медлительна, крепка и не знает страха.",
    marauder: "Всадник-грабитель: чем дольше скачет, тем сильнее бьёт.",
    warden: "Страж старых рощ. Его раны затягиваются сами.",
    boneWarrior: "Поднятый скелет: не знает ни страха, ни отваги и смущает живых рядом.",
    airSpirit: "Вихрь, призванный чарами. Молния ему страшна, обычный страх — нет.",
    fireSpirit: "Живое пламя: выдыхает огонь и боится только холода.",
    earthSpirit: "Ходячая глыба: ступает тяжело, зато держит любой удар.",
    waterSpirit: "Ледяная волна на поле боя: выдыхает стужу вдоль строя.",
    slinger: "Лёгкий боец с пращой и небольшим запасом камней.",
    hurler: "Бросает далеко и метко: на большом расстоянии его камни не слабеют.",
    shieldSlinger: "Прикрылся щитом и не теряет силы, когда дерётся вплотную.",
    accurateHurler: "Целит в щели доспеха: часть защиты цели не помогает.",
    watchSlinger: "Всегда настороже: за раунд отвечает на два удара.",
    fireHurler: "Мечет горшки с огнём: достаётся и тем, кто стоит рядом с целью, даже своим.",
    slingerForeman: "При нём молодые бойцы стоят увереннее: дух всей армии выше.",
    shieldbearer: "Заслон из щитов: удар держит и отвечает дважды за раунд.",
    spearman: "Достаёт врага копьём раньше, чем тот успеет ответить.",
    ironclad: "Закован в латы: чужой разбег по нему силы не прибавляет.",
    halberdier: "Широкий взмах задевает и тех, кто стоит по бокам от цели.",
    lineGuard: "Обереги на щите порой гасят вражеские чары.",
    duellist: "Быстрый клинок: за одну атаку наносит два удара.",
    unbreakable: "Не дрогнет, что бы ни творилось вокруг: ни страха, ни уныния.",
    wolfhound: "Быстрый пёс: налетает, кусает и возвращается к строю.",
    warhound: "Хватает так быстро, что враг не успевает ответить.",
    watchdog: "Никого не подпускает: за раунд огрызается дважды.",
    dawnHound: "Чем длиннее разбег, тем страшнее прыжок.",
    chainDog: "Вцепился — и враг уже не сойдёт с места.",
    sunHound: "Рвёт добычу дважды за одну атаку.",
    houndLeader: "За ним идут смелее: дух всей армии выше.",
    crossbowman: "Тяжёлый болт бьёт далеко, но вблизи стрелок уязвим.",
    siegeCrossbowman: "Городские стены ему не помеха, а болт пробивает часть защиты цели. Вплотную слаб.",
    heavyCrossbowman: "Болтов у него больше, а вплотную он бьёт в полную силу.",
    masterCrossbowman: "Успевает выпустить два болта за один ход.",
    paviseBearer: "Большой щит с оберегами укрывает его от части вражеских чар.",
    dawnCrossbowman: "Его болт долетает до края поля и не теряет силы.",
    shooterCaptain: "Знает, когда стрелять: с ним армии чаще везёт.",
    standardBearer: "Пока знаменосец в строю, дух всей армии выше.",
    vanguardBearer: "Идёт первым и бьёт древком так, что ответить не успевают.",
    guardCaptain: "Опытный командир: рядом с ним армии чаще везёт.",
    commander: "Расчищает место вокруг знамени: удар задевает троих перед ним.",
    bannerKeeper: "Поклялся не отступать: страх над ним не властен.",
    lineMarshal: "Ведёт строй вперёд и бьёт дважды за одну атаку.",
    dawnVoice: "От его клича враги теряют боевой дух.",
    templar: "Рыцарь с ясным разумом: чары, что путают мысли, его не берут.",
    paladin: "Бьёт без ответа: цель не успевает отплатить за его удар.",
    oathkeeper: "Держит строй: отвечает на удары дважды за раунд и прикрывает соседей от вражеской магии.",
    dawnKnight: "Удар с разбега: чем дальше скакал, тем сильнее бьёт.",
    faithShield: "Молния и пламя чужих чар ранят его вполсилы.",
    punishingKnight: "Карает дважды за одну атаку.",
    lightbearer: "Раз за бой возвращает в строй павших своей армии.",
    sunLion: "Огромный лев: одним ударом задевает всех врагов вокруг.",
    giantLion: "Его рык слышен всему полю: вражеская армия падает духом.",
    guardianLion: "Старые раны затягиваются прямо в бою.",
    fireManeLion: "Дважды за бой выдыхает пламя вдоль трёх клеток.",
    stoneManeLion: "Каменная грива порой гасит вражеские чары.",
    skyLion: "Поднялся на крыло: преграды и вражеские ряды ему не помеха.",
    bulwarkLion: "Враги цепенеют рядом с ним и могут пропустить ход.",
    hornetSwarm: "Туча шершней перелетает любую преграду.",
    poisonSwarm: "Жалит и отлетает раньше, чем враг ответит.",
    royalSwarm: "Быстрый рой; его укусы порой ослабляют врага.",
    bloodSwarm: "Жалит дважды за одну атаку.",
    denseSwarm: "Плотная туча: раны роя затягиваются каждый ход.",
    stormSwarm: "Порой обрушивается всей тучей и ранит вдвое сильнее.",
    eternalSwarm: "Разогнанный рой раз за бой собирается снова, хоть и не весь.",
    falconer: "Посылает сокола на врага и сам держится в стороне.",
    masterFalconer: "Его птица бьёт в полную силу и на дальнем конце поля.",
    forestFalconer: "Держит нож наготове: вплотную дерётся в полную силу.",
    eagler: "Успевает послать птицу дважды за один ход.",
    watchFalconer: "Врасплох его не застать: за раунд отвечает на два удара.",
    hawkMaster: "Ястребы бьют в незащищённое место: часть защиты цели не помогает.",
    birdLord: "Птицы несут добрые вести: армии чаще везёт.",
    boar: "Лесной зверь с крепкими клыками: пробивает часть чужой защиты.",
    tusker: "Клыки длиннее, и броня от них спасает ещё хуже.",
    bristleback: "Об его щетину ранится каждый, кто ударит вблизи.",
    ironBoar: "Разогнавшись, сносит всё на пути.",
    seasonedBoar: "Видел много охот: за раунд отвечает на два удара.",
    giantBoar: "Один взмах головы задевает троих перед ним.",
    indomitableBoar: "Его не напугать и не заставить повернуть.",
    brownBear: "Хозяин леса: силён, крепок и ничего не боится.",
    rogueBear: "Рвётся вперёд и за одну атаку бьёт дважды, но защищён хуже.",
    stoneBear: "Крепок и нетороплив: стоит на своём и отвечает на удары дважды за раунд.",
    caveBear: "Наваливается всем телом: ответить уже некому.",
    sleepingMountain: "Раны заживают на нём каждый ход.",
    ancientBear: "При виде него враги цепенеют и могут пропустить ход.",
    mossBear: "Старый мох на шкуре впитывает часть вражеских чар.",
    druid: "Мечет силу леса издали.",
    thornDruid: "Стреляет, и его попадания порой ослабляют врага.",
    archdruid: "Стреляет, а дважды за бой благословляет своих.",
    thunderDruid: "Его гром накрывает и соседние с целью клетки, не разбирая своих.",
    groveKeeper: "Знает четыре заклинания в помощь своим и сам выбирает, какое прочесть.",
    stormDruid: "Бьёт молнией дважды за один ход.",
    forestSpeaker: "Просит лес за павших: раз за бой возвращает их в строй.",
    werewolf: "Полузверь: рвёт врага, а его раны быстро заживают.",
    packLeader: "Кидается молча: враг не успевает ответить.",
    moonWerewolf: "Чужая кровь лечит его и возвращает в стаю павших.",
    greyHunter: "Долгий бег только придаёт силы его прыжку.",
    oldWerewolf: "Повидал немало колдунов: чары порой соскальзывают с него.",
    werewolfPrince: "Два удара когтей за одну атаку.",
    cursedLeader: "Смерть его не держит: раз за бой стая поднимается снова, хоть и не вся.",
    emeraldSerpent: "Гибкий змей: удар проходит насквозь, а выдох разъедает доспехи.",
    fangedSerpent: "Бросок так быстр, что враг не успевает ответить.",
    ancientSerpent: "Древняя чешуя порой гасит вражеские чары.",
    stormSerpent: "Его едкое дыхание достаёт на четыре клетки.",
    scalySerpent: "Каждый удар по острой чешуе ранит и того, кто бьёт.",
    progenitorSerpent: "Его ярости хватает на три выдоха за бой.",
    eternitySerpent: "Время над ним не властно: раны затягиваются каждый ход.",
  } as Record<string, string>,

  /** Creature abilities: our own names and one-line descriptions. */
  abilities: {
    flying: { name: "Полёт", description: "Перелетает на любую свободную клетку в пределах хода, не обходя преград." },
    shooter: { name: "Стрельба", description: "Бьёт издали, пока есть заряды и рядом нет врага." },
    noMeleePenalty: { name: "Твёрдая рука", description: "Стрелок не теряет в уроне, когда дерётся вплотную." },
    noRangePenalty: { name: "Зоркий глаз", description: "Даже по дальней цели выстрел бьёт в полную силу." },
    noObstaclePenalty: { name: "Навесной огонь", description: "Городские стены не ослабляют его выстрелы." },
    doubleShot: { name: "Двойной выстрел", description: "За одно действие стреляет по цели два раза." },
    doubleStrike: { name: "Двойной удар", description: "Бьёт цель дважды; второй раз — уже после её ответа." },
    strikeAndReturn: { name: "Налёт", description: "Подлетает к цели, бьёт и возвращается туда, откуда начал." },
    noRetaliation: { name: "Безответный удар", description: "Цель не успевает ответить на его атаку." },
    retaliations: { name: "Ответные удары", description: "Отвечает на удары чаще, чем один раз за раунд." },
    attackAllAdjacent: { name: "Круговой удар", description: "Одной атакой задевает всех врагов вокруг себя." },
    frontArcAttack: { name: "Удар веером", description: "Атака задевает и врагов, что стоят рядом с целью." },
    breath: { name: "Сквозной удар", description: "Удар вблизи достаёт и того, кто стоит сразу за целью, будь то враг или свой." },
    lineBreath: { name: "Дыхание по линии", description: "Вместо удара выдыхает с места вдоль линии клеток и задевает на ней всех, и врагов, и своих. Ответа нет; число выдохов за бой ограничено." },
    areaShot: { name: "Взрывной выстрел", description: "Снаряд поражает всех на клетке цели и вокруг неё." },
    fearless: { name: "Бесстрашие", description: "Ни боевой дух, ни страх на этот отряд не действуют." },
    undead: { name: "Нежить", description: "Не знает боевого духа, а живые соратники рядом с ней теряют его." },
    nonLiving: { name: "Неживое", description: "Яды, вампиризм и прочее, что действует на живых, его не берут." },
    mindImmunity: { name: "Ясный разум", description: "Заклинания, влияющие на разум, на него не действуют." },
    spellImmunity: { name: "Невосприимчивость к магии", description: "Заклинания нужной школы, уровня или списка его не касаются." },
    magicResistance: { name: "Сопротивление магии", description: "Может стряхнуть с себя направленное на него вражеское заклинание." },
    magicResistanceAura: { name: "Защитная аура", description: "Соседние союзники лучше держатся против вражеской магии." },
    moraleAura: { name: "Аура духа", description: "Пока отряд сражается, он меняет боевой дух целой армии." },
    luckAura: { name: "Аура удачи", description: "Пока отряд сражается, он меняет удачу целой армии." },
    minimumMorale: { name: "Несгибаемость", description: "Боевой дух отряда не опускается ниже заданного." },
    defenseReduction: { name: "Пробивной удар", description: "При его атаке часть защиты цели не учитывается." },
    regeneration: { name: "Регенерация", description: "В начале хода верхнее существо отряда залечивает раны." },
    lifeDrain: { name: "Вампиризм", description: "Урон по живым врагам возвращает отряду здоровье и павших." },
    deathBlow: { name: "Сокрушительный удар", description: "Иногда наносит вдвое больше базового урона." },
    deathStare: { name: "Смертельный взгляд", description: "Каждое существо отряда может сразить одного врага наповал." },
    spellOnHit: { name: "Чары при ударе", description: "После удара может наложить на цель заклинание." },
    spellcaster: { name: "Заклинатель", description: "Вместо атаки колдует — несколько раз за бой." },
    hatred: { name: "Ненависть", description: "Бьёт ненавистных врагов сильнее обычного." },
    chargeBonus: { name: "Разгон", description: "Чем длиннее разбег перед атакой, тем сильнее удар." },
    chargeImmunity: { name: "Стойкость к натиску", description: "Разбег атакующего не прибавляет урона по этому отряду." },
    wallBreaker: { name: "Стенобитчик", description: "При осаде может метить в городские стены." },
    fear: { name: "Страх", description: "Враг может оцепенеть от ужаса и пропустить свой ход." },
    spellDamageReduction: { name: "Магическая броня", description: "Урон от заклинаний по нему ослаблен." },
    elementVulnerability: { name: "Уязвимость", description: "Некоторые заклинания ранят его сильнее обычного." },
    spellReflection: { name: "Отражение чар", description: "Может обратить вражеское заклинание против врага." },
    spellCostModifier: { name: "Влияние на чары", description: "Пока идёт бой, меняет цену заклинаний героя." },
    manaDrain: { name: "Похищение магии", description: "Каждый раунд отнимает очки магии у вражеского героя." },
    manaChannel: { name: "Перехват магии", description: "Часть магии, что тратит враг, достаётся своему герою." },
    damageReflect: { name: "Ответный жар", description: "Часть урона в ближнем бою обжигает нападавшего." },
    rebirth: { name: "Возрождение", description: "Раз за бой погибший отряд встаёт вновь, пусть и не весь." },
    binding: { name: "Путы", description: "Задетый им враг не может сдвинуться с места." },
    reviveAlly: { name: "Поднять павших", description: "Возвращает здоровье своему отряду и поднимает его павших, даже если отряд пал целиком." },
    immuneTargetPenalty: { name: "Слабость против стойких", description: "Хуже бьёт тех, кого не берёт магия разума или вся магия." },
    resourcePerWeek: { name: "Добыча", description: "Каждую неделю приносит владельцу ресурс." },
    terrainPenaltyRemoval: { name: "Знаток местности", description: "Армия идёт по знакомой местности без лишних затрат хода." },
    spying: { name: "Разведка", description: "Особое умение на карте приключений." },
  } satisfies Record<AbilityId, { name: string; description: string }>,

  factions: {
    order: "Орден Зари",
    forest: "Лесной союз",
  } as Record<FactionId, string>,

  /** What each faction is: one or two sentences of our own (the names stay plain strings in ru.factions). */
  factionDescriptions: {
    order: "Люди рыцарского ордена, поклявшиеся нести свет зари в каждый уголок луговых земель. Их сила — в стойкой пехоте, метких стрелках и вере, не знающей страха.",
    forest: "Союз зверей, духов и друидов из болотных чащ. Они бьют из засады, берут числом и зовут на помощь древнюю силу леса.",
  } as Record<FactionId, string>,

  /** Town buildings by faction and building id: our own names and one-sentence descriptions. The upgrades of a dwelling have none of their own: they are the same place (buildingName, buildingLine). */
  buildings: {
    order: {
      ...withoutGuild5(commonBuildings),
      resourceSilo: { name: "Склад руды и дерева", description: "Каждый день пополняет казну рудой и древесиной." },
      dwelling1: { name: "Стрельбище", description: "Огороженный двор с мишенями: сюда приходят те, у кого верный глаз и крепкая рука." },
      dwelling2: { name: "Казарма", description: "Длинный дом с общим очагом, где пехота спит, ест и учится держать строй." },
      dwelling3: { name: "Псарня", description: "Тёплые будки и просторный двор, где растят псов, не знающих страха." },
      dwelling4: { name: "Стрелковая башня", description: "С её площадки видно всю округу, а стрелы и болты здесь не переводятся." },
      dwelling5: { name: "Знамённый зал", description: "Под этими сводами хранят знамёна ордена и дают клятву нести их до конца." },
      dwelling6: { name: "Храм", description: "Белые стены, где молятся перед походом и освящают мечи." },
      dwelling7: { name: "Солнечный двор", description: "Каменный двор, открытый первым лучам: здесь отдыхают священные львы ордена." },
      drillYard: { name: "Учебный плац", description: "Новобранцы маршируют здесь, и щитоносцев каждую неделю приходит больше." },
      knightsCourt: {
        name: "Рыцарский двор",
        description: "Двор для рыцарских поединков: в осаде защитники города держатся бодрее, а герой, однажды прошедший здесь выучку, навсегда бьёт сильнее.",
      },
    },
    forest: {
      ...commonBuildings,
      resourceSilo: { name: "Склад самоцветов", description: "Каждый день добавляет в казну самоцветы." },
      dwelling1: { name: "Улей", description: "Старое дерево гудит с весны до первого снега; без нужды к нему не подходят." },
      dwelling2: { name: "Птичья вышка", description: "С помоста над кронами птиц выпускают на рассвете и ждут назад к закату." },
      dwelling3: { name: "Лёжка", description: "Сырая низина под навесом из веток, где земля всегда изрыта копытами." },
      dwelling4: { name: "Берлога", description: "Глубокая нора под корнями, где переживают зиму самые крупные звери леса." },
      dwelling5: { name: "Каменный круг", description: "Древние камни с рунами: в их кругу слышен голос леса." },
      dwelling6: { name: "Лунное урочище", description: "Глухое место, куда в полнолуние лучше не ходить без приглашения." },
      dwelling7: { name: "Тихая заводь", description: "Неподвижная вода, под которой дремлет то, что старше самого леса." },
      sanctuaryOfGrowth: { name: "Святилище роста", description: "Тёплый свет святилища выманивает из улья новые рои каждую неделю." },
      springOfLuck: {
        name: "Родник удачи",
        description: "Чистый ключ среди мхов: защитникам города в осаде чаще везёт, а герой, испивший из него, удачлив до следующей битвы.",
      },
    },
  } as Record<FactionId, Record<string, { name: string; description: string }>>,

  /** Town messages and the reasons a building cannot be ordered. */
  town: {
    built: (town: string, building: string, line: string | null) => `${town}: построено «${building}»${line === null ? "" : ` (${line})`}`,
    grew: (town: string) => `${town}: в жилищах прибавилось существ`,
    recruited: (creature: string, count: number) => `${creature}: ${count} — в строю`,
    advanced: (from: string, to: string, count: number) => `${from} → ${to}: ${count}`,
    replenished: (creature: string, count: number, level: number) => `${creature}: пополнение ${count}. Отряд, ур.\u00a0${level}`,
    traded: (gave: number, give: string, got: number, take: string) => `Обмен на рынке: отдано ${gave} (${give}), получено ${got} (${take})`,
    heroHired: (hero: string, town: string) => `${hero} поступает на службу и ждёт приказов у ворот города ${town}`,
    tavernRefreshed: "В тавернах появились новые герои, готовые к найму",
    machineBought: (machine: string, hero: string) => `${hero}: в обозе теперь есть ${machine}`,
    heroesSwapped: (town: string) => `${town}: герои сменили места в гарнизоне и у ворот`,
    buildCheck: {
      ok: "Можно строить",
      built: "Уже построено",
      requirements: "Сначала нужны другие постройки",
      resources: "Не хватает ресурсов",
      builtToday: "Сегодня в этом городе уже строили",
      capitolTaken: "Капитолий у вас уже есть в другом городе",
      notInFaction: "В этом городе такую постройку не возвести",
    } satisfies Record<BuildCheck, string>,

    /** Why a town command was refused (the reason line of the dialog it came from). */
    rejection: {
      noPath: "Туда не пройти",
      noMp: "Не хватает очков хода",
      invalid: "Так сделать нельзя",
      battleState: "Сейчас идёт бой",
      illegal: "Это действие недопустимо",
      resources: "Не хватает ресурсов",
      rule: "Правила этого не позволяют",
      pendingChoice: "Сначала герою нужно сделать выбор",
      gameOver: "Партия окончена",
      tooEarly: "Срок ещё не вышел",
      placeTaken: "У ворот города уже стоит герой",
      heroLimit: "Больше героев вам не вести",
      ransomForbidden: "Держатель запретил выкуп",
      wounded: "Раненый герой на поручения не ходит",
      wrongPhase: "В этой фазе хода так сделать нельзя",
      noWay: "Туда нет дороги через ваши области",
      regionFull: "В области нет места для героя",
      notNeighbour: "Эта область не граничит с областью героя",
      alreadyAttacked: "Герой уже нападал в этом ходу",
      wrongTown: "Развить и пополнить отряд можно только в своём городе его фракции",
      level: "Отряд ещё не дорос до следующей ступени",
      building: "В городе не хватает улучшения жилища этих существ",
      gold: "Не хватает золота",
      authority: "Власти героя не хватает на такую армию",
      lastStage: "Высшая ступень",
      noExperience: "У отряда мало опыта для такого пополнения",
      noCreatures: "Столько новобранцев взять неоткуда",
      garrisonRest: "Пока гарнизоном командует герой, отряды отсюда можно только забрать",
    } satisfies Record<Rejection, string>,

    /** The town screen: header, quick buttons, panorama. */
    screen: {
      label: (name: string) => `Город ${name}`,
      faction: (name: string) => `Фракция: ${name}`,
      incomeLine: (parts: string) => `Доход: ${parts}`,
      incomePart: (amount: number, resource: string) => `${resource} +${amount}`,
      noIncome: "Доход: нет",
      exit: "Выйти",
      back: "Назад",
      grid: "Строительство",
      recruit: "Найм",
      market: "Рынок",
      tavern: "Таверна",
      guild: "Гильдия магов",
      blacksmith: "Кузница",
      army: "Армия",
      notBuilt: "не построено",
      panorama: "Вид города",
      panoramaHint: "Коснитесь здания, чтобы открыть его; удерживайте, чтобы прочитать о нём",
      dayBuilt: "Сегодня здесь уже строили",
    },

    /** Garrison and visiting rows. */
    rows: {
      garrison: "Гарнизон",
      visiting: "Гостящий герой",
      banner: "Знамя города",
      noHero: "Героя нет",
      emptySlot: "Свободное место",
      swap: "Поменять героев",
      swapBlocked: "В городе нет героев",
      selected: (creature: string, count: number) => `Выбрано: ${creature}, ${count}. Коснитесь места назначения; ещё раз коснитесь отряда, чтобы открыть его карточку.`,
      pickHint: "Коснитесь отряда, затем места, куда его переставить",
      /** What a hero who leads the garrison could not take. */
      rest: "Остаются в гарнизоне",
      restHint: "Герою в гарнизоне не хватило мест или Власти. Оставшихся можно забрать, когда освободится место",
      heroOpen: (name: string) => `Открыть героя: ${name}`,
      stackLabel: (creature: string, count: number) => `${creature}: ${count}`,
    },

    /** The construction grid and its cards. */
    grid: {
      title: "Строительство",
      hint: "Коснитесь постройки, чтобы увидеть, что она даёт и во что обойдётся",
      states: {
        built: "построено",
        available: "можно построить",
        resources: "не хватает ресурсов",
        requirements: "не выполнены требования",
        today: "сегодня уже строили",
        phase: "не в этой фазе",
      },
      cost: "Цена",
      free: "бесплатно",
      requires: "Требуется",
      requiresNone: "ничего",
      reqMet: "есть",
      reqMissing: "нет",
      effects: "Что даёт",
      build: "Построить",
      close: "Закрыть",
      have: (have: number) => `есть ${have}`,
      fortLevel: (level: number) => `Укрепление города: уровень ${level}`,
      noEffects: "Особых свойств нет",
    },

    /** The building screen: the creature levels and the other buildings of a town. */
    hall: {
      creatures: "Существа",
      town: "Город",
      groups: { hall: "Управа", defence: "Защита", magic: "Магия", trade: "Торговля и ремесло", special: "Особые постройки" },
      /** The four steps of a creature level: the dwelling and its upgrades. */
      stages: ["Жилище", "I", "II", "III"],
      tierLine: (tier: number) => `Существа ${tier} уровня`,
      forLevel: (level: number) => `для отрядов ${level} уровня`,
      waiting: (stacks: number) => `отряды ждут: ${stacks}`,
      growth: "Прирост",
      ready: (count: number) => `Можно построить: ${count}`,
    },

    /** Lines that say what a building does, from its effect rows. */
    effect: {
      income: (gold: number) => `Налог: ${gold} золота в день`,
      growthPercent: (percent: number) => `Прирост жилищ: ещё ${percent}% от основного`,
      growthFlat: (tier: number, amount: number) => `Существа ${tier} уровня: +${amount} к приросту в неделю`,
      resourcePerDay: (resource: string, amount: number) => `${resource}: +${amount} в день`,
      marketplace: "Обмен ресурсов",
      tavern: "Найм героев",
      guildLevel: (level: number) => `Заклинания ${level}-го уровня`,
      blacksmith: "Продажа боевых машин",
      dwelling: (tier: number) => `Найм существ ${tier} уровня`,
      /** An upgrade of a dwelling: the level its stage is entered at and the one it lets a stack grow to; a stage that grows no further keeps the experience for new recruits. */
      advancement: (level: number, limit: number) =>
        limit > level ? `Отряды этой линии могут развиться на ${level} уровне и расти до ${limit}` : `Отряды этой линии могут развиться на ${level} уровне и копить опыт для пополнения`,
      defenderBonus: "Бонус защитникам при осаде",
      visitBonus: "Бонус герою, зашедшему в город",
      walls: (level: number) => `Стены: уровень ${level}`,
      heroBonus: "Бонус всем героям владельца",
    },

    /** A dwelling and its upgrades: one name for all of them, and the same line under it everywhere. */
    dwelling: {
      base: "жилище",
      upgrade: (sign: string) => `улучшение ${sign}`,
      name: (name: string, upgrade: string) => `${name} · ${upgrade}`,
      line: (tier: number, what: string) => `Существа ${tier} уровня · ${what}`,
      /** The name with its line where there is no place under it. */
      inline: (name: string, line: string) => `${name} (${line})`,
      /** How many own stacks are ready for the stage an upgrade opens. */
      waiting: (count: number) =>
        count === 0 ? "Готовых к этому ваших отрядов пока нет" : `${counted(count, "Уже ждёт", "Уже ждут", "Уже ждут")} ${count} ${counted(count, "ваш отряд", "ваших отряда", "ваших отрядов")}`,
    },

    /** The recruit dialog. */
    recruit: {
      title: "Найм",
      listTitle: "Жилища города",
      available: (count: number) => `Доступно: ${count}`,
      count: "Сколько нанять",
      costOne: "Цена за одного",
      total: "Итого",
      to: "Куда",
      toGarrison: "В гарнизон",
      toVisiting: "Герою",
      noVisiting: "В городе нет гостящего героя",
      noStock: "Сейчас некого нанимать",
      hire: "Нанять",
      max: "Макс",
      minus: "Меньше",
      plus: "Больше",
      slider: "Сколько существ нанять",
      noDwellings: "В городе нет жилищ",
      growth: (n: number) => `Прирост в неделю: ${n}`,
      noRoom: "В армии нет места для нового отряда",
      pick: "Открыть жилище",
      /** The dialog of a dwelling on the map. */
      dwellingTitle: (creature: string) => `Жилище: ${creature}`,
      weekly: "Нанять можно раз в неделю",
      notYours: "Жилище принадлежит не вам",
      heroGone: "Герой не стоит у жилища",
      toHero: "Герой, стоящий у жилища, получит всех нанятых",
    },

    /** The marketplace dialog. */
    market: {
      title: "Рынок",
      give: "Отдать",
      take: "Получить",
      owned: (n: number) => `есть ${n}`,
      markets: (n: number) => `Рынков в державе: ${n}`,
      rate: (give: number, take: number) => `Курс: ${give} : ${take}`,
      pickRate: "Выберите ресурс слева и справа",
      lots: "Сколько обменов",
      result: (gave: number, giveName: string, got: number, takeName: string) => `Отдаёте ${gave} (${giveName}) и получаете ${got} (${takeName})`,
      trade: "Обменять",
      same: "Выберите разные ресурсы",
      noMarket: "В городе нет рынка",
      nothing: "Нечего менять: не хватает ресурса",
      max: "Макс",
      minus: "Меньше",
      plus: "Больше",
      slider: "Сколько обменов совершить",
    },

    /** The tavern dialog. */
    tavern: {
      title: "Таверна",
      hire: (cost: number) => `Нанять за ${cost}`,
      hireFree: "Нанять · Бесплатно",
      empty: "Здесь никого нет",
      level: (n: number) => `Уровень ${n}`,
      levelLabel: "Уровень",
      skills: "Навыки",
      noSkills: "нет",
      blockedPlace: "У ворот уже стоит другой герой",
      blockedHeroes: "У вас уже восемь героев",
      blockedGold: "Не хватает золота",
      blockedEmpty: "Место в таверне пусто",
      blockedNoTavern: "В городе нет таверны",
      info: "Сведения о герое",
    },

    /** The mage guild dialog. */
    guild: {
      title: "Гильдия магов",
      shelf: (level: number) => `Полка ${level}-го уровня`,
      shelfEmpty: "Заклинаний здесь пока нет",
      notBuilt: (level: number) => `Уровень ${level}: не построен`,
      none: "В городе нет гильдии магов",
      learned: "Изучено",
      notLearned: "Не изучено",
      school: (schools: string) => `Школа: ${schools}`,
      level: (level: number) => `Круг ${level}`,
      cost: (cost: number) => `Цена: ${cost} маны`,
      visitor: (hero: string) => `В гостях: ${hero}`,
      noVisitor: "Героя в гостях нет: отмечать изученное не для кого",
      buyBook: (price: number) => `Купить книгу (${price} золота)`,
      noBook: (hero: string) => `У героя ${hero} нет книги заклинаний: без неё заклинания не выучить`,
      infoHint: "Касание или удержание — описание заклинания",
    },

    /** The blacksmith dialog. */
    smith: {
      title: "Кузница",
      price: (gold: number) => `Цена: ${gold} золота`,
      buy: "Купить",
      control: (skill: string) => `Управляется навыком «${skill}»`,
      noControl: "Навык не нужен",
      forHero: (name: string) => `Для героя: ${name}`,
      noHero: "В городе нет героя, которому её можно отдать",
      has: "У героя уже есть такая машина",
      gold: "Не хватает золота",
      none: "Кузница ничего не продаёт",
      noSmith: "В городе нет кузницы",
    },

    /** The card of a stack in a town: its advancement. */
    advance: {
      title: "Развитие",
      open: "Развитие",
      parts: "Что сделать с отрядом",
      now: "Сейчас",
      choice: "В кого развить отряд",
      abilities: "Умения",
      cost: "Цена",
      weight: (now: number, after: number) => `Вес отряда ${now} → ${after}`,
      go: "Развить",
      goPart: (count: number, all: number) => `Развить ${count} из ${all}`,
      partOnly: (count: number, all: number) => `Власти героя хватит на ${count} из ${all}: эта часть станет отдельным отрядом`,
      partNoRoom: (count: number, all: number) => `Власти героя хватит на ${count} из ${all}, но нет свободного места для части отряда`,
      /** The gold the player has, beside the prices of the two cards. */
      gold: (gold: number) => `В казне золота: ${gold}`,
      noTrait: "Новой черты нет",
      noAbilities: "Умений нет",
      further: "Что ждёт дальше",
      step: (sign: string, name: string) => `${sign}. ${name}`,
      split: "Разделить",
      close: "Закрыть",
      confirmTitle: "Развить отряд?",
      confirmText: (from: string, to: string, count: number) => `${from} → ${to}: ${count}. Вернуть прежних существ будет нельзя.`,
      yes: "Да",
      no: "Нет",
      notHere: "Развитие и пополнение возможны, когда герой стоит в своём городе",
    },

    /** The card of an advanced stack: its replenishment by base creatures of its line. */
    replenish: {
      title: "Пополнение",
      from: "Откуда новобранцы",
      stock: (count: number) => `Жилище: ${count}`,
      stack: (where: string, count: number) => `${where}: ${count}`,
      count: "Сколько принять",
      most: (count: number) => `Отряд может принять: ${count}`,
      level: (creature: string, count: number, now: number, after: number) => `${creature}: станет ${count}. Отряд, ур.\u00a0${now} → ${after}`,
      levelNow: (level: number) => `Отряд, ур.\u00a0${level}`,
      noReserve: "У отряда нет запаса опыта: пополнить его можно после следующих побед",
      cost: "Цена",
      go: (count: number) => (count > 0 ? `Пополнить: ${count}` : "Пополнить"),
    },

    /** The town row of the kingdom overview and the town list. */
    kingdom: {
      buildings: "Постройки",
      open: (name: string) => `Открыть город ${name}`,
      none: "Построек нет",
      openAgain: "Коснитесь ещё раз, чтобы открыть город",
    },

    /** The war machines the hero screen shows. */
    machines: {
      title: "Боевые машины",
      empty: "нет",
    },
  },

  heroClasses: {
    marshal: "Маршал",
    chaplain: "Капеллан",
    hunter: "Охотник",
    seer: "Ведун",
  } as Record<HeroClassId, string>,

  heroes: {
    bio: {
      orderMarshalVane:
        "Выросла в пограничной крепости ордена и с юности водила дозоры вдоль трактов. Храмовники идут за ней в самую гущу боя, потому что она всегда идёт первой.",
      orderChaplainCrane:
        "Бывший лекарь при монастырской больнице. Верит, что вовремя перевязанная рана выигрывает больше сражений, чем острый клинок.",
      orderMarshalBrand:
        "Сын кузнеца, сам выковавший свой первый щит. Щитоносцы под его началом стоят стеной, о которую разбивается любой натиск.",
      orderMarshalHolt:
        "Лучший стрелок своего выпуска, она до сих пор каждое утро проверяет тетивы у всей роты. Её арбалетчики редко тратят болт впустую.",
      orderMarshalCole:
        "Старый полководец, который раскладывает будущий бой на столе из хлебных крошек. Он ни разу не вышел в поле, не решив заранее, где встанет каждый отряд.",
      orderChaplainLark:
        "Послушница, раньше всех в обители научившаяся сгущать свет в разящие стрелы. Наставники зовут её нетерпеливой, враги — меткой.",
      orderChaplainReed:
        "Бывший алхимик, ушедший в орден после пожара в собственной мастерской. С тех пор он не боится огня, а обращает его против врагов.",
      orderChaplainHale:
        "Казначей ордена, умеющая найти золото там, где другие видят одни долги. Говорят, при ней даже бедные приходы платят десятину в срок.",
      forestHunterCrane:
        "Вырос среди лесных загонщиков и знает повадки каждого вепря на болотах. Его кабаны бросаются в атаку так, будто сами выбрали врага.",
      forestSeerVane:
        "Отшельник с берегов тихих озёр. Говорят, он читает погоду по кругам на воде и всегда знает, где в горах выходят наружу кристаллы.",
      forestHunterThorn:
        "Дочь сокольничего, она понимает птиц лучше, чем людей. Её соколы замечают врага задолго до того, как он покажется из-за деревьев.",
      forestHunterFen:
        "Ходят слухи, что в полнолуние он сам уходит со стаей. Оборотни слушаются его без единого слова.",
      forestHunterBriar:
        "Проводница, знающая короткие пути через самые гиблые топи. Там, где другие вязнут по колено, её отряд проходит посуху.",
      forestSeerMoss:
        "Старый ведун из северных болот, где вода не оттаивает даже летом. Холод он носит с собой и щедро делится им с врагами.",
      forestSeerRowan:
        "Она родилась в грозовую ночь и с детства не боялась молний. Теперь молнии сами приходят на её зов.",
      forestSeerWren:
        "Тихий травник, который больше слушает, чем говорит. Чем дольше он молчит, тем больше силы копит для своих чар.",
    } as Record<HeroDefId, string>,
  },

  primary: {
    attack: "Атака",
    defense: "Защита",
    power: "Сила магии",
    knowledge: "Знания",
  } satisfies Record<keyof PrimarySkills, string>,

  /** Artifacts: a name and what the artifact does. */
  artifacts: {
    spellbook: {
      name: "Книга заклинаний",
      description: "Без неё герой не может творить заклинания. Её нельзя передать другому герою или убрать в рюкзак.",
    },
    oakCudgel: { name: "Дубовая палица", description: "Тяжёлая дубина из морёного дуба, окованная железом. Атака +2." },
    wickerShield: { name: "Плетёный щит", description: "Лёгкий щит из ивовых прутьев, обтянутый кожей. Защита +2." },
    scholarCap: { name: "Шапочка книжника", description: "Мягкая шапочка, в которой удобно засиживаться над книгами. Знания +1." },
    embroideredVest: { name: "Расшитая безрукавка", description: "Безрукавка с вышитыми знаками, помогающими сосредоточиться. Сила магии +1." },
    campPennant: { name: "Походный вымпел", description: "Маленький флажок с гербом отряда над шатром командира. Мораль армии +1." },
    luckyHorseshoe: { name: "Счастливая подкова", description: "Стёртая подкова, найденная на перекрёстке трёх дорог. Удача армии +1." },
    amberBead: { name: "Янтарная бусина", description: "В бусине застыла крошечная искра силы. Герой восстанавливает на 1 очко маны в день больше." },
    sandglassPendant: { name: "Кулон с песочными часами", description: "Песок в этих часах пересыпается медленнее обычного. Заклинания героя длятся на 1 раунд дольше." },
    watchmanLantern: { name: "Фонарь дозорного", description: "Фонарь, чей свет пробивает туман и сумерки. Обзор героя на карте шире на 1 клетку." },
    marchingBoots: { name: "Походные сапоги", description: "Крепкие сапоги для долгих переходов. Атака +1 и защита +1." },
    apprenticeRing: { name: "Кольцо подмастерья", description: "Простое кольцо, помогающее запомнить чужие чары. С навыком «Зоркость» шанс выучить увиденное в бою заклинание +5%." },
    fletcherMantle: { name: "Накидка оперщика", description: "Накидка с карманами для перьев и наконечников. С навыком «Меткость» урон стрелков армии +5%." },
    steelMace: { name: "Стальная булава", description: "Булава с гранёным навершием. Атака +4." },
    kiteShield: { name: "Каплевидный щит", description: "Длинный щит, закрывающий всадника от плеча до колена. Защита +4." },
    sageHood: { name: "Капюшон мудреца", description: "Капюшон, в складках которого будто шепчут старые книги. Знания +3." },
    starRobe: { name: "Звёздное одеяние", description: "Тёмная ткань, усыпанная серебряными звёздами. Сила магии +3." },
    courierBoots: { name: "Сапоги гонца", description: "Лёгкие сапоги вестовых, не знающих усталости. Очки хода на суше +300." },
    minerRing: { name: "Кольцо рудокопа", description: "Перстень с камнем из глубокой шахты. Приносит 1 руду в день." },
    dawnAmulet: { name: "Амулет рассвета", description: "Медальон, светлеющий с первыми лучами солнца. Атака, защита, сила магии и знания +1." },
    mossCloak: { name: "Моховой плащ", description: "Плащ, сотканный из мха и болотных трав. Сила магии +2 и знания +2." },
    windRing: { name: "Кольцо ветра", description: "Кольцо, внутри которого никогда не стихает сквозняк. Скорость существ армии +1. " + SPEED_NOTE },
    heartstone: { name: "Камень-сердце", description: "Тёплый камень, который бьётся, как живое сердце. Здоровье каждого существа армии +1." },
    owlFeather: { name: "Совиное перо", description: "Перо ночной птицы, от которой ничто не укроется. С навыком «Зоркость» шанс выучить увиденное в бою заклинание +15%." },
    scaleCoat: { name: "Чешуйчатая куртка", description: "Куртка из нашитых внахлёст стальных пластин. Атака +2 и защита +2." },
    sunBlade: { name: "Солнечный клинок", description: "Меч, чей клинок горит, как полуденное солнце. Атака +6." },
    towerShield: { name: "Башенный щит", description: "Огромный щит, за которым можно укрыться целиком. Защита +6." },
    oracleCirclet: { name: "Обруч прорицателя", description: "Тонкий серебряный обруч, проясняющий мысли. Знания +5." },
    stormVestment: { name: "Мантия грозы", description: "Мантия потрескивает искрами, словно перед бурей. Сила магии +5." },
    frostCharm: { name: "Морозный оберег", description: "Кристалл льда, который не тает в руке. Урон заклинаний школы воды +50%." },
    wardingTorc: { name: "Охранная гривна", description: "Шейная гривна с охранными письменами. Существа армии с шансом 10% выдерживают вражеское заклинание без вреда." },
    truceCape: { name: "Плащ перемирия", description: "Белый плащ, при виде которого враги охотнее соглашаются на мир. Сдача обходится на 10% дешевле." },
    tollCasket: { name: "Сундучок пошлин", description: "Сундучок, который сам собой наполняется монетой. Приносит 500 золота в день." },
    stagGreaves: { name: "Оленьи поножи", description: "Поножи, выкованные по мерке оленьих ног. Скорость существ армии +2. " + SPEED_NOTE },
    ravagerAxe: { name: "Секира опустошителя", description: "Огромная секира, ради которой воин забывает о защите. Атака +12, защита −3." },
    dawnPlate: { name: "Латы рассвета", description: "Сияющие латы первых рыцарей ордена. Атака, защита, сила магии и знания +4." },
    kingsCoffer: { name: "Царский ларец", description: "Ларец, дна которого никто никогда не видел. Приносит 1000 золота в день." },
    stargazerRegalia: { name: "Облачение звездочёта", description: "Звёздное одеяние, капюшон мудреца и моховой плащ, надетые вместе, становятся одним облачением. Сверх своих частей: сила магии +3 и знания +3." },
  } as Record<string, { name: string; description: string }>,

  /** War machines: a name and what the machine does for its army. */
  warMachines: {
    ballista: { name: "Баллиста", description: "Тяжёлый станковый самострел. Бьёт по вражеским отрядам издалека каждый раунд боя." },
    ammoCart: { name: "Повозка с боеприпасами", description: "Возит запас стрел и болтов: пока она цела, стрелки армии не остаются без выстрелов." },
    firstAidTent: { name: "Палатка лекаря", description: "Лекари перевязывают раненых и возвращают силы одному из отрядов в каждом раунде." },
    catapult: { name: "Катапульта", description: "Мечет камни в стены и башни при штурме города. Есть у каждого героя, купить её нельзя." },
  } satisfies Record<WarMachineId, { name: string; description: string }>,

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
      `Мастер отряда «${creature}»: скорость +1, а атака и защита этих существ и всех их улучшенных форм растут по мере роста уровня героя. ${SPEED_NOTE}`,
    resource: (resource: string, perDay: number) => `Приносит ${perDay} ед. ресурса «${resource}» в день.`,
    skill: (skill: string) => `Мастер навыка «${skill}»: его действие усиливается на 5% за каждый уровень героя.`,
    spell: (spell: string) => `Знаток заклинания «${spell}»: оно действует сильнее с ростом уровня героя.`,
    speed: (value: number) => `Скорость всех существ в армии героя +${value}. ${SPEED_NOTE}`,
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
    /** Army make-up lines of the morale breakdown. */
    moraleSources: {
      factionMix: "Фракции в армии",
      undeadInArmy: "Нежить в армии",
    } satisfies Record<ArmyMoraleSource["kind"], string>,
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
      spellBook: "Книга заклинаний",
      noSpellBook: "Книги заклинаний нет: её продают в городе с гильдией магов",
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
        ability: "Способность существа",
        captivity: "Милость к пленнику",
        errand: "Рана",
        rank: "Звание",
        bond: "Связи",
        banner: "Знамя",
        breath: "Дыхание врага",
      } satisfies Record<Exclude<BonusSource["kind"], "level">, string>,
      /** The same for what a stack has from its level. */
      levelSource: (level: string) => `Отряд, ур.\u00a0${level}`,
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
        moraleMinimum: "Боевой дух не ниже",
        resourcePerWeek: "Ресурс в неделю",
        terrainPenaltyRemoval: "Местность без штрафа",
        meleeAttack: "Атака в ближнем бою",
        rangedAttack: "Атака стрельбой",
        spellSchoolProtectionPercent: "Защита от школы магии, %",
        strikeDamageReductionPercent: "Защита от ударов, %",
        retaliationsPerRound: "Ответные удары за раунд",
        spellReflectChance: "Отражение чар, %",
        meleeDamageReflectPercent: "Ответный огонь, %",
        damageRoll: "Разброс урона",
        defenseToAttackPercent: "Защита в атаку, %",
        attackAgainstClass: "Атака против сильных",
        spellLevelImmunity: "Защита от кругов чар",
        control: "Власть чар над отрядом",
        disguised: "Ложный облик армии",
        flight: "Полёт над картой, цена шага %",
        waterWalking: "Шаг по воде, цена шага %",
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

  /** The titles a hero picks at two of its levels: the names and what each kind of bonus says, by its number. */
  ranks: {
    names: {
      wallCommander: "Командир стены",
      breachCommander: "Командир прорыва",
      warlord: "Полководец",
      quartermaster: "Квартирмейстер",
      protector: "Заступник",
      bookman: "Книжник",
      abbot: "Настоятель",
      luminary: "Светоч",
      pathguide: "Проводник",
      archerSergeant: "Стрелковый старшина",
      houndmaster: "Ловчий",
      thicketMaster: "Хозяин чащи",
      herbalist: "Травник",
      stormcaller: "Заклинатель бурь",
      diviner: "Прорицатель",
      circleKeeper: "Хранитель круга",
    } as Record<RankTitleId, string>,
    bonuses: {
      attack: (n) => `Атака героя +${n}`,
      morale: (n) => `Боевой дух армии +${n}`,
      luck: (n) => `Удача армии +${n}`,
      speed: (n) => `Скорость своих существ +${n} (очередь хода; длина — «Ход»)`,
      damageReductionPercent: (n) => `Урон по армии −${n}%`,
      meleeDamagePercent: (n) => `Урон армии в ближнем бою +${n}%`,
      rangedDamagePercent: (n) => `Урон выстрелов армии +${n}%`,
      magicResistance: (n) => `Сопротивление магии +${n}%`,
      manaMaxPercent: (n) => `Запас магии +${n}%`,
      manaRegen: (n) => `Магия с новым днём +${n}`,
      spellPower: (n) => `Сила магии +${n}`,
      spellDamagePercent: (n) => `Урон заклинаний +${n}%`,
      spellDuration: (n) => `Чары в бою длятся дольше: раунды +${n}`,
      movementLandPercent: (n) => `Движение по суше +${n}%`,
      scoutingRadius: (n) => `Обзор +${n}`,
      goldPerDay: (n) => `Золото в день +${n}`,
    } as Partial<Record<BonusType, (n: number) => string>>,
    /** The second step of the level-up window. */
    prompt: "Какое звание принять?",
    hint: "Звание остаётся с героем навсегда.",
    /** The label of the titles on the hero screen and on a hero's card. */
    label: "Звания",
  },

  /** The letters a word is divided into syllables by: the vowels, and those no syllable begins with. */
  syllables: { vowels: "аеёиоуыэюя", neverFirst: "йьъ" },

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
        "Откуп на 20% дешевле; бродячие отряды уступчивее.",
        "Откуп на 40% дешевле; бродячие отряды ещё уступчивее.",
        "Откуп на 60% дешевле; бродячие отряды уступчивее всех.",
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
        "Изучение заклинаний: открыт 3-й круг.",
        "Изучение заклинаний: открыт 4-й круг.",
        "Изучение заклинаний: открыты все пять кругов.",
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
        "Катапульта: цель выбирает герой, попаданий больше.",
        "Катапульта: два броска за ход, попаданий ещё больше.",
        "Катапульта: два броска за ход, удары в полную силу.",
      ],
    },
    eagleEye: {
      name: "Зоркость",
      levels: [
        "Подсмотреть заклинание в бою: 40%, круги 1–2.",
        "Подсмотреть заклинание в бою: 50%, круги 1–3.",
        "Подсмотреть заклинание в бою: 60%, круги 1–4.",
      ],
    },
    necromancy: {
      name: "Некромантия",
      levels: [
        "После победы из сотни павших врагов 10 встают в строй.",
        "После победы из сотни павших врагов 20 встают в строй.",
        "После победы из сотни павших врагов 30 встают в строй.",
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
        "Встреча героев: обмен заклинаниями до 2-го круга.",
        "Встреча героев: обмен заклинаниями до 3-го круга.",
        "Встреча героев: обмен заклинаниями до 4-го круга.",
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
        "Баллиста: цель выбирает герой, вдвое сильнее в 50% случаев.",
        "Баллиста: два выстрела за ход, вдвое сильнее в 75% случаев.",
        "Баллиста: два выстрела за ход, всегда вдвое сильнее.",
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

  /** Schools of magic (docs/mechanics/spell-book.md#what-we-adopt). */
  schools: {
    air: "Воздух",
    earth: "Земля",
    fire: "Огонь",
    water: "Вода",
  } satisfies Record<School, string>,

  /** Spell names (from the spell briefs) and our own descriptions. */
  spells: {
    magicArrow: { name: "Магическая стрела", description: "Сгусток чистой силы бьёт по одному вражескому отряду. Подходит любая из четырёх школ — берётся лучшая." },
    haste: { name: "Ускорение", description: "Скорость отряда растёт. Мастер воздуха ускоряет сразу всю свою армию. " + SPEED_NOTE },
    disruptingRay: { name: "Луч уязвимости", description: "Луч разъедает броню врага до конца боя; повторные лучи складываются." },
    fortune: { name: "Удача", description: "Отряду чаще везёт в бою: растёт удача. Мастер воздуха одаряет всю армию." },
    lightningBolt: { name: "Молния", description: "Разряд с неба поражает один вражеский отряд." },
    precision: { name: "Меткость", description: "Стрелки целятся точнее, и их выстрелы бьют сильнее." },
    protectionFromAir: { name: "Защита от воздуха", description: "Отряд получает меньше урона от чар воздушной школы." },
    airShield: { name: "Воздушный щит", description: "Вихрь вокруг отряда сбивает летящие в него снаряды." },
    destroyUndead: { name: "Изгнание нежити", description: "Свет ранит всех мёртвых, что ходят по полю боя, — и своих, и чужих." },
    hypnotize: { name: "Гипноз", description: "Небольшой вражеский отряд на время сражается на вашей стороне." },
    chainLightning: { name: "Цепная молния", description: "Разряд перескакивает от цели к ближайшим отрядам, слабея с каждым прыжком. Может задеть и своих." },
    counterstrike: { name: "Ответный удар", description: "Отряд успевает ответить на большее число атак за раунд." },
    magicMirror: { name: "Зеркало чар", description: "Есть шанс, что вражеское заклинание отразится в случайный отряд противника." },
    summonAirSpirit: { name: "Призыв духа воздуха", description: "Вызывает на поле отряд духов воздуха, который сражается до конца боя." },
    bloodlust: { name: "Жажда крови", description: "Отряд яростнее бьётся врукопашную." },
    curse: { name: "Проклятие", description: "Удары вражеского отряда всегда наносят наименьший урон. На нежить не действует." },
    protectionFromFire: { name: "Защита от огня", description: "Отряд получает меньше урона от чар огненной школы." },
    blind: { name: "Ослепление", description: "Враг замирает и пропускает ходы, пока его не ударят; ответ ослеплённого слабее обычного." },
    fireWall: { name: "Стена огня", description: "Поднимает пламя на нескольких клетках; кто туда войдёт, обожжётся." },
    fireball: { name: "Огненный шар", description: "Взрыв накрывает выбранную клетку и соседние — достаётся всем, кто там стоит." },
    landMine: { name: "Огненные мины", description: "Прячет на поле мины, которых не видит противник; первый наступивший враг получает урон." },
    misfortune: { name: "Невезение", description: "Вражеский отряд чаще ошибается: его удача падает." },
    armageddon: { name: "Огненная буря", description: "Огонь обрушивается на всё поле и ранит каждый отряд, свой и чужой." },
    berserk: { name: "Безумие", description: "Отряды в зоне теряют рассудок и бросаются на ближайшего, кем бы он ни был." },
    fireShield: { name: "Огненный щит", description: "Тот, кто бьёт отряд вблизи, сам получает часть урона огнём." },
    frenzy: { name: "Неистовство", description: "Отряд забывает о защите и вкладывает её в силу удара до конца раунда." },
    fireBlast: { name: "Пекло", description: "Огненный вал накрывает широкую зону вокруг выбранной клетки." },
    slayer: { name: "Истребитель чудовищ", description: "Отряд бьёт крупных и сильных противников заметно больнее." },
    sacrifice: { name: "Жертвоприношение", description: "Жертвует своим живым отрядом, чтобы поднять павших в другом своём отряде." },
    summonFireSpirit: { name: "Призыв духа огня", description: "Вызывает на поле отряд духов огня, который сражается до конца боя." },
    slow: { name: "Замедление", description: "Скорость вражеского отряда падает. Мастер земли замедляет всех врагов. " + SPEED_NOTE },
    stoneSkin: { name: "Каменный покров", description: "Кожа отряда твердеет, и защита растёт." },
    shield: { name: "Щит", description: "Отряд получает меньше урона от ударов в ближнем бою." },
    quicksand: { name: "Топь", description: "Прячет на поле вязкие ямы; угодивший туда отряд застревает до конца хода." },
    deathRipple: { name: "Губительная волна", description: "Волна смерти ранит каждый отряд на поле, кроме нежити." },
    animateDead: { name: "Оживление нежити", description: "Поднимает павших в своём отряде нежити — навсегда." },
    antiMagic: { name: "Заслон от чар", description: "Снимает вредные чары с отряда и защищает его от заклинаний низших кругов." },
    earthquake: { name: "Землетрясение", description: "Толчки рушат участки стен осаждённого города." },
    forceField: { name: "Силовая стена", description: "Ставит на поле непроходимую преграду на два раунда." },
    protectionFromEarth: { name: "Защита от земли", description: "Отряд получает меньше урона от чар земляной школы." },
    meteorShower: { name: "Каменный дождь", description: "Глыбы падают на выбранную клетку и соседние, раня всех вокруг." },
    resurrection: { name: "Воскрешение", description: "Возвращает к жизни павших в своём живом отряде; у знатока — навсегда." },
    sorrow: { name: "Уныние", description: "Вражеский отряд падает духом: его боевой дух снижается." },
    implosion: { name: "Схлопывание", description: "Сила сжимается внутри одного вражеского отряда и наносит огромный урон." },
    summonEarthSpirit: { name: "Призыв духа земли", description: "Вызывает на поле отряд духов земли, который сражается до конца боя." },
    bless: { name: "Благословение", description: "Удары отряда всегда наносят наибольший урон. На нежить не действует." },
    cure: { name: "Исцеление", description: "Снимает с отряда вредные чары и залечивает раны." },
    dispel: { name: "Развеивание", description: "Снимает с отряда все чары. Мастер воды заодно убирает с поля наколдованные преграды." },
    protectionFromWater: { name: "Защита от воды", description: "Отряд получает меньше урона от чар водной школы." },
    iceBolt: { name: "Ледяной осколок", description: "Острый лёд пронзает один вражеский отряд." },
    removeObstacle: { name: "Расчистка", description: "Убирает с поля преграду; знатоку поддаются и наколдованные." },
    weakness: { name: "Слабость", description: "Вражеский отряд слабеет, и его атака падает." },
    forgetfulness: { name: "Забвение", description: "Вражеские стрелки забывают, как стрелять, и бьют вполсилы." },
    frostRing: { name: "Морозный круг", description: "Кольцо холода ранит всех вокруг выбранной клетки, но не саму клетку." },
    mirth: { name: "Воодушевление", description: "Отряд воспрял духом: его боевой дух растёт." },
    teleport: { name: "Перенос", description: "Мгновенно переносит свой отряд на свободную клетку поля." },
    clone: { name: "Двойник", description: "Создаёт призрачную копию своего отряда; копия исчезает от первого удара." },
    prayer: { name: "Молитва", description: "У отряда разом растут атака, защита и скорость. " + SPEED_NOTE },
    summonWaterSpirit: { name: "Призыв духа воды", description: "Вызывает на поле отряд духов воды, который сражается до конца боя." },
    visions: { name: "Видения", description: "На день открывает точную численность бродячих отрядов вокруг героя; круг растёт с силой магии и уровнем школы." },
    disguise: { name: "Маскировка", description: "До конца дня враги видят армию героя в чужом облике, а на высоких уровнях школы — и без численности." },
    viewAir: { name: "Обзор воздуха", description: "До конца дня отмечает на карте артефакты, а с ростом школы воздуха — ещё героев и города, даже в неразведанных землях." },
    viewEarth: { name: "Обзор земли", description: "До конца дня отмечает на карте кучи ресурсов, а с ростом школы земли — ещё рудники и всю местность." },
    fly: { name: "Полёт", description: "До конца дня герой перелетает воду и препятствия; чем выше школа воздуха, тем дешевле шаг. Опуститься можно только на сушу." },
    waterWalk: { name: "Хождение по воде", description: "До конца дня герой идёт по воде; чем выше школа воды, тем дешевле шаг. Путь должен кончиться на суше." },
    dimensionDoor: { name: "Пространственный скачок", description: "Герой мгновенно оказывается на свободной разведанной клетке неподалёку. Несколько раз в день, за часть запаса хода." },
    townPortal: { name: "Портал к городу", description: "Переносит героя к вашему городу со свободным входом: к ближайшему, а с опытом в школе земли — к любому на выбор." },
  } satisfies Record<SpellId, { name: string; description: string }>,

  /** Messages of the spell book and learning. */
  magic: {
    learned: (hero: string, spells: string) => `${hero} записывает в книгу: ${spells}`,
    bookBought: (hero: string) => `${hero} покупает книгу заклинаний`,
    bookRefused: {
      rule: "Купить книгу можно только герою в городе с гильдией магов, у которого книги ещё нет",
      resources: "Не хватает золота на книгу заклинаний",
    },
    /** Why an adventure spell was not cast (castAdventureSpell refusals). */
    adventureCastRefused: {
      invalid: "Такого заклинания нет",
      rule: "Здесь и сейчас это заклинание не прочесть",
      resources: "Не хватает магии или запаса хода",
    },
    /** Why a stack's spell was not cast (creatureCast refusals). */
    creatureCastRefused: {
      invalid: "Такого заклинания нет",
      illegal: "Отряд не может прочесть это заклинание на эту цель",
    },
    /** Why the hero's battle spell was not cast (cast refusals). */
    battleCastRefused: {
      invalid: "Такого заклинания нет",
      illegal: "Сейчас это заклинание сюда не направить",
    },
    /** The spell book screen. */
    book: {
      title: (hero: string) => `Книга заклинаний: ${hero}`,
      all: "Все",
      battle: "Бой",
      map: "Карта",
      kindToggle: "Вид заклинаний",
      schoolTabs: "Школы магии",
      mana: (mana: number, max: number) => `Мана: ${mana} / ${max}`,
      level: (level: number) => `${level}-й круг`,
      cost: (cost: number) => `${cost} маны`,
      schoolLevels: ["без навыка", "базовый", "продвинутый", "эксперт"] as const,
      schoolLevelLine: (word: string) => `Ваш уровень школы: ${word}`,
      cast: "Колдовать",
      schoolsLabel: "Школа",
      levelLabel: "Круг",
      close: "Закрыть",
      empty: "Здесь пока пусто: таких заклинаний герой не знает",
      selectHint: "Коснитесь заклинания, чтобы выбрать его; второе касание — колдовать",
      castable: "Можно колдовать",
    },
    /** Why a spell card cannot be cast now (shown on the card). */
    reason: {
      noBook: "У героя нет книги заклинаний",
      battleOnly: "Это боевое заклинание: на карте оно не действует",
      mapOnly: "Это заклинание для карты: в бою оно не действует",
      noMana: "Не хватает маны",
      castDone: "Герой уже колдовал в этом раунде",
      notTurn: "Дождитесь своего хода",
      noUses: "В этом бою больше не получится",
      noTarget: "Сейчас для него нет подходящей цели",
      rule: "Здесь и сейчас это заклинание не прочесть",
      resources: "Не хватает маны или запаса хода",
    },
    /** Raising the fallen: a card of a stack's list beside its spells (src/app/magic/revive.ts). */
    revive: {
      summary: (hp: number, left: number) => `Вернёт до ${hp} здоровья. Осталось раз: ${left}`,
      noOne: "Поднимать некого",
      pick: "Выберите свой отряд или место, где он пал: касание — прицел, второе — поднять",
      nobodyHere: "Здесь поднимать некого",
      gain: (who: string, hp: number, count: number) => `${who}: здоровье +${hp}${count > 0 ? `, встанет ${count}` : ""}. Коснитесь ещё раз, чтобы поднять`,
    },
    /** One-line effect summaries at the hero's school level, by effect kind. */
    effect: {
      damage: (amount: number) => `Урон: ${amount}`,
      heal: (amount: number) => `Лечит до ${amount} здоровья`,
      resurrect: (amount: number) => `Возвращает павших на ${amount} здоровья`,
      summon: (amount: number) => `Призывает существ: ${amount}`,
      bonus: (value: number, rounds: number | null) =>
        `Сила чар ${value > 0 ? "+" : ""}${value}${rounds === null ? ", до конца боя" : `, раундов: ${rounds}`}`,
      control: (rounds: number | null) => (rounds === null ? "Подчиняет отряд до конца боя" : `Подчиняет отряд, раундов: ${rounds}`),
      obstacle: (rounds: number | null) => (rounds === null ? "Ставит преграду на поле" : `Ставит преграду на поле, раундов: ${rounds}`),
      dispel: "Снимает чары",
      teleport: "Переносит свой отряд в другое место поля",
      sacrifice: "Жертвует своим отрядом ради другого",
      chain: "Перескакивает на соседние отряды",
      clone: "Создаёт копию отряда",
      removeObstacle: "Убирает преграду с поля",
      wallDamage: "Рушит стены при осаде",
      reveal: "Открывает часть того, что скрыто на карте",
      heroEffect: "Действует на героя до конца дня",
      mapTeleport: "Мгновенно переносит героя на клетку рядом",
      townTeleport: "Переносит героя к своему городу",
      none: "Особое действие — см. описание",
    },
    /** Targeting hints (status line) and the buttons of targeting. */
    target: {
      battlePick: "Выберите цель: касание — прицел, второе касание — колдовать",
      battleConfirmAll: "Чары коснутся всех отмеченных отрядов — коснитесь поля ещё раз, чтобы колдовать",
      battleConfirmWalls: "Толчки ударят по стенам города",
      battleNoOne: "Здесь чарам не на кого подействовать",
      battlePickTo: "Куда перенести отряд? Касание — прицел, второе касание — колдовать",
      damage: (who: string, damage: number, kills: number) => `${who}: урон ${damage}, погибнет ${kills}`,
      effect: (who: string) => `${who}: попадает под чары`,
      immune: (who: string) => `${who}: чары не подействуют`,
      preview: (spell: string, lines: string) => `«${spell}»${lines ? ` — ${lines}` : ""}. Коснитесь ещё раз, чтобы колдовать`,
      mapPick: "Укажите клетку: касание — проверка, второе касание — скачок",
      mapOk: "Сюда можно: коснитесь этой клетки ещё раз",
      mapRefused: (reason: string) => `Сюда нельзя: ${reason}`,
      cancel: "Отмена",
      cancelled: "Чтение заклинания отменено",
      creatureChoice: (who: string) => `Заклинания отряда: ${who}`,
    },
    /** The town list of the town jump. */
    portal: {
      title: "Куда перенестись?",
      pick: "Коснитесь города, затем — «Перенестись»",
      distance: (tiles: number) => `${tiles} кл. по прямой`,
      go: "Перенестись",
      confirmOne: (town: string) => `Заклинание перенесёт героя к ближайшему городу: ${town}.`,
      cancel: "Отмена",
    },
    /** A hero read an adventure spell (toast). */
    adventureCast: (hero: string, spell: string) => `${hero} читает «${spell}»`,
  },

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
    /** A creature dwelling on the map, by the creature it houses. */
    dwelling: (creature: string) => `Жилище: ${creature}`,
    /** The line of a dwelling's card: how many can be hired this week. */
    dwellingStock: (count: number) => `Для найма на этой неделе: ${count}`,
    dwellingFree: "Бесплатно",
    /** A dwelling or an artifact whose guard still stands, by the guard's size word. */
    guarded: (sizeWord: string) => `Охраняется (${sizeWord.toLowerCase()})`,
  },

  /** Visitable map objects: our own descriptive names and what a visit gives (docs/mechanics/map-objects.md, Boundary). */
  mapObjects: {
    windmill: { name: "Ветряк", effect: "Раз в неделю даёт от 3 до 6 единиц одного ресурса — ртути, руды, серы, кристаллов или самоцветов." },
    waterWheel: { name: "Мельничное колесо", effect: "Раз в неделю приносит 1000 золота (в первую неделю игры — 500)." },
    learningStone: { name: "Исписанный валун", effect: "Письмена на камне дают каждому герою 1000 опыта, один раз." },
    treeOfKnowledge: { name: "Древо наставника", effect: "Поднимает героя на следующий уровень — даром или за плату. Каждому герою один раз." },
    arena: { name: "Ристалище", effect: "Поединок с мастерами: +2 к атаке или +2 к защите на выбор. Каждому герою один раз." },
    attackShrine: { name: "Тренировочный плац", effect: "+1 к атаке. Каждому герою один раз." },
    defenseShrine: { name: "Бастион ветеранов", effect: "+1 к защите. Каждому герою один раз." },
    powerShrine: { name: "Колдовской менгир", effect: "+1 к силе магии. Каждому герою один раз." },
    knowledgeShrine: { name: "Хижина книжника", effect: "+1 к знаниям. Каждому герою один раз." },
    witchHut: { name: "Изба знахарки", effect: "Знахарка учит одному вторичному навыку на начальном уровне. Каждому герою один раз." },
    spellShrine: { name: "Алтарь заклинаний", effect: "Учит записанному на алтаре заклинанию героя с книгой заклинаний." },
    manaWell: { name: "Колодец силы", effect: "Запас маны героя становится полным. Действует раз в день." },
    stables: { name: "Конюшня", effect: "+400 очков движения по суше: сразу и в начале каждого дня до конца недели." },
    temple: { name: "Храм", effect: "+1 к боевому духу до следующей битвы; в седьмой день недели +2." },
    fountain: { name: "Источник везения", effect: "+1 к удаче до следующей битвы." },
    prison: { name: "Темница", effect: "Внутри заперт герой. Посетите темницу — и он бесплатно перейдёт к вам." },
  } satisfies Record<VisitableType, { name: string; effect: string }>,

  /** Visiting map objects: the card's visited mark, the choice dialog and the messages. */
  visit: {
    visited: "посещено",
    notVisited: "не посещено",
    /** The card line with the mark for the selected hero. */
    markLine: (hero: string, mark: string) => `${hero}: ${mark}`,
    choiceText: "Что выберет герой?",
    primaryOption: (skill: string, amount: number) => `+${amount} — ${skill.toLowerCase()}`,
    levelUpFree: "Получить уровень",
    levelUpFee: (fee: string) => `Заплатить ${fee} и получить уровень`,
    feePart: (amount: number, resource: ResourceId) => `${amount} ${resources[resource].toLowerCase()}`,
    learnSkill: (skill: string) => `Изучить навык «${skill}»`,
    decline: "Отказаться",
    alreadyVisited: (name: string) => `${name}: здесь больше нечего взять`,
    nothing: (name: string) => `${name}: сейчас здесь нечем воспользоваться`,
    heroFreed: (name: string) => `${name} выходит на свободу и встаёт под ваши знамёна`,
    prisonFull: "Под вашим началом уже восемь героев: узника некуда принять",
    primaryChanged: (hero: string, skill: string, amount: number) => `${hero}: ${skill.toLowerCase()} +${amount}`,
  },

  /** The exchange screen of two heroes who met. */
  exchange: {
    title: "Встреча героев",
    close: "Закрыть",
    switchTo: (name: string) => `Показать: ${name}`,
    split: "Разделить",
    splitHint: "Выберите отряд, в котором больше одного существа, и свободное место",
    doll: "Снаряжение",
    backpack: "Рюкзак",
    backpackEmpty: "Пусто",
    toBackpack: "В рюкзак",
    army: "Армия",
    picked: (what: string) => `Выбрано: ${what}. Коснитесь места, куда его передать.`,
    hint: "Коснитесь отряда или артефакта, затем места у любого из героев. Долгое нажатие — сведения.",
    pickedStack: (creature: string, count: number) => `${creature} (${count})`,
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

  /** The main menu and the way back to it from a game (docs/mechanics/session-screens.md). */
  menu: {
    /** The game's own name on the title band. */
    title: "Realmforge",
    subtitle: "Пошаговая стратегия о землях, героях и армиях",
    continueGame: "Продолжить",
    newGame: "Новая игра",
    load: "Загрузить",
    settings: "Настройки",
    toMenu: "В главное меню",
    confirmTitle: "Выйти в главное меню?",
    confirmText: "Партия будет прервана. Всё, что не сохранено, пропадёт.",
    cancel: "Отмена",
  },

  /** The new-game setup screen. */
  setup: {
    title: "Новая партия",
    mapSize: "Размер карты",
    sizes: { S: "Малая", M: "Средняя", L: "Большая" },
    density: "Частота объектов на карте",
    densities: { veryRare: "Очень редко", rare: "Редко", normal: "Обычно", often: "Часто", veryOften: "Очень часто" } satisfies Record<MapDensity, string>,
    densityHint: "Сколько на карте сокровищ, артефактов, жилищ существ и монстров. Число городов и шахт не меняется.",
    playerCount: "Игроков",
    players: "Участники",
    seat: (n: number) => `Игрок ${n}`,
    human: "Вы",
    computer: "Компьютер",
    color: "Цвет",
    faction: "Фракция",
    hero: "Герой",
    randomFaction: "Случайная",
    randomHero: "Случайный",
    randomHeroHint: "Выбирается при начале партии",
    pickHero: "Стартовый герой",
    heroClass: "Класс",
    specialty: "Специализация",
    difficulty: "Сложность",
    seed: "Зерно карты",
    randomSeed: "Случайный",
    start: "Начать",
    back: "Назад",
    close: "Закрыть",
  },

  /** Difficulty levels of the new-game setup, easiest first (docs/mechanics/difficulty.md). */
  difficulty: {
    0: "лёгкая",
    1: "нормальная",
    2: "трудная",
    3: "очень трудная",
    4: "невозможная",
  } satisfies Record<Difficulty, string>,

  /** The end of a game and the townless countdown (docs/mechanics/victory-loss.md). */
  summary: {
    /** Toast: a player is out of the game (its colour name, plural). */
    playerDefeated: (color: string) => `${color} выбывают из борьбы за эти земли`,
    townlessTitle: "Нет ни одного города",
    understood: "Понятно",
    townlessText: (daysLeft: number) =>
      `У вашего королевства не осталось городов. Захватите любой город — иначе через ${daysLeft} ${daysWord(daysLeft)} ваши герои сложат знамёна.`,
    victoryTitle: "Победа",
    victoryText: "Соперников больше не осталось: все эти земли теперь подчиняются вам.",
    /** The human reached the goal of the challenge. */
    goalText: (goal: string) => `Цель достигнута: «${goal}».`,
    /** The limit's day has come without the goal. */
    timeText: (goal: string) => `Срок вышел, а цель «${goal}» так и не достигнута.`,
    goal: "Испытание",
    limit: (days: number | null) => (days === null ? "без срока" : `срок ${days} ${daysWord(days)}`),
    score: "Счёт",
    noScore: "нет: партия проиграна",
    medal: "Медаль",
    medals: { bronze: "Бронзовая", silver: "Серебряная", gold: "Золотая" } satisfies Record<Medal, string>,
    noMedal: "без медали",
    best: "Прежний лучший результат",
    noBest: "ещё не было",
    bestLine: (score: number, medal: string, days: number, difficulty: string) => `${score} · ${medal} · ${days} ${daysWord(days)} · ${difficulty} сложность`,
    newRecord: "Новый лучший результат!",
    defeatTitle: "Поражение",
    defeatText: "Ваше королевство пало. Соберитесь с силами и начните новый поход.",
    /** The summary screen's table and buttons. */
    daysPlayed: (days: number) => `Партия длилась ${days} ${daysWord(days)}`,
    player: "Игрок",
    faction: "Фракция",
    towns: "Города",
    heroes: "Герои",
    strength: "Сила армий",
    out: "выбыли",
    toMenu: "В главное меню",
    newGame: "Новая игра",
    /** The opponent's turn: the indicator over the map (the player's colour name, plural). */
    aiTurn: (color: string) => `Ход соперника: ${color.toLowerCase()}…`,
    /** A computer player's turn broke off (a defect); the game waits for the player. */
    aiFailed: "Ход соперника прервался из-за ошибки",
  },

  /** The human's goal of a game (docs/mechanics/challenges.md): every CHALLENGES id by name and rule, and the messages about it. */
  challenges: {
    /** The new-game screen. */
    choose: "Испытание",
    limit: "Срок",
    noLimit: "Без срока",
    limitDays: (days: number) => `${days} ${daysWord(days)}`,
    noLimitHint: "Играйте сколько угодно: время не ограничено.",
    limitHint: (days: number) => `Не достигнете цели за ${days} ${daysWord(days)} — поражение.`,
    goldHint: (gold: string) => `На этой карте нужно ${gold} золота.`,
    /** The goal panel, its button on a phone and the line of the kingdom overview. */
    panelButton: "Цель",
    panelTitle: "Цель партии",
    progress: {
      outlast: (done: number, goal: number) => `Соперников выбыло: ${done} из ${goal}`,
      hold: (done: number, goal: number) => `Дней подряд с большинством: ${done} из ${goal}`,
      assemble: (done: number, goal: number) => `Частей на одном герое: ${done} из ${goal}`,
      hoard: (done: string, goal: string) => `Золото: ${done} из ${goal}`,
      hunt: (names: string[]) => (names.length > 0 ? `Охота на: ${names.join(", ")}` : "Пока охотиться не на кого"),
    },
    /** Stands before the portraits of the hunted heroes. */
    huntLabel: "Охота на:",
    towns: (held: number, needed: number) => `Ваших городов: ${held}, нужно ${needed}`,
    target: (hero: string, color: string) => `${hero} (${color.toLowerCase()})`,
    daysLeft: (days: number | null) => (days === null ? "Срок не ограничен" : days === 1 ? "Последний день срока" : `До конца срока: ${days} ${daysWord(days)}`),
    warningTitle: "Срок на исходе",
    entries: {
      lastRuler: { name: "Последний правитель", description: "Победите всех соперников: останьтесь единственным, у кого есть города и герои." },
      crownLands: { name: "Земли короны", description: "Удержите больше половины городов карты семь дней подряд. Потеряете большинство — счёт дней начнётся заново." },
      collector: { name: "Собиратель", description: "Соберите на одном герое «Облачение звездочёта». Три его части под охраной лежат на карте." },
      treasury: { name: "Казна", description: "Накопите в казне столько золота, сколько требует размер карты." },
      huntRuler: { name: "Охота на правителя", description: "Победите в бою и возьмите в плен правителя любого из соперников." },
    } as Record<string, { name: string; description: string }>,
    /** Another hero of the opponent (its colour name, plural) is hunted now; where the hero is, nobody tells. */
    huntTarget: (hero: string, color: string) => `Новая цель охоты: ${hero} (${color.toLowerCase()})`,
    /** The opponent has no hero to hunt. */
    huntGone: (color: string) => `${color}: охотиться не на кого. Новую цель назовут, когда у них появится герой`,
    /** A part of the combination lies on the map again: `place` when the human has explored its tile. */
    partFell: (part: string, place: string | null) => (place === null ? `Артефакт снова на карте: ${part}. Где он, неизвестно` : `Артефакт снова на карте: ${part}, ${place}`),
  },

  /** The regions mode: its name and mark for the new-game screen, its two goals (of the entries above, told in regions), its messages. */
  lands: {
    name: "Война земель",
    trial: "пробный режим",
    goals: {
      lastRuler: { name: "Все области", description: "Захватите все области карты или выбейте соперника из игры." },
      crownLands: { name: "Земли короны", description: "Удержите больше половины областей в начале двух ходов подряд." },
    } satisfies Record<LandsGoalId, { name: string; description: string }>,
    moved: (hero: string, region: string) => `${hero}: теперь в области «${region}»`,
    campaignBegun: (turn: number) => `Сбор окончен. Ход ${turn}: войска готовы к походу`,
    taken: (hero: string, region: string) => `${hero}: область «${region}» захвачена`,
    /** The screen of the regions and the card of a region. */
    mapLabel: "Карта областей",
    turn: (turn: number) => `Ход ${turn}`,
    phases: { gathering: "Сбор", campaign: "Поход" },
    toCampaign: "В поход",
    endTurn: "Конец хода",
    overview: "Обзор",
    gatheringOver: "Сбор окончен: строить и нанимать можно со следующего хода",
    owners: { own: "Ваша", foe: "Соперника", neutral: "Ничья", unknown: "Неизвестно" },
    region: (name: string, owner: string) => `Область «${name}»: ${owner.toLowerCase()}`,
    unknown: "Отсюда её не видно: подойдите к соседней области",
    fortification: ["Без укреплений", "Форт", "Цитадель", "Замок"],
    income: (parts: string) => `За ход: ${parts}`,
    noIncome: "За ход: ничего",
    garrison: "Гарнизон",
    noGarrison: "Гарнизона нет",
    heroes: "Герои",
    captives: (names: string) => `В плену здесь: ${names}`,
    places: { visiting: "у ворот", garrison: "в гарнизоне" },
    heroLine: (name: string, level: number, place: string) => `${name}, уровень ${level}, ${place}`,
    noArmy: "без войска",
    openTown: "Открыть город",
    openHero: "Герой",
    moveHere: "Перевести сюда",
    moveTitle: "Перевести героя",
    attackTitle: "Напасть",
    attack: "Напасть",
    quickAttack: "Быстрый бой",
    strength: { weaker: "Защитники слабее", equal: "Силы равны", stronger: "Защитники сильнее" },
    nobodyNear: "Рядом нет вашего героя, который ещё не нападал в этом ходу",
    reasons: {
      attackInCampaign: "Нападать можно в походе",
      moveInGathering: "Переходить можно только во время сбора",
      unarmed: "У героя нет войска",
      gatheringOnly: "Сбор окончен: это можно сделать в следующем ходу",
    },
    /** The two heroes of a region hand over stacks and artifacts. */
    exchange: "Обмен между героями",
    /** Beside a sample of the thick line of the map. */
    closedBorder: "Прохода нет",
    /** The one building of a town in a turn, as the ordinary game says it of a day. */
    builtHere: "На этой неделе в этом городе уже строили",
    builtBadge: "на этой неделе уже строили",
    goldPerTurn: (gold: number) => `${gold.toLocaleString("ru-RU")} золота за ход`,
    taxPerTurn: (gold: number) => `Налог: ${gold} золота за ход`,
    resourcePerTurn: (resource: string, amount: number) => `${resource}: +${amount} за ход`,
    closeCard: "Закрыть",
    resourceInfo: (name: string, amount: string, perTurn: number) => `${name}: ${amount} (+${perTurn} за ход)`,
    held: (held: number, total: number) => `Ваших областей: ${held} из ${total}`,
    heldNeeded: (held: number, needed: number) => `Ваших областей: ${held}, нужно ${needed}`,
    turnsInRow: (done: number, goal: number) => `Ходов подряд: ${done} из ${goal}`,
    townlessTitle: "Нет ни одной области",
    townlessText: "У вашего королевства не осталось областей. Захватите любую в этом ходу — иначе ваши герои сложат знамёна.",
    builtThisTurn: "В этом ходу уже строили",
    notBuiltThisTurn: "В этом ходу не строили",
    perTurn: "Доход за ход",
    resourceIncome: (name: string, perTurn: number) => `${name}: +${perTurn} за ход`,
    inRegion: (name: string) => `в области «${name}»`,
    noMapSpells: "В этом режиме заклинания карты не действуют",
    events: {
      newsTitle: "Вести с границ",
      newsClose: "Понятно",
      /** A computer player's attack on a region of the human. */
      lost: (attacker: string, region: string) => `${attacker} нападает на вашу область «${region}» и захватывает её`,
      held: (attacker: string, region: string) => `${attacker} нападает на вашу область «${region}», но она держится`,
      fell: (hero: string) => `Вы теряете героя: ${hero}`,
      fellUnarmed: (hero: string) => `Вы теряете героя: ${hero}. Войска не было, бой не состоялся`,
      /** The human's own attack that met no army. */
      capturedUnarmed: (hero: string) => `${hero} без войска сдаётся без боя и попадает в плен`,
      foeFell: (hero: string) => `${hero} без войска уступает вам без боя`,
      nowYours: (region: string) => `Область «${region}» теперь ваша`,
      stillHeld: (region: string) => `Область «${region}» ещё обороняется`,
    },
    garrisonVictory: (region: string, ours: string, theirs: string) => `Защитники области «${region}» отбили штурм.\n\nВаши потери: ${ours}.\nПотери врага: ${theirs}.`,
    garrisonDefeat: (region: string, theirs: string) => `Защитники области «${region}» не выдержали натиска: область переходит к врагу.\n\nПотери врага: ${theirs}.`,
    captured: (gold: number) => `Область переходит под ваш контроль. Доход: +${gold} золота за ход.`,
    noHeroes: {
      over: "У вас не осталось героев. Начните новую партию или загрузите сохранение.",
      regions: "Области ещё ваши: во время сбора в таверне можно нанять нового героя.",
      awayFar: (heroes: string[]) => `На поручении: ${heroes.join(", ")}. Вернуться можно только в свою область, а её нет.`,
      captiveFar: "Ваши герои в плену: выкупить их можно, когда у вас есть область с таверной.",
      newGame: "Новая партия",
    },
    /** The new-game screen and the summary. */
    mode: "Режим",
    ordinary: "Обычная партия",
    trialMode: (name: string, mark: string) => `${name} · ${mark}`,
    modeHint: "Двое соперников, двенадцать областей. Ход длится неделю: сначала сбор, потом поход.",
    regionsColumn: "Области",
    turnsPlayed: (turns: number) => `Партия длилась ${turns} ${turnsWord(turns)}`,
    victoryText: "Соперников больше не осталось: все области подчиняются вам.",
    defeatText: "Ваше королевство пало. Соберитесь с силами и начните новую партию.",
    bestLine: (score: number, medal: string, turns: number, difficulty: string) => `${score} · ${medal} · ход ${turns} · ${difficulty} сложность`,
  },

  /** Where something lies, seen from a town: the eight directions from the north on, clockwise. */
  places: {
    fromTown: (direction: number, town: string) => `${["к северу", "к северо-востоку", "к востоку", "к юго-востоку", "к югу", "к юго-западу", "к западу", "к северо-западу"][direction]} от города ${town}`,
    onMap: "на разведанных землях",
  },

  saves: {
    saved: "Игра сохранена",
    loaded: "Игра загружена",
    broken: "Не удалось прочитать сохранение",
    incompatible: "Это сохранение осталось от прежней версии игры, открыть его нельзя",
    /** A save or load asked for while a computer player is playing its turn. */
    busy: "Сначала дождитесь, пока соперник закончит ход",
    /** A save asked for in a battle when it is not the player's move. */
    held: {
      battlePlays: "Сохранить можно, когда настанет ваш ход",
      /** The battle is over, and its last blow is still being shown. */
      battleOver: "Бой окончен: сохранить можно, когда закроете его итог",
      autoBattle: "Сначала выключите автобой и дождитесь своего хода",
    },
    /** A save asked for outside a game (the main menu). */
    notInGame: "Сохранить можно только во время партии",
    writeFailed: "Не удалось записать сохранение",
    titleSave: "Сохранить игру",
    titleLoad: "Загрузить игру",
    slot: (n: number) => `Слот ${n}`,
    auto: "Автосохранение",
    legacy: "Старое сохранение",
    empty: "Пусто",
    mapSize: (size: string) => `Карта: ${size.toLowerCase()}`,
    /** Added to the date of a save made in the middle of a battle. */
    inBattle: "идёт бой",
    savedAt: (when: string) => `Сохранено: ${when}`,
    save: "Сохранить",
    load: "Загрузить",
    remove: "Удалить",
    rowLabel: (name: string, state: string) => `${name}: ${state}`,
    saveHereTitle: "Сохранить игру?",
    saveHereText: (name: string) => `Партия будет записана в место «${name}».`,
    overwriteTitle: "Заменить сохранение?",
    overwriteText: (name: string) => `В месте «${name}» уже есть игра. Она будет заменена текущей партией.`,
    loadTitle: "Загрузить игру?",
    loadText: "Текущая партия будет прервана. Всё, что не сохранено, пропадёт.",
    removeTitle: "Удалить сохранение?",
    removeText: (name: string) => `Сохранение «${name}» будет стёрто, вернуть его не получится.`,
  },

  /** The kingdom overview: tabs, lists and the income table. */
  kingdom: {
    tabs: { heroes: "Герои", towns: "Города", income: "Доход" },
    level: (n: number) => `Уровень ${n}`,
    mana: (mana: number, max: number) => `Мана ${mana}/${max}`,
    movement: (mp: number, max: number) => `Ход ${mp}/${max}`,
    sleeping: "спит",
    openHero: (name: string) => `Показать героя ${name} на карте`,
    builtToday: "Сегодня строили",
    notBuiltToday: "Сегодня не строили",
    recruit: "Можно нанять",
    nobodyToRecruit: "Нанимать некого",
    garrison: "Гарнизон",
    garrisonEmpty: "Гарнизон пуст",
    garrisonHero: "Герой в гарнизоне",
    noGarrisonHero: "Героя в гарнизоне нет",
    visitingHero: "Герой в гостях",
    noVisitingHero: "Героя в гостях нет",
    openHeroScreen: (name: string) => `Открыть экран героя ${name}`,
    incomePerDay: (gold: number) => `${gold.toLocaleString("ru-RU")} золота в день`,
    columns: { resource: "Ресурс", towns: "Города", mines: "Шахты", silos: "Склады", specialties: "Герои", total: "Итого" },
    perDay: "Доход за день",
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
    /** A computer player took one of the human's towns. */
    townLost: (name: string) => `Соперник захватил ваш город ${name}`,
    encounterTitle: "Нападение!",
    encounterText: (creature: string, sizeWord: string, count: number) =>
      `${creature} (${sizeWord.toLowerCase()}, ~${count}): они преграждают путь.`,
    fight: "В бой",
    quickFight: "Быстрый бой",
    retreat: "Отступить",
    /** Encounter dialog with an enemy hero or a defended enemy town. */
    heroEncounterTitle: "Вражеский герой",
    heroEncounterText: (name: string) => `${name} со своей армией стоит у вас на пути. Атаковать?`,
    townEncounterTitle: "Город под охраной",
    townEncounterText: (name: string) => `${name}: у ворот защитники, без боя город не взять.`,
    /** Encounter dialog by the stack's reaction (join, join for gold, flee). */
    joinTitle: "Добровольцы",
    joinText: (creature: string, sizeWord: string, count: number) =>
      `${creature} (${sizeWord.toLowerCase()}, ~${count}): они хотят служить под вашим знаменем и ничего не просят взамен.`,
    joinForGoldTitle: "Наёмники",
    joinForGoldText: (creature: string, sizeWord: string, count: number, cost: number) =>
      `${creature} (${sizeWord.toLowerCase()}, ~${count}): они готовы пойти к вам на службу за ${cost} золота.`,
    notEnoughGold: (gold: number) => `В казне только ${gold} золота: на такой наём не хватит.`,
    fleeTitle: "Отряд уходит",
    fleeText: (creature: string, sizeWord: string, count: number) =>
      `${creature} (${sizeWord.toLowerCase()}, ~${count}): они не хотят меряться силой с вашей армией и готовы уйти с дороги.`,
    accept: "Принять",
    pay: (cost: number) => `Заплатить ${cost}`,
    decline: "Отказаться",
    letGo: "Отпустить",
    neutralJoined: (creature: string, count: number, cost: number, left: number) =>
      (cost > 0 ? `${creature}: ${count} — наняты за ${cost} золота` : `${creature}: ${count} — в вашей армии`) + (left > 0 ? `, ушли: ${left}` : ""),
    neutralFled: "Отряд ушёл с дороги",
    /** Encounter dialog with the guard of a dwelling or an artifact. */
    guardTitle: "Стража",
    guardDwellingText: (dwelling: string, guard: string, sizeWord: string, count: number) =>
      `${dwelling} стерегут: ${guard} (${sizeWord.toLowerCase()}, ~${count}). Пока они живы, жилище не занять.`,
    guardArtifactText: (artifact: string, guard: string, sizeWord: string, count: number) =>
      `${artifact} охраняют: ${guard} (${sizeWord.toLowerCase()}, ~${count}). Чтобы взять находку, стражу придётся одолеть.`,
    dwellingCaptured: (creature: string) => `Жилище занято: ${creature}`,
    dwellingRecruited: (creature: string, count: number) => `${creature}: ${count} — наняты`,
    artifactFound: (artifact: string) => `Найден артефакт: ${artifact}`,
    artifactFoundSlot: (artifact: string) => `Найден артефакт: ${artifact} — надет на героя`,
    artifactFoundBackpack: (artifact: string) => `Найден артефакт: ${artifact} — лежит в рюкзаке`,
    allHeroesLostTitle: "Все герои пали",
    allHeroesLostText: "У вас не осталось героев. Начните новую карту или загрузите сохранение.",
    newMap: "Новая карта",
    heroFell: (name: string) => `Армия разбита: ${name}`,
    goldGained: (amount: number) => `+${amount} золота`,
    newDay: (month: number, week: number, day: number) => `Месяц ${month}, неделя ${week}, день ${day}`,
    newWeekTitle: (week: number) => `Неделя ${week}`,
    newWeekText: "Начинается новая неделя. Отряды нейтральных существ пополнились.",
    /** Added to the week's window when new wandering stacks came (docs/mechanics/neutral-creatures.md#new-packs). */
    packsAppeared: "На карте появились новые монстры.",
    income: (parts: string[]) => `Доход: ${parts.join(", ")}`,
    incomePart: (amount: number, resource: ResourceId) => `+${amount} ${resources[resource].toLowerCase()}`,
  },

  /** Heroes held after a lost battle (docs/mechanics/captivity.md): what the human's side of each event is told. */
  captivity: {
    /** The human's hero is taken, or passes to another holder with the town. */
    ourTaken: (hero: string, town: string) => `Герой ${hero} в плену: город ${town}`,
    ourPassed: (hero: string, town: string) => `Город ${town} сменил хозяина: у него в плену герой ${hero}`,
    /** The human takes a hero, or gets one with a town. */
    weTook: (hero: string, town: string) => `Взят в плен герой ${hero}: город ${town}`,
    weGot: (hero: string, town: string) => `Вместе с городом ${town} вам достался пленник: ${hero}`,
    ourRansomed: (hero: string, price: number) => `Герой ${hero} выкуплен за ${price} золота`,
    theirsRansomed: (hero: string, price: number) => `Соперник выкупил пленника: ${hero}. В казну +${price} золота`,
    joinedUs: (hero: string) => `Герой ${hero} теперь служит вам`,
    leftUs: (hero: string) => `Герой ${hero} перешёл на службу к сопернику`,
    ourFreed: (hero: string) => `Герой ${hero} на свободе и ждёт вас в таверне`,
    ourEscaped: (hero: string) => `Герой ${hero} бежал из плена и ждёт вас в таверне`,
    /** Both tavern places are kept for others: the hero waits out of sight. */
    ourWaits: (hero: string) => `Герой ${hero} на свободе, но места в таверне заняты: он придёт туда позже`,
    released: (hero: string) => `Пленник отпущен: ${hero}`,
    lostWithTown: (hero: string) => `Пленник на свободе: ${hero}`,
    theirsEscaped: (hero: string) => `Пленник бежал: ${hero}`,
    readyForUs: (hero: string, price: number) => `Пленник ${hero} готов служить вам за ${price} золота`,
    readyToLeave: (hero: string) => `Герой ${hero} уже может перейти на службу к сопернику`,
    /** The card of a town: who is held there. */
    townLine: (heroes: string[]) => `В плену: ${heroes.join(", ")}`,
    townHero: (hero: string, level: number) => `${hero} (уровень ${level})`,

    /** The captives of the tavern, the rows of the kingdom overview and the card of a row. */
    sections: { heroes: "Герои", errands: "Поручения", captives: "Пленники" },
    heldTitle: "Пленники у вас",
    heldNone: "У вас нет пленников",
    lostTitle: "Ваши герои в плену",
    lostNone: "Ваши герои не в плену",
    heldMark: "Пленник у вас",
    lostMark: "В плену у соперника",
    level: (n: number) => `Уровень ${n}`,
    dayOf: (n: number) => `${n}-й день плена`,
    heldIn: (town: string) => `Держат в городе ${town}`,
    heldBy: (player: string, town: string) => `У кого: ${player} · город ${town}`,
    openCard: (name: string) => `Открыть карточку героя ${name}`,
    recruit: (cost: number) => `Взять на службу за ${cost}`,
    release: "Отпустить",
    ransom: (price: number) => `Выкупить за ${price}`,
    ransomAllowed: "Выкуп разрешён",
    yes: "да",
    no: "нет",
    standsAt: (town: string) => `Встанет у ворот города ${town}`,
    comesTo: (town: string) => `Прибудет в город ${town}`,
    refusal: {
      tooEarly: (days: number) => `Взять на службу можно через ${days} дн.`,
      placeTaken: (town: string) => `У ворот города ${town} уже стоит герой`,
      heroLimit: "У вас уже восемь героев",
      resources: "Не хватает золота",
      ransomForbidden: "Держатель запретил выкуп",
      noTavern: "В городе нет таверны",
      noTavernTown: "Нет города с таверной",
      other: "Так сделать нельзя",
    },
    confirmRecruitTitle: "Взять на службу?",
    confirmRecruit: (hero: string, town: string, cost: number) => `${hero} перейдёт на вашу сторону за ${cost} золота и встанет у ворот города ${town}.`,
    confirmReleaseTitle: "Отпустить пленника?",
    confirmRelease: (hero: string) => `${hero} вернётся к прежнему хозяину. Вернуть пленника будет нельзя.`,
    /** The former owner is out of the game: there is nobody to go back to. */
    confirmReleaseGone: (hero: string) => `${hero} уйдёт на волю: прежнего хозяина в партии уже нет. Вернуть пленника будет нельзя.`,

    /** The window of the messages that came since the end of the human's last turn. */
    newsTitle: "Вести о пленниках",
    newsClose: "Понятно",
    /** A captive of the human passed to a third player with its town. */
    passedOn: (hero: string, town: string) => `Город ${town} сменил хозяина: пленник ${hero} больше не у вас`,

    /** The line of the battle result window. */
    resultWeTook: (hero: string, town: string) => `Взят в плен герой ${hero}: держат в городе ${town}.`,
    resultOurTaken: (hero: string, town: string, player: string) => `Герой ${hero} в плену: держат в городе ${town} (${player}).`,
    resultGotAway: (hero: string) => `Герой ${hero} ушёл: у победителя нет города. Он может объявиться в таверне.`,

    /** The last hero is gone, but captives or towns remain. */
    noHeroesTitle: "Героев не осталось",
    noHeroesLead: "На карте у вас нет героев, но партия не окончена.",
    noHeroesCaptive: "Ваши герои в плену: их можно выкупить в таверне или в обзоре королевства.",
    /** The same without an own town with a tavern: there is nowhere to pay the ransom. */
    noHeroesCaptiveFar: "Ваши герои в плену: выкупить их можно, когда у вас есть город с таверной.",
    noHeroesAway: (heroes: string[]) => `На поручении: ${heroes.join(", ")}. К сроку ${heroes.length === 1 ? "герой вернётся" : "герои вернутся"}.`,
    noHeroesAwayFar: (heroes: string[]) => `На поручении: ${heroes.join(", ")}. Вернуться можно только в свой город, а его нет.`,
    noHeroesTowns: "Города ещё ваши: в таверне можно нанять нового героя.",
    goOn: "Продолжить",
  },

  /** Errands (docs/mechanics/errands.md): the board's entries and what the human is told of its heroes away. */
  errands: {
    /**
     * Per ERRANDS id its name and the texts of its steps; a single errand has one step, named as the errand. The hero
     * may be a woman or a man: the outcomes speak of what happened, not of the hero in the past tense.
     */
    entries: {
      escortCaravan: errand("Проводить обоз", {
        description: "Торговцы боятся лесной дороги и просят охраны до дальней ярмарки.",
        success: "Обоз дошёл до ярмарки целым, и купцы щедро расплатились за охрану.",
        nothing: "Дорогу развезло, и купцы повернули назад. Платить им не за что.",
        wound: "На привале из леса полетели стрелы. Товар пропал, а герой вернулся с раной.",
      }),
      drillRecruits: errand("Обучить ополчение", {
        description: "Деревенский сход собрал парней с вилами и просит сделать из них солдат.",
        success: "Новобранцы держат строй и просятся в отряд к своему наставнику.",
        nothing: "Началась жатва, и ополченцы разошлись по полям. Учить стало некого.",
        wound: "На учениях у новобранца сорвалось копьё. Наставнику досталось, и сбор распустили.",
      }),
      clearRoad: errand("Расчистить тракт", {
        description: "Буря завалила торговый тракт. Всё, что удастся вывезти из завала, остаётся вам.",
        success: "Тракт снова открыт, и телеги с добычей из завала уже едут к вам.",
        nothing: "Ночью сошёл новый оползень и похоронил всю работу.",
        wound: "Подпиленный ствол рухнул не туда. Работа встала, герой ранен.",
      }),
      tendVillage: errand("Помочь больной деревне", {
        description: "В дальней деревне третью неделю лежат с горячкой. Староста зовёт на помощь и обещает плату.",
        success: "Горячка отступила. Староста вынес кошель, который собрали всем миром.",
        nothing: "Деревня закрыла ворота перед чужаками и решила лечиться сама.",
        wound: "Напуганные жители встретили отряд камнями, и один камень попал в цель.",
      }),
      trackBeast: errand("Выследить зверя", {
        description: "Кто-то огромный режет стада и уходит по ручьям. Пастухам нужен терпеливый следопыт.",
        success: "Зверь больше не тронет стада, а те, кто загонял его вместе с героем, просятся к вам на службу.",
        nothing: "След потерялся у большой воды. Пастухи развели руками и погнали стадо домой.",
        wound: "Зверь вышел на охотника первым. Он ушёл в чащу, а на память остались следы когтей.",
      }),
      oldArchive: errand("Разобрать старый архив", {
        description: "Под обвалившейся башней нашли комнату, полную свитков. Говорят, там спрятано и кое-что ценнее бумаги.",
        success: "За счётными книгами нашёлся тайник, а в нём вещь, которую давно считали пропавшей.",
        nothing: "Сырость добралась до свитков раньше. Остались плесень, мыши и опись пустых полок.",
        wound: "Тайник оказался с ловушкой: дверца захлопнулась, а герой вернулся с раной.",
      }),
      borderTalks: errand("Договориться на границе", {
        description: "Два соседа спорят из-за прииска и уже точат топоры. Им нужен посредник, которому поверят оба.",
        success: "Спор улажен за общим столом. Оба соседа прислали вам долю с прииска.",
        nothing: "Соседи проговорили два дня и разошлись ни с чем, зато довольные собой.",
        wound: "Переговоры закончились дракой, и посреднику досталось от обеих сторон.",
      }),
      sunkenShrine: errand("Затонувшее святилище", {
        description: "В засуху озеро отступило, и из воды показались ступени. Снизу слышно пение.",
        success: "На дне горела чаша с холодным огнём. Кто её коснулся, тот видит мир яснее.",
        nothing: "К утру озеро вернулось в берега и закрыло ступени до новой засухи.",
        wound: "Свод не выдержал, и вода хлынула внутрь. Выплыть удалось, но не без раны.",
      }),
      veteransOath: errand("Клятва старых бойцов", {
        description: "В горной долине доживают век бойцы давней войны. В строй они встанут только за тем, кто пройдёт их испытание.",
        success: "Испытание пройдено. Старые бойцы сняли со стены оружие и принесли вам клятву.",
        nothing: "Бойцы выслушали, налили похлёбки и покачали головами: не время.",
        wound: "Последним испытанием был поединок. Старик оказался быстрее, чем выглядел.",
      }),
      wanderingSword: errand("Странник с мечом", {
        description: "По дорогам ходит воин без знамени и заступается за слабых. Найдите его и предложите службу.",
        success: "Странник нашёлся у старой переправы, и долгий разговор закончился рукопожатием.",
        nothing: "На каждой переправе отвечали одно и то же: был вчера, ушёл на рассвете.",
        wound: "Странник принял гостя за наёмника и сперва ударил, а потом спросил имя.",
      }),
      darkLighthouse: {
        name: "Погасший маяк",
        steps: [
          {
            name: "Следы на берегу",
            description: "Маяк на мысу не горит вторую неделю, а на песке под ним чужие следы. Узнайте, куда они ведут.",
            success: "Следы привели к лодке в камышах. На дне лежал ключ от башни.",
            nothing: "Прилив пришёл раньше и не оставил на песке ни одного следа.",
            wound: "Хозяева следов ещё были на берегу. Лодка ушла, а герой вернулся с раной.",
          },
          {
            name: "Смотритель",
            description: "Ключ от башни у вас, но смотритель пропал. Рыбаки видели огонёк в пещерах за мысом.",
            success: "Смотритель жив. Он прятался от тех, кому нужны тёмные ночи, и готов вернуться на маяк.",
            nothing: "Пещеры пусты: зола в кострище остыла ещё позавчера.",
            wound: "В пещере осела каменная плита. С раной поиски пришлось бросить.",
          },
          {
            name: "Зажечь огонь",
            description: "Корабли подходят к мысу в темноте, а в башне засели контрабандисты. Отбейте маяк и зажгите огонь.",
            success: "Луч прошёл по волнам, и корабли отвернули от скал. Смотритель отдал то, что прятал в фонаре.",
            nothing: "Шторм не подпустил к башне. Корабли повернули назад, маяк по-прежнему тёмен.",
            wound: "Бой на винтовой лестнице проигран: башня за контрабандистами, герой ранен.",
          },
        ],
      },
      crownDebtor: {
        name: "Должник короны",
        steps: [
          {
            name: "Расписка",
            description: "Богатый вельможа уверяет, что ничего не должен казне. Расписку с его печатью видели у ростовщика.",
            success: "Расписка у вас. Печать настоящая, а сумму писарь перечитал дважды.",
            nothing: "Ростовщик запер лавку и уехал. Куда, соседи не говорят.",
            wound: "У лавки ждали наёмники вельможи. Расписка осталась у них, герой вернулся с раной.",
          },
          {
            name: "Свидетель",
            description: "Вельможа называет расписку подделкой. Тот, кто её писал, прячется в приграничной деревне.",
            success: "Свидетель устал прятаться и готов повторить всё под присягой.",
            nothing: "В деревне клянутся, что чужих здесь не было. Слишком дружно клянутся.",
            wound: "Кто-то натянул верёвку поперёк тропы. Поездка закончилась падением с коня.",
          },
          {
            name: "Суд",
            description: "Суд назначен, но половину зала вельможа уже купил. Докажите долг так, чтобы поверила и она.",
            success: "Печать, подпись и свидетель сошлись. Казна получает долг, да ещё и с процентами.",
            nothing: "Судья отложил дело: заболел именно тот, без кого нельзя начать.",
            wound: "Вельможа потребовал поединка вместо приговора. Удар был подлым, дело отложили.",
          },
        ],
      },
    } satisfies Record<ErrandId, ErrandText>,

    /** A chain's step on the board and in a message: «Погасший маяк: смотритель». */
    stepTitle: (chain: string, step: string) => `${chain}: ${step.toLowerCase()}`,
    refreshed: "В тавернах новые поручения",
    nextStep: "На доске поручений следующий шаг цепочки",
    sent: (hero: string, title: string, days: number) => `${hero} уходит: «${title}». Возвращение через ${days} ${daysWord(days)}`,
    woundNote: (percent: number, days: number) => `Рана: −${percent}% к запасу хода на ${days} ${daysWord(days)}`,
    gains: (parts: string[]) => `Получено: ${parts.join(", ")}`,
    gain: {
      experience: (amount: number) => `опыт +${amount}`,
      gold: (amount: number) => `золото +${amount}`,
      resource: (name: string, amount: number) => `${name.toLowerCase()} +${amount}`,
      army: (creature: string, count: number) => `${creature} ×${count} в отряд`,
      garrison: (creature: string, count: number) => `${creature} ×${count} в гарнизон`,
      artifact: (name: string) => `«${name}»`,
      primary: (name: string, amount: number) => `${name.toLowerCase()} +${amount}`,
      hero: (name: string) => `${name} ждёт в таверне, найм бесплатный`,
    },

    /** The board of the tavern. */
    board: {
      difficulty: { easy: "Лёгкое", medium: "Среднее", hard: "Трудное" } satisfies Record<ErrandDifficulty, string>,
      days: (n: number) => `${n} ${daysWord(n)}`,
      chainStep: (step: number, of: number, name: string) => `Шаг ${step} из ${of}: ${name.toLowerCase()}`,
      reward: (words: string) => `Награда: ${words}`,
      stepReward: (words: string) => `Награда шага: ${words}`,
      chainReward: (words: string) => `В конце цепочки: ${words}`,
      fits: (words: string) => `Подходят: ${words}`,
      fitsSkills: (names: string[]) => `${names.length === 1 ? "навык" : "навыки"} ${names.map((n) => `«${n}»`).join(", ")}`,
      words: {
        experience: "опыт",
        gold: "золото",
        rareOne: "редкий ресурс",
        rareAll: "редкие ресурсы",
        either: (names: string[]) => names.join(" или "),
        creatures: "отряд существ",
        artifact: "артефакт",
        primary: (names: string[]) => `+1 к ${names.join(" или ")}`,
        /** «+1 к …»: the characteristic in the dative case. */
        primaryTo: { attack: "атаке", defense: "защите", power: "силе магии", knowledge: "знаниям" } satisfies Record<keyof PrimarySkills, string>,
        hero: "новый герой",
      },
      noHeroes: "В городе нет героя: отправить некого.",
      empty: (days: number) => `Доска пуста. Новые поручения придут с новой неделей: через ${days} ${daysWord(days)}.`,
      freePlaces: (days: number) => `Свободные места заполнятся с новой неделей: через ${days} ${daysWord(days)}.`,
      visiting: "в гостях",
      garrison: "в гарнизоне",
      matches: "✓ подходит",
      chance: (percent: number) => `Шанс ${percent}%`,
      send: "Отправить",
      sendLabel: (hero: string, percent: number) => `Отправить: ${hero}, шанс ${percent}%`,
      refusal: {
        wounded: "Раненый герой на поручения не ходит",
        heroLimit: "Уже восемь героев: из гарнизона не уйти",
        pendingChoice: "Сначала сделайте выбор нового уровня",
        other: "Так сделать нельзя",
      },
      confirmTitle: "Отправить на поручение?",
      confirm: (hero: string, title: string, days: number, percent: number) =>
        `${hero} берётся за поручение «${title}» на ${days} ${daysWord(days)}. Шанс успеха ${percent}%.\n\nОтряд уйдёт вместе с героем.`,
      confirmGarrison: (town: string) => `Город ${town} останется без гарнизона.`,
    },

    /** A hero away on an errand: the list on the map, the overview and its read-only screen. */
    absent: {
      mark: "На поручении",
      left: (days: number) => `ещё ${days} ${daysWord(days)}`,
      short: (days: number) => `${days} дн.`,
      waiting: "ждёт у ворот",
      label: (hero: string, status: string) => `${hero}: на поручении, ${status}. Открыть экран героя`,
      readOnly: (status: string) => `На поручении, ${status}. Только просмотр.`,
    },

    /** The window of the heroes that came back since the human's last turn. */
    returns: {
      title: "Вернулись с поручений",
      close: "Понятно",
      outcome: { success: "✓ Успех", nothing: "— Без добычи", wound: "✚ Ранение", noTown: "! Некуда вернуться" } satisfies Record<ErrandOutcome, string>,
      noTown: "Своего города нет, вернуться было некуда. Герой ждёт, когда его снова наймут.",
      visiting: (town: string) => `Сейчас: у ворот города ${town}`,
      garrison: (town: string) => `Сейчас: в гарнизоне города ${town}`,
      stayed: (count: number) => `Не поместились в армию и остались в гарнизоне: ${count}`,
    },
  },

  turn: {
    endTitle: "Завершить ход?",
    idleHeroes: (names: string[]) => `Герои ещё не ходили сегодня: ${names.join(", ")}.`,
    end: "Завершить",
  },

  /** Bonds of heroes (docs/mechanics/hero-bonds.md): the line of the hero screen, the scenes and what a bond gives. */
  bonds: {
    label: "Связи",
    kinds: { kin: "Родня", rivals: "Соперники", friends: "Друзья" },
    /** The pair of a mentor bond, in the words of its two roles. */
    mentorPair: (mentor: string, pupil: string) => `${mentor.charAt(0).toUpperCase()}${mentor.slice(1)} и ${pupil}`,
    /** What the other hero of a bond is to this one, in the word for a man and for a woman. */
    roles: {
      kin: ["родня", "родня"],
      rivals: ["соперник", "соперница"],
      friends: ["друг", "подруга"],
      mentor: ["наставник", "наставница"],
      pupil: ["ученик", "ученица"],
    } satisfies Record<string, [string, string]>,
    /** The heroes (HEROES keys) spoken of as women. */
    women: ["orderMarshalVane", "orderMarshalHolt", "orderChaplainLark", "orderChaplainHale", "forestHunterThorn", "forestHunterBriar", "forestSeerRowan"] as readonly string[],
    /** What the bond gives, on the card of the other hero. */
    gives: {
      kin: (n: number) => `Вместе в городе в начале дня: обоим +${n} к знаниям, раз за партию.`,
      rivals: (n: number) => `Друг против друга в бою: обоим +${n} к удаче на этот бой.`,
      friends: (n: number) => `Вместе в городе в начале дня: обоим +${n} к боевому духу до следующего боя, раз за партию.`,
      mentor: (n: number, pupil: string) => `Вместе в городе в начале дня: ${pupil} получает ${n} опыта, раз за партию.`,
    },
    ransom: (percent: number) => (percent === 50 ? "Если один взял другого в плен, выкуп вдвое дешевле." : `Если один взял другого в плен, выкуп стоит ${percent}% цены.`),
    occasions: { battle: "перед боем", town: "в городе" },
    title: (kind: string, occasion: string) => `${kind} · ${occasion}`,
    /** What the meeting has given, in the window of its scene. */
    given: {
      kin: (n: number) => `Обоим +${n} к знаниям`,
      rivals: (n: number) => `Обоим +${n} к удаче на этот бой`,
      friends: (n: number) => `Обоим +${n} к боевому духу до следующего боя`,
      mentor: (pupil: string, exp: number) => `${pupil}: опыт +${exp}`,
    },
    close: "Дальше",
    line: (name: string, text: string) => `${name}: «${text}»`,
    /** One line for each hero of a pair, in the order of the table (HERO_BONDS): before a battle of the two, and in a town. */
    scenes: {
      vaneKin: {
        battle: ["Мы одной крови, Велимир. Но крепость учила меня не отступать, и перед тобой не отступлю.", "Я читал по воде, что мы встретимся. Жаль, круги не сказали, что с мечами в руках."],
        town: ["Твои озёра тихи, а у меня на стенах всю ночь перекликались дозорные. Как тебе спится в тишине?", "Крепко спится. А ты расскажи, каково идти первой: одной фамилии мало, пора узнать друг друга."],
      },
      craneKin: {
        battle: ["Уйми своих кабанов, Ольгерд. Мне потом перевязывать и твоих людей, и моих.", "Вот и держи бинты наготове, Торвальд. Вепрь не спрашивает, чья родня у него на пути."],
        town: ["Показывай плечо. Крейны вечно уверяют, что это царапина.", "Это и есть царапина. Ладно, лечи, а я расскажу, как загнал того секача."],
      },
      coleBrand: {
        battle: ["Твою стену щитов я уже разложил на столе, Ратмир. Крошки показали, где в ней щель.", "Крошки не держат удар, учитель. А щиты, что я кую, держат."],
        town: ["Стена хороша, пока знаешь, где ей стоять. Садись к столу, посчитаем.", "Посчитаем. А потом зайдём в кузницу, и вы узнаете, сколько весит щит."],
      },
      craneLark: {
        battle: ["Не спеши, Агния. Стрела, пущенная в сердцах, летит мимо.", "Пока вы терпите, наставник, я уже целюсь."],
        town: ["Сядь и досчитай до десяти. Потом ещё раз, медленно.", "Я досчитала до пяти. Для меня это подвиг, разве нет?"],
      },
      renRowan: {
        battle: ["Я долго молчал, Лада. Теперь послушай.", "Пока вы копите свою тишину, учитель, моя гроза уже здесь."],
        town: ["Помолчи со мной. Гром не рождается в болтовне.", "Хорошо, молчу. Но если за окном громыхнёт, это почти наверняка не я."],
      },
      holtThorn: {
        battle: ["Тетивы проверены с утра. Посмотрим, долетит ли твоя птица раньше болта.", "Болт летит только прямо. А мой сокол умеет выбирать."],
        town: ["Мишень на воротах, двадцать выстрелов. Проигравшая чистит оружие.", "Мишени стоят смирно, Ивета. Давай лучше, кто первой заметит гонца на дороге."],
      },
      reedMoss: {
        battle: ["Замёрз, Всеслав? Я принёс тебе тепла, сколько унесёшь.", "Огонь шипит и гаснет, алхимик. А мой лёд и летом не тает."],
        town: ["Снова у камина? Я думал, ты боишься растаять.", "Сижу, чтобы ты опять не спалил дом. Говорят, одна мастерская уже была."],
      },
      larkRowan: {
        battle: ["Моя стрела будет у цели, пока твоя туча ещё хмурится.", "Свет быстр, спору нет. Только гром всё равно услышат последним."],
        town: ["Выйдем за стены и ударим по сухой ветле. Чья молния первой?", "Идёт. Только не проси потом считать твою стрелу за молнию."],
      },
      fenCrane: {
        battle: ["Болота помнят мою стаю, Крейн. Твоим вепрям тут тесно.", "Вепрь не уступает тропу, Фен. Ни тебе, ни твоим волкам."],
        town: ["После твоих кабанов по гати не пройти: всё перерыто.", "А после твоей стаи пропала вся дичь. Поделим болото по старой гати?"],
      },
      haleBriar: {
        battle: ["Ты ещё должна мне за ту переправу, Злата. Не думай, что бой это спишет.", "Запиши в долги, казначей. Разойдёмся живыми, проведу тебя короткой тропой даром."],
        town: ["Твои тропы сберегли мне целый обоз. Это стоит хорошего ужина.", "Ужин принимаю. А где спрятана казна, так и быть, не спрошу."],
      },
    } as Record<string, { battle: [string, string]; town: [string, string] }>,
  },

  /** The stages of the creature lines by their number: the sign on a stack's picture, none for a base creature (docs/mechanics/creature-growth-paths.md). */
  stages: { signs: ["", "I", "II", "III"] } as { signs: string[] },
  /** The directions in which a stack advances, by id. */
  directions: { onslaught: "Натиск", fortitude: "Стойкость" } as Record<string, string>,

  /** A stack with all the experience of its stage: the sign on its picture and the words under the row. */
  ready: {
    sign: "▲",
    words: "можно развить",
    list: (names: string) => `▲ можно развить: ${names}`,
  },

  /** The tree of a creature line, opened from the card of a stack. */
  lineTree: {
    open: "Дерево линии",
    title: (base: string) => `Линия: ${base}`,
    base: "База",
    stage: (sign: string) => `Ступень ${sign}`,
    passed: "✓ пройдено",
    current: "● сейчас",
    close: "Закрыть",
  },

  /** Authority: the limit of the weight of the advanced stacks a hero leads (docs/mechanics/creature-growth-paths.md). */
  authority: {
    line: (weight: number, limit: number) => `Власть ${weight} из ${limit}`,
    /** A line of one hero where two stand on the screen. */
    hero: (name: string, line: string) => `${name}: ${line}`,
    afterAdvance: (weight: number, limit: number) => `Власть после развития: ${weight} из ${limit}`,
    afterReplenish: (weight: number) => `после пополнения ${weight}`,
    afterMove: (weight: number) => `после передачи ${weight}`,
    afterJoin: (weight: number) => `после присоединения ${weight}`,
    /** Beside a number that would pass the Authority: said, not only coloured. */
    tooHeavy: "не поместится",
    stackTakes: (weight: number) => `выбранный отряд занимает ${weight}`,
    swapOne: "Число на отряде — Власть после обмена с ним",
    swapTwo: (first: string, second: string) => `Числа на отряде — Власть после обмена с ним: ${first} · ${second}`,
    join: (line: string, after: string) => ` ${line}, ${after}.`,
    lastStack: "Последний отряд героя: хотя бы одно существо должно остаться с ним",
    partTitle: "Сколько передать",
    partGo: "Передать",
    partText: (most: number, all: number) => `Весь отряд не поместится во Власть героя: из ${all} можно передать не больше ${most}.`,
    stayed: (town: string, count: number) => `${town}: ${count} остались в гарнизоне, герою не хватило мест или Власти`,
    joinPart: (count: number, leave: number) => ` Власти героя хватит на ${count}, остальные уйдут: ${leave}.`,
    restBeaten: (count: number) => `Вместе с городом пали и защитники, которым не нашлось места в бою: ${count}.`,
  },

  /**
   * The levels of stacks: the number stands on a stack's picture, these words on its card. The level of a stack is always
   * «отряд, ур. N», the number on the line of its «ур.», that of creatures «существа N уровня»;
   * the two sentences that differ are named in stackLevels.test.ts.
   */
  levels: {
    /** The level and the sign of the stage in words after a stack's name and number: read aloud, and in a list of stacks. */
    marked: (stack: string, level: number, sign: string) => `${stack}\u00a0— отряд, ур.\u00a0${level}${sign && `, ступень ${sign}`}`,
    stage: (sign: string, direction: string) => `, ступень ${sign}${direction && ` «${direction}»`}`,
    level: (level: number, stage: string, gives: string) => `Отряд, ур.\u00a0${level}${stage}: ${gives}`,
    none: (first: number) => `прибавок нет, первая с ур.\u00a0${first}`,
    bonuses: { attack: "атака", defense: "защита", morale: "боевой дух" },
    next: (exp: number, level: number, left: number) => `Опыт ${exp}, до ур.\u00a0${level} ещё ${left}`,
    atLimit: (exp: number) => `Опыт ${exp}, больше ступень не вмещает: отряд готов к развитию`,
    full: (exp: number) => `Опыт ${exp}, больше отряд не наберёт`,
    reserve: (exp: number, limit: number) => `Опыт ${exp} из ${limit}, выше отряд не растёт`,
    // Before a merge that costs a stack an increase or the readiness for its next stage.
    askTitle: "Отряд потеряет опыт",
    loss: (creature: string, from: number, to: number, readiness: boolean) => `${creature}: отряд, ур.\u00a0${from} → ${to}${readiness ? ", к развитию больше не готов" : ""}`,
    askText: "Опыт разделится на всех бойцов отряда. Объединить?",
    merge: "Объединить",
    /** The lines of the result window: the stacks with a new level, and those that wait for their next stage. */
    risen: (stacks: string) => `Выросли: ${stacks}.`,
    risenStack: (creature: string, level: number) => `${creature}\u00a0— отряд, ур.\u00a0${level}`,
    ready: (stacks: string) => `Отряд готов к развитию: ${stacks}.`,
  },

  info: {
    hero: (level: number, exp: number, mp: number, maxMp: number, army: string) =>
      `Уровень ${level}, опыт ${exp}\nОчки движения: ${mp} / ${maxMp}\n\nАрмия:\n${army}`,
    armySlot: (creature: string, count: number) => `${creature}: ${count}`,
    /** A stack as another player sees it: an exact number or a size word. */
    armySlotText: (creature: string, size: string) => `${creature}: ${size}`,
    town: (owner: string) =>
      `Владелец: ${owner}.\n\nЭкран города (постройки, найм существ, гильдия магов) — следующий этап разработки.`,
    neutralTown: "нейтральный",
    /** The threat a wandering stack poses to the selected hero, by threatLevel (0 = weakest … 5 = deadliest). */
    threat: [
      "Угроза: ничтожная — лёгкая добыча.",
      "Угроза: малая — противник заметно слабее.",
      "Угроза: умеренная — противник чуть слабее.",
      "Угроза: серьёзная — противник чуть сильнее.",
      "Угроза: высокая — противник намного сильнее.",
      "Угроза: смертельная — лучше обойти стороной.",
    ],
    /** Whether beating a wandering stack brings the selected hero's stacks experience. */
    packTeaches: "Победа принесёт опыт отрядам.",
    packTeachesNothing: "Победа не принесёт опыта отрядам: враг слишком слаб.",
    /** A mine another player or nobody owns, with a stack beside its entrance. */
    mineGuarded: "Под охраной: шахту не занять без боя.",
  },

  battle: {
    victoryTitle: "Победа!",
    defeatTitle: "Поражение",
    victoryText: (hero: string, exp: number, ours: string, theirs: string) =>
      `${hero} одерживает победу. Опыт: +${exp}.\n\nВаши потери: ${ours}.\nПотери врага: ${theirs}.`,
    defeatText: (hero: string, theirs: string) => `${hero} пал в бою, армия героя уничтожена.\n\nПотери врага: ${theirs}.`,
    // The beaten hero lives on (captured or got away): the line about it follows.
    defeatHeroLivesText: (hero: string, theirs: string) => `Армия героя ${hero} разбита.\n\nПотери врага: ${theirs}.`,
    // The hero left the battle and lives: what became of the army is said.
    retreatText: (hero: string, theirs: string) => `${hero} отступает с поля боя: армия потеряна, но сам герой уходит живым.\n\nПотери врага: ${theirs}.`,
    surrenderText: (hero: string, cost: number, theirs: string) => `${hero} сдаётся и откупается за ${cost} золота. Уцелевшее войско уходит вместе с героем.\n\nПотери врага: ${theirs}.`,
    // The human's side is a town garrison with no hero: the texts name the garrison and its town.
    garrisonVictoryText: (town: string, ours: string, theirs: string) =>
      `Гарнизон города ${town} отбил штурм, и стены устояли.\n\nВаши потери: ${ours}.\nПотери врага: ${theirs}.`,
    garrisonDefeatText: (town: string, theirs: string) =>
      `Гарнизон города ${town} не выдержал натиска — город переходит к врагу.\n\nПотери врага: ${theirs}.`,
    loss: (creature: string, count: number) => `${creature}: ${count}`,
    toMap: "На карту",
    // While the battlefield and the creatures' pictures load (the battle waits behind it).
    loading: "Готовим поле боя…",
    // A creature's picture could not be loaded: another one, or a plain token, stands in its place.
    figuresMissing: (names: string) => `Не загрузились фигуры: ${names}. Вместо них показаны запасные.`,
    round: (n: number) => `Раунд ${n}`,
    // The tactics phase before round 1 («Тактика: начать бой»).
    tacticsStart: "Тактика: начать бой",
    tacticsTitle: "Расстановка войск",
    log: {
      // Spells, abilities, morale and luck; a hero's cast names its side and hero, a creature's its stack.
      heroCast: (hero: string, spell: string, affected: number) =>
        affected > 0 ? `${hero} читает «${spell}» — чары настигают отряды: ${affected}.` : `${hero} читает «${spell}».`,
      creatureCast: (who: string, spell: string, affected: number) =>
        affected > 0 ? `${Fighter(who)} творит «${spell}» — чары настигают отряды: ${affected}.` : `${Fighter(who)} творит «${spell}».`,
      spellResisted: (who: string) => `${Fighter(who)} стряхивает чары: заклинание прошло мимо.`,
      effectApplied: (who: string, rounds: number | null) =>
        rounds === null ? `${Fighter(who)} попадает под чары до самого конца боя.` : `${Fighter(who)} попадает под чары на ${rounds} р.`,
      effectExpired: (who: string, spell: string) => `${Fighter(who)}: чары «${spell}» рассеялись.`,
      // A breath along a line: who breathed what, then a line for every stack on it.
      breathed: (who: string, element: string) => `${Fighter(who)} выдыхает ${element} вдоль линии.`,
      breathHit: (element: string, whom: string, damage: number, killed: number) => `Дыхание (${element}) задевает ${fighter(whom, "whom")}: урон ${damage}${killedPart(killed)}.`,
      breathImmune: (element: string, whom: string) => `Дыхание (${element}) не берёт ${fighter(whom, "whom")}.`,
      breathEffect: { ice: (who: string) => `${Fighter(who)} скован${isMachine(who) ? "а" : ""} холодом и до конца своего хода ходит медленнее.`, acid: (who: string) => `Кислота разъедает доспехи: ${fighter(who)} теряет часть защиты.` } as Record<string, (who: string) => string>,
      breathEffectEnded: { ice: (who: string) => `${Fighter(who)}: холод отступил.`, acid: (who: string) => `${Fighter(who)}: кислота больше не действует.` } as Record<string, (who: string) => string>,
      burned: (who: string, damage: number, killed: number) => `${Fighter(who)} обжигается на горящей земле: урон ${damage}${killedPart(killed)}.`,
      unitSummoned: (who: string, count: number) => `Зов героя услышан: на поле выходит ${fighter(who)} (${count}).`,
      unitResurrected: (who: string, count: number) => `${Fighter(who)} поднимается вновь: в строй вернулось ${count}.`,
      obstacleCreated: (obstacle: string) => `Поле боя меняется: появляется ${obstacle}.`,
      obstacleRemoved: (obstacle: string) => `С поля боя исчезает ${obstacle}.`,
      /** A creature ability changed the fight: the ability's name from ru.abilities, and the unit it acted on, if any. */
      abilityTriggered: (who: string, ability: string, whom: string | null) =>
        whom ? `${Fighter(who)} пускает в ход «${ability}» против ${fighter(whom, "ofWhom")}.` : `${Fighter(who)} пускает в ход «${ability}».`,
      healed: (who: string, hp: number, raised: number) =>
        raised > 0 ? `${Fighter(who)} залечивает раны (+${hp} здоровья), снова в строю: ${raised}.` : `${Fighter(who)} залечивает раны (+${hp} здоровья).`,
      moraleGood: (who: string) => `${Fighter(who)} рвётся в бой и действует ещё раз.`,
      moraleBad: (who: string) => `${Fighter(who)} в растерянности и упускает свой ход.`,
      luckGood: (who: string) => `${Fighter(who)} бьёт на редкость метко: урон вырос.`,
      luckBad: (who: string) => `${Fighter(who)} бьёт неудачно: урон упал.`,
      partDestroyed: (part: string) => `Обломки осыпаются: ${part} разрушена до основания.`,
      /** A spell shook the fortification (the quake): the parts it damaged, comma-separated. */
      wallsShaken: (parts: string) => `Земля содрогается, по кладке бегут трещины: ${parts}.`,
      gateDestroyed: "Створки ворот разбиты в щепки: путь в город открыт.",
      tacticsStarted: (columns: number) => `Полоса расстановки до первого раунда: ${columns} кол. от края поля.`,
      tacticsEnded: "Войска расставлены, начинается бой.",
      bannerPassed: (hero: string, who: string) => `Герой ${hero} передаёт знамя ${fighter(who, "toWhom")}.`,
      /** `own` and `enemy`: the change of morale for the side of the banner and for the other one. */
      bannerFallen: (hero: string, who: string, own: number, enemy: number) =>
        `Герой ${hero} теряет знамя: оно пало вместе с ${fighter(who, "withWhom")}! Боевой дух до конца боя: у его войска ${own > 0 ? "+" : "−"}${Math.abs(own)}, у противника ${enemy > 0 ? "+" : "−"}${Math.abs(enemy)}.`,
      // Leaving a battle (side 0 attacks, side 1 defends).
      heroRetreated: (side: 0 | 1) =>
        side === 0 ? "Герой нападающих спасается бегством, его войско остаётся на поле." : "Герой обороняющихся спасается бегством, его войско остаётся на поле.",
      heroSurrendered: (side: 0 | 1, cost: number) =>
        `${side === 0 ? "Герой нападающих" : "Герой обороняющихся"} откупается: ${cost} зол. уходят противнику, армия уводится с поля.`,
      // War machines and the siege.
      tentHealed: (who: string, hp: number) => `Лекари перевязывают раненых: ${fighter(who)} получает +${hp} здоровья.`,
      catapultFired: (aim: string, hit: boolean, struck: string, damage: number) => {
        const where = hit ? `камень попадает в цель (${aim})` : `камень летит мимо цели (${aim}) и бьёт: ${struck}`;
        return damage > 0 ? `Катапульта: ${where}, урон кладке ${damage}.` : `Катапульта: ${where}, кладка выдерживает.`;
      },
      towerShot: (whom: string, damage: number, killed: number) =>
        `Стрелы с городской башни ранят ${fighter(whom, "whom")}: урон ${damage}${killedPart(killed)}.`,
    },
    /** Names of the parts of a town's fortification a catapult can aim at. */
    siegeParts: {
      upper: "верхняя стена",
      upperMiddle: "стена над воротами",
      lowerMiddle: "стена под воротами",
      lower: "нижняя стена",
      gate: "ворота",
      keep: "главная башня",
      upperTower: "верхняя башня",
      lowerTower: "нижняя башня",
    } as Record<string, string>,
    strike: (who: string, verb: "retaliate" | "shoot" | "attack", whom: string, damage: number, killed: number, surround = 0) => {
      const act = verb === "retaliate" ? "отвечает" : `${verb === "shoot" ? "стреляет в" : "атакует"} ${fighter(whom, "whom")}`;
      const helped = surround > 0 ? ` (окружение +${surround}%)` : "";
      return `${Fighter(who)} ${act}: урон ${damage}${killedPart(killed)}${helped}.`;
    },
    died: (who: string) => `${Fighter(who)} уничтожен${isMachine(who) ? "а" : ""}.`,
    healBadge: (hp: number) => `+${hp}`,
    moraleGoodBadge: "Порыв",
    moraleBadBadge: "Растерян",
    luckGoodBadge: "Удача",
    luckBadBadge: "Неудача",
    waits: (who: string) => `${Fighter(who)} выжидает.`,
    defends: (who: string) => `${Fighter(who)} занимает оборону.`,
    waitBadge: "Ждёт",
    defendBadge: "Защита",
    // The battle panel's spell buttons («Колдовать»).
    cast: "Колдовать",
    cancelCast: "Отмена",
    castBlocked: {
      noBook: "Нет книги заклинаний",
      noMana: "Не хватает маны ни на одно заклинание",
      done: "Герой уже колдовал в этом раунде",
      notTurn: "Сейчас ход противника",
    },
    /** Spell obstacles and the field's own rocks, by obstacle kind. */
    obstacles: {
      fire: "стена пламени",
      mine: "скрытая мина",
      force: "незримая преграда",
      quicksand: "топкая яма",
      natural: "природная преграда",
      breathFire: "огонь на земле",
    } as Record<string, string>,
    /** Breath along a line by element (BREATH_ELEMENTS): what is breathed out, the effect it leaves on a stack and its line in the card. */
    breath: {
      element: { fire: "огонь", ice: "лёд", acid: "кислота" } as Record<string, string>,
      exhaled: { fire: "огонь", ice: "лёд", acid: "кислоту" } as Record<string, string>,
      effect: { ice: "Холод", acid: "Кислота" } as Record<string, string>,
      does: { ice: (n: number) => `скорость −${Math.abs(n)}%`, acid: (n: number) => `защита −${Math.abs(n)}` } as Record<string, (n: number) => string>,
      /** The stack card: what is left of the supply; the stack stands on burning ground. */
      left: (left: number, max: number) => `${left} / ${max}`,
      leftLabel: "Дыхание",
      kind: (element: string, length: number) => `${element}, ${length} ${counted(length, "клетка", "клетки", "клеток")}`,
      standsInFire: (damage: number) => `Стоит в огне: в конце хода урон ${damage}`,
      standsInFireImmune: "Стоит в огне: он этому отряду не страшен",
      untilTurnEnd: "до конца его хода",
      /** The window of a burning hex and the status line over it. */
      fireName: "Горящая клетка",
      fireEffect: (damage: number) => `Кто войдёт сюда или закончит здесь ход, свой или чужой, получит урон ${damage}, но не больше одного раза за ход. Уязвимым к огню достаётся больше, невосприимчивым — ничего.`,
      fireUntil: (who: string) => `Гаснет, когда начнётся следующий ход отряда «${who}».`,
      fireUntilRound: (n: number) => `Отряда, что дохнул огнём, больше нет. Гореть ещё ${n} ${counted(n, "раунд", "раунда", "раундов")}, считая этот.`,
      fireHint: (damage: number) => `Горящая клетка: урон ${damage}`,
      immuneBadge: "Не берёт",
      /** The aim: the status line, what a line does to its first stack, to the immune and to the own ones, and why it is closed. */
      aimed: (left: number, own: string) => `Выдохнуть вдоль линии · осталось: ${left}${own ? ` · заденет своих: ${own}` : ""}`,
      on: (who: string, blow: string) => `${who} — ${blow}`,
      immune: "не берёт",
      hitsOwn: (who: string, blow: string) => `Заденет своих: ${who} — ${blow}`,
      warnsOwn: (who: string) => `заденет своих: ${who}`,
      closed: "На этой линии нет врага",
      notOnLine: "дыхание туда не достаёт",
      choose: "Наведите указатель в сторону, куда дохнуть",
      chooseTouch: "Коснитесь метки или врага на линии",
    },
    // The battle panel's exits («Бежать», «Сдаться»); the adventure encounter dialog keeps its own «Отступить».
    retreat: "Бежать",
    surrender: "Сдаться",
    surrenderPrice: (gold: number) => `Сдаться — ${gold}`,
    stay: "Остаться",
    // The hero's banner on the field. Whoever carries it is «отряд со знаменем», never «знаменосец»: that is a creature.
    banner: {
      pass: "Передать знамя",
      cancel: "Оставить как есть",
      choose: "Кому передать знамя? Коснитесь своего отряда",
      chooseMouse: "Кому передать знамя? Щёлкните свой отряд",
      give: (who: string) => `Передать знамя отряду «${who}»`,
      notHim: "Этому отряду знамя не передать",
      carries: (hexes: number, attack: number, defense: number) => `Отряд со знаменем героя: свои не дальше ${hexes} кл. получают +${attack} к атаке и +${defense} к защите`,
      idle: "Отряд со знаменем героя, но он под чужой властью: сейчас бонуса знамени нет ни у кого",
      /** Added to the status line for an own stack or a hex in the outlined zone of the own banner. */
      zoneName: "Зона знамени",
      zone: (attack: number, defense: number) => (attack === defense ? `Зона знамени: +${attack} к атаке и защите` : `Зона знамени: +${attack} к атаке и +${defense} к защите`),
      passedBadge: "Знамя",
      fallenBadge: "Знамя пало",
    },
    /** Why «Бежать» or «Сдаться» cannot be pressed now (exitCheck's reasons). */
    exitBlocked: {
      noHero: "Нет героя",
      neutralEnemy: "Против нейтралов нельзя",
      gold: "Не хватает золота",
      notNow: "Сейчас нельзя",
    },
    retreatConfirm: {
      title: "Бежать с поля боя?",
      text: "Войско останется на поле и будет потеряно. Герой сохранит уровень, навыки, артефакты и заклинания и вернётся в таверну своего королевства — его можно будет нанять снова.",
    },
    surrenderConfirm: {
      title: "Сдаться?",
      price: (gold: number) => `Цена: ${gold} золота`,
      treasury: (gold: number) => `В казне: ${gold}`,
      text: "Противник получит золото, а герой уведёт с поля всех уцелевших и вернётся в таверну своего королевства.",
    },
    /** The «…» button and its sheet of the remaining battle commands. */
    more: "…",
    moreTitle: "Ещё команды",
    moreLabel: "Другие команды боя",
    tacticsHint: "Тактика: расставьте отряды в подсвеченных колонках",
    tacticsEnemy: "Противник расставляет войска",
    tacticsPick: (who: string) => `${who}: коснитесь клетки в подсвеченных колонках`,
    tacticsPickMouse: (who: string) => `${who}: щёлкните клетку в подсвеченных колонках`,
    tacticsPlace: (who: string) => `Поставить сюда: ${who}`,
    tacticsOutside: "Сюда нельзя: только подсвеченные колонки",
    tacticsSelect: "Сначала выберите свой отряд",
    /** The first aid tent's aim: the heal the next action would give. */
    tentPreview: (who: string, hp: number) => `Лечение: ${who}, +${hp} здоровья`,
    tentHealthy: (who: string) => `${who}: здоров`,
    /** The catapult's aim: the part, its strength, the hit chance and the shots of this turn. */
    catapultAim: (part: string, hp: number, max: number, percent: number, shots: number) =>
      `Катапульта: ${part} (прочность ${hp}/${max}) · шанс попасть ${percent}% · выстрелов: ${shots}`,
    catapultNoTarget: "Катапульта бьёт только по стенам, воротам и башне",
    heroHint: (name: string) => `${name} · касание — сведения о герое`,
    /** The stack card (long-press, a queue icon, the active-unit line). */
    card: {
      close: "Понятно",
      closeLabel: "Закрыть",
      count: (n: number) => `Численность: ${n}`,
      stat: (now: number, base: number) => (now === base ? `${now}` : `${now} (${base})`),
      health: (hp: number, max: number) => `${hp} / ${max}`,
      shotsLeft: (left: number, max: number) => `${left} / ${max}`,
      shotsSupplied: "∞",
      morale: "Боевой дух",
      luck: "Удача",
      effects: "Действующие чары",
      noEffects: "Чар на отряде нет",
      roundsLeft: (n: number) => `ещё ${n} р.`,
      untilEnd: "до конца боя",
      abilities: "Особенности",
      machine: "Боевая машина",
      machineActs: { ballista: "стреляет", ammoCart: "подвозит стрелы", firstAidTent: "лечит", catapult: "бьёт по стенам" } as Record<string, string>,
      controlledBy: (hero: string) => `Управляет: ${hero}`,
      selfControlled: "Действует сама",
      retaliate: "Может ответить на удар в этом раунде",
      retaliated: "Ответный удар уже использован",
    },
    /** The hero card (a tap on a hero figure, the hero row, the «…» sheet). */
    heroCard: {
      title: (name: string) => `Герой: ${name}`,
      classLevel: (cls: string, level: number) => `${cls}, уровень ${level}`,
      mana: (mana: number, max: number) => `Магия: ${mana} / ${max}`,
      castThisRound: "В этом раунде уже колдовал",
      canCast: "В этом раунде ещё не колдовал",
      spellsCast: "Заклинания этого боя",
      noSpellsCast: "Пока ни одного",
      noBook: "Нет книги заклинаний",
      battleSkills: "Навыки, что работают в бою",
      skillLine: (skill: string, level: string) => `${skill}: ${level}`,
      open: "Герой",
      noHero: "Без героя",
    },
    resistBadge: "Мимо",
    spellBadge: "Чары",
    summonBadge: "Призыв",
    unitHint: (who: string, count: number) => `${who}: ${count} · ПКМ — подробнее`,
    unitHintTouch: (who: string, count: number) => `${who}: ${count} · удержание — подробнее`,
    /** The row «Чем бить»: the types of a strike, and why one cannot be used now. */
    strikeTypes: {
      title: "Чем бить",
      name: { melee: "Ближний бой", shoot: "Выстрел", lineBreath: "Дыхание", creatureCast: "Колдовать" },
      refusal: { enemyNear: "враг рядом", noShots: "нет выстрелов", noUses: { lineBreath: "нет выдохов", creatureCast: "нет чар" }, noTarget: "не до кого достать", controlled: "под чужой властью" },
    },
    /** An aimed strike: its buttons under a finger, and why a target cannot be struck. */
    aim: {
      act: { melee: "Ударить", shoot: "Выстрелить", lineBreath: "Выдохнуть" },
      cancel: "Отмена",
      refused: (who: string, why: string) => `${who}: ${why}`,
      refusal: { tooFar: "не дойти", zone: "держит зона врага", noRoom: "место занято", held: "отряд не может сойти с места", notEnemy: "это не враг", typeRefused: "сейчас не ударить" },
    },
    /** The window of an aimed strike. */
    forecast: {
      blow: (damage: string, kills: string) => `урон ${damage}, погибнет ${kills}`,
      strike: { melee: (blow: string) => `Удар: ${blow}`, shoot: (blow: string) => `Выстрел: ${blow}`, lineBreath: (blow: string) => `Дыхание: ${blow}` },
      answer: (blow: string) => `Ответ врага: ${blow}`,
      hit: (who: string, blow: string) => `Заденет: ${who} — ${blow}`,
      own: (who: string, blow: string) => `Свои: ${who} — ${blow}`,
      stacks: (n: number) => `${n} ${counted(n, "отряд", "отряда", "отрядов")}`,
      holders: (n: number) => `рядом ещё ${n} ${counted(n, "враг", "врага", "врагов")}`,
      /** In the card of the target: everyone else the aimed strike hits. */
      cardTitle: "Удар заденет ещё",
    },
    shoot: (preview: string, shots: number | string) => `Выстрел: ${preview} · стрел: ${shots}`,
    attack: (preview: string) => `Атаковать: ${preview}`,
    moveHere: "Переместиться сюда",
    /** Zones of the enemy: what a move ends in, and the one line of a turn that begins inside one. */
    zone: {
      stops: (who: string) => `Переместиться сюда · остановит враг: ${who}`,
      startsInside: "Рядом враг: можно отойти только на одну клетку",
    },
    /** The lines of the forecast window, one per named cause of a changed damage. */
    strikeTerm: {
      surround: (percent: number) => `Окружение +${percent}%`,
      banner: (percent: number) => `Знамя ${percent > 0 ? "+" : "−"}${Math.abs(percent)}%`,
    },
    /**
     * Relief of the battlefield, by kind (BATTLE_RELIEF): its name, what the window of a hex says it does, the line of a
     * stack's card, and the line of the forecast (a gain comes from the attacker's own hex, a loss from the target's).
     * `n` holds the table's numbers without their signs, `home` the factions at home on this ground.
     */
    relief: {
      forest: {
        name: "Лес",
        effect: (n) => `Выстрел по отряду в лесу наносит на ${n.shotAt}% меньше урона.`,
        under: (n) => `Стоит в лесу: выстрелы по нему на ${n.shotAt}% слабее`,
        term: (percent) => `цель в лесу ${percent}`,
      },
      hill: {
        name: "Холм",
        effect: (n) => `Выстрел с холма наносит на ${n.shotFrom}% больше урона, а удар вблизи по отряду на холме — на ${n.meleeAt}% меньше.`,
        under: (n) => `Стоит на холме: его выстрелы на ${n.shotFrom}% сильнее, удары вблизи по нему на ${n.meleeAt}% слабее`,
        term: (percent, gain) => (gain ? `с холма ${percent}` : `цель на холме ${percent}`),
      },
      swamp: {
        name: "Болото",
        effect: (n, home) => `Шаг в болото стоит ${n.cost} очка хода. Летающие и те, кому болото родное (${home}), тратят 1.`,
        under: (n, home) => `Стоит в болоте: шаг в болото стоит ${n.cost} очка хода, летающим и своим (${home}) — 1`,
        term: (percent) => `болото ${percent}`,
      },
    } as Record<string, ReliefText>,
    forecastLabel: "Прогноз удара",
    preview: (who: string, lo: number, hi: number, kills: string) => `${who} (урон ${lo}–${hi}, погибнет ${kills})`,
    unitInfo: {
      count: (n: number) => `Численность: ${n}`,
      attackDefense: (attack: number, defense: string) => `Атака: ${attack}   Защита: ${defense}`,
      defending: (defense: number, bonus: number) => `${defense} (+${bonus} в обороне)`,
      damage: (min: number, max: number) => `Урон: ${min}–${max}`,
      speedSteps: (speed: number, steps: number) => `Скорость: ${speed}   Ход: ${steps}`,
      health: (hp: number, max: number) => `Здоровье: ${hp} / ${max}`,
      shots: (left: number, max: number) => `Стрелы: ${left} / ${max}`,
      canRetaliate: "Может ответить на удар в этом раунде",
      retaliated: "Ответный удар уже использован",
      /** The dot stays with the name before it: no line begins with one. */
      traits: (heading: string, names: readonly string[]) => `${heading}: ${names.join("\u00a0· ")}`,
    },
  },

  /** Labels of the React interface. */
  ui: {
    locale: "ru-RU",
    /** The line while a hero walks, for a finger and for a mouse. */
    heroMoving: "Герой в пути… (касание — остановить)",
    heroMovingMouse: "Герой в пути… (щелчок — остановить)",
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
      spellbook: "Книга заклинаний",
      adventureOptions: "Параметры приключения (A)",
      systemOptions: "Системные параметры (O, Esc)",
      nextHeroTitle: "Следующий герой (H)",
      nextHero: "След. герой",
      endTurnTitle: "Конец хода (E)",
      endTurn: "Конец хода",
      townSlot: (name: string, builtToday: boolean) => `${name}${builtToday ? " — сегодня здесь уже строили" : ""}`,
      heroSlot: (name: string, asleep: boolean, mp: number, maxMp: number) =>
        `${name}${asleep ? " (спит)" : ""} — очки движения ${mp} / ${maxMp}`,
      levelExp: (level: number, exp: number) => `Уровень ${level} · опыт ${exp}`,
      movePoints: (mp: number, maxMp: number) => `Очки хода ${mp} / ${maxMp}`,
      asleep: "Герой спит: «Следующий герой» его пропускает",
      route: (steps: number, days: number) => `Маршрут: ${steps} шаг. · ${days === 1 ? "дойдёт сегодня" : `дней в пути: ${days}`}`,
      noRoute: "Маршрут не задан",
      mapSeed: (seed: number) => `Карта #${seed}`,
      pickHero: "Выберите героя, чтобы увидеть его отряд",
      /** The only hero is away on an errand or held by another player, or there is none. */
      noHeroHere: "На карте нет вашего героя",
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
      spellbook: "Книга",
      cmd: {
        kingdom: "Королевство",
        spellbook: "Книга",
        sleep: "Спать",
        wake: "Разбудить",
        adventureOptions: "Приключение",
        systemOptions: "Система",
      },
    },
    kingdom: {
      title: "Обзор королевства",
      noHeroes: "Героев нет",
      noTowns: "Городов нет",
    },
    battle: {
      title: (round: number) => `Бой · раунд ${round}`,
      over: "Бой окончен",
      queue: "Очередь ходов",
      wait: "Ждать",
      defend: "Защита",
      auto: "Автобой",
      autoOn: "Автобой: вкл",
      tactic: "Тактика автобоя",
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
      /** The hexes a stack may walk in one turn of a battle. */
      steps: "Ход",
      speedNote: SPEED_NOTE,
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
      battleOptions: "Параметры боя",
      tactic: "Тактика автобоя",
      /** How the computer moves the player's stacks when it plays for him. */
      tactics: {
        guard: { name: "Охранять стрелков", text: "Остальные встают вокруг стрелков так, чтобы враг добирался до них как можно дольше." },
        rush: { name: "Все вперёд", text: "Стрелки стреляют, остальные сразу идут на врага." },
        hunt: { name: "Бить их стрелков", text: "Быстрые и летающие нападают на вражеских стрелков, остальные охраняют своих." },
      } satisfies Record<BattleTactic, { name: string; text: string }>,
      pace: { slow: "Медленно", normal: "Обычно", fast: "Быстро" },
    },
  },
};

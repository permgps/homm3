# Авторы и лицензии ассетов

Графика игры своя, кроме части SVG-иконок интерфейса. Сторонние только эти иконки, звуки, музыка и шрифты (ниже, с лицензиями).

## Собственная графика

| Файлы | Как сделаны |
|---|---|
| `public/assets/terrain/*.webp` (кроме `road.webp`) | Текстуры местности. Нарисованы локально открытой моделью Z-Image Turbo (Tongyi-MAI, лицензия Apache 2.0) по нашим описаниям, без сторонних изображений; яркость выровнена, текстуры сделаны бесшовными (склейка по линии наименьшей разницы) и уменьшены до 512 px. Принадлежат проекту. |
| `public/assets/terrain/road.webp` | Брусчатка дорог. Отрендерена процедурно прежним скриптом `scripts/paint-terrain.mjs` (есть в истории репозитория), без сторонних изображений. Принадлежит проекту. |
| `public/assets/nature/painted.{webp,json}` | Деревья, кусты, валуны, скалы, россыпи камней, пень и бревно с тенями. Нарисованы локально открытой моделью Z-Image Turbo (Tongyi-MAI, лицензия Apache 2.0) по нашим описаниям, без сторонних изображений; вырезаны, поставлены на точку опоры, тени построены по силуэту, собраны в атлас скриптом `scripts/pack-art.mjs`. Принадлежат проекту. |
| `public/assets/relief/painted.{webp,json}` | Горы, пики, холмы, столовые горы, вулканы, кратеры, сталагмиты с тенями. Нарисованы локально открытой моделью Z-Image Turbo (Tongyi-MAI, лицензия Apache 2.0) по нашим описаниям, без сторонних изображений; обработаны так же. Принадлежат проекту. |
| `public/assets/map/painted.{webp,json}` | Шахты, кучки ресурсов, костёр, посещаемые объекты, жилища существ, артефакты на земле, сундук и города на карте с тенями. Нарисованы локально открытой моделью Z-Image Turbo (Tongyi-MAI, лицензия Apache 2.0) по нашим описаниям, без сторонних изображений; обработаны так же. Принадлежат проекту. |
| `public/assets/creatures/*.{webp,json}` | Существа (обе стороны, все анимации боя и тени), боевые машины, части осадных стен, препятствия заклинаний и снаряды, в том числе собственные фигуры вторых вариантов улучшения (осадный арбалетчик, хранитель обета, каменный медведь, друид терний). Отрендерены процедурно скриптом `scripts/paint-creatures.mjs` (`npm run paint:creatures`), без сторонних изображений. Принадлежат проекту. |
| `public/assets/creatures/<существо>.{webp,json}` | Фигуры существ с собственным атласом: источники, инструменты и лицензии перечислены в [docs/credits-creatures.md](docs/credits-creatures.md). |
| `public/assets/ui/painted/*` | Дерево панелей, позолоченные рамки, кнопки, ячейки. Нарисованы локально открытой моделью Z-Image Turbo (Tongyi-MAI, лицензия Apache 2.0) по нашим описаниям, без сторонних изображений; рамки и кнопки собраны в 9-частные картинки для `border-image`, дерево сделано бесшовным. Принадлежат проекту. |
| `public/assets/ui/cursor-{gauntlet,hand,sword}.png` | Курсоры карты и боя. Нарисованы локально открытой моделью Z-Image Turbo (Tongyi-MAI, лицензия Apache 2.0) по нашим описаниям, без сторонних изображений; вырезаны и уменьшены до 32 px. Принадлежат проекту. |
| `public/assets/battle/painted.{webp,json}` | Куски крепостной стены, ворота, башни, обломки и неподвижные препятствия заклинаний (мина, силовое поле, зыбучие пески) с тенями. Нарисованы локально открытой моделью Z-Image Turbo (Tongyi-MAI, лицензия Apache 2.0) по нашим описаниям, без сторонних изображений; вырезаны, тени построены по силуэту, собраны в атлас скриптом `scripts/pack-art.mjs`. Принадлежат проекту. |
| `public/assets/portraits/portraits.{webp,json}` | Портреты всех существ и героев и эмблемы классов героев. Нарисованы локально открытой моделью Z-Image Turbo (Tongyi-MAI, лицензия Apache 2.0) по нашим описаниям, без сторонних изображений; обрезаны, уменьшены и собраны в атлас скриптом `scripts/pack-art.mjs`. Так же сделаны портреты вторых вариантов улучшения: осадного арбалетчика, хранителя обета, каменного медведя и друида терний. Принадлежат проекту. |
| `public/assets/icons/painted.{webp,json}` | Значки заклинаний, вторичных навыков, артефактов, боевых машин, объектов карты и ресурсов; отметки экрана героя (первичные навыки, виды специализаций, силуэты пустых ячеек снаряжения); картинки городов: широкая для списка городов и квадратный значок. Нарисованы локально открытой моделью Z-Image Turbo (Tongyi-MAI, лицензия Apache 2.0) по нашим описаниям, без сторонних изображений; обрезаны, уменьшены и собраны в атлас скриптом `scripts/pack-art.mjs`. Принадлежат проекту. |
| `public/assets/town/order.{webp,json}` | Панорама «Ордена Зари», все постройки (каждый уровень цепочки отдельно, у жилищ сами жилища и их улучшения I, II и III) и значки построек для сетки строительства. Нарисованы локально открытой моделью Z-Image Turbo (Tongyi-MAI, лицензия Apache 2.0) по нашим описаниям, без сторонних изображений; вырезаны, подогнаны под фон и собраны в атлас скриптом `scripts/pack-town-art.mjs`. Принадлежат проекту. |
| `public/assets/town/forest.{webp,json}` | Панорама «Лесного союза», все постройки (каждый уровень цепочки отдельно, у жилищ сами жилища и их улучшения I, II и III) и значки построек для сетки строительства. Нарисованы локально открытой моделью Z-Image Turbo (Tongyi-MAI, лицензия Apache 2.0) по нашим описаниям, без сторонних изображений; вырезаны, подогнаны под фон и собраны в атлас скриптом `scripts/pack-town-art.mjs`. Принадлежат проекту. |
| `public/assets/heroes/*` | Конные герои всех классов в восьми направлениях: шаг, флаг владельца и тень. Отрендерены процедурно скриптом `scripts/paint-heroes.mjs` (`npm run paint:heroes`), без сторонних изображений. Принадлежат проекту. |
| `public/assets/map-objects/*` | Флаг владельца и бродячие отряды существ с тенями (анимированные). Отрендерены процедурно скриптом `scripts/paint-map-objects.mjs` (`npm run paint:objects`), без сторонних изображений. Принадлежат проекту. |
| `public/assets/icons/ranks.{webp,json}` | Значки шестнадцати званий героев. Нарисованы локально открытой моделью Z-Image Turbo (Tongyi-MAI, лицензия Apache 2.0) по нашим описаниям, без сторонних изображений; уменьшены и собраны в атлас скриптом `scripts/pack-art.mjs`. Принадлежат проекту. |
| `public/assets/battle/relief.{webp,json}` | Гексы рельефа поля боя: холмы на семи землях, лес, заснеженный лес, лес на болоте и болото. Нарисованы локально открытой моделью Z-Image Turbo (Tongyi-MAI, лицензия Apache 2.0) по нашим описаниям, без сторонних изображений; холмы вырезаны из ровного фона, лес и болото обрезаны по гексу, уменьшены и собраны в атлас скриптом `scripts/pack-art.mjs`. Принадлежат проекту. |
| `public/assets/battle/banner.{webp,json}` | Знамя героя на поле боя (древко с бахромой и серое полотнище, которое игра красит в цвет игрока) и значок передачи знамени. Нарисованы локально открытой моделью Z-Image Turbo (Tongyi-MAI, лицензия Apache 2.0) по нашим описаниям, без сторонних изображений; вырезаны из ровного фона, полотнище отделено от древка, уменьшены и собраны в атлас скриптом `scripts/pack-art.mjs`. Принадлежат проекту. |
| `public/assets/icons/medals.{webp,json}` | Три медали за победу (бронзовая, серебряная, золотая). Нарисованы локально открытой моделью Z-Image Turbo (Tongyi-MAI, лицензия Apache 2.0) по нашим описаниям, без сторонних изображений; вырезаны из ровного фона, уменьшены и собраны в атлас скриптом `scripts/pack-art.mjs`. Принадлежат проекту. |
| `public/assets/icons/{kingdom,underground,quest,spellbook,adventure,fullscreen,built}.svg` | Иконки кнопок правой панели и мобильной панели и молоток «сегодня уже строили» в списке городов, нарисованы вручную. Принадлежат проекту. |

## Иконки (game-icons.net, CC BY 3.0: указание авторства обязательно)

Иконки из https://game-icons.net, лицензия Creative Commons Attribution 3.0 — https://creativecommons.org/licenses/by/3.0/.
Изменения: удалён фоновый квадрат, цвет задаётся при отрисовке.

| Файл | Иконка | Автор |
|---|---|---|
| `icons/end-turn.svg` | sands-of-time | Lorc |
| `icons/battle.svg` | crossed-swords | Lorc |
| `icons/town.svg` | castle | Lorc |
| `icons/hero.svg` | visored-helm | Lorc |
| `icons/sleep.svg` | sleepy | Lorc |
| `icons/map.svg` | treasure-map | Lorc |
| `icons/move.svg` | footprint | Lorc |
| `icons/chest.svg` | swap-bag | Lorc |
| `icons/mine.svg` | mining | Lorc |
| `icons/settings.svg` | cog | Lorc |

## Звук

| Файлы | Автор | Источник | Лицензия |
|---|---|---|---|
| `sfx/step00.mp3`, `sfx/step01.mp3`, `sfx/step02.mp3`, `sfx/step03.mp3`, `sfx/step04.mp3`, `sfx/coins.mp3`, `sfx/wood.mp3`, `sfx/ore.mp3`, `sfx/door.mp3`, `sfx/page.mp3`, `sfx/chest.mp3` | Kenney | RPG Audio — https://opengameart.org/content/50-rpg-sound-effects | CC0 1.0 |
| `sfx/click.mp3`, `sfx/confirm.mp3`, `sfx/error.mp3`, `sfx/open.mp3`, `sfx/close.mp3` | Kenney | Interface Sounds — https://opengameart.org/content/interface-sounds | CC0 1.0 |
| `sfx/monster.mp3`, `sfx/battle.mp3`, `sfx/magic.mp3`, `sfx/pickup.mp3` | artisticdude | RPG Sound Pack — https://opengameart.org/content/rpg-sound-pack | CC0 1.0 |
| `sfx/recruit.mp3`, `sfx/build.mp3`, `sfx/castAir.mp3`, `sfx/castFire.mp3`, `sfx/hit_human.mp3`, `sfx/hit_beast.mp3`, `sfx/hit_flier.mp3`, `sfx/hit_large.mp3`, `sfx/hit_undead.mp3`, `sfx/death_human.mp3`, `sfx/death_beast.mp3`, `sfx/death_flier.mp3`, `sfx/death_large.mp3`, `sfx/death_undead.mp3` | rubberduck | 80 CC0 RPG SFX — https://opengameart.org/content/80-cc0-rpg-sfx | CC0 1.0 |
| `sfx/levelUp.mp3` | WobbleBoxx Workshop | Level up, power up, Coin get (13 Sounds) — https://opengameart.org/content/level-up-power-up-coin-get-13-sounds | CC0 1.0 |
| `sfx/castEarth.mp3` | qubodup | Earth Element Magic Spell — https://opengameart.org/content/earth-element-magic-spell | CC0 1.0 |
| `sfx/castWater.mp3` | artisticdude | Freeze Spell — https://opengameart.org/content/freeze-spell-0 | CC0 1.0 |
| `sounds/breath_fire.mp3`, `sounds/burn.mp3` (треск пламени) | AntumDeluge | Fire Crackling — https://opengameart.org/content/fire-crackling | CC0 1.0 |
| `sounds/breath_fire.mp3`, `sounds/breath_ice.mp3` (поток воздуха) | rubberduck | 100 CC0 SFX #2 — https://opengameart.org/content/100-cc0-sfx-2 | CC0 1.0 |
| `sounds/breath_ice.mp3` (треск льда) | IgnasD | Ice breaking/shattering — https://opengameart.org/content/ice-breakingshattering | CC0 1.0 |
| `sounds/breath_acid.mp3` | rubberduck | 40 CC0 water / splash / slime SFX — https://opengameart.org/content/40-cc0-water-splash-slime-sfx | CC0 1.0 |

Все звуки переконвертированы в MP3 (ffmpeg, не длиннее двух секунд), чтобы работать во всех браузерах.

## Музыка

| Файл | Автор | Источник | Лицензия |
|---|---|---|---|
| `music/town-theme.mp3` | cynicmusic | Town Theme RPG — https://opengameart.org/content/town-theme-rpg | CC0 1.0 |
| `music/town-order.mp3` | Will Carpenter | Castle Town — https://opengameart.org/content/castle-town | CC0 1.0 |
| `music/town-forest.mp3` | nene | Beautiful Forest (orchestra) — https://opengameart.org/content/beautiful-forest-orchestra | CC0 1.0 |

Музыка городов переконвертирована в MP3 (ffmpeg, один канал).

## Шрифты

| Шрифт | Автор | Лицензия |
|---|---|---|
| Alegreya, Alegreya SC (пакеты `@fontsource`) | Huerta Tipográfica | SIL Open Font License 1.1 |

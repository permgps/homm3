# Авторы и лицензии ассетов

Все ассеты временные: они нужны для прототипа и будут заменены собственными.

## Графика

| Файлы | Автор | Источник | Лицензия |
|---|---|---|---|
| `public/assets/atlas/medieval@2x.png`, `assets-src/kenney-medieval-rts/*` | Kenney (kenney.nl) | Medieval RTS — https://opengameart.org/content/medieval-rts-120 | CC0 1.0 |
| `public/assets/ui/cursor*.png` | Kenney (kenney.nl) | UI Pack: RPG Expansion — https://opengameart.org/content/ui-pack-rpg-extension | CC0 1.0 |

## Собственная графика

| Файлы | Как сделаны |
|---|---|
| `public/assets/terrain/*.webp` | Текстуры местности и дорог. Нарисованы процедурно скриптом `scripts/paint-terrain.mjs` (`npm run paint`), без сторонних изображений. Принадлежат проекту. |
| `public/assets/nature/nature.{webp,json}` | Деревья, кусты, валуны, скалы и их тени. Отрендерены процедурно скриптом `scripts/paint-nature.mjs` (`npm run paint:nature`), без сторонних изображений. Принадлежат проекту. |
| `public/assets/relief/relief.{webp,json}` | Горы, холмы, столовые скалы, вулканы, кратеры, сталагмиты. Тот же скрипт, группа `relief`. Принадлежат проекту. |
| `public/assets/creatures/*.{webp,json}` | Существа (обе стороны, все анимации боя и тени), боевые машины, части осадных стен, препятствия заклинаний и снаряды. Отрендерены процедурно скриптом `scripts/paint-creatures.mjs` (`npm run paint:creatures`), без сторонних изображений. Принадлежат проекту. |
| `public/assets/ui/painted/*` | Дерево панелей, позолоченные рамки, бронзовые кнопки, ячейки. Нарисованы процедурно скриптом `scripts/paint-ui.mjs` (`npm run paint:ui`), без сторонних изображений. Принадлежат проекту. |
| `public/assets/portraits/portraits.{webp,json}` | Портреты всех существ и героев и эмблемы классов героев. Отрендерены процедурно скриптом `scripts/paint-portraits.mjs` (`npm run paint:portraits`), без сторонних изображений. Принадлежат проекту. |
| `public/assets/icons/game.{webp,json}` | Значки заклинаний, вторичных навыков, артефактов, боевых машин, объектов карты и городов. Отрендерены процедурно скриптом `scripts/paint-icons-game.mjs` (`npm run paint:icons`), без сторонних изображений. Принадлежат проекту. |
| `public/assets/town/*` | Панорамы городов обеих фракций, все постройки (каждый уровень цепочки отдельно), их флаги, дым и вода, тени и значки построек для сетки строительства. Отрендерены процедурно скриптом `scripts/paint-town.mjs` (`npm run paint:town`), без сторонних изображений. Принадлежат проекту. |
| `public/assets/heroes/*` | Конные герои всех классов в восьми направлениях: шаг, флаг владельца и тень. Отрендерены процедурно скриптом `scripts/paint-heroes.mjs` (`npm run paint:heroes`), без сторонних изображений. Принадлежат проекту. |
| `public/assets/map-objects/*` | Объекты карты, жилища существ, артефакты на земле, сундук, флаг владельца, города на карте и бродячие отряды существ с тенями. Отрендерены процедурно скриптом `scripts/paint-map-objects.mjs` (`npm run paint:objects`), без сторонних изображений. Принадлежат проекту. |
| `public/assets/icons/{kingdom,underground,quest,spellbook,adventure,fullscreen}.svg` | Иконки кнопок правой панели и мобильной панели, нарисованы вручную. Принадлежат проекту. |

## Иконки (game-icons.net, CC BY 3.0: указание авторства обязательно)

Иконки из https://game-icons.net, лицензия Creative Commons Attribution 3.0 — https://creativecommons.org/licenses/by/3.0/.
Изменения: удалён фоновый квадрат, цвет задаётся при отрисовке.

| Файл | Иконка | Автор |
|---|---|---|
| `icons/gold.svg` | two-coins | Delapouite |
| `icons/wood.svg` | wood-pile | Delapouite |
| `icons/ore.svg` | stone-pile | Delapouite |
| `icons/crystal.svg` | crystal-growth | Lorc |
| `icons/gems.svg` | cut-diamond | Lorc |
| `icons/sulfur.svg` | powder | Lorc |
| `icons/mercury.svg` | drop | Lorc |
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
| `sfx/step00–04, coins, wood, ore, door, page, chest` | Kenney | RPG Audio — https://opengameart.org/content/50-rpg-sound-effects | CC0 1.0 |
| `sfx/click, confirm, error, open, close` | Kenney | Interface Sounds — https://opengameart.org/content/interface-sounds | CC0 1.0 |
| `sfx/monster, battle, magic, pickup` | artisticdude | RPG Sound Pack — https://opengameart.org/content/rpg-sound-pack | CC0 1.0 |

Все звуки переконвертированы в MP3 (ffmpeg), чтобы работать во всех браузерах.

## Музыка

| Файл | Автор | Источник | Лицензия |
|---|---|---|---|
| `music/town-theme.mp3` | cynicmusic | Town Theme RPG — https://opengameart.org/content/town-theme-rpg | CC0 1.0 |

## Шрифты

| Шрифт | Автор | Лицензия |
|---|---|---|
| Alegreya, Alegreya SC (пакеты `@fontsource`) | Huerta Tipográfica | SIL Open Font License 1.1 |

# Difficulty: five levels, starting resources of the human and the computer players, the computer's income and its behaviour by level

> Roadmap stage 8 · T-81 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-08

This brief fixes what the difficulty chosen at the new-game setup changes: the resources each player starts with, the computer players' daily income and the computer's behaviour on the adventure map and in battle. The implementation builds the starting resources (`STARTING_RESOURCES_BY_DIFFICULTY`, read by `generateGame`), the computer's income by level (applied at the day start, `startNewDay`) and the persisted `GameState.session.difficulty`; the implementation reads the behaviour parameters of `AI_DIFFICULTY` in the adventure AI (`adventure-ai.md`). A number from the reference game sits next to a link to its wiki page; a number of our own is marked `our value`, a number the user fixed `fixed by the user (CL-…)`, and a test input `example`.

## How the reference game does it

- **Five levels.** The player picks one of five difficulty levels before a game; each carries a rating: easy **80** %, normal **100** %, hard **130** %, expert **160** % and impossible **200** % ([difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level)). The rating also multiplies the score of a won game: **0.8**, **1.0**, **1.3**, **1.6**, **2.0** ([score](https://heroes.thelazy.net/index.php/Score)). The original manual says the setting controls the computer opponents' starting resources and their artificial intelligence ([original manual](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual), scenario selector). The normal level, the second of five, is the standard game.
- **Starting resources of the human player** fall as the level rises: each of the four rare resources (mercury, sulfur, crystal, gems) **15**, **10**, **7**, **4**, **0**; wood and ore each **30**, **20**, **15**, **10**, **0**; gold **30000**, **20000**, **15000**, **10000**, **0** for easy, normal, hard, expert, impossible ([difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level), resources table).
- **Starting resources of a computer player** rise with the level: each rare resource **2**, **4**, **7**, **7**, **7**; wood and ore each **5**, **10**, **15**, **15**, **15**; gold **5000**, **7500**, **10000**, **10000**, **10000** ([difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level)).
- **Town income at the start**: a human's starting town brings **500** gold a day on every level; a computer's **375**, **500**, **500**, **625**, **750** ([difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level)) — the computer's hall income follows its gold bonus below (**500** × 75 %, 100 %, 100 %, 125 %, 150 %, derived).
- **Computer income bonus.** On top of its normal income a computer player gets a bonus on every resource for the whole game: gold **−25** %, **0**, **0**, **+25** %, **+50** %; wood and ore **0**, **0**, **0**, **+39** %, **+53** %; each rare resource **0**, **0**, **0**, **+14** %, **+28** % for easy … impossible. The bonus is worked out from the computer's weekly income of each resource (none without income) and paid out evenly over the week's days, rounded to whole units ([difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level), with a worked example of **34** wood a week giving **18** more on impossible).
- **Computer behaviour by level** ([difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level), AI behaviour; the same page and [AI behaviour](https://heroes.thelazy.net/index.php/AI_Behavior) add a random personality — builder, warrior or explorer — per computer player):
  - *Easy*: its heroes walk into enemy land even near enemy heroes; they underestimate an enemy hero's strength when deciding to attack; it builds in its towns once every **2** days; its dwellings never outrank the strongest dwelling any human owns, and it never raises a level-**7** dwelling; its heroes do not take neutral stacks that offer to join; its heroes do not pass armies or artifacts to each other; in battle its stacks never wait and always rush to attack; it hires no hero while **9** or more heroes of all players stand on the map.
  - *Normal*: its heroes avoid enemy land, above all near enemy heroes; they still underestimate an enemy hero; its heroes join their armies into the strongest ones; it builds once every **2** days but develops its towns more eagerly; it explores the map a lot; it hires at most **3** heroes, and none while **12** or more heroes stand on the map.
  - *Hard*: its heroes judge an enemy hero's strength exactly and do not attack a stronger one; it builds every day; it hires at most **4** heroes, none while **15** or more stand on the map; in battle it keeps out of the reach of enemy stacks.
  - *Expert*: as hard, more careful near enemy heroes; at most **5** heroes, none while **18** or more stand on the map.
  - *Impossible*: as expert; at most **6** heroes, none while **21** or more stand on the map.
- **Battle retreat by level**: the computer never retreats on the easiest level and considers retreat only half the time on the next one ([combat](https://heroes.thelazy.net/index.php/Combat), as recorded in `battle-ai.md`).
- **Neutral stacks and diplomacy**: on easy most neutral stacks are friendly and may join ([difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level)); diplomacy acts one level higher there (`neutral-creatures.md`, [diplomacy](https://heroes.thelazy.net/index.php/Diplomacy)).
- **Handicap** is a separate per-player setting: it lowers a player's starting resources and all its income by **15** % or **30** %, rounded down ([handicap](https://heroes.thelazy.net/index.php/Handicap)).

## Edge cases

- **Impossible gives the human nothing**: **0** of every resource ([difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level)); the first days are spent on the starting town's income only. Our setup accepts it; every rule that costs resources already refuses with `"resources"`.
- **A computer without income** of a resource gets no bonus on it ([difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level)): ours multiplies the day's income, so zero stays zero.
- **The gold malus on easy** may make a computer's day income smaller, never negative: a percentage below 100 of a non-negative income stays non-negative.
- **Small incomes**: a bonus of a few percent on an income of **1** or **2** units a day rounds away when worked out per day; the reference spreads a weekly bonus to avoid it ([difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level), worked example). Ours keeps the remainder (*What we change and why*).
- **An AI-only game** (zero humans, used only by core tests): every player gets the computer's starting resources.
- **The difficulty never changes during a game**: it is chosen once and saved in `GameState.session.difficulty`.

## Reference edition vs later edition

- Tournament rules give a human on impossible **2500** gold, **5** wood, **5** ore and **2** of each rare resource instead of nothing ([difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level)); a multiplayer option of the later edition. Not adopted.
- The later edition changes the score formula and the reward for the grail ([score](https://heroes.thelazy.net/index.php/Score)). Not relevant: we keep no score table.
- Starting resources, income bonus and the behaviour list: no known differences on the pages read.

## What we adopt

Boundary: the five levels and their order, the starting resources of the human and the computer per level, the computer's income percentages and the behaviour switches per level (build every second day, hero limits, joining, judging enemy strength, retreat) are game rules and numbers adopted as facts; no text, picture or level name of the reference game is copied — the level names are our own words in `ru.difficulty`, and the computer personalities are not copied.

- **Levels**: `Difficulty` = `0 | 1 | 2 | 3 | 4` (`core/types.ts`): 0 easy, 1 normal (the standard level, the setup's default), 2 hard, 3 expert, 4 impossible ([difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level)).
- **Starting resources** (`STARTING_RESOURCES_BY_DIFFICULTY[level].human` and `.ai`, *Content tables*): `generateGame` gives the human player `human` and every other player `ai`; it replaces the single `STARTING_RESOURCES` of the prototype.
- **Computer income** (`AI_DIFFICULTY[level].incomePercent`): at each day start a computer player's income of each resource is multiplied by the percentage of its class — gold, common (wood, ore), rare (the other four) — before it is paid (*Formula*). A human's income is never changed.
- **Behaviour parameters for the adventure AI** (`AI_DIFFICULTY[level]`, read by the implementation through `adventure-ai.md`): `buildEveryDays` (**2**, **2**, **1**, **1**, **1**), `maxHeroes` (easy `our value` **8** = `MAX_HEROES_PER_PLAYER`, the reference names no own limit there; then **3**, **4**, **5**, **6**), `mapHeroLimit` (**9**, **12**, **15**, **18**, **21**), `enemyStrengthPercent` (how much of an enemy hero's army strength the AI sees when it decides to attack: **75** `our value` on easy and normal, where the reference only says "underestimates"; **100** from hard on), `acceptsJoiners` (false on easy), `topDwellingTier` (the highest dwelling tier it builds: **6** on easy, **7** above), `dwellingsCappedByHuman` (true on easy: its dwelling tiers stay at or below the strongest a human owns), `mergesArmies` (false on easy), `avoidsEnemyHeroes` (false on easy), `retreatChancePercent` (**0**, **50**, **100**, **100**, **100**, from `battle-ai.md`).
- **The level is saved** in `GameState.session.difficulty` (`victory-loss.md` holds the session state) and set once by `newGame` / `generateGame` from the setup.

## What we change and why

- **The bonus is paid per day, the remainder kept per week** (*Formula*): the reference computes the bonus on the week's income and spreads it over the days ([difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level)). Ours multiplies each day's income by the percentage and rounds down the running total of the week, so a week brings the same rounded bonus as the reference without a stored weekly figure: the day's payment is ⌊D × p × k / 100⌋ − ⌊D × p × (k − 1) / 100⌋ for day k of the week with the same daily income D. With a changing income it differs by at most one unit a day. Reason: no extra persisted counter, same totals.
- **No neutral friendliness or diplomacy bonus on easy**: neutral stacks keep the dispositions of `neutral-creatures.md` on every level (generated stacks are hostile, as on the reference's random maps), and diplomacy acts at its own level. Reason: the user's setup names starting resources and computer behaviour as the effects of difficulty; one neutral rule for every level keeps `neutral-creatures.md` the only source.
- **No random computer personality**: the behaviour comes from the level only. Reason: the personalities are not described as numbers; one deterministic behaviour per level is easier to test.
- **No battle-tactics switches** ("never waits on easy", "keeps out of reach on hard"): the battle AI of `battle-ai.md` plays the same on every level except the retreat chance. Reason: they are not given as numbers; the retreat chance is.
- **No grail search, no score, no handicap**: our maps have no grail; no high-score table is kept; the setup offers no handicap.
- **Easy's own hero limit**: the reference states only the map-wide limit **9** for easy; ours caps the computer at `MAX_HEROES_PER_PLAYER` (`our value`, **8**, the player limit of `tavern.md`).

## Formula

```
startingResources(player, level) =
  copy of STARTING_RESOURCES_BY_DIFFICULTY[level][player.isHuman ? "human" : "ai"]

// at each day start (startNewDay), after the player's income I[r] is summed
if not player.isHuman:
  p = AI_DIFFICULTY[session.difficulty].incomePercent[class(r)]   // gold | common | rare
  k = dayOfWeek (1…7)
  I[r] = floor(I[r] * p * k / 100) - floor(I[r] * p * (k - 1) / 100)
player.resources[r] += I[r]
```

`class(r)`: `gold` for gold; `common` for wood and ore; `rare` for mercury, sulfur, crystal and gems. With `p = 100` the formula gives `I[r]` back unchanged.

Worked check (`example`): a computer on impossible with **2** wood a day (one sawmill): p = **153**; the running totals ⌊2 × 153 × k / 100⌋ for k = 1…7 are 3, 6, 9, 12, 15, 18, 21, so each day pays 3 and the week **21** = ⌊14 × 1.53⌋ (derived).

## config.ts keys

- `STARTING_RESOURCES_BY_DIFFICULTY: Record<Difficulty, { human: Resources; ai: Resources }>` — *Content tables*; replaces `STARTING_RESOURCES`.
- `AI_DIFFICULTY: Record<Difficulty, AiDifficulty>` with `AiDifficulty = { incomePercent: { gold: number; common: number; rare: number }; buildEveryDays: number; maxHeroes: number; mapHeroLimit: number; enemyStrengthPercent: number; acceptsJoiners: boolean; topDwellingTier: number; dwellingsCappedByHuman: boolean; mergesArmies: boolean; avoidsEnemyHeroes: boolean; retreatChancePercent: number }` — *Content tables*.
- `TOWNLESS_DAYS` lives in `victory-loss.md`.

## Content tables

Starting resources ([difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level)); each rare column applies to mercury, sulfur, crystal and gems alike:

| Level | Human gold | Human wood, ore | Human rare | Computer gold | Computer wood, ore | Computer rare |
|---|---|---|---|---|---|---|
| 0 easy | 30000 | 30 | 15 | 5000 | 5 | 2 |
| 1 normal | 20000 | 20 | 10 | 7500 | 10 | 4 |
| 2 hard | 15000 | 15 | 7 | 10000 | 15 | 7 |
| 3 expert | 10000 | 10 | 4 | 10000 | 15 | 7 |
| 4 impossible | 0 | 0 | 0 | 10000 | 15 | 7 |

`AI_DIFFICULTY` ([difficulty level](https://heroes.thelazy.net/index.php/Difficulty_level) for the numbers without a mark; `retreatChancePercent` from [combat](https://heroes.thelazy.net/index.php/Combat) via `battle-ai.md`):

| Level | incomePercent gold / common / rare | buildEveryDays | maxHeroes | mapHeroLimit | enemyStrengthPercent | acceptsJoiners | topDwellingTier | dwellingsCappedByHuman | mergesArmies | avoidsEnemyHeroes | retreatChancePercent |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 0 | 75 / 100 / 100 | 2 | 8 (`our value`) | 9 | 75 (`our value`) | false | 6 | true | false | false | 0 |
| 1 | 100 / 100 / 100 | 2 | 3 | 12 | 75 (`our value`) | true | 7 | false | true | true | 50 |
| 2 | 100 / 100 / 100 | 1 | 4 | 15 | 100 | true | 7 | false | true | true | 100 |
| 3 | 125 / 139 / 114 | 1 | 5 | 18 | 100 | true | 7 | false | true | true | 100 |
| 4 | 150 / 153 / 128 | 1 | 6 | 21 | 100 | true | 7 | false | true | true | 100 |

Level names (`ru.difficulty`, our own words): «лёгкая», «нормальная», «трудная», «очень трудная», «невозможная».

## Tests

- `src/game/session/setup.test.ts`: for each of the five levels, `newGame` gives the human exactly the human row of *Content tables* and each computer player the computer row (literals transcribed in the test with `// brief: docs/mechanics/difficulty.md#content-tables`).
- `src/game/session/setup.test.ts`: an AI-only setup gives every player the computer row.
- `src/game/adventure/adventure.test.ts`: on level 4 a computer player with one sawmill receives **21** wood over the seven day starts of a week (`example`, *Formula*); a human player on the same level receives **14**; on level 1 the computer receives **14**.

## Sources

- https://heroes.thelazy.net/index.php/Difficulty?action=raw — a redirect to the next page (the index row's Study line).
- https://heroes.thelazy.net/index.php/Difficulty_level — levels and ratings, behaviour per level, starting resources, town income at the start, computer income bonus.
- https://heroes.thelazy.net/index.php/AI_Behavior — computer personalities, object preferences.
- https://heroes.thelazy.net/index.php/Handicap — the separate handicap setting.
- https://heroes.thelazy.net/index.php/Score — rating multipliers of the score.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual — the scenario selector: difficulty controls the opponents' starting resources and intelligence.
- https://heroes.thelazy.net/index.php/Combat — the retreat-by-level rule, as cited in `battle-ai.md`.
- https://heroes.thelazy.net/index.php/Diplomacy — the easy-level diplomacy bonus, as cited in `neutral-creatures.md`.

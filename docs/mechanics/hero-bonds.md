# Bonds of heroes: kin, rivals, friends, mentor and pupil

> T-124 · Rules studied: the reference edition · Research date: 2026-12-24

This brief fixes the bonds of two heroes: the ten pairs, what a bond does when the two stand against each other or are together in a town, the scenes and lines a player sees, and the line of the hero screen. The table is `HERO_BONDS` (`src/game/content/heroBonds.ts`), the rules are in `src/game/hero/bonds.ts`, `src/game/adventure/bonds.ts`, `src/game/battle/setup.ts` and `src/game/town/captivity.ts`. A number from the reference game sits next to a link to its wiki page; a number of our own is marked `our value`.

Words: a *bond* is one row of `HERO_BONDS`, stored by the definition ids of its two heroes; a *scene* is the window in which each of the two says one line; an *occasion* is `battle` or `town`.

## How the reference game does it

- **There is no such rule.** Heroes of the reference game have no ties among themselves: a hero has a class, a specialty, skills and spells, and the page of heroes tells of no relation between two of them ([hero](https://heroes.thelazy.net/index.php/Hero)). This is a departure from that.
- **The nearest rule** is what two heroes gain by meeting: a hero with the Scholar skill trades spells with the one it meets ([Scholar](https://heroes.thelazy.net/index.php/Scholar)). The gain there comes from a skill, not from who the two are.
- **Luck** ranges from −3 to +3, and +1 gives a stack one chance in 24 of a lucky strike ([luck](https://heroes.thelazy.net/index.php/Luck)). The luck of rivals is an ordinary point of it.

## Edge cases

All of them are our own rule (`our value`).

- **A side without a hero** (a wandering stack, a garrison without a hero) has no bond.
- **Rivals** get their luck every time they stand against each other, whoever attacks, also in a siege and also between two computer players.
- **The same hero in two bonds** (four heroes are in two): each bond acts on its own.
- **A meeting** needs both heroes in one town at a day start, one visiting and one leading the garrison, of one owner. It is not looked at when a hero arrives. A hero back from an errand on that day meets the same day.
- **Two meetings on one day** come in the order of the towns' ids.
- **Once a game.** The effect of a pair comes once; its scene of each occasion once. They are recorded apart (`bondsMet`, `scenesShown`).
- **A computer player's pair** gets the effect and no scene, and nothing is recorded as shown: if the pair is later together in a human's town at a day start, the scene is shown then, without a second effect.
- **Without a human's hero** there is neither the event of a scene nor its record.
- **The friends' morale** lasts until the hero's next battle, as the morale of a map object does; a meeting on the day of a battle acts in it.
- **The pupil's experience** is experience like any other: the Learning skill raises it and it may bring levels.
- **The ransom** is halved when the captive was taken by a hero it is bonded to, rivals apart, and stays so when the town that holds it changes hands. A captive that no hero took has the full price.
- **A quick battle** is not interrupted: the two lines are told by its result window.
- **Saves.** A version 10 save has no bond met and no scene shown.

## Reference edition vs later edition

- No known differences that matter here: neither edition has ties between heroes ([hero](https://heroes.thelazy.net/index.php/Hero)).

## What we adopt

Boundary: that commanders know each other and speak before a battle is an idea and free; the pairs, names, lines and texts are our own, built on the biographies of our heroes. No line, name or picture of another game is used.

- **Luck** of a bond is the luck of the reference game, within its limits ([luck](https://heroes.thelazy.net/index.php/Luck)), as a bonus of the source `bond` ([bonus-system](bonus-system.md)).
- **From Brigandine**, the idea only: pairs of commanders have their own lines in battle and scenes together. The public pages of its two games tell of the commanders and of the battles and do not describe such lines, so their links are general ones ([Forsena](https://en.wikipedia.org/wiki/Brigandine_(video_game)), [Runersia](https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia), [basics](https://gemelog.jp/games/brigandine-grand-edition/basics/)). Changed: with us a bond is one of four kinds with one small effect, a scene is two lines shown once a game, and it never holds a computer's turn.

## What we change and why

| What | Our value | Reason |
|---|---|---|
| kinds of bond | kin, rivals, friends, mentor and pupil | each reads from the biographies and each has one effect to remember |
| number of pairs | **10** | every one of the 16 heroes is in one or two |
| rivals in battle | luck **+1** to both sides | both fight their best; equal for both, so it does not shift the balance |
| kin in a town | knowledge **+1** to both, once | one point, as a map object gives |
| friends in a town | morale **+1** to both until the next battle, once | a short gain, as of a map object |
| pupil in a town | **500** experience, once | half of the first level-up; the mentor teaches and gains nothing |
| rivals in a town | nothing | they only talk |
| ransom between kin, friends, mentor and pupil | **50** %, rounded down | a tie softens the price; rivals ask it in full |
| scenes | one of each occasion a game | a line read a second time only delays |

## Formula

```
battle of heroes A and B, rivals:      each side += { luck +BOND_RIVAL_LUCK, source bond, until the end of the battle }
battle that starts, A and B bonded:    one of the two is a human's and "<bond>:battle" not in scenesShown → bondScene

day start, after the captives' escapes, the returns from errands and the new boards, before spell points,
towns by id: visiting and garrison hero of one owner, bonded:
    the owner is a human and "<bond>:town" not in scenesShown      → bondScene
    not rivals and <bond> not in bondsMet                          → bondMet, then
        kin      knowledge += BOND_KIN_KNOWLEDGE      both
        friends  morale +BOND_FRIEND_MORALE until the next battle   both
        mentor   experience += BOND_PUPIL_EXP         the pupil

ransomPrice = floor(full × BOND_RANSOM_PERCENT / 100)   captive taken by a hero bonded to it, not a rival
            = full                                      otherwise
```

**What the player sees.** A scene before a battle: a window with the two portraits and lines, over the map, before the battle opens; one button closes it. A scene in a town: the same window at the start of the human's turn, after the captivity messages and the returns and before a level-up; it also names what the meeting gave. The hero screen has the line «Связи» with a portrait and a word for each bond; a tap tells who the other one is and what the bond gives. A meeting whose scene was not shown to a human owner brings a short message.

**The computer player** gets every effect by the same rules and does not arrange its heroes for them.

## config.ts keys

- `BOND_RIVAL_LUCK = 1`
- `BOND_KIN_KNOWLEDGE = 1`
- `BOND_FRIEND_MORALE = 1`
- `BOND_PUPIL_EXP = 500`
- `BOND_RANSOM_PERCENT = 50`

## Content tables

`HERO_BONDS` (`src/game/content/heroBonds.ts`): id → kind and the two hero ids, the mentor first. The lines are in `src/i18n/ru.ts` (`bonds.scenes`), two for each occasion of each bond.

## Tests

`src/game/content/heroBonds.test.ts`: the pairs, every hero, the bonds of a hero. `src/game/adventure/bonds.test.ts`: luck, both scenes, every meeting, repetition, computer players, a hero in two bonds, the ransom. `src/game/content/extensibility.test.ts`: a bond added as data acts. `src/game/commands.test.ts`: the replay of a log. `src/i18n/bonds.test.ts`: every line present and short. `src/app/bonds/news.test.ts`: the windows and their order, the quick battle, the line of the hero screen.

## Sources

- https://heroes.thelazy.net/index.php/Hero — no relation between heroes.
- https://heroes.thelazy.net/index.php/Scholar — what two heroes gain by meeting.
- https://heroes.thelazy.net/index.php/Luck — the range of luck and the chance of a lucky strike.
- https://en.wikipedia.org/wiki/Brigandine_(video_game) — a general link: it does not describe pair lines.
- https://en.wikipedia.org/wiki/Brigandine:_The_Legend_of_Runersia — a general link: it does not describe pair lines.
- https://gemelog.jp/games/brigandine-grand-edition/basics/ — a general link: it does not describe pair lines.

Project files read: `src/game/content/heroes.ts`, `src/i18n/ru.ts` (biographies), `src/game/adventure/turn.ts`, `src/game/adventure/battles.ts`, `src/game/battle/setup.ts`, `src/game/town/captivity.ts`, `src/game/hero/effects.ts`, `src/game/hero/experience.ts`, [captivity](captivity.md), [morale-luck](morale-luck.md), [hero-screen](hero-screen.md).

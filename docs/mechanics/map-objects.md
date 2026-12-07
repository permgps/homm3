# Visitable map objects: the sixteen object types, their effects, repeat-visit rules, the visit-choice dialog and the object card

> Roadmap stage 7 · T-71 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-08

This brief fixes the sixteen kinds of map object a hero visits for a reward: what each gives, with its numbers; when it can be visited again; which of them ask the player to choose; and what each one keeps as data from the map's creation. Task 30 builds them (`content/mapObjects.ts` `MAP_OBJECTS`, `VisitableType`, `MapObjectEffect`; `adventure/visitables.ts` `hasVisited`, `Hero.pendingVisit`, `resolveVisit`), and task 32's generator places them. The last two sections study the reference visit dialogs and the object information by function and give our own design for the visit-choice dialog and the object card. Primary skills are `primary-skills.md`'s, secondary skills `secondary-skills.md`'s, experience and spell points `mana-and-experience.md`'s, morale and luck `morale-luck.md`'s, bonus rows and their durations `bonus-system.md`'s, the hero limit and the default army `tavern.md`'s. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

The list page gives every object's effect in one line and the generator value used by the random map generator ([list of adventure map objects](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects)); each object's own page gives the details. The study name `Adventure_Map_objects` is not a page of the wiki (not found); the list page is its counterpart.

- **Windmill.** Each week it produces **3**–**6** units of one random resource, never wood or gold; a hero has to visit it to collect them for the player, once a week ([windmill](https://heroes.thelazy.net/index.php/Windmill); [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects)). The resources left are mercury, ore, sulfur, crystal and gems (derived: the seven resources minus wood and gold, `content/resources.ts`).
- **Water wheel.** Once a week a visiting hero collects **1000** gold for the player; in the game's very first week it gives **500** ([water wheel](https://heroes.thelazy.net/index.php/Water_Wheel); [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects)).
- **Learning stone.** **1000** experience to each hero on that hero's first visit ([learning stone](https://heroes.thelazy.net/index.php/Learning_Stone)).
- **Tree of knowledge.** Once per hero it raises the hero by one level: it gives exactly the experience the hero lacks for the next level. Each tree asks one of three prices: nothing, **2000** gold or **10** gems ([tree of knowledge](https://heroes.thelazy.net/index.php/Tree_of_Knowledge)). The free level cannot be refused; at a paying tree the hero may decline, and a hero who cannot pay is sent away ([list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects); [tree of knowledge](https://heroes.thelazy.net/index.php/Tree_of_Knowledge)).
- **Arena.** On a hero's first visit it offers **+2** attack or **+2** defence; the hero must take one of the two, there is no way out without choosing ([arena](https://heroes.thelazy.net/index.php/Arena); [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects): one offer per hero).
- **The four "+1" objects.** Four separate objects each give **+1** to one primary skill on a hero's first visit: attack ([mercenary camp](https://heroes.thelazy.net/index.php/Mercenary_Camp)), defence ([the defence tower](https://heroes.thelazy.net/index.php/Marletto_Tower)), spell power, once per hero ([the astrologers' object](https://heroes.thelazy.net/index.php/Star_Axis)), knowledge ([the garden](https://heroes.thelazy.net/index.php/Garden_of_Revelation)).
- **Witch hut.** It teaches one secondary skill at basic level to a hero who does not have that skill yet and has a free skill slot ([witch hut](https://heroes.thelazy.net/index.php/Witch_Hut); [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects): only with a free slot). Each hut has one skill, fixed before any visit and unknown until the first visit; by default it is drawn at random among all skills except Leadership and Necromancy, which a map maker may enable ([witch hut](https://heroes.thelazy.net/index.php/Witch_Hut)). In the reference edition the hut teaches at once, without asking ([witch hut](https://heroes.thelazy.net/index.php/Witch_Hut); [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects): the offered skill cannot be rejected). It ignores the hero's class: a class that never gets a skill on level-up can get it here ([witch hut](https://heroes.thelazy.net/index.php/Witch_Hut)).
- **Spell shrines.** Three objects of spell levels **1**, **2** and **3**; each holds one spell of its level, which a visiting hero learns if it has a spell book, has the Wisdom the level needs (basic Wisdom for level **3**) and does not know the spell yet ([shrine](https://heroes.thelazy.net/index.php/Shrine); [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects); [wisdom](https://heroes.thelazy.net/index.php/Wisdom)). A hero turned away for a missing book or Wisdom is told why ([shrine](https://heroes.thelazy.net/index.php/Shrine), the three refusal cases).
- **Magic well.** It refills the hero's spell points to the maximum. A hero drinks from one well a day: a second well the same day does nothing, and a hero already at the maximum gains nothing ([magic well](https://heroes.thelazy.net/index.php/Magic_Well); [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects)).
- **Stables.** A visiting hero gets **+400** movement points on that day and on each remaining day of the week; the points are added at the visit and again at each day start of the week. A hero holds one stables bonus at a time: a second stables in the same week adds nothing ([stables](https://heroes.thelazy.net/index.php/Stables); [movement](https://heroes.thelazy.net/index.php/Movement)). The map stables also upgrade one creature of one town kind for free ([stables](https://heroes.thelazy.net/index.php/Stables)).
- **Temple.** **+1** morale until the hero's next battle; on the seventh day of every week **+2** ([temple](https://heroes.thelazy.net/index.php/Temple); [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects)). Praying a second time before a battle does not help ([temple](https://heroes.thelazy.net/index.php/Temple)).
- **Fountain.** A random luck change from **−1** to **+3** until the hero's next battle; each fountain draws its value at the start of every week ([fountain](https://heroes.thelazy.net/index.php/Fountain_of_Fortune_%28adventure_map%29); [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects)). (The wiki's page of the same name without the suffix is a town building, [town building](https://heroes.thelazy.net/index.php/Fountain_of_Fortune); not this object.)
- **Prison.** It holds a hero; the visitor frees it and it joins the visitor's player at no cost; the prison then disappears. When the player already has **8** heroes outside towns, the prisoner stays and the prison remains ([prison](https://heroes.thelazy.net/index.php/Prison)). On a random map the prisoner is a random hero with a default starting army ([prison](https://heroes.thelazy.net/index.php/Prison)) and one of five experience amounts — **0**, **5000**, **10000**, **15000**, **20000** ([random map](https://heroes.thelazy.net/index.php/Random_Map)).

## Edge cases

- **Windmill and water wheel are not flagged.** The first hero of any player to visit in a week takes the week's yield; a later visitor that week gets nothing ([windmill](https://heroes.thelazy.net/index.php/Windmill), [water wheel](https://heroes.thelazy.net/index.php/Water_Wheel)). Unvisited weeks do not pile up: the pages speak of one yield a week and of coming back next week.
- **Tree of knowledge at the level cap**: no next level exists, so nothing is given (derived from [tree of knowledge](https://heroes.thelazy.net/index.php/Tree_of_Knowledge): it gives the experience to the next level; the cap is `core-numbers.md`'s).
- **Tree with too little to pay**: refused; the hero is not marked, and may pay on a later visit ([tree of knowledge](https://heroes.thelazy.net/index.php/Tree_of_Knowledge)).
- **Learning stone and the learning skill**: the stone's **1000** is earned experience, raised by the learning skill like every gain (`mana-and-experience.md`).
- **Witch hut**: a hero who knows the hut's skill (at any level) or holds **8** skills learns nothing; neither case can change later for that hero, since the skill stays known and no skill is ever removed ([witch hut](https://heroes.thelazy.net/index.php/Witch_Hut); `MAX_SECONDARY_SKILLS`, `secondary-skills.md`).
- **Shrine without a book or Wisdom**: nothing learned, the hero may come back after buying a book or learning Wisdom ([shrine](https://heroes.thelazy.net/index.php/Shrine)).
- **Well at full points**: nothing; the day's drink is not used (`our value`: the page has a separate refusal for a full hero and does not say it costs the day, [magic well](https://heroes.thelazy.net/index.php/Magic_Well)).
- **Stables, temple, fountain while the bonus is active**: nothing more ([stables](https://heroes.thelazy.net/index.php/Stables), [temple](https://heroes.thelazy.net/index.php/Temple), [fountain](https://heroes.thelazy.net/index.php/Fountain_of_Fortune_%28adventure_map%29)). After the hero's next battle the temple and fountain can be visited again.
- **Temple on day 6, battle on day 8**: the **+1** taken on day 6 lasts to that battle; a second visit on day 7 adds nothing while it lasts (derived from the two rules above).
- **Fountain value 0**: the hero gains no luck (derived: −1…+3 includes 0).
- **Prison with 8 heroes**: the visit does nothing, the prison stays ([prison](https://heroes.thelazy.net/index.php/Prison)); heroes in a garrison do not count (`tavern.md`: 8 heroes on the map).
- **Primary skills near the cap**: the arena and the four "+1" objects raise the hero's own skill as usual; the total shown and used stops at **99** by `primary-skills.md`'s rule ([primary skills](https://heroes.thelazy.net/index.php/Primary_skill)), with no special case here.

## Reference edition vs later edition

- Witch hut: the later edition lets the hero refuse the skill and also keeps its own new skill out of the default draw ([witch hut](https://heroes.thelazy.net/index.php/Witch_Hut); [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects)). Not adopted.
- Stables: **+300** in the later edition instead of **+400** ([stables](https://heroes.thelazy.net/index.php/Stables); [movement](https://heroes.thelazy.net/index.php/Movement)). Not adopted.
- Shrines: the later edition adds a level-4 shrine that needs advanced Wisdom, and water versions of the shrines ([shrine](https://heroes.thelazy.net/index.php/Shrine)). Not adopted.
- Prison: the later edition's generator places prisoners of level **1**, **5**, **10**, **20** or **30** ([template editor](https://heroes.thelazy.net/index.php/Template_Editor); [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects)) instead of the experience values above, and adds a water prison ([prison](https://heroes.thelazy.net/index.php/Prison)). Not adopted.
- Windmill, water wheel, learning stone, tree of knowledge, arena, the four "+1" objects, magic well, temple and fountain: no known differences on the pages read.

## What we adopt

Boundary: the sixteen object types, each one's effect and numbers, its repeat-visit rule, the tree's three prices, the arena's forced choice, the witch hut's single skill per hut and its basic level, the shrines' levels and their book and Wisdom requirements, the well's one drink a day, the stables' points for the rest of the week, the temple's and fountain's values until the next battle and the prison's freed hero are game rules adopted as facts; no object picture, visit message, in-game text or proper name of the reference game is copied. The reference names of the four "+1" objects (the attack, defence, spell power and knowledge objects linked in *Content tables*), the three spell shrines' full names and the luck fountain's full name are treated as proper names: our ids are our own (`attackShrine`, `defenseShrine`, `powerShrine`, `knowledgeShrine`, `spellShrine`, `fountain`), our Russian names are our own descriptive names, written later in `ru.mapObjects` (task 30), and the reference names appear only in this brief's body text and links.

- **Sixteen types** with the ids of *Content tables*, each with one visit rule and one effect from the vocabularies below.
- **Visit rules** — each read from the object's page (*Content tables*, Source column):
  - `oncePerHero`: each hero once per game; the object keeps the ids of the heroes who used it (`hasVisited(state, heroId, objectId)`).
  - `oncePerWeek`: the object yields once per week to the first visiting hero of any player; it keeps the week it last yielded and is free again at the next week start.
  - `always`: every visit is handled; whatever limit there is lives in the effect (the well's one drink a day, the non-stacking bonuses).
  - `oncePerPlayer`: the object acts once for each player (no object of the sixteen uses it; it stays in the vocabulary for later objects).
  - `single`: the object is removed after its one successful use.
- **Effects** (`MapObjectEffect`): `resources` (amounts to the visitor's player), `experience` (to the hero, through `addExperience`), `levelUp { fee }` (the experience to the next level, after paying the fee), `primaryChoice { options, amount }` (the player picks one primary skill), `primary { skill, amount }`, `learnSkill` (the object's skill at basic level), `learnSpell` (the object's spell), `restoreMana`, `bonus { BonusSpec }` (a bonus row on the hero, `bonus-system.md`), `freeHero`.
- **Bonus sources**: the bonus of the stables, the temple and the fountain carries the source `{ kind: "object", id: <type id> }` — the type id, not the object id — so two objects of one type never add up, which gives the reference's rules that a hero holds one stables bonus at a time and that a second prayer before a battle is useless (`bonus-system.md`: the same source, type and subtype do not stack).
- **Object data rolled when the map is made** (by task 32's generator, from the game's RNG): the windmill has nothing fixed (kind and amount are drawn at each yield); the tree's fee; the witch hut's skill; the shrine's level and spell; the fountain's current luck value (drawn again at each week start); the prison's hero and experience.
- **Numbers**: the windmill **3**–**6** of mercury, ore, sulfur, crystal or gems ([windmill](https://heroes.thelazy.net/index.php/Windmill)); the water wheel **1000** gold, **500** in week 1 of month 1 ([water wheel](https://heroes.thelazy.net/index.php/Water_Wheel)); the stone **1000** experience ([learning stone](https://heroes.thelazy.net/index.php/Learning_Stone)); the tree's fee none, **2000** gold or **10** gems ([tree of knowledge](https://heroes.thelazy.net/index.php/Tree_of_Knowledge)); the arena **+2** attack or **+2** defence by the visitor's choice (`fixed by the user (CL-162)`); the four objects **+1** attack, **+1** defence, **+1** spell power, **+1** knowledge, one skill each (`fixed by the user (CL-162)`); the well to the maximum, one drink a day ([magic well](https://heroes.thelazy.net/index.php/Magic_Well)); the stables **+400** movement points on land until the end of the week (`fixed by the user (CL-162)` for the duration; **+400** from [stables](https://heroes.thelazy.net/index.php/Stables)); the temple **+1** morale, **+2** on day 7, until the next battle (`fixed by the user (CL-162)` for the duration; values from [temple](https://heroes.thelazy.net/index.php/Temple)); the fountain always **+1** luck until the next battle (`fixed by the user (CL-162)` for the duration; the value by the user's decision of 2026-12-08, see *What we change and why*; the reference's −1…+3 from [fountain](https://heroes.thelazy.net/index.php/Fountain_of_Fortune_%28adventure_map%29) is not adopted); the prison's experience **0**, **5000**, **10000**, **15000** or **20000** ([random map](https://heroes.thelazy.net/index.php/Random_Map)).
- **Stables also add the points at once**: on gaining the bonus the hero's current movement points rise by **400** ([stables](https://heroes.thelazy.net/index.php/Stables)); from the next day start the bonus is part of the day's maximum like any `movementLand` row.
- **Witch hut skill pool**: every `SKILLS` id except `leadership` (the reference default) and `navigation` (no boats in this run; the level-up already never offers it, `secondary-skills.md`); `necromancy` is in the pool (`fixed by the user (CL-162)`: «вторичный навык (хижина ведьмы, через неё же «Некромантия»)»). The hut ignores the hero's class and `offeredOnLevelUp` ([witch hut](https://heroes.thelazy.net/index.php/Witch_Hut)). It never teaches a skill the hero already has, and never a hero with no free slot: then the visit only shows what the hut teaches.
- **Spell shrine**: one type `spellShrine` with a level **1**, **2** or **3** ([shrine](https://heroes.thelazy.net/index.php/Shrine)); its spell is drawn among the `SPELLS` of that level; learning needs a spell book and `level ≤ learnableSpellLevel(hero)` (`mage-guild.md`: **2** without Wisdom, **3** with basic, [wisdom](https://heroes.thelazy.net/index.php/Wisdom)).
- **Prison**: the freed hero is drawn from the hero pool among heroes not in play, of any faction; it gets the default starting army of a hired hero (`tavern.md`), the prison's experience through `addExperience`, and joins the visitor's player. Refused while the player has `MAX_HEROES_PER_PLAYER` = **8** heroes on the map ([prison](https://heroes.thelazy.net/index.php/Prison); `tavern.md`).
- **Choices** go through `Hero.pendingVisit` and the command `resolveVisit { heroId, choice }` (interfaces stage 7): the arena (attack or defence, no decline), the paying tree (pay or decline). Every other object acts at once on the visit.

## What we change and why

- **Necromancy at the witch hut** (`fixed by the user (CL-162)`): the reference keeps it out of the default draw; the user names the hut as the one way to get it (our classes never get it on level-up, `secondary-skills.md`).
- **Navigation out of the witch hut** (`our value`): this run has no boats, and the reference generator bans the skill on maps without water ([template editor](https://heroes.thelazy.net/index.php/Template_Editor), secondary skills).
- **No creature upgrade at the stables**: the reference upgrades one creature of one town kind; our factions are our own and no map object changes a creature.
- **The freed prisoner chooses its level-up skills**: the reference prisoner arrives with its levels already spent; ours gains its experience through `addExperience`, so its level-ups queue as offers (`Hero.levelUps`) and the player picks through the level-up dialog (`our value`; it reuses an existing rule instead of an automatic skill pick the pages do not describe).
- **Where the freed hero stands** (`our value`): on the nearest free passable tile next to the prison; the pages read do not place it (the visitor stands on the prison's entrance).
- **Fixed draws** (`our value`, the pages give no weights): the windmill's resource kind among the five with equal chance and its amount **3**–**6** with equal chance; the tree's fee among the three with equal chance; the witch hut's skill and the shrine's spell with equal chance among the pool; the fountain's value among **−1**, **0**, **+1**, **+2**, **+3** with equal chance; the prisoner's experience: task 32's generator picks it.
- **The fountain always gives +1 luck** (user decision of 2026-12-08): like the temple's morale +1, until the hero's next battle; no weekly draw, never −1 or 0. It replaces the reference's −1…+3 drawn each week, which this brief recorded in *How the reference game does it*.
- **The well's drink is not used on a full hero** (`our value`, *Edge cases*).
- **The paying tree can be declined**, the free tree and the arena cannot: as the reference ([list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects); [arena](https://heroes.thelazy.net/index.php/Arena)); the witch hut asks nothing (reference edition).

No part of this brief was stopped.

## Formula

```
visit(state, hero, obj):                                    // the hero steps on the object's entrance
    def = MAP_OBJECTS[obj.type]
    if def.visit = "oncePerHero" and hero.id ∈ obj.visitedBy:  → event objectAlreadyVisited; return
    if def.visit = "oncePerWeek" and obj.lastWeek = currentWeek(state): → event objectEmpty; return
    apply(def.effect)                                       // below; may set hero.pendingVisit instead
    on success: oncePerHero → obj.visitedBy += hero.id; oncePerWeek → obj.lastWeek = currentWeek; single → remove obj

windmill:   kind = pick(rng, WINDMILL_RESOURCES); n = WINDMILL_AMOUNT_MIN + rng(0 … WINDMILL_AMOUNT_MAX − WINDMILL_AMOUNT_MIN)
            player.resources[kind] += n
waterWheel: player.gold += (week 1 of month 1) ? WATER_WHEEL_GOLD_FIRST_WEEK : WATER_WHEEL_GOLD
learningStone: addExperience(hero, LEARNING_STONE_EXP)      // the learning skill applies (mana-and-experience.md)
treeOfKnowledge(fee = obj.fee):
    if hero.level = cap: nothing (not marked)
    fee none: give at once; fee set: pendingVisit → resolveVisit "pay" | "decline"
    pay: refuse "resources" if player lacks fee (not marked); player −= fee
    gain = LEVEL_EXP[hero.level + 1] − hero.exp; hero.exp += gain (no learning bonus) → level-up as usual
arena:      pendingVisit → resolveVisit "attack" | "defense"; addPrimary(hero, choice, ARENA_PRIMARY_AMOUNT)
attackShrine | defenseShrine | powerShrine | knowledgeShrine: addPrimary(hero, skill, PRIMARY_SHRINE_AMOUNT)
witchHut(skill = obj.skill):
    if skill ∈ hero.skills or |hero.skills| = MAX_SECONDARY_SKILLS: nothing learned (event shows the skill; still marked:
        neither case can change for that hero, Edge cases)
    else hero.skills += { skill, level 1 }
spellShrine(level = obj.level, spell = obj.spell):
    if not hasSpellBook(hero): refusal "noBook"; elif level > learnableSpellLevel(hero): "noWisdom"
    elif spell ∈ hero.spells: "known"; else learnSpell(hero, spell)
manaWell:
    if hero.wellDay = state.day: "alreadyToday"; elif hero.mana ≥ maxMana(hero): "full"
    else restoreMana(hero); hero.wellDay = state.day
stables:    if hero holds a bonus with source object "stables": nothing
            else add bonus { movementLand, +STABLES_MOVEMENT, add, untilEndOfWeek }; hero.mp += STABLES_MOVEMENT
temple:     if active source object "temple": nothing
            else add bonus { morale, dayOfWeek = 7 ? TEMPLE_MORALE_LAST_DAY : TEMPLE_MORALE, add, untilNextBattle }
fountain:   if active source object "fountain" or obj.luck = 0: nothing
            else add bonus { luck, obj.luck, add, untilNextBattle }
week start: every fountain: obj.luck = FOUNTAIN_LUCK_MIN + rng(0 … FOUNTAIN_LUCK_MAX − FOUNTAIN_LUCK_MIN)
prison:     if heroesOnMap(player) ≥ MAX_HEROES_PER_PLAYER: "heroLimit" (prison stays)
            else free obj.hero next to the prison with the default army; addExperience(freed, obj.exp); remove obj
```

## config.ts keys

| Key | Value | Source |
|---|---|---|
| `WINDMILL_RESOURCES` | `["mercury", "ore", "sulfur", "crystal", "gems"]` | [windmill](https://heroes.thelazy.net/index.php/Windmill): every resource but wood and gold |
| `WINDMILL_AMOUNT_MIN` | 3 | [windmill](https://heroes.thelazy.net/index.php/Windmill) |
| `WINDMILL_AMOUNT_MAX` | 6 | [windmill](https://heroes.thelazy.net/index.php/Windmill) |
| `WATER_WHEEL_GOLD` | 1000 | [water wheel](https://heroes.thelazy.net/index.php/Water_Wheel) |
| `WATER_WHEEL_GOLD_FIRST_WEEK` | 500 | [water wheel](https://heroes.thelazy.net/index.php/Water_Wheel) |
| `LEARNING_STONE_EXP` | 1000 | [learning stone](https://heroes.thelazy.net/index.php/Learning_Stone) |
| `TREE_OF_KNOWLEDGE_FEES` | `[{}, { gold: 2000 }, { gems: 10 }]` | [tree of knowledge](https://heroes.thelazy.net/index.php/Tree_of_Knowledge) |
| `ARENA_PRIMARY_AMOUNT` | 2 | `fixed by the user (CL-162)` |
| `PRIMARY_SHRINE_AMOUNT` | 1 | `fixed by the user (CL-162)` |
| `WITCH_HUT_EXCLUDED_SKILLS` | `["leadership", "navigation"]` | [witch hut](https://heroes.thelazy.net/index.php/Witch_Hut) (leadership); `our value` (navigation); necromancy allowed, `fixed by the user (CL-162)` |
| `SPELL_SHRINE_LEVELS` | `[1, 2, 3]` | [shrine](https://heroes.thelazy.net/index.php/Shrine) |
| `STABLES_MOVEMENT` | 400 | [stables](https://heroes.thelazy.net/index.php/Stables) |
| `TEMPLE_MORALE` | 1 | [temple](https://heroes.thelazy.net/index.php/Temple) |
| `TEMPLE_MORALE_LAST_DAY` | 2 | [temple](https://heroes.thelazy.net/index.php/Temple) (day 7) |
| `FOUNTAIN_LUCK_MIN` | −1 | [fountain](https://heroes.thelazy.net/index.php/Fountain_of_Fortune_%28adventure_map%29) |
| `FOUNTAIN_LUCK_MAX` | 3 | [fountain](https://heroes.thelazy.net/index.php/Fountain_of_Fortune_%28adventure_map%29) |
| `PRISON_HERO_EXPERIENCE` | `[0, 5000, 10000, 15000, 20000]` | [random map](https://heroes.thelazy.net/index.php/Random_Map) |

`MAX_HEROES_PER_PLAYER` (8), `MAX_SECONDARY_SKILLS` (8), `SPELL_LEVEL_WITHOUT_WISDOM` (2), `LEVEL_EXP` and `DAYS_PER_WEEK` exist and are not repeated.

## Content tables

`MAP_OBJECTS: Record<VisitableType, MapObjectDef>`, one row per type. The Value column is the reference generator value of the object, for task 32's placement and guard rules ([list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects); the guard rule is in `map-artifacts.md`).

| Id | Reference object | Visit rule | Effect | Value | Source |
|---|---|---|---|---|---|
| `windmill` | windmill | `oncePerWeek` | `resources` (one of `WINDMILL_RESOURCES`, 3–6) | 2500 | [windmill](https://heroes.thelazy.net/index.php/Windmill); [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects): one yield a week |
| `waterWheel` | water wheel | `oncePerWeek` | `resources` (gold 1000; 500 in week 1) | 750 | [water wheel](https://heroes.thelazy.net/index.php/Water_Wheel); [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects): one yield a week |
| `learningStone` | learning stone | `oncePerHero` | `experience` 1000 | 1500 | [learning stone](https://heroes.thelazy.net/index.php/Learning_Stone): first visit of each hero |
| `treeOfKnowledge` | tree of knowledge | `oncePerHero` | `levelUp { fee }` (none, 2000 gold or 10 gems) | 2500 | [tree of knowledge](https://heroes.thelazy.net/index.php/Tree_of_Knowledge): one level per hero |
| `arena` | arena | `oncePerHero` | `primaryChoice { options: [attack, defense], amount: 2 }` | 3000 | [arena](https://heroes.thelazy.net/index.php/Arena): first visit of each hero |
| `attackShrine` | the mercenaries' camp | `oncePerHero` | `primary { attack, 1 }` | 1500 | [mercenary camp](https://heroes.thelazy.net/index.php/Mercenary_Camp): first visit of each hero |
| `defenseShrine` | the defence tower | `oncePerHero` | `primary { defense, 1 }` | 1500 | [defence tower](https://heroes.thelazy.net/index.php/Marletto_Tower): first visit of each hero |
| `powerShrine` | the astrologers' axis | `oncePerHero` | `primary { power, 1 }` | 1500 | [astrologers' axis](https://heroes.thelazy.net/index.php/Star_Axis): one gain per hero |
| `knowledgeShrine` | the garden | `oncePerHero` | `primary { knowledge, 1 }` | 1500 | [garden](https://heroes.thelazy.net/index.php/Garden_of_Revelation): first visit of each hero |
| `witchHut` | witch hut | `oncePerHero` | `learnSkill` (the hut's skill, basic) | 1500 | [witch hut](https://heroes.thelazy.net/index.php/Witch_Hut): only a skill the hero has not learned (derived: one skill per hut, so one use per hero) |
| `spellShrine` | the three spell shrines | `always` | `learnSpell` (the shrine's spell; level 1, 2 or 3) | 500 / 2000 / 3000 | [shrine](https://heroes.thelazy.net/index.php/Shrine): a refused hero may return once it has a book or Wisdom |
| `manaWell` | magic well | `always` | `restoreMana` (one drink per hero per day) | 250 | [magic well](https://heroes.thelazy.net/index.php/Magic_Well): one well a day per hero |
| `stables` | stables | `always` | `bonus { movementLand +400, untilEndOfWeek }` and +400 now | 200 | [stables](https://heroes.thelazy.net/index.php/Stables): one stables bonus at a time |
| `temple` | temple | `always` | `bonus { morale +1 (+2 on day 7), untilNextBattle }` | 100 | [temple](https://heroes.thelazy.net/index.php/Temple): no second prayer before a battle |
| `fountain` | the luck fountain | `always` | `bonus { luck −1…+3 (weekly per fountain), untilNextBattle }` | 100 | [fountain](https://heroes.thelazy.net/index.php/Fountain_of_Fortune_%28adventure_map%29) |
| `prison` | prison | `single` | `freeHero` (experience 0 / 5000 / 10000 / 15000 / 20000) | 2500–30000 by level | [prison](https://heroes.thelazy.net/index.php/Prison): removed once the hero is freed; values from the [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects) |

Data each object keeps (proposal for task 30, `VisitableObject` in `core/types.ts`): `type`; `visitedBy: number[]` for `oncePerHero`; `lastWeek: number | null` for `oncePerWeek`; `fee` (tree), `skill` (witch hut), `level` and `spell` (shrine), `luck` (fountain), `heroDefId` and `exp` (prison). Per hero: `wellDay` (the day of the last drink) or an equivalent.

## Tests

The user's acceptance: a test for every object; the object card by long-press (CL-165). Expected values are literals with `// brief: docs/mechanics/map-objects.md#…`; inputs marked `example` are ours; a fixed seed for every draw.

- **windmill**: the first visit of a week adds 3–6 of one of mercury, ore, sulfur, crystal, gems (fixed seed → the exact pair); a second visit the same week (any player) adds nothing; next week it yields again.
- **waterWheel**: **500** gold in week 1 of month 1; **1000** in week 2; once a week.
- **learningStone**: **1000** experience (with basic learning, `example`, the learning bonus on top); a second visit by the same hero gives nothing; another hero gets its **1000**.
- **treeOfKnowledge**: free: a level-3 hero (`example`) reaches exactly level 4's experience; fee **2000** gold: pay → level, decline → nothing and not marked; with **1999** gold (`example`) refused and not marked; fee **10** gems likewise; a second visit after a level: nothing; at the level cap: nothing.
- **arena**: the visit sets `pendingVisit`; `resolveVisit` attack → attack **+2**; defense → defence **+2**; no "decline" choice is accepted; a second visit: nothing.
- **attackShrine / defenseShrine / powerShrine / knowledgeShrine**: **+1** to their skill once; a second visit nothing; another hero gets its **+1**.
- **witchHut**: a hero without the skill and with a free slot learns it at basic; a hero who has it learns nothing; a hero with **8** skills learns nothing; a hut with `necromancy` teaches it to any class; the generator never gives a hut `leadership` or `navigation`.
- **spellShrine**: level 1 with a book: learned; without a book: refused, and after getting a book a second visit teaches it; level 3 without Wisdom: refused, with basic Wisdom: learned; a known spell: nothing.
- **manaWell**: **3** of **20** points (`example`) → **20**; a second well the same day: nothing; at full: nothing and a later drink that day still works; the next day it works again.
- **stables**: current points **+400** at once; the next day's maximum **+400**; after the week ends the bonus is gone; a second stables that week adds nothing.
- **temple**: **+1** morale on days 1–6, **+2** on day 7; a second visit before a battle: nothing; after a battle it works again; the bonus is gone after the next battle.
- **fountain**: with the week's value **+2** (`example` fixed by seed) luck **+2** until the next battle; value **0** gives nothing; the value is redrawn at the week start within **−1**…**+3**.
- **prison**: frees a hero with the object's experience (**5000**, `example`) and a default army next to the prison; the prison is removed; with **8** heroes on the map: refused, prison stays.
- **Determinism**: the same seed gives the same windmill yields, fountain values and generator draws; a refused visit leaves `JSON.stringify(state)` unchanged.

## Reference layout (by function)

Described by function only, from the object pages read (each page lists the message shown on a visit and on a repeated visit; the arena, tree and witch hut pages and the [list](https://heroes.thelazy.net/index.php/List_of_adventure_map_objects) say which visits ask a question); no picture or text is stored or copied.

- **Visit message.** Every visit opens a message box over the map that tells what the hero received — the resource and amount, the skill points, the skill, the spell, the level — with an OK button. A repeated or refused visit shows a short message why nothing happens (already visited, already this week, no book, no Wisdom, already at maximum, eight heroes) ([windmill](https://heroes.thelazy.net/index.php/Windmill), [shrine](https://heroes.thelazy.net/index.php/Shrine), [magic well](https://heroes.thelazy.net/index.php/Magic_Well), [prison](https://heroes.thelazy.net/index.php/Prison) and the other object pages).
- **Visit-choice dialog.** The arena shows the two primary skills as two choices and has no cancel ([arena](https://heroes.thelazy.net/index.php/Arena)). The paying tree asks whether to pay, with accept and decline; with too little to pay it only tells the price ([tree of knowledge](https://heroes.thelazy.net/index.php/Tree_of_Knowledge)). The witch hut asks nothing in the reference edition: it teaches and tells which skill ([witch hut](https://heroes.thelazy.net/index.php/Witch_Hut)). The treasure chest's gold-or-experience question is `map-artifacts.md`'s.
- **Object information.** A secondary click on a map object shows a small pop-up with the object's name; the pages read do not describe what else it shows. The witch hut's skill cannot be known before the first visit ([witch hut](https://heroes.thelazy.net/index.php/Witch_Hut)). (Not covered: whether the pop-up tells if the selected hero has used the object.)

## Our design

Every value in this section is `our value`; the look is our own (stained wood panel, gilt frame, bronze buttons of `scripts/paint-ui.mjs`); all labels are in `src/i18n/ru.ts`. Task 30 builds the dialog in `src/ui/adventure/` and the card's text in `src/app/describe.ts`.

- **Visit message**: a toast or small dialog with the object's icon, our name and one line of what was gained or why nothing was (each refusal reason its own line); one «OK» button when it is a dialog.
- **Visit-choice dialog** (arena, paying tree): a modal over the map with the object's icon and name, one line of explanation and one button per option, each at least **44 × 44** CSS px and wide enough for its label: arena «+2 к атаке» and «+2 к защите», no decline and no close button (the map's Escape does nothing while it is open; hotkeys blocked); paying tree «Заплатить 2000 золота» (or «10 самоцветов») and «Отказаться», the pay button disabled with the reason when the player cannot pay. The free tree and the witch hut use the visit message (no choice: the reference allows none). The chest uses its existing dialog.
- **Object card** (long-press on a map object, CL-165; on desktop also a right-click): our name, the effect in one line with its numbers, and the visit state for the selected hero: `oncePerHero` «Посещено этим героем» / «Не посещено этим героем»; `oncePerWeek` «Доступно на этой неделе» / «Уже собрано на этой неделе»; the bonus objects «Действует до следующего боя» (or «до конца недели») when the hero holds the bonus; the well «Сегодня уже пил» when used today; the witch hut names its skill once a hero of this player has visited it, «Навык неизвестен» before; the shrine names its level, and its spell after a visit of this player; the prison «Освобождает героя». The card closes by tap outside or «Закрыть»; long-press release does not close it (as `InfoCard` on the hero screen).
- **Layouts**: `desktop` — the dialog and the card are centred windows; `compact-landscape` — the dialog's buttons sit in one row under the text, the card is a narrow window that scrolls inside; `portrait` — both are bottom sheets with full-width stacked buttons, kept above `env(safe-area-inset-bottom)`.
- **Touch and safety**: every action by tap; the card only by long-press or right-click, never on hover, and no information only in a `title`; the long-press gesture is `src/render/gestures.ts`'s; nothing scrolls the page horizontally.

## Sources

Study line of T-71: the pages of the sixteen objects (`Adventure_Map_objects`); visit-choice dialogs and object information by function (CL-718).

- https://heroes.thelazy.net/index.php/Adventure_Map_objects — not found (404); the list page below is its counterpart.
- https://heroes.thelazy.net/index.php/List_of_adventure_map_objects — every object's effect line, repeat-visit wording, generator values; the chest, dwelling and artifact rows used by the sister briefs.
- https://heroes.thelazy.net/index.php/Windmill — 3–6 of one resource, not wood or gold, weekly.
- https://heroes.thelazy.net/index.php/Water_Wheel — 1000 gold weekly, 500 in the first week.
- https://heroes.thelazy.net/index.php/Learning_Stone — 1000 experience on the first visit.
- https://heroes.thelazy.net/index.php/Tree_of_Knowledge — one level once per hero; free, 2000 gold or 10 gems.
- https://heroes.thelazy.net/index.php/Arena — +2 attack or defence on the first visit, a forced choice.
- https://heroes.thelazy.net/index.php/Mercenary_Camp, https://heroes.thelazy.net/index.php/Marletto_Tower, https://heroes.thelazy.net/index.php/Star_Axis, https://heroes.thelazy.net/index.php/Garden_of_Revelation — +1 attack, defence, spell power, knowledge once per hero.
- https://heroes.thelazy.net/index.php/Witch_Hut — one skill per hut at basic, the default exclusions, no refusal in the reference edition, class restrictions ignored.
- https://heroes.thelazy.net/index.php/Shrine — the three levels, the book and Wisdom requirements, the refusal cases, the later edition's level 4.
- https://heroes.thelazy.net/index.php/Wisdom — Wisdom levels needed to learn spells of levels 3–5.
- https://heroes.thelazy.net/index.php/Magic_Well — full restore, one well a day per hero.
- https://heroes.thelazy.net/index.php/Stables — +400 (later +300) for the rest of the week, added at the visit, one at a time.
- https://heroes.thelazy.net/index.php/Movement — the stables' points in the daily movement; the edition values.
- https://heroes.thelazy.net/index.php/Temple — +1 morale, +2 on day 7, until the next battle.
- https://heroes.thelazy.net/index.php/Fountain_of_Fortune_%28adventure_map%29 — luck −1…+3 until the next battle, drawn each week.
- https://heroes.thelazy.net/index.php/Fountain_of_Fortune — opened first; the town building of the same name, not used.
- https://heroes.thelazy.net/index.php/Prison — the freed hero, the eight-hero limit, the prison disappears, random hero with a default army.
- https://heroes.thelazy.net/index.php/Random_Map — the prisoners' experience values in the reference edition's random maps.
- https://heroes.thelazy.net/index.php/Template_Editor — the later edition's prison levels; navigation banned on maps without water.
- https://heroes.thelazy.net/index.php/Adventure_map_object_effects — an effect matrix without labels in its raw text; not used.
- https://heroes.thelazy.net/index.php/Gazebo — opened from the search for visited-state wording; not one of the sixteen, not used.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_15, https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_21, https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_57 — opened from the search for the object information pop-up; they describe hero selection, the options and the kingdom overview, not the pop-up.
- Wiki search for the object information pop-up and for the visited state (https://heroes.thelazy.net/index.php?search=…).

Project files read: `docs/mechanics/mana-and-experience.md` (the well, the stone, the tree, learning), `docs/mechanics/secondary-skills.md` (necromancy, navigation, the skill limit), `docs/mechanics/bonus-system.md` (durations, no stacking from one source), `docs/mechanics/core-numbers.md` (stables in the movement formula), `docs/mechanics/tavern.md` (8 heroes on the map, default army), `docs/mechanics/hero-screen.md` (`InfoCard`), `src/game/core/types.ts` (`BonusType`, `BonusDuration`), `src/game/content/skills.ts`, `src/game/content/resources.ts`, `src/game/adventure/objects.ts`, `src/game/config.ts`.

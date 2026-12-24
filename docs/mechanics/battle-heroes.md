# Heroes in battle: the two sides, the battle skills, the tactics phase, battle experience and the defeated hero

> Roadmap stage 5 · T-50 · Rules studied: the reference edition; later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes what a hero does in a battle: that either side may be led by a hero, how the hero's attack and defense reach its units, the tactics phase before the first round, the battle effect of each battle skill (archery, offense, armorer, resistance, first aid, artillery, ballistics, eagle eye) per level, battle experience for the winner, and what becomes of a hero who loses. Task 25 builds the battle sides (`BattleSideState`, `createBattle(state, setup)`, `BattleState.phase`, `sides[s].tacticsColumns`, `tacticsMove`, `endTactics`) and the battle-skill cases; task 26 builds the war machines (`war-machines.md`) and the exits (`retreat-surrender.md`); task 27 builds the screen (`battle-interface.md`). The skill levels themselves and their bonus rows are owned by `secondary-skills.md`; the battle experience formula by `core-numbers.md`; artifact placement by `artifacts.md`; the tavern pool by `tavern.md`. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user (CL-…)`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

### Sides and heroes

- A battle starts when a hero meets an enemy hero, a wandering stack, an enemy town or guards on the map. The attacker stands on the left of the field, the defender on the right; in a siege the defender stands behind the town walls ([manual, combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40)).
- Either side may have a hero. A hero takes no part in the fighting itself: it cannot attack or be attacked; it leads its army and may cast battle spells ([manual, combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40)). It casts at most once per round, right after one of its creatures is activated ([combat](https://heroes.thelazy.net/index.php/Combat)).
- The field is **11** rows of **15** hexes ([combat](https://heroes.thelazy.net/index.php/Combat)); each side brings up to **7** stacks, and a hero's war machines stand on its side of the field ([manual, combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40)).
- Stacks start in the side's back column, spread from top to bottom in the order of their army slots; gaps between slots are closed up ([combat: formation](https://heroes.thelazy.net/index.php/Combat); [manual, combat screen](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_41)). A hero may also choose a tight formation that groups the stacks in the middle of its side ([combat: formation](https://heroes.thelazy.net/index.php/Combat)).

### Hero attack and defense

- In the damage formula the attacker's attack is the attack of its creature plus the attack skill of its hero, and the target's defense is the defense of its creature plus the defense skill of its hero ([damage](https://heroes.thelazy.net/index.php/Damage)). Each point of difference changes damage by **5 %** upward and **2.5 %** downward, with their caps (`core-numbers.md`; [damage](https://heroes.thelazy.net/index.php/Damage)). A side without a hero has no such addition.

### Tactics columns

- Before the first round, a side whose hero has the tactics skill may move its stacks to any hex of the first **3**, **5** or **7** columns from its own edge, for basic, advanced and expert ([tactics](https://heroes.thelazy.net/index.php/Tactics); [manual, tactics formation](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_42)).
- The two sides' levels cancel level for level: the higher side keeps the strip of the difference — expert against basic gives the strip of advanced (**5** columns), expert against advanced or advanced against basic the strip of basic (**3** columns), equal levels give no phase to anybody ([tactics](https://heroes.thelazy.net/index.php/Tactics); [combat: tactics phase](https://heroes.thelazy.net/index.php/Combat)). A side not led by a hero counts as having no tactics ([manual, tactics formation](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_42)).
- During the phase the player moves the highlighted stack, switches to the next stack, and presses a start button when done; spells cannot be cast, but the hero may retreat or surrender ([manual, tactics formation](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_42); [combat: tactics phase](https://heroes.thelazy.net/index.php/Combat)).

### Battle skills

Per level basic, advanced, expert (the values `secondary-skills.md` already records):

- **Archery**: ranged base damage **+10 %**, **+25 %**, **+50 %**, war machines included ([archery](https://heroes.thelazy.net/index.php/Archery)).
- **Offense**: melee base damage **+10 %**, **+20 %**, **+30 %** ([offense](https://heroes.thelazy.net/index.php/Offense)).
- **Armorer**: damage taken by the hero's creatures **−5 %**, **−10 %**, **−15 %**, melee and ranged; not spell damage ([armorer](https://heroes.thelazy.net/index.php/Armorer); [damage](https://heroes.thelazy.net/index.php/Damage), reducer R2).
- **Resistance**: each creature of the hero has a **5 %**, **10 %**, **20 %** chance to shrug off a hostile spell ([resistance](https://heroes.thelazy.net/index.php/Resistance)).
- **First aid**: the hero aims the first aid tent, which heals **1–50**, **1–75**, **1–100** points to the top creature of the chosen stack ([first aid](https://heroes.thelazy.net/index.php/First_Aid)); without the skill the computer aims it and it heals **1–25** ([war machines: first aid tent](https://heroes.thelazy.net/index.php/War_Machine)).
- **Artillery**: the hero aims the ballista (and, defending a siege, the arrow towers); the ballista's chance of a double-damage shot is **50 %**, **75 %**, **100 %**, and it shoots twice from the advanced level ([artillery](https://heroes.thelazy.net/index.php/Artillery)).
- **Ballistics**: the hero aims the catapult; it shoots twice from the advanced level, and at expert every hit does the most damage; the hit chances per target are in `siege.md` ([ballistics](https://heroes.thelazy.net/index.php/Ballistics); [targeting table](https://heroes.thelazy.net/index.php/Template:Targeting_table)).
- **Eagle eye**: a **40 %**, **50 %**, **60 %** chance to learn a spell used in the battle, of level up to **2**, **3**, **4**; the spell is learned after the battle is won, and only if the hero's Wisdom allows its level ([eagle eye](https://heroes.thelazy.net/index.php/Eagle_Eye)).
- **Tactics**: the strip above.

### Battle experience

- The winning hero gets **1** experience point per hit point of the enemy creatures it killed; clones, war machines and health added by artifacts do not count; defeating an enemy hero, or capturing a town in a siege, adds **500** ([experience](https://heroes.thelazy.net/index.php/Experience); `core-numbers.md`). A hero who retreats or surrenders gets nothing, and the winner gets no hero bonus for an enemy who escaped or surrendered, only the points for the creatures it killed ([experience](https://heroes.thelazy.net/index.php/Experience)).

### The defeated hero

- The winner collects the artifacts of a defeated enemy hero ([manual, combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40)). Each goes into its slot if free, else into the backpack; with no room left, it is lost ([artifact](https://heroes.thelazy.net/index.php/Artifact)).
- A hero beaten by wandering creatures keeps its artifacts and can later be offered again in a tavern with them ([artifact](https://heroes.thelazy.net/index.php/Artifact): artifacts come with heroes "previously dismissed, retreated, defeated in battles with neutrals"). The pages read do not say whether a hero beaten by another hero comes back to the taverns, or in what state.

### Entering an undefended town

- A hero who beats the forces guarding a town takes it ([manual, combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40)); a town with no garrison and no hero has no forces, so the first enemy hero to enter takes it without a battle (`garrison.md`, *Edge cases*).

## Edge cases

- **Hero on one side only.** A hero against a wandering stack or an unled town garrison: only the hero's side has hero bonuses, a cast, tactics and exits ([manual, combat](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40); [combat](https://heroes.thelazy.net/index.php/Combat)).
- **Tactics against a side without a hero**: the hero's own level counts in full ([manual, tactics formation](https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_42)).
- **Tactics and walls.** In a siege the strip ends where the wall stands: a stack may not be placed on a wall hex or on the other side of the wall (`our value`; the pages read do not cover it).
- **Two-hex stacks in the tactics phase**: both hexes must lie inside the strip (`our value`, from the strip's rule).
- **War machines in the tactics phase** stay where they stand: machines never move ([war machines](https://heroes.thelazy.net/index.php/War_Machine)).
- **Skill-boosting artifacts need the skill** (archery, eagle eye): `secondary-skills.md`, *Edge cases*.
- **Arrow-tower bugs.** Archery lowering and armorer raising arrow-tower damage ([archery](https://heroes.thelazy.net/index.php/Archery), [armorer](https://heroes.thelazy.net/index.php/Armorer)) are not copied (`secondary-skills.md`); towers ignore every modifier (`siege.md`).
- **Eagle eye with no spell book**: nothing is learned — the spell has nowhere to go (`our value`; the pages read are silent).
- **Eagle eye and Wisdom**: a spell above the hero's Wisdom limit is not learned even when the roll succeeds ([eagle eye](https://heroes.thelazy.net/index.php/Eagle_Eye)).
- **A side whose last real creatures die** while only summoned stacks remain loses; its hero counts as retreated ([combat: retreat](https://heroes.thelazy.net/index.php/Combat)). The winner gets no hero bonus (derived: a retreated hero gives none, [experience](https://heroes.thelazy.net/index.php/Experience)).
- **Two battles at one town.** When a visiting and a garrison hero defend, the attacker fights two battles; each is scored on its own (`garrison.md`, case 4).
- **The challenge of the combination**: a beaten hero whose winner is no hero (a stack, a guard, a garrison without a hero) leaves the parts of the combination on the map before it is held or goes to the pool (`our value`, [challenges](challenges.md)). A winning hero takes them like every artifact. The event of the battle's end also names the beaten hero, its winner and how it left (`battleFinished.beaten`): the hunt of a challenge is settled by it.
- **Siege won against a defending hero** gives the hero bonus and the capture bonus, **[500](https://heroes.thelazy.net/index.php/Experience)** + **[500](https://heroes.thelazy.net/index.php/Experience)** = **1000** (derived: the hero bonus plus the capture bonus, both linked). That the two add is our reading of the page, listed under *What we change and why*.

## Reference edition vs later edition

- First aid: the later edition heals **40–50**, **60–75**, **80–100** and adds health to all creatures ([first aid](https://heroes.thelazy.net/index.php/First_Aid)). Not adopted.
- Eagle eye: the later edition shows and learns the enemy hero's spells at battle start and cancels the enemy's eagle eye level for level ([eagle eye](https://heroes.thelazy.net/index.php/Eagle_Eye)). Not adopted.
- Artillery and ballistics: the later edition adds a cannon, a damage cap on the machines and a sure catapult hit at expert ([artillery](https://heroes.thelazy.net/index.php/Artillery), [ballistics](https://heroes.thelazy.net/index.php/Ballistics)). Not adopted.
- Resistance: banned by default in the later edition ([resistance](https://heroes.thelazy.net/index.php/Resistance), `secondary-skills.md`). Not adopted.
- Tactics, archery, offense, armorer, the hero's attack and defense in damage, battle experience, the artifacts of a defeated hero: no known differences on the pages read.

## What we adopt

Boundary: the two optional heroes, the hero's attack and defense added to its units, one hero cast per round, the tactics strips of [3](https://heroes.thelazy.net/index.php/Tactics), [5](https://heroes.thelazy.net/index.php/Tactics) and [7](https://heroes.thelazy.net/index.php/Tactics) columns and their level-for-level cancelling, the battle numbers of the eight battle skills, battle experience with its hero and capture bonus, and the artifacts that pass to the winner are game rules and numbers adopted as facts; no screen, picture, text, hero or other proper name of the reference game is copied — the descriptions here are ours, and every label in play is in `src/i18n/ru.ts`.

- **Sides.** Every battle has two `BattleSideState`s (attacker 0 on the left, defender 1 on the right); each may have a hero (`heroId`) or none. The hero is not a unit: it has no hex, cannot be targeted, and is drawn behind its side's back edge.
- **Hero attack and defense** reach every own unit, war machines included, through `heroBonuses` (primary attack/defense with the limiter `side: "own"`, task 06); a side without a hero adds nothing.
- **One hero cast per round**: `HERO_CASTS_PER_ROUND` **1** (`battle-spells.md`; [combat](https://heroes.thelazy.net/index.php/Combat)), recorded per side in `castThisRound`; the spells cast are listed in `spellsCast` (for eagle eye).
- **Tactics phase** (`BattleState.phase = "tactics"`): with d = own tactics level − enemy tactics level (a side without a hero counts 0), the side with d > 0 gets `tacticsColumns` = **3**, **5**, **7** for d = 1, 2, 3 ([tactics](https://heroes.thelazy.net/index.php/Tactics)); the other side gets **0**. Only that side acts in the phase: `tacticsMove` moves one own creature stack to a free, walkable hex whose column lies within the strip (both hexes for a two-hex stack), any number of times; `endTactics` ends the phase and starts round 1. No spell, wait, defend, attack or exit is possible in the phase (*What we change and why*).
- **The banner** of a side with a hero is carried by one of its stacks, strengthens the stacks near it and costs morale when it falls: a rule of our own, [battle-banner](battle-banner.md). It can be handed over in the tactics phase too.
- **Battle skills** act through the bonus totals of `secondary-skills.md` (*Content tables → Effect table*): `rangedDamagePercent`, `meleeDamagePercent`, `damageReductionPercent`, `magicResistance`, `firstAidHeal`, `artilleryControl`, `ballisticsControl`, `eagleEyeChance`, `eagleEyeSpellLevel`, `tacticsColumns`. Their machine and siege effects are fixed in `war-machines.md` and `siege.md`.
- **Eagle eye**: after a battle the hero's side won, each distinct spell the enemy hero cast in it (`sides[enemy].spellsCast`) is rolled once at `eagleEyeChance` %; it is learned when the hero has a spell book, does not know it, its level ≤ the `eagleEyeSpellLevel` total and ≤ the learnable level of `mage-guild.md` (Wisdom).
- **Battle experience** by `core-numbers.md` (*Battle experience formula*): `EXP_PER_KILLED_HP` **1** per killed enemy hit point, war machines not counted, plus `EXP_FOR_DEFEATED_HERO` **500** ([experience](https://heroes.thelazy.net/index.php/Experience)) per enemy hero defeated in the battle (not one that retreated or surrendered), plus `EXP_FOR_CAPTURED_TOWN` **500** ([experience](https://heroes.thelazy.net/index.php/Experience)) when the battle captures a town in a siege. Only a winning side with a hero gains it; the Learning skill applies (`mana-and-experience.md`).
- **The defeated hero** (lost the battle without retreat or surrender):
  - if the winner has a hero, every artifact of the loser except the spell book passes to it — a combination whole — each placed by the rule of `artifacts.md` (its slot if free, else the backpack; our backpack has no limit, so nothing is lost);
  - if the winner has no hero (a wandering stack or an unled garrison), the loser keeps its artifacts ([artifact](https://heroes.thelazy.net/index.php/Artifact));
  - when the winner is a player that owns a town, the hero is **held** in that town instead of going to the pool: its level, experience, skills, spells and book stay, its army is gone, and what becomes of it is [captivity](captivity.md)'s;
  - otherwise (neutrals won, or the winner has no town) the hero leaves the map and goes back to `GameState.heroPool` as a saved hero (`HeroPoolEntry.saved`) with its level, experience, primary and secondary skills, spells, spell book and mana; when it is hired again it brings `RETREAT_ARMY_COUNT` **1** creature of its first default stack (`tavern.md`) — the same state as after a retreat (`our value`, *What we change and why*);
  - its war machines are lost (`war-machines.md`), the catapult excepted.
- **An enemy town with no garrison stack and no hero in it** is taken by the first enemy hero who enters, without a battle; a town with a garrison or a hero in it is defended (`garrison.md`, `townDefenders`), as a siege when it has a fort (`siege.md`).

## What we change and why

- **No exits during the tactics phase.** The reference lets the hero retreat or surrender during the phase ([combat: tactics phase](https://heroes.thelazy.net/index.php/Combat)); ours does not (the run's `exitCheck` answers `notNow` in the phase). Reason: the phase is a placement step before any blow; ending the battle there gives nothing the first round does not give, and keeping the exit buttons off the tactics bar leaves it with one action, «Тактика: начать бой».
- **No tight formation.** We keep the one spread formation of the existing setup; the formation switch of the hero screen is not built (`hero-screen.md`). Reason: it changes only the opening positions, and the tactics phase already lets a hero rearrange.
- **Tactics strip in a siege** stops at the wall (*Edge cases*, `our value`). Reason: a stack placed beyond the wall would skip the siege.
- **Two-hex stacks** must fit wholly inside the strip (`our value`). Reason: the strip is a column limit on every hex a stack occupies.
- **Eagle eye learns only the enemy hero's spells**, not those of enemy creature casters (`our value`). Reason: the reference page speaks of spells "used in combat" without naming creatures; the run's task statement names the enemy hero, and creature casts are not stored per side.
- **Eagle eye needs a spell book** (`our value`). Reason: a learned spell is kept in the book.
- **Siege bonus adds to the hero bonus** (`our value`): a siege won against a defending hero gives both the hero bonus and the capture bonus, their sum derived in *Edge cases*. Reason: the experience page names the two events separately and gives no rule that they share one bonus.
- **A hero beaten by a player is held** by the winner, a rule of our own with its own brief: [captivity](captivity.md). The next line keeps the rule for a defeat by neutrals and by a player without a town.
- **The defeated hero returns to the pool** with its level, skills, spells, book and mana, without its artifacts when the winner had a hero, and with a one-creature army on hire (`our value`). Reason: the pages read show that a hero beaten by wandering stacks comes back to the taverns with its artifacts, and that a winning hero takes the artifacts of a beaten hero; they say nothing more of the beaten hero itself, so we treat it like a retreated hero minus what the winner took. It goes back to the shared pool, not into a tavern place of its owner, because unlike a retreat it was not a choice of its player (`tavern.md` keeps the own-place return for a retreat).
- **The defeated hero's war machines are lost** (`our value`). Reason: machines are not artifacts (`artifacts.md`), so the winner cannot take them, and they were in the battle that was lost.

No part of this brief was stopped. The study line's page `Battle` is a redirect to `Combat`, read under that name.

## Formula

```
sides:                                   // createBattle(state, setup), task 25
    sides[0] = attacker { owner, heroId | null, monsterId?, townId? }, sides[1] = defender { … }
    castThisRound = false, spellsCast = [], tacticsColumns = 0, bonuses = [], exit = null

hero attack/defense on a unit u:         // existing bonus API
    A(u) = creature attack + total(heroBonuses(state, side.heroId), "attack", ctx side "own")   (0 without a hero)
    D(u) likewise with "defense"

tacticsLevel(side) = side.heroId ? skill level of "tactics" (0…3) : 0
d0 = tacticsLevel(0) − tacticsLevel(1)
if d0 > 0: sides[0].tacticsColumns = TACTICS_COLUMNS_BY_LEVEL[d0]; phase = "tactics"
if d0 < 0: sides[1].tacticsColumns = TACTICS_COLUMNS_BY_LEVEL[−d0]; phase = "tactics"
else: phase = "battle"
allowed hex for side s (columns counted from the side's own edge, 1-based):
    s = 0: x < tacticsColumns;  s = 1: x ≥ BATTLE_WIDTH − tacticsColumns
    and free, walkable, not a wall hex, on the side's own side of a wall (siege)

eagleEye(state, battle, side) after side won:
    if !hero or !hasSpellBook(hero): return
    chance = total(hb, "eagleEyeChance") (0 without the skill), maxLevel = total(hb, "eagleEyeSpellLevel")
    for spell in unique(sides[other].spellsCast) in cast order:
        if spell known or level(spell) > maxLevel or level(spell) > learnableSpellLevel(hero): continue
        if roll(rng) × 100 < chance: learn(spell)

battleExperience(winner side):           // core-numbers.md, plus the two bonuses
    exp = Σ over killed enemy creature units (not machines) of killed × creature base hp × EXP_PER_KILLED_HP
        + EXP_FOR_DEFEATED_HERO   if the enemy had a hero and it neither retreated nor surrendered
        + EXP_FOR_CAPTURED_TOWN   if the battle was a siege the winner (attacker) won
    addExperience(hero, exp)             // Learning applies there

defeatedHero(loser, winner):
    if winner.heroId: for each artifact of loser except "spellbook" (combinations whole): giveArtifact(winner hero, it)
    remove loser's war machines except catapult
    remove loser from the map
    if the winning side has an owner with a town: captives += loser       // captivity.md, after the town of the battle changed hands
    else: heroPool += { defId, saved: loser }                             // army on hire: RETREAT_ARMY_COUNT of its first default stack
```

## config.ts keys

- `TACTICS_COLUMNS_BY_LEVEL = [0, 3, 5, 7]` — columns of the strip for a tactics advantage of 0…3 levels ([tactics](https://heroes.thelazy.net/index.php/Tactics); the same numbers as the `tacticsColumns` rows of `secondary-skills.md`). Section: *What we adopt → Tactics phase*.
- `EXP_FOR_CAPTURED_TOWN = 500` ([experience](https://heroes.thelazy.net/index.php/Experience)). Section: *What we adopt → Battle experience*.
- Already in `config.ts`, used as they are: `EXP_PER_KILLED_HP` **1**, `EXP_FOR_DEFEATED_HERO` **500** ([experience](https://heroes.thelazy.net/index.php/Experience), `core-numbers.md`), `HERO_CASTS_PER_ROUND` **1** (`battle-spells.md`), `BATTLE_WIDTH` **15**, `BATTLE_HEIGHT` **11** ([combat](https://heroes.thelazy.net/index.php/Combat)). `RETREAT_ARMY_COUNT` **1** is `tavern.md`'s key (task 26).

## Content tables

No new table. The skill rows are `SKILLS[id].levels[n].bonuses` of `secondary-skills.md`; the battle numbers they stand for:

| Skill | Basic | Advanced | Expert | Source |
|---|---|---|---|---|
| `archery`: ranged base damage | +[10 %](https://heroes.thelazy.net/index.php/Archery) | +[25 %](https://heroes.thelazy.net/index.php/Archery) | +[50 %](https://heroes.thelazy.net/index.php/Archery) | `rangedDamagePercent` |
| `offense`: melee base damage | +[10 %](https://heroes.thelazy.net/index.php/Offense) | +[20 %](https://heroes.thelazy.net/index.php/Offense) | +[30 %](https://heroes.thelazy.net/index.php/Offense) | `meleeDamagePercent` |
| `armorer`: physical damage taken | −[5 %](https://heroes.thelazy.net/index.php/Armorer) | −[10 %](https://heroes.thelazy.net/index.php/Armorer) | −[15 %](https://heroes.thelazy.net/index.php/Armorer) | `damageReductionPercent` |
| `resistance`: spell resistance chance | [5 %](https://heroes.thelazy.net/index.php/Resistance) | [10 %](https://heroes.thelazy.net/index.php/Resistance) | [20 %](https://heroes.thelazy.net/index.php/Resistance) | `magicResistance` |
| `firstAid`: tent heal (top creature) | 1–[50](https://heroes.thelazy.net/index.php/First_Aid) | 1–[75](https://heroes.thelazy.net/index.php/First_Aid) | 1–[100](https://heroes.thelazy.net/index.php/First_Aid) | `firstAidHeal`; tent control |
| `artillery`: double-damage chance, ballista shots | [50 %](https://heroes.thelazy.net/index.php/Artillery), 1 | [75 %](https://heroes.thelazy.net/index.php/Artillery), [2](https://heroes.thelazy.net/index.php/Artillery) | [100 %](https://heroes.thelazy.net/index.php/Artillery), [2](https://heroes.thelazy.net/index.php/Artillery) | `artilleryControl`; `war-machines.md` |
| `ballistics`: catapult shots, damage | [1](https://heroes.thelazy.net/index.php/Template:Targeting_table), raised | [2](https://heroes.thelazy.net/index.php/Template:Targeting_table), raised | [2](https://heroes.thelazy.net/index.php/Template:Targeting_table), the most | `ballisticsControl`; `siege.md` |
| `eagleEye`: chance, top spell level | [40 %](https://heroes.thelazy.net/index.php/Eagle_Eye), [2](https://heroes.thelazy.net/index.php/Eagle_Eye) | [50 %](https://heroes.thelazy.net/index.php/Eagle_Eye), [3](https://heroes.thelazy.net/index.php/Eagle_Eye) | [60 %](https://heroes.thelazy.net/index.php/Eagle_Eye), [4](https://heroes.thelazy.net/index.php/Eagle_Eye) | `eagleEyeChance`, `eagleEyeSpellLevel` |
| `tactics`: strip | [3](https://heroes.thelazy.net/index.php/Tactics) | [5](https://heroes.thelazy.net/index.php/Tactics) | [7](https://heroes.thelazy.net/index.php/Tactics) | `tacticsColumns` |

The basic artillery level's single shot and the 1-point bottom of every heal range are the reference's ([artillery](https://heroes.thelazy.net/index.php/Artillery), [first aid](https://heroes.thelazy.net/index.php/First_Aid)).

## Tests

For task 25, `src/game/battle/heroes.test.ts` (the user's acceptance: a test of each skill's effect in battle, CL-137). Expected values are literals with `// brief: docs/mechanics/battle-heroes.md#tests`; test creatures are defined by their numbers in the test file. Each sample number is `example` unless linked.

- **Hero attack and defense**: a test creature with attack 5, defense 5, damage 10–10, health 100 (`example`) hits an equal one: no hero → **10** damage per creature; the attacker's hero has attack 4 (`example`) → 10 × (1 + 4 × [0.05](https://heroes.thelazy.net/index.php/Damage)) = **12**; the defender's hero has defense 4 instead → 10 × (1 − 4 × [0.025](https://heroes.thelazy.net/index.php/Damage)) = **9**.
- **Offense** (melee, base 100 `example`, attack = defense): none **100**, basic **110**, advanced **120**, expert **130** (`secondary-skills.md`, *Mechanic results in later stages*).
- **Archery** (ranged, base 100 `example`, attack = defense): **100**, **110**, **125**, **150**.
- **Armorer** (physical 100 `example`, attack = defense): **100**, **95**, **90**, **85**; a damage spell of 100 (`example`) → **100** at every level.
- **Resistance**: a unit's `magicResistance` total **0**, **5**, **10**, **20**.
- **First aid** (tent heal range, `war-machines.md`): none **1–25**, basic **1–50**, advanced **1–75**, expert **1–100**; control: none → computer, basic+ → the hero's side chooses.
- **Artillery**: double-damage chance **0** (uncontrolled), **50**, **75**, **100** %; ballista shots per turn **1**, **1**, **2**, **2**.
- **Ballistics**: catapult shots per turn **1**, **1**, **2**, **2**; at expert each hit takes **2** points (`siege.md`).
- **Tactics columns** (own level vs enemy level → own `tacticsColumns`, enemy's): 1 vs 0 → **3**, **0**; 2 vs 0 → **5**; 3 vs 0 → **7**; 3 vs 1 → **5**, **0**; 3 vs 2 → **3**; 2 vs 1 → **3**; 2 vs 2 → **0**, **0** and `phase` `"battle"`; basic against a wandering stack → **3**. With 3 columns the attacker may move a stack to x = 2 and not to x = 3; the defender with 3 columns to x = 12 and not x = 11.
- **Tactics phase**: in the phase `cast`, `wait`, `defend`, `attack`, `move`, `retreat` and `surrender` are refused and the state is unchanged; `tacticsMove` of the other side's stack is refused; `endTactics` sets `phase` `"battle"` and round **1**.
- **Eagle eye** (rolls forced by a fixed seed, `example`): chance **40**, **50**, **60** %; a level-3 spell with basic → never learned; a level-2 spell with basic and the roll under 40 → learned; with an artifact +15 (`example`) at expert → **75** %; no spell book → nothing; a known spell → nothing new; a spell above the Wisdom limit → nothing; a battle lost → nothing; a spell cast only by an enemy creature → nothing.
- **Hero-versus-hero experience**: the winner killed **20** creatures of health **10** and **4** creatures of health **25** (`example`) and the enemy ballista: 20 × 10 + 4 × 25 = **300**, plus **500** for the defeated hero = **800**; the same kills when the enemy retreated → **300**; a siege won against a defending hero with the same kills → **1300**; the loser gains **0**.
- **Defeated hero's artifacts**: the loser has an artifact in its head slot and one in its backpack and a spell book (`example`); the winner's head slot is taken: both arrive in the winner's backpack and the loser's spell book stays with it; with the winner's head slot empty, the first lands there. Against a wandering stack the loser keeps both.
- **Defeated hero's pool state** (beaten by neutrals, or by a player without a town; the captures are in `captivity.md`): the loser is no longer on the map; `heroPool` holds its entry with `saved` keeping level, experience, skills and spells; its war machines are gone and its catapult remains.
- **Undefended town**: a hero entering an enemy town with an empty garrison and no hero in it takes it with no battle; with one garrison stack a battle starts.

## Sources

Study line of T-50: `Battle`, `Tactics`, the skill pages.

- https://heroes.thelazy.net/index.php/Battle — a redirect to https://heroes.thelazy.net/index.php/Combat — the two sides, the field size, the hero cast per round, the tactics phase, formation, retreat while only summoned stacks remain.
- https://heroes.thelazy.net/index.php/Tactics — the strips and the level-for-level cancelling.
- Skill pages: https://heroes.thelazy.net/index.php/Archery, https://heroes.thelazy.net/index.php/Offense, https://heroes.thelazy.net/index.php/Armorer, https://heroes.thelazy.net/index.php/Resistance, https://heroes.thelazy.net/index.php/First_Aid, https://heroes.thelazy.net/index.php/Artillery, https://heroes.thelazy.net/index.php/Ballistics, https://heroes.thelazy.net/index.php/Eagle_Eye — the battle numbers per level and the later-edition changes.
- https://heroes.thelazy.net/index.php/Template:Targeting_table — the catapult shots per ballistics level.
- https://heroes.thelazy.net/index.php/Experience — battle experience, the hero and capture bonuses, nothing for an exit.
- https://heroes.thelazy.net/index.php/Damage — the hero's attack and defense in the damage formula; armorer as a reducer.
- https://heroes.thelazy.net/index.php/War_Machine — the tent's heal without the skill; machines never move.
- https://heroes.thelazy.net/index.php/Artifact — artifacts of a defeated hero, placement, heroes beaten by wandering stacks coming back with their artifacts.
- https://heroes.thelazy.net/index.php/Hero — a hero's army of one to seven stacks.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_40 — combat: sides, the hero's role, the end of a battle, the winner's experience and artifacts, capture of a town.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_41 — the starting column and formation.
- https://heroes.thelazy.net/index.php/Restoration_of_Erathia_Manual_Page_42 — the tactics formation table, the phase's next-stack and start buttons.

Project files read: `docs/mechanics/secondary-skills.md` (the skill rows and their test values), `docs/mechanics/core-numbers.md` (battle experience), `docs/mechanics/tavern.md` (the pool and the one-creature army), `docs/mechanics/garrison.md` (defenders, the empty town), `docs/mechanics/artifacts.md` (placement), `docs/mechanics/battle-spells.md` (one cast per round), `src/game/config.ts`, `src/game/battle/setup.ts`.

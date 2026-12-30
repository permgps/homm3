# Battle AI: scoring actions with abilities, choosing a hero spell, machines, sieges, tactics of auto-battle, and leaving a hopeless battle

> Roadmap stage 5 · T-54 · Rules studied: the reference edition (and the VCMI battle AI document, for ideas only); later-edition differences are recorded, not adopted · Research date: 2026-12-07

This brief fixes how the battle AI (`battle/ai.ts`, `chooseAction(state, b)`) picks one action for the active unit of a side it plays: how it scores melee, shooting, moving, waiting and defending with the creature abilities that change the outcome, when and which hero spell it casts by expected value, when it retreats or surrenders, how it plays war machines, and how it besieges and defends a town. How the stacks of a human are moved for him is his choice (*Tactics of auto-battle*). The same function plays neutral stacks, computer heroes, a human's side in auto-battle and quick battle (`autoResolve`), and every war machine whose hero lacks the controlling skill (`war-machines.md`). `chooseAction` follows this brief, and `config.ts` holds the keys of *config.ts keys*. It reads the rules of `battle-heroes.md`, `retreat-surrender.md`, `war-machines.md`, `siege.md`, the spell briefs (`battle-spells.md` and the four school files) and the one army estimate `armyStrength` of `neutral-creatures.md`. A number from the reference game sits next to a link to its wiki page; a derived number links its inputs and states its derivation; a number the user fixed is marked `fixed by the user`, a number of our own `our value`, and a test input `example`.

## How the reference game does it

### What the reference pages say

- **Target value.** The reference AI rates a target stack by a stack value built from the creature's fight value, scaled by the stack's remaining health and by its attack and defense bonuses (each point **5 %**) and by spells on it (shield, air shield, bless/curse, double shot, stone gaze, armorer) ([AI value and fight value](https://heroes.thelazy.net/index.php/AI/Fight_Value)). Army strength — the sum of AI values with a hero factor — is a different number, used for diplomacy and the neutral stacks ([AI value and fight value](https://heroes.thelazy.net/index.php/AI/Fight_Value); `neutral-creatures.md`).
- **Machines.** The AI treats the ballista and the catapult as ranged units ([war machines](https://heroes.thelazy.net/index.php/War_Machine)). The automatic catapult aims by fixed rules, one for a hero without ballistics and one for a computer hero with it ([fortifications: targeting](https://heroes.thelazy.net/index.php/Fortifications); `siege.md`).
- **Arrow towers** under the computer choose a target by its class (can strike now, next turn, later) and its AI value per hit point ([arrow tower](https://heroes.thelazy.net/index.php/Arrow_tower); `siege.md`).
- **Retreat.** During a battle, quick battle included, the computer retreats when it judges the battle lost from its estimate of the fight and the hero's value; it may also prompt a human player to retreat. Computer heroes never surrender. It never retreats on the easiest difficulty, considers it only half the time on the next one, never with a hero whose loss loses the scenario, and never when its player has no town with a tavern (or the besieged town is its last one with a tavern). It always retreats from a failed siege: it attacks a town with a fort, the gate is up and no wall segment is down, it has no flyers, shooters or catapult, and every defender is inside the walls ([combat: AI retreat](https://heroes.thelazy.net/index.php/Combat)).

### Ideas from an open engine's battle AI document

Read for ideas only; no code or data taken ([VCMI AI document](https://raw.githubusercontent.com/vcmi/vcmi/develop/docs/developers/AI.md)):

- Every way to attack is one "attack possibility" scored by how much value the enemy loses, with effects (two-hex breath, blocked shooters) folded into that score.
- A short exchange — units hitting each other for a few turns in queue order, with retaliation — refines the score; an exchange may also be "waited" (the unit delays for a better moment).
- A top layer adds spell casts and moves toward targets out of reach; a hypothetical copy of the battle evaluates an action without changing the real state.
- A simpler AI exists for neutral stacks, deliberately easy to outplay.

## Edge cases

- **Sides without a hero** (neutral stacks, an unled garrison) never retreat or surrender and never cast hero spells ([combat](https://heroes.thelazy.net/index.php/Combat)).
- **A town's defenders** never exit ([combat](https://heroes.thelazy.net/index.php/Combat); `retreat-surrender.md`).
- **A human player's side** played by the AI (auto-battle, quick battle) never exits: leaving is the player's decision (`our value`; the reference only offers a prompt, [combat: AI retreat](https://heroes.thelazy.net/index.php/Combat)).
- **No tavern town**: a computer player with no town that has a tavern never exits ([combat: AI retreat](https://heroes.thelazy.net/index.php/Combat)); its hero would have nowhere to be hired again.
- **Surrender without the gold**: the AI retreats instead (derived from `retreat-surrender.md`'s `gold` refusal).
- **Units under a control spell** (berserk, blind, hypnotize, forgetfulness) act by the spell's rule in `battle/spells.ts` (`skipsTurn`, `attacksNearest`, `mayShoot`), not by this scoring.
- **A shooter blocked by an adjacent enemy** cannot shoot ([damage](https://heroes.thelazy.net/index.php/Damage): a blocked ranged unit fights in melee at half damage); the AI scores its melee options only.
- **Ties** between equal scores go to the better hex by relief (*Relief*), then to the first candidate in a fixed order (lower target id, then lower hex index), so the same state always gives the same action (`our value`).
- **Tactics phase**: the AI side with the strip puts its shooters on relief and ends the phase; without relief in the strip it ends it at once (`our value`, *Relief*).
- **Creature spellcasters** are compared with the strikes of the same turn (*Casts of creatures*, `our value`).
- **Earthquake and other spells with no value rule here** (dispel, remove obstacle, teleport, sacrifice, force field, quicksand, land mine, fire wall) score **0** and are not cast (`our value`).
- **The tent with nothing to heal** ends its turn with `defend` (`our value`; `war-machines.md`).

## Reference edition vs later edition

- No known differences on the pages read for the AI's target value, retreat rules, tower targeting or automatic catapult aim; the later edition's ban on retreating after a first-round cast ([combat](https://heroes.thelazy.net/index.php/Combat)) is not adopted (`retreat-surrender.md`).

## What we adopt

Boundary: the reference AI's rules that are facts — machines treated as ranged units, the automatic catapult aim and the tower's class weights of `siege.md`, retreat only for a side with a hero, never for a town's defender or without a tavern town, the failed-siege retreat — are adopted; the scoring method is our own design on ideas from the VCMI document (value an enemy loses, retaliation counted, spells valued by expected gain), and no code, data file or text of the reference game or of VCMI is copied.

### Value unit

- Every score is in AI value (`stackAiValue`: `CreatureDef.aiValue` and what the traits of the path add, [creature-growth-paths](creature-growth-paths.md); the reference's AI value ([AI value and fight value](https://heroes.thelazy.net/index.php/AI/Fight_Value))): killing a creature is worth its `aiValue`; damage that kills no whole creature is worth `AI_WOUND_VALUE_PERCENT` % of the fraction of a creature it takes; losing own creatures costs their `aiValue`. Damage estimates are the mean of `damageRange` (with every bonus, penalty and ability the rules apply), converted to kills by `killsFor`. A melee strike is rated at the hex it is made from, with the run-up that leads there; the stacks beside the target count through the same function ([surround](surround.md)).

### Order of decisions for the active unit's side

1. **Tactics phase**: the banner (*The banner*), a `tacticsMove` for each shooter that a hex of relief serves (*Relief*), then for the sturdiest other stacks a place in front of the shooters (*Zones*), then `endTactics`.
2. **Leave?** Only for a computer player's side with a hero, not defending a town, whose player owns a town with a tavern, and only when `exitCheck` allows: if r = `armyStrength`(own living creature units, own hero) / `armyStrength`(enemy living creature units, enemy hero) is below `AI_RETREAT_STRENGTH_PERCENT` %, or the failed-siege rule holds, the AI surrenders when `exitCheck(…, "surrender")` is ok and the price is at most `AI_SURRENDER_MAX_GOLD_PERCENT` % of its player's gold; otherwise it retreats. Units are counted as armies of `{ creature, count }`; war machines are not counted; summoned stacks are. The one estimate is `armyStrength` (`hero/strength.ts`, the formula of `neutral-creatures.md`); no second sum.
3. **Hero spell**: if the side has a hero with a spell book, has not cast this round (`castThisRound`) and can pay, the AI evaluates every castable battle spell at every valid target (`validTargets`, `affectedUnits`, `spellEffectValue`, `resistChance`, `isImmune` of the magic API) and casts the best one when its value is at least max(`AI_CAST_MIN_VALUE`, mana cost × `AI_CAST_VALUE_PER_MANA`). A cast does not end the unit's turn (stage 4 rule); the next call chooses the unit's action.
4. **War machine turn**: ballista — the shot with the highest shot score of those the rules allow (a subjugated enemy stack fights on its side and is no target); tent — the own creature stack with the highest restorable value (*Formula*), else `defend`; catapult — the automatic aim of `siege.md` for the hero's ballistics level (level 0 rule without the skill, the "with ballistics" rule otherwise).
5. **Creature turn**: the highest-scoring of its candidate actions (*Formula*): shoot each target; melee each target from each reachable attack hex; step back; cover; wait; move; defend (*Zones*).

### Abilities in the score

- **No retaliation** (`noRetaliation`): no retaliation loss in its melee score, so it goes for the target whose killed value is highest.
- **Double strike** (`doubleStrike`) and **double shot** (`doubleShot`): two blows; the second is scored on the target as the first leaves it, after the retaliation the first draws.
- **Breath** (`breath`): adds the value hit in the hex behind the target — positive for an enemy, negative for an own unit.
- **Attack all adjacent** (`attackAllAdjacent`): adds the value of each other enemy adjacent to the attack hex (only the chosen target retaliates, `creature-abilities.md`).
- **Area shot** (`areaShot`): the sum over every unit in the area — enemies positive, own units negative at full value; a shot whose own losses exceed the enemy's is scored below zero and not taken.
- **Auras** (`magicResistanceAura`, `moraleAura`, `luckAura`): no separate term; their effect is already in the bonus totals the damage and resistance estimates read (`unitBonuses`), and the AI makes no move to keep an aura in place (`our value`).

### Relief

The hexes of [battle-relief](battle-relief.md). Everything here is `our value` and is read from the numbers of the table, never from the name of a kind. The damage estimates already hold the relief of both hexes, so a hill under a shooter or a forest around a target changes the score of a shot by itself. Relief decides beyond that in three places:

- **Placement.** With the right to the tactics phase the shooters with shots are placed one after another, the greatest AI value × count first (a tie: the lower id), each on the best free hex of relief in the strip. A shooter that no hex serves better than plain ground stays where it is. Other creatures are placed after them (*Zones*).
- **Which hex is better.** For a shooter: the higher bonus to its own shot, then the lower damage of a shot at it. For a creature that fights hand to hand: the lower damage of a strike at it. A swamp hex gives nothing and is worse than plain ground. A large creature about to strike is judged by the hex its head comes to when it turns to the target. This only breaks ties between hexes of an equal score.
- **The walk to an enemy out of reach.** A creature counts the turns its way still takes with the price of every hex, and ends its move in a swamp only when that saves a turn; of equal ends it takes the one off the swamp, then the nearer one.

### Zones

The steps and zones of control of [battle-zones](battle-zones.md). Everything here is `our value`.

- **The walk to an enemy out of reach.** The turns a way takes are counted with the stops: a turn ends where it enters an enemy's zone, and from inside one it is a single step; a flyer passes over zones and starts from one with a single hex. Stacks that stand in the way are taken as movable, the zones of the enemies where they stand now count. The hex from which the fewest turns are left is taken, then the one off hard ground, then the nearer one.
- **Cover.** A stack without a strike of a score above 0 may stand so that its zone closes the enemies' way to its shooters. A hex is worth `AI_COVER_VALUE_PERCENT` % of the AI value of those shooters with shots that some enemy could strike next turn with the stack away and that none can with the stack there; a shooter out of every enemy's reach, or one that a flyer or an enemy already beside it strikes anyway, adds nothing. The best hex is taken, its own first among equals; in place already the stack waits, and having waited it defends. Going forward has no score, so any cover above 0 goes before it: the percent orders nothing by itself today and is kept for a choice that has a score.
- **A shooter with an enemy beside it** compares its best strike with a step back. The strike counts its score less what the blows of the enemies' next turn take there; the step counts the best shot of the turn after it, when by then no enemy can stand beside the shooter, less what those blows take at the new hex. The greater one is taken, the strike when they are equal.
- **No stalemate.** Cover, waiting and standing are for a side that has a shooter with shots; a side without one goes forward at once. So of two sides that only wait one always comes.
- **Placement.** After the shooters have taken their relief, the sturdiest stack that does not shoot (total health × defense, the banners left out) stands in front of the most valuable shooter, the next one before the next: on the hex toward the enemy in its row, else on one of the two aslant. A hex of hard ground is not taken, and a stack without a free place stays.

### Breath along a line

The breath of [line-breath](line-breath.md). Everything here is `our value`.

- **Its worth** is counted by the measure of a blow: for every stack on the line the AI value its mean damage takes, plus for an enemy and minus for one of its own, and for an enemy bearer the share of the banner. Nobody strikes back, so nothing is taken off for an answer. An immune stack is worth nothing. The acid, the cold and the fire that stay have no worth of their own.
- **When it breathes**: the best direction (of equal ones the lower number) is worth more than 0 and more than the best blow or shot. When they are equal it strikes: the breaths are few. A defender behind the walls and a shooter with an enemy beside it compare in the same way.
- **Not in one line.** While an enemy has a breath left, the hexes of every line of its present place on which another stack of the computer already stands are *shared*. Of places equal in worth and by relief the computer takes one that is not shared: the hex of a strike, the hex to cover shooters from, the step back of a shooter, the hex on the way to an enemy. It is a tie-break only: a greater worth goes first, and the breather may move before it breathes.

### The banner

The banner of [battle-banner](battle-banner.md). Everything here is `our value`.

- **Handing over.** Before the first action of its side, and before it ends the tactics phase, the computer gives the banner to its sturdiest stack that does not shoot: the greatest total health with the defense counted in. The defense of every candidate is counted as if it already carried the banner, with the bonus the banner would give it there. A tie goes to the present bearer, then to the lower id. An army of shooters only leaves it where it is. It costs no turn, so the next call chooses the action as usual.
- **The enemy bearer.** A blow or a shot at the enemy bearer is worth more by `AI_BANNER_VALUE` = **250** × the share of its remaining health that the blow takes, the whole value when it kills. The own bearer has no such extra worth in what a retaliation costs. A fallen banner is worth nothing. It tips a choice between near scores; it does not send the army through the enemy's lines.
- **Its bonus** needs no rule: attack and defense near the bearer are in the damage estimates, read where the stacks will stand when the blow falls. The computer makes no move only to stay in the radius.

### Casts of creatures

A creature that casts spells or raises the fallen spends its turn on it, so the cast competes with everything else it could do. Everything here is `our value`.

- **A spell** is worth what the same spell is worth from a hero (`spellValue` of *Formula*), only a bonus that lasts counts `AI_CREATURE_BUFF_VALUE_PERCENT` = **3** % of the stack a round, not 10; with the school level and the power of the ability; every spell of the creature at every target the rules allow is counted. There is no mana, so there is no threshold.
- **Why 3 %.** A hero's cast costs mana, a creature's the whole blow or shot of a stack. In duels of equal value (200 battles, seeds 1 / 2) `forestSpeaker` with `archdruid` and `groveKeeper` on its path wins against one without them 3 / 5 % at 10 %, because it blesses itself instead of shooting, 46.5 / 47.5 % at 3 % and 49.5 / 50 % at 0 %; `archdruid` against `thornDruid` 21.5 / 17.5, 49.5 / 48.5 and 49 / 48 %.
- **Raising the fallen** is worth the AI value of the health it gives back: health ÷ health of one creature × its AI value, the traits of its path counted in. It is capped by what is missing.
- **When it casts**: the best cast is worth more than 0 and more than the best shot, blow and breath. When they are equal it strikes. Of equal casts the first spell of the list and the lower target are taken.

### Tactics of auto-battle

What the player chooses for the stacks that the computer moves for him (T-54, wish of the owner of 2026-12-29). Everything here is `our value`. The pages of the reference game read for this brief describe the quick combat and the command to wait ([combat](https://heroes.thelazy.net/index.php/Combat)) and no choice of a manner of play, so there is nothing to take over.

- **Whose tactic.** A tactic is a preference of the player and no part of the game: it is an argument of `chooseAction` and `autoResolve`, and the commands of a battle fought at once carry it. Neither the state of the game nor a save knows it. Only the human's side has one: computer players, wandering stacks and the bench of balance pass none and play as before.
- **What a side remembers.** Whoever plays a side with a tactic (the battle screen for auto-battle, the loop of a battle fought at once) hands a small value, the *watch*, from one decision of the side to the next (`chooseTurn`, `battle/aiWatch.ts`): since which round the tactic is played, the first round that can still count as a quiet one, whether the guard has ended, and who has gone hunting. It exists because one decision sees one moment: without it the end of the guard had to be guessed from the hexes the stacks stand on, and stacks that had never charged were taken for charging ones. A new watch begins with a tactic chosen in the settings (the same one again included), when auto-battle is switched on, and after a load in mid-battle, for a save knows nothing of it: a guard that had ended then guards again until its end is seen anew.
- **`rush`** is the play of the sections above, unchanged.
- **`guard`**, the default. While the side has a shooter with shots, its other stacks are *guards*. They stand around the shooters, at most `AI_GUARD_RADIUS` hexes from one, where the enemy needs the most turns to get at a shooter.
  - *The count.* For every enemy stack that has to come near (it does not shoot, or has no shots left; when the enemy has only shooters, for them): the turns until it stands beside a shooter, by the walk of *Zones*: its steps, its size, relief, obstacles and walls, the stops in the zones of the stacks as the formation would stand, a flyer over all of it. The stacks of the formation are walls; the enemy's own stacks are not, they move. A way that is closed counts `AI_GUARD_CLOSED_TURNS`.
  - *Which formation is better.* The one whose nearest enemy needs more turns; of equal ones the one whose next enemy does, and so on; then the one that leaves fewer free hexes beside the shooters; then the one with the shorter ways to it, then the better ground.
  - *How it is found.* The guards take places one after another, the most valuable first, each the best beside those placed; then each looks for a better one while one is found. Often no single stack makes the enemy's way longer, but two together do. So a second search, from where they stand, also moves a stack where the turns from all hexes of the field together grow, and in the first `AI_GUARD_FORMING_ROUNDS` rounds a third one places them all by that. The best result counts. On the small fields of the tests it has the turns of the best of all placements (*Tests*, 15); of 600 drawn fields of 10 × 5 to 10 × 7 hexes with two to four guards 585 do (with the first search alone 451). Trying everything takes too long for a turn on a phone.
  - *In time.* A guard is given only a place it can reach before the first enemy could be at a shooter. A guard for which no place helps comes to the shooters all the same.
  - *No wandering.* Where the stacks stand already no worse than the best formation found, nobody moves. After `AI_GUARD_FORMING_ROUNDS` rounds of the tactic they change places only for more turns, not for fewer free hexes alone. In its place a guard waits, and having waited it defends.
  - *The way.* Every stack of the side that does not shoot belongs to the guard, wherever it stands: put far out before the battle, led out by hand, or gone forward under another tactic, it comes back, by the hexes with the least of the way left. It does not end a turn in the open (outside the ring of `AI_GUARD_RADIUS` hexes around the shooters and the columns its side began in) when a sheltered hex brings it nearer too.
  - *Strikes.* A guard strikes from its place, or from another place around the shooters from which the enemies need no fewer turns, when the strike has a score above 0. It leaves alone an enemy that would live to strike back and that the shots due before that enemy's turn should kill. On its way to its place it strikes only from a hex with no more of the way left than where its turn would end anyway. So a stack far out with an enemy beside it goes home, and strikes when it cannot get away.
- **Shooters under `guard`** shoot and do not walk to a blow. With an enemy beside it a shooter chooses between a strike and a step back as in *Zones*. A shot beyond `LONG_SHOT_DISTANCE` is halved, so a shooter waits when an enemy still to act this round comes near enough for a better shot and cannot strike the shooter by then.
- **When the guard ends.** In three cases and in no other. Then the side plays as in `rush`:
  1. no shooter of its own has shots left (a side without shooters plays as in `rush` from the start). This is read off the field: when a shooter comes back to the side, from under a spell or raised, it is guarded again;
  2. nobody comes nearer **and** the exchange of shots is being lost: what the enemy's shots, ballista and towers take in a round is worth more than what the own shots and ballista take. Equal shots are not lost, and there is no margin;
  3. both sides only wait: nobody comes nearer and the own shots take nothing (a spell forbids them), or `AI_GUARD_LAST_ROUND` rounds of the tactic have not decided the battle. The last `AI_GUARD_LAST_ROUND` rounds before the cap of `MAX_BATTLE_ROUNDS` have no guard either, whenever it was chosen, so that a battle is decided and not cut off.
- **The end is seen over more than one turn, and it is for good.** Ends 2 and 3 count when the guard was of no use at every decision of a whole round and is of none in the next one. One quiet turn does not tell: an enemy loses a turn to a spell, or is busy for a moment, and comes the next. A round in which the tactic was chosen midway does not count. More than one whole round would only let the enemy's shooters shoot on: what is looked at is not the enemy's past moves but its next play. Once over, the guard stays over, whatever becomes of the shots and of the enemy, until a tactic is chosen anew: so nobody is called to and fro.
- **Who comes nearer** is asked of every enemy stack. It comes when the computer's own play for it, its waiting over, brings it nearer to a shooter, in hexes or in turns, a blow at the end of the walk included; when that play is a blow at a stack around the shooters; or when it stands around the shooters itself, within `AI_GUARD_NEAR_TURNS` turns of one, even if a spell takes its turn. It does not come when it shoots, stands to cover its shooters (however fast it is), keeps behind its walls, has no steps or no way, or loses its turns to a spell farther off. One stack that comes is enough for the guard to stay.
- **`hunt`**: stacks that fly or make at least `AI_HUNT_STEPS` steps, and that can be at an enemy shooter with shots within `AI_HUNT_TURNS` turns, go for the enemy's shooters: the best strike at one of them, else the way to the nearest. With an enemy beside it and no shooter in reach, a hunter strikes whom it can, be the strike a poor one: round a shooter that steps back in a crowd, or held up by the zone of a guard that follows it, it would step to and fro and be struck all the while. They do so with or without own shooters, and also after the guard has ended. Who has begun the hunt goes on with it as long as there is a way to an enemy shooter: held up by zones it would turn home and set out again. The others do as in `guard`. Without enemy shooters it is `guard`, so a hunter whose prey has fallen comes to the own shooters. The defenders of a town do not hunt.
- **Special stacks and places.**
  - Attacking a town: the defenders do not come out, so the exchange of shots decides (point 2), the towers counted.
  - Defending a town: places and strikes only inside the walls and on the gate, as in *Siege play*; standing walls are walls in the count. A defender led out by hand goes back in.
  - The tactics phase: the shooters take their relief as before, then the guards are put, one after another, where the count grows.
  - Summoned stacks and copies guard like the others. A subjugated enemy stack plays as in `rush` and is neither shooter nor guard; a stack of ours that the enemy subjugated plays for the enemy without a tactic, and comes back when it is ours again. A shooter without shots is a guard.
  - War machines keep their rules (*Order of decisions*, 4), and nobody guards them.
  - The hero's spells, the banner, the casts and the breath of creatures keep their rules in every tactic; a guard casts and breathes from where it stands.

### Bench of the tactics

`npm run sim -- tactics --n 700 --seed S`, 100 battles of each meeting, the same battles for every tactic; the enemy always plays as `rush`. Seeds 1 / 2. Own losses are a share of the own army in AI value. No battle was cut off by the last round.

| Meeting | Tactic | Battles won, % | Own losses, % | Rounds | Won; lost before the watch |
|---|---|---|---|---|---|
| drawn armies in the field | `guard` | 48 / 50 | 83.0 / 82.9 | 10.1 / 9.8 | 52 / 54; 79.9 / 77.1 |
|  | `hunt` | 44 / 51 | 84.2 / 82.5 | 10.0 / 9.9 | 49 / 50; 81.1 / 78.4 |
|  | `rush` | 46 / 50 | 82.5 / 82.8 | 9.1 / 9.4 | the same |
| the same, attacking a town | `guard` | 16 / 26 | 94.3 / 91.3 | 12.4 / 12.3 | 14 / 21; 95.6 / 94.2 |
|  | `hunt` | 13 / 19 | 96.3 / 93.7 | 12.2 / 11.7 | 16 / 15; 95.1 / 95.8 |
|  | `rush` | 15 / 21 | 95.6 / 94.0 | 12.4 / 12.2 | the same |
| the same, defending a town | `guard` | 87 / 79 | 57.7 / 61.5 | 11.8 / 11.4 | 88 / 81; 58.7 / 61.2 |
|  | `hunt` | 87 / 79 | 57.7 / 61.5 | 11.8 / 11.4 | 88 / 81; 58.7 / 61.2 |
|  | `rush` | 85 / 79 | 66.0 / 66.9 | 12.4 / 12.2 | the same |
| half shooters against melee stacks | `guard` | 87 / 88 | 53.6 / 52.8 | 7.0 / 7.2 | 84 / 93; 51.9 / 46.1 |
|  | `hunt` | 87 / 88 | 53.6 / 52.8 | 7.0 / 7.2 | 84 / 93; 51.9 / 46.1 |
|  | `rush` | 67 / 72 | 70.9 / 68.0 | 8.2 / 7.9 | the same |
| half shooters against their like | `guard` | 38 / 33 | 89.3 / 90.2 | 10.2 / 9.7 | 46 / 40; 85.1 / 87.3 |
|  | `hunt` | 40 / 40 | 86.9 / 87.4 | 10.1 / 10.2 | 47 / 46; 85.6 / 87.7 |
|  | `rush` | 48 / 52 | 81.6 / 80.6 | 9.7 / 9.6 | the same |
| half shooters against a weaker pack without shots | `guard` | 100 / 100 | 7.8 / 7.9 | 4.4 / 4.2 | 100 / 100; 6.9 / 6.1 |
|  | `hunt` | 100 / 100 | 7.8 / 7.9 | 4.4 / 4.2 | 100 / 100; 6.9 / 6.1 |
|  | `rush` | 100 / 100 | 9.7 / 9.2 | 3.2 / 3.2 | the same |
| the same, a pack that shoots | `guard` | 100 / 100 | 16.4 / 16.2 | 6.6 / 6.5 | 100 / 100; 16.0 / 16.0 |
|  | `hunt` | 100 / 100 | 13.3 / 13.3 | 5.2 / 5.2 | 100 / 100; 13.1 / 12.9 |
|  | `rush` | 100 / 100 | 11.3 / 10.9 | 3.8 / 3.8 | the same |

The last column has the figures of the rule before, which had no watch: stacks far out were left to charge, and a guard ended when an enemy came near enough to strike one of its stacks.

What it says:

- **Where the enemy has to come, `guard` is better**: half shooters against melee stacks win 87 / 88 battles of 100 instead of 67 / 72 and lose 15 to 17 points less of the army; against a weaker pack without shots the losses fall by about a sixth. Defending a town it loses 5 to 8 points less and wins as often.
- **Where the enemy shoots as well as they do, `guard` and `hunt` win fewer battles than `rush`**: half shooters against their like win 38 / 33 with `guard` and 40 / 40 with `hunt` instead of 48 / 52, and lose 5 to 10 points more of the army. The guards hold their places as long as an enemy walks in or the own shots are worth no less, and the enemy's shots go on meanwhile; and an end that is for good has to be seen over a whole round, not in one turn.
- **Against a weak pack that shoots** every battle is won, but the losses are 16 % with `guard` and 13 % with `hunt` instead of 11 %.
- **Attacking a town** `hunt` wins a little less often than `rush` (13 / 19 against 15 / 21), `guard` a little more often (16 / 26).
- **Drawn armies in the field**: `guard` and `rush` are level (48 / 50 against 46 / 50); the guard loses up to half a point more. `hunt` wins 44 on seed 1 and loses 1.7 points more than `rush`.
- Against the rule before the watch `guard` wins 15 battles of 200 fewer with half shooters against their like; in all meetings together 952 of 1400 instead of 973, `rush` 935. Its share of the army lost is 52.5 % instead of 50.7 %, that of `rush` 54.1 %.
- With 100 battles a meeting, a difference of a few battles is noise; the armies half of shooters lie apart in the same direction on both seeds.
- A decision of the side with `guard` takes 3.2 ms on average and 31 ms at most on a desktop (before the second and the third search 2.6 and 16 on the same positions), one without a tactic 0.3 and 3 ms. In Chromium with the processor slowed four times, twelve to fourteen stacks on the field: 14 and 82 ms.

### Siege play

- **Attacker**: the catapult by `siege.md`'s automatic aim; shooters shoot (the wall penalty is in their damage estimate); flyers act as on an open field; a walker with no path to any defender moves to the reachable hex nearest the gate hex or a destroyed segment's hex, whichever is closer, and defends there when it cannot get closer.
- **Defender**: shooters shoot; a melee unit attacks only from an attack hex inside the walls or on the gate hex, otherwise it defends — it does not walk out, except when neither side can do anything but wait: the gate and every segment stand, the attacker has no flyer, no shooter with shots and no catapult, and the defenders have no shooter with shots either. Then the defenders go out through their gate; the tower shoots by `siege.md`'s target rule (the defending hero's artillery does not change the computer's choice).
- **Failed siege**: the attacking computer side leaves (step 2) when the town has a fort, the gate stands, no segment is down, it has no flyer, no shooter with shots and no catapult, and every defender stands inside ([combat: AI retreat](https://heroes.thelazy.net/index.php/Combat)).

## What we change and why

- **Surrender is allowed to the computer** («бегство и капитуляцию при безнадёжном раскладе»). The reference computer never surrenders ([combat: AI retreat](https://heroes.thelazy.net/index.php/Combat)); the user's acceptance asks for both. It surrenders when it can pay at most `AI_SURRENDER_MAX_GOLD_PERCENT` % of its gold, else retreats.
- **Hopeless means a strength ratio** below `AI_RETREAT_STRENGTH_PERCENT` = **25** % (`our value`). Reason: the reference's estimate is not documented; a side under a quarter of its enemy's strength cannot expect to win by trading blows, and the threshold leaves balanced fights (ratio near 1) alone. The ratio uses the one estimate `armyStrength` (there is no second estimate).
- **Surrender gold share** `AI_SURRENDER_MAX_GOLD_PERCENT` = **50** % (`our value`). Reason: paying more than half the treasury to keep an army that is losing starves the kingdom; below it the army is worth more than the gold.
- **Difficulty rules** (never on the easiest, half the time on normal) wait for stage 8, where difficulty exists; until then the AI considers leaving at every level.
- **The human side never leaves under the AI** (*Edge cases*, `our value`).
- **Spell value by expected gain** (`our value`): damage spells by the AI value they kill; a timed bonus by `AI_BUFF_VALUE_PERCENT` = **10** % of each affected stack's AI value per round, for at most `AI_SPELL_HORIZON_ROUNDS` = **3** rounds; a control effect by `AI_CONTROL_VALUE_PERCENT` = **50** % of the target stack's AI value; a summon by `AI_SUMMON_VALUE_PERCENT` = **100** % of the summoned stack's AI value; a heal or raise by the AI value of the creatures and hit points restored. Reason: the reference AI's spell choice is not documented; these weights make a spell that kills now worth more than a bonus whose gain is spread over rounds the battle may not last, which is what the user's acceptance tests.
- **Casting threshold** `AI_CAST_MIN_VALUE` = **100** and `AI_CAST_VALUE_PER_MANA` = **10** (`our value`). Reason: a cast must be worth at least a low-tier creature, and mana spent today is missing tomorrow; 10 value per point keeps cheap spells usable and expensive ones for big gains.
- **Wound weight** `AI_WOUND_VALUE_PERCENT` = **25** (`our value`, the factor 0.25 already in `battle/ai.ts`). Reason: damage that kills nothing is undone by healing and counts less than a kill.
- **The tactics phase places shooters on relief and the sturdiest stacks before them** (`our value`, *Relief*, *Zones*). Reason: no rule in the sources; relief and a zone in front of the shooters are what a move in the strip is worth. An army without shooters ends the phase at once.
- **Waiting**: a creature waits only when its side has a shooter with shots, it has no attack this turn, has not waited, and some enemy unit has still to act this round (`our value`). Reason: the VCMI idea of a "waited exchange" — letting the enemy come closer, then striking first next round.
- **Creatures cast** by the measure of a hero's spell, a lasting bonus at less (`our value`, *Casts of creatures*). Reason: a caster that never casts is worth less than its characteristics say, and the stages II and III have several.
- **Siege walker rule and defender stay-inside rule** (`our value`). Reason: the reference pages do not describe the computer's movement in a siege beyond the retreat rule; walking out through the gate gives away the walls and the tower.
- **Ties go to a fixed order** — the better hex by relief, then one off a shared line of an enemy breather, then lower target id, then lower hex index (`our value`, *Edge cases*). Reason: the same state must always give the same action, which keeps the core deterministic.
- **A human side under the AI never leaves** (`our value`, *Edge cases*). Reason: leaving gives up the army, and only the player decides that.
- **Spells with no value rule score 0** and are not cast (`our value`, *Edge cases*): dispel, remove obstacle, teleport, sacrifice, force field, quicksand, land mine, fire wall, earthquake. Reason: their gain depends on positions this scoring does not model; casting them at random would waste mana.
- **Auras get no move of their own** (`our value`). Reason: their effect is already in the bonus totals the estimates read, and placing units for an aura is a planner's work.
- **The tent with nothing to heal defends** (`our value`, after `war-machines.md`). Reason: a turn must end with an action.

No part of this brief was stopped. The study line names VCMI `AI.md` (read at the address in *Sources*) and "skill and spell pages as needed" (the pages listed there).

## Formula

```
value(unit, killed, damageLeft) = killed × aiValue(unit) + (damageLeft / hpPerCreature(unit)) × aiValue(unit) × AI_WOUND_VALUE_PERCENT / 100

meleeScore(a, t, from):
    d = mean(damageRange(state, b, a at from, t, false, { charge: hexDistance(a, from) })); k = killsFor(state, b, t, d)
    s = value(t, k, d − k × hp(t) left over)
    if t survives and retaliates(t) and !hasAbility(a, "noRetaliation"):
        dr = mean(damageRange(state, b, t', a at from, false, { retaliation: true })) for t' = t after the blow; s −= value(a, killsFor(a, dr), …)
    if doubleStrike: s += second blow on t' (after the retaliation)
    + breath / attackAllAdjacent extra targets (enemy +, own −)
shootScore(a, t) = value(t, …) of mean(damageRange(…, true)) (+ doubleShot second shot, + areaShot area: enemy +, own −)
creature candidates: shoot (canShoot), melee (attackHexes), wait (rule above), move (nearest-enemy distance, siege rules), defend
pick max score; ties → better hex by relief, then lower target id, then lower hex index; move scored below every attack with score > 0

spellValue(spell, target):
    damage:   Σ enemy u in area (1 − resistChance) × value(u, kills of spellEffectValue) − Σ own u … (full)
    bonus:    ± Σ affected (count × aiValue) × AI_BUFF_VALUE_PERCENT / 100 × min(rounds, AI_SPELL_HORIZON_ROUNDS)
    control:  (1 − resistChance) × count × aiValue(target) × AI_CONTROL_VALUE_PERCENT / 100
    summon:   count summoned × aiValue × AI_SUMMON_VALUE_PERCENT / 100
    heal:     restored hp / hpPerCreature × aiValue, whole creatures raised × aiValue
    other:    0
cast best if value ≥ max(AI_CAST_MIN_VALUE, manaCost(hero, spell) × AI_CAST_VALUE_PER_MANA)

shouldLeave(side):                                    // computer player, hero, not a town defender, owns a tavern town
    r = armyStrength(state, ownUnits, ownHero) / max(1, armyStrength(state, enemyUnits, enemyHero))
    if r × 100 < AI_RETREAT_STRENGTH_PERCENT or failedSiege(side):
        c = exitCheck(state, b, side, "surrender")
        if c.ok and c.cost × 100 ≤ gold × AI_SURRENDER_MAX_GOLD_PERCENT: surrender
        else if exitCheck(state, b, side, "retreat").ok: retreat

tentTarget = argmax over own creature stacks u of min((1 + H) / 2, missing hp of u's top creature) / hpPerCreature(u) × aiValue(u)
             (0 for all → defend)
```

## config.ts keys

All `our value`, listed with their reasons under *What we change and why*; `config.ts` holds them under these names.

- `AI_RETREAT_STRENGTH_PERCENT = 25`
- `AI_SURRENDER_MAX_GOLD_PERCENT = 50`
- `AI_CAST_MIN_VALUE = 100`
- `AI_CAST_VALUE_PER_MANA = 10`
- `AI_SPELL_HORIZON_ROUNDS = 3`
- `AI_BUFF_VALUE_PERCENT = 10`
- `AI_CREATURE_BUFF_VALUE_PERCENT = 3` (*Casts of creatures*)
- `AI_CONTROL_VALUE_PERCENT = 50`
- `AI_SUMMON_VALUE_PERCENT = 100`
- `AI_WOUND_VALUE_PERCENT = 25`
- `AI_COVER_VALUE_PERCENT = 30` (*Zones*; 15 and 45 give the same battles)
- `AI_GUARD_RADIUS = 3`, `AI_GUARD_CLOSED_TURNS = 9`, `AI_GUARD_FORMING_ROUNDS = 2`, `AI_GUARD_NEAR_TURNS = 1`, `AI_GUARD_LAST_ROUND = 30`, `AI_HUNT_STEPS = 5`, `AI_HUNT_TURNS = 2` (*Tactics of auto-battle*)
- `AI_BANNER_VALUE = 250` (its reason and its trials are in [battle-banner](battle-banner.md))

## Content tables

None. The AI reads `CREATURES[*].aiValue`, `ABILITIES` (`creature-abilities.md`), `SPELLS` (the spell briefs), `WAR_MACHINES` (`war-machines.md`) and `SIEGE_LAYOUTS` (`siege.md`).

## Tests

In `src/game/battle/ai.test.ts` (the user's acceptance: the AI's decisions in typical positions, and quick battle uses the same AI). Each case is a hand-made battle with test-defined creatures; numbers are `example`; expected decisions are literals with `// brief: docs/mechanics/battle-ai.md#tests`.

1. **Damage spell over a weaker buff.** The AI hero (spell book, mana for both) knows a damage spell dealing **100** (resistance 0) and a buff lasting **3** rounds. Enemy stack W: **10** creatures of health **10**, AI value **50** (whole stack killed: value **500**); enemy stack V: **4** creatures of health **25**, AI value **300** (all killed: **1200**). The buff on the own stack of total AI value **2000** is worth 2000 × 10 % × 3 = **600**. Decision: `cast` of the damage spell at V's hex.
2. **No-retaliation attacker picks the strongest target.** Own stack: **10** creatures, damage 10–10, health **30**, AI value **200**, attack = the targets' defense, both targets reachable. Target W: **10** creatures of health **10**, AI value **50** (a blow of 100 kills all: **500**). Target S: **5** creatures of health **50**, AI value **400**, damage 30–30 (the blow kills **2**: **800**; the **3** survivors retaliate for 90, killing **3** own creatures: −**600**; score **200**). Decision without the ability: attack W. With `noRetaliation`: attack S.
3. **Blocked shooter.** An own shooter with shots left has an enemy stack adjacent: the decision is a melee `attack` on that adjacent stack, not `shoot`; a step back only when it is worth more (12).
4. **Hopeless and balanced.** A computer hero side of strength **100** against **1000** (r = 10 % < 25 %): with gold **10 000** and a surrender price of **300**, it surrenders; with gold **400** (300 > 50 % of 400), it retreats; its player without a tavern town fights on. Strength **900** against **1000**: it fights (an attack or a move). A neutral stack in the hopeless position fights. A human side under auto-battle in the hopeless position fights.
5. **Catapult in a siege.** Attacking computer hero with ballistics: gate standing → `catapultShot` at `"gate"`; gate down, all segments whole → a segment; gate down and `upper` down → `"keep"`. Without ballistics, segments 2, 1, 2, 2 → `upperMiddle`.
6. **Failed siege.** Attacker with only walkers and its catapult destroyed, gate standing, no segment down, every defender inside → it retreats.
7. **Siege defender stays inside.** A defending melee stack with no attacker reachable from inside → `defend`, never a `move` through the gate.
8. **Tent.** Two own stacks hurt: top creature of health 40 missing **30**, AI value **100**; top creature of health 10 missing **5**, AI value **20**; uncontrolled tent (H = **25**): values min(13, 30)/40 × 100 = **32.5** and min(13, 5)/10 × 20 = **10** → heals the first.
9. **Tactics.** The AI side holding the tactics strip without relief in it → `endTactics`; with relief → its shooters take a hill before a forest, then `endTactics`. The other decisions of *Relief* have a case each: equal hexes of a strike, a hill under a shooter, a way around a swamp, a swamp that saves a turn.
10. **The banner** (`src/game/battle/bannerAi.test.ts`): handed to the sturdiest stack that does not shoot, once; the enemy bearer chosen before an equal stack; no value in a fallen banner.
11. **Quick battle**: `autoResolve` from the same start and seed gives the same winner as playing `chooseAction` for both sides step by step.
12. **Zones** (`src/game/battle/ai.zones.test.ts`): the walk around a zone and out of one; a stack that covers its shooter, stays in its place, and does not where nothing can be closed; the shooter that steps back and the one that strikes; a side without shots goes forward, the defenders of a siege nobody can win go out; the ballista and a subjugated stack; the placement before the shooters.
13. **Breath along a line** (`src/game/battle/ai.breath.test.ts`): the worth with enemies, own stacks, the immune and the bearer; a breath on two enemies in a line, a blow when it is worth more, none for nothing and none without a breath left; a place off the shared line for a strike, a cover, a step back and a walk.
14. **Casts of creatures** (`src/game/battle/creatureCasts.test.ts`): the fallen raised when they are worth more than a strike, nobody raised when nobody fell; a strong friend blessed once and not twice; a shot when it is worth more; no cast without a cast left.
15. **Tactics of auto-battle** (`src/game/battle/aiFormation.test.ts`, `src/game/battle/aiTactics.test.ts`, `src/game/battle/aiWatch.test.ts`, `src/game/battle/aiTactics.battles.test.ts`): on small fields the formation has the turns of the best of all placements around the shooters, counted by the rules of movement, for a walker, a flyer, two of them, obstacles, a guard of two hexes, four guards and two archers; enemies that die on their way cost nothing under `guard` and creatures under `rush`; nobody charges while an enemy walks in, a blow at a guard included, whichever side shoots better, for slow, fast, winged and two-hex enemies from every column; each of the three ends, and the cases beside them that are none; the end is not seen in one turn, and it holds until a tactic is chosen anew; one of two archers falls or runs out of shots; stacks led out by hand, or gone forward under `rush`, come back; an enemy of shooters only; the hunt with own shooters, without them, held up, and after its prey; whole drawn battles with every pair of tactics end, and no stack goes to and fro, also in sieges, after stacks were led about by hand and with tactics chosen anew; a siege from both sides, the tactics phase, summoned and subjugated stacks, machines. A battle fought at once plays as the battle screen does. The battle screen (`src/app/battle/session.test.ts`): a change of the tactic either way, the same one chosen again, a change of another setting, auto-battle switched off and on. The commands (`src/game/tactics.commands.test.ts`): a tactic that does not exist is refused, `rush` is the battle without a tactic, a computer player's side is not moved by one.

## Sources

Study line of T-54: VCMI `AI.md` (ideas), skill and spell pages as needed.

- https://raw.githubusercontent.com/vcmi/vcmi/develop/docs/developers/AI.md — the VCMI battle AI's structure: attack possibilities, exchanges, waited actions, spell and move layer (ideas only).
- https://heroes.thelazy.net/index.php/Combat — the computer's retreat, its refusal to surrender, its limits and the failed-siege rule.
- https://heroes.thelazy.net/index.php/AI/Fight_Value (also via https://heroes.thelazy.net/index.php/Army_strength) — AI value, fight value, the reference's stack value for targets.
- https://heroes.thelazy.net/index.php/War_Machine — machines treated as ranged units.
- https://heroes.thelazy.net/index.php/Arrow_tower — the tower's target classes under the computer.
- https://heroes.thelazy.net/index.php/Fortifications — the automatic catapult aim with and without ballistics.
- https://heroes.thelazy.net/index.php/Damage — the blocked shooter's melee penalty.
- Tried without a page: `AI` and `Quick_combat` (HTTP 404).

Project files read: `src/game/battle/ai.ts` (the current scoring), `docs/mechanics/neutral-creatures.md` (`armyStrength`), `docs/mechanics/creature-abilities.md` (ability ids), `docs/mechanics/battle-heroes.md`, `docs/mechanics/retreat-surrender.md`, `docs/mechanics/war-machines.md`, `docs/mechanics/siege.md`, `docs/mechanics/battle-relief.md`.

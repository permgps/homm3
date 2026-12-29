# Creature abilities: one library of parameterised mechanics

> Roadmap stage 2 · T-20 · Rules studied: the reference edition (SoD); later-edition (HotA) differences are recorded, not adopted · Research date: 2026-12-07

This brief lists every distinct creature ability of the reference edition as one mechanic with parameters. Each mechanic gets an `AbilityId`, a parameter schema, an effect kind and the stage whose structures its rule needs. `ABILITIES` (`src/game/content/abilities.ts`) holds the coverage table, and `src/game/content/abilities.test.ts` checks it. Every id has its `describe` block in `src/game/battle/abilities.test.ts` or `src/game/bonus/abilities.test.ts`. The ids that depend on spells were built in stage 4, the ids that need an enemy hero, war machines or walls in stage 5. A creature of ours is built from data: a list of `AbilityId(param=value, …)` entries, with no code written for one creature. Every number from the reference game sits next to, or in a table row with, a link to its wiki page. A derived number names its inputs. A number of our own is marked `our value`, and a test input `example`. A part the research budget did not cover is marked `Stopped` and listed under *What we change and why*.

## How the reference game does it

- **Abilities are listed per creature.** The town and neutral list pages give each creature's abilities in one column: shots, flying, retaliation rules, immunities, auras and the named special attacks ([town 1 list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table), [neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)). The wiki's ability index splits them into active abilities, which act when the creature attacks, shoots, retaliates or casts, and passive ones, which hold all the time ([special ability](https://heroes.thelazy.net/index.php/Special_ability)).
- **Most abilities are one rule with a different number per creature.** Spell immunity covers levels 1–3 on some dragons, levels 1–4 or all levels on others, a whole school on fire creatures, and a short list of spells on elementals ([town 2 list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table), [town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table)). Magic resistance is 20 % or 40 % ([town 2 list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table)). Spell damage reduction ranges from 50 % to 95 % ([town 3 list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table), [neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)). Hatred is one +50 % damage rule aimed at different targets ([hate](https://heroes.thelazy.net/index.php/Hate)).
- **Spell-like effects behave as spells.** On-hit effects such as blinding, cursing, weakening or poisoning are casts of a spell, or of a creature-only spell, with a chance, a school level and a power ([spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)). That is why spell immunities and anti-magic block them, as the wiki's table of abilities against immunities shows ([spell immunity](https://heroes.thelazy.net/index.php/Spell_immunity)). Creatures that cast as their action do so a fixed number of times per battle, at a fixed school level and power ([spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)).
- **Upgrades keep the base creature's abilities as a rule and often add one.** Examples: a second shot, no retaliation, a spell, a resurrection ([town 1 list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table), [town 6 list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table)). An upgrade can also change a number, such as 2 retaliations becoming unlimited ([retaliation](https://heroes.thelazy.net/index.php/Retaliation)) or 40 % of the target's defense ignored becoming 80 % ([town 7 list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table)). The per-creature table below records each creature's own list. Nothing is inherited implicitly.
- **Creature kinds are bundles of abilities.** Undead creatures are unaffected by morale, immune to mind spells and to several other spells, and lower the morale of living allies ([undead](https://heroes.thelazy.net/index.php/Undead), [morale](https://heroes.thelazy.net/index.php/Morale)). Golems, elementals and undead are always at morale 0 ([morale](https://heroes.thelazy.net/index.php/Morale)). Golems and elementals are also immune to mind spells, like undead ([mind spell](https://heroes.thelazy.net/index.php/Mind_spell), [spell immunity](https://heroes.thelazy.net/index.php/Spell_immunity)). Golems, gargoyles, elementals, undead and war machines cannot be poisoned, drained of life or killed by the death stare ([poisonous](https://heroes.thelazy.net/index.php/Poisonous), [life drain](https://heroes.thelazy.net/index.php/Vampire_and_Vampire_Lord), [death stare](https://heroes.thelazy.net/index.php/Gorgon_and_Mighty_Gorgon)).
- **Stacking.** Most auras are written per army ("the army they fight for", "the enemy army"; [morale](https://heroes.thelazy.net/index.php/Morale)). Where the wiki speaks about stacking, it says that a second carrier adds nothing: several unicorn stacks give one resistance aura ([unicorn](https://heroes.thelazy.net/index.php/Unicorn_and_War_Unicorn)), and several familiar stacks channel mana once ([familiar](https://heroes.thelazy.net/index.php/Imp_and_Familiar)). The one documented exception is mana drain, which counts each stack ([wraith](https://heroes.thelazy.net/index.php/Wight_and_Wraith)).
- **Several abilities change the damage formula.** Hatred and death blow scale the base damage only. A death blow leaves the skill, luck and attack–defense terms as they were ([death blow](https://heroes.thelazy.net/index.php/Black_Knight_and_Dread_Knight), [hate](https://heroes.thelazy.net/index.php/Hate)). Ignoring part of the target's defense changes the defense that enters the attack–defense difference, for that one attack only ([defense ignore](https://heroes.thelazy.net/index.php/Behemoth_and_Ancient_Behemoth)).

## Edge cases

- **Same-id mismatches with earlier code.** `STRONG_ABILITIES` in `src/game/content/abilities.ts` first spelled two ids differently from this library. `breathAttack` was the coverage row `breath`. `doubleAttack` was the rows `doubleShot` and `doubleStrike`: the reference example it cites in `creature-balance.md` shoots twice, so it corresponds to `doubleShot`, and the floor list splits the reference's single "double attack" into two ids. The other seven ids (`noRetaliation`, `attackAllAdjacent`, `regeneration`, `spellcaster`, `binding`, `strikeAndReturn`, `deathBlow`) are coverage rows spelled identically. The three ability keys of `src/game/testing/balanceMethod.ts` (`flying`, `shooter`, `noRetaliation`) are rows spelled identically. The two mismatched entries were renamed to the ids of this library.
- **Breath against a two-hex target.** A target that occupies both the hit hex and the hex behind it takes the damage once, not twice ([breath attack](https://heroes.thelazy.net/index.php/Breath_attack)). For a two-hex attacker striking straight up or down, the hex behind is chosen by the side the attacker came from. If it came straight down the column, the side its army faces decides ([breath attack](https://heroes.thelazy.net/index.php/Breath_attack)). Allies on the second hex are hit too.
- **Area shots hit everyone.** The fireball and the death cloud damage every unit on the hexes around the target, allies included ([fireball attack](https://heroes.thelazy.net/index.php/Gog_and_Magog), [breath attack](https://heroes.thelazy.net/index.php/Breath_attack)). The death cloud does nothing to undead, elementals, golems, gargoyles and war machines ([spell immunity](https://heroes.thelazy.net/index.php/Spell_immunity)), so `livingOnly = true` skips every `undead`, `nonLiving` and war-machine unit. A two-hex unit standing on two of the hit hexes takes the damage once (`our value`; the pages say nothing on this).
- **Strike and return with binding.** A returning unit that a binder hit while retaliating is bound once it is back on its start hex. In the reference edition the bond then never lapses, even if the binder moves or dies, because of a known bug. The later edition fixes this ([strike and return](https://heroes.thelazy.net/index.php/Harpy_and_Harpy_Hag)). We do not copy the bug: a bond always ends when its binder moves or dies.
- **No retaliation keeps the defender's retaliation.** A unit hit by an attacker with `noRetaliation` does not spend a retaliation of that round ([retaliation](https://heroes.thelazy.net/index.php/Retaliation)).
- **Disabled targets.** A blinded unit cannot act, and its first retaliation deals 50 % damage. A paralysed unit cannot act, and the next attack on it is retaliated at 25 % strength. A petrified unit cannot act, and the next attack on it deals 50 % damage ([retaliation](https://heroes.thelazy.net/index.php/Retaliation)). These are effects of the spells that `spellOnHit` casts, so they belong to stage 4 (the spell library). Fear works like bad morale: the frightened unit loses its turn ([fear](https://heroes.thelazy.net/index.php/Azure_Dragon)).
- **Two-hex units.** Breath, area shots and `attackAllAdjacent` count a two-hex unit once. Jousting counts the hexes between the start and end positions ([jousting](https://heroes.thelazy.net/index.php/Cavalier_and_Champion)). The largest possible distance is 18 hexes, which gives +90 % damage ([jousting](https://heroes.thelazy.net/index.php/Cavalier_and_Champion)).
- **War machines.** Life drain, poison, death stare, fear, the death cloud, disease and aging do not affect war machines ([vampire lord](https://heroes.thelazy.net/index.php/Vampire_and_Vampire_Lord), [poisonous](https://heroes.thelazy.net/index.php/Poisonous), [death stare](https://heroes.thelazy.net/index.php/Gorgon_and_Mighty_Gorgon), [fear](https://heroes.thelazy.net/index.php/Azure_Dragon), [spell immunity](https://heroes.thelazy.net/index.php/Spell_immunity)). This is a stage-5 edge case: machines join the battle there.
- **Walls.** `wallBreaker` and `noObstaclePenalty` matter only in a siege (stage 5). The cyclops upgrade throws 2 boulders at the walls ([double attack](https://heroes.thelazy.net/index.php/Double_attack)).
- **Hatred and allies.** Hatred also applies when the hated unit is an ally standing behind the target of a breath ([hate](https://heroes.thelazy.net/index.php/Hate), [breath attack](https://heroes.thelazy.net/index.php/Breath_attack)). Hatred has no effect on morale, and casters may still cast beneficial spells on a hated ally ([hate](https://heroes.thelazy.net/index.php/Hate)).
- **Death blow doubles base damage only.** Skill, luck and attack–defense bonuses stay single ([death blow](https://heroes.thelazy.net/index.php/Black_Knight_and_Dread_Knight)).
- **Defense ignore applies to the total defense, during the attack only.** The reduction covers defense added by spells too, and defense goes back to normal right after the attack ([defense ignore](https://heroes.thelazy.net/index.php/Behemoth_and_Ancient_Behemoth)).
- **Life drain limits.** Life drain cannot take more than the target stack's total health. It raises dead members of the draining stack, then heals the top one. It does nothing against non-living targets ([life drain](https://heroes.thelazy.net/index.php/Vampire_and_Vampire_Lord)). It happens after the hit and before the retaliation, and a fire-shield reflection comes after it ([life drain](https://heroes.thelazy.net/index.php/Vampire_and_Vampire_Lord)). Whether it can raise the stack above its starting count is not covered: we cap it at the count the stack had when the battle started (`our value`).
- **Regeneration heals the top creature only.** It restores up to 50 health to the top creature each round ([regeneration](https://heroes.thelazy.net/index.php/Regeneration)). It never raises dead creatures.
- **Poison.** A poisoned stack's maximum health drops by 10 % of its listed maximum on each of 3 rounds, never below 50 % of the listed value in total. The poison does not kill by itself ([poisonous](https://heroes.thelazy.net/index.php/Poisonous)). It is rolled after the attack or retaliation and before the counter-blow. It combines multiplicatively with aging ([poisonous](https://heroes.thelazy.net/index.php/Poisonous)).
- **Undead and healing.** Undead are immune to resurrection, sacrifice, bless, curse and death ripple. Only animate dead raises them, and destroy undead hits only them ([undead](https://heroes.thelazy.net/index.php/Undead)). In the reference edition they are *not* immune to forgetfulness ([undead](https://heroes.thelazy.net/index.php/Undead)). These spell rules are stage-4 edge cases of `undead`. Living units of an army that contains undead get −1 morale ([morale](https://heroes.thelazy.net/index.php/Morale)).
- **Curse chance: the two pages disagree.** The knights' page gives 20 % ([knights](https://heroes.thelazy.net/index.php/Black_Knight_and_Dread_Knight)), while the spellcaster overview gives 25 % for the same creatures ([spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)). We take the creature page's 20 %. The 25 % for the undead neutral comes from the overview, the only page read that gives it.
- **Blind school level: the two pages disagree.** The unicorn page says basic, for 3 rounds ([unicorn](https://heroes.thelazy.net/index.php/Unicorn_and_War_Unicorn)), while the overview says advanced, at power 3 ([spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)). We take the creature page: `schoolLevel = 1`, `power = 3`.
- **Spell immunity of the elementals and the artifact bolt.** One elemental pair is also immune to the lightning bolt of a reference combination artifact, and the opposite pair is vulnerable to it ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table)). That spell exists only through a proper-named artifact. It is left out of the `spells` lists here. A stage-6 artifact of ours that casts such a bolt adds its spell id to those two entries.
- **Teleport is flying.** The wiki links the top Inferno-type creature's teleport to its flying page ([town 4 list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table)), and `creature-balance.md` already counts it as flying. It is carried as `flying`.
- **Fear and fearlessness.** Fear does not affect undead, golems, elementals, war machines or the creature that carries fear itself ([fear](https://heroes.thelazy.net/index.php/Azure_Dragon)). Gargoyles are not on that list, so `nonLiving` alone does not protect from fear. Only `fearless`, `undead` and carrying `fear` do.
- **Mana effects need a hero.** Magic damper, magic channeler, magic channel and mana drain read or change a hero's spell points ([pegasus](https://heroes.thelazy.net/index.php/Pegasus_and_Silver_Pegasus), [mage](https://heroes.thelazy.net/index.php/Mage_and_Arch_Mage), [familiar](https://heroes.thelazy.net/index.php/Imp_and_Familiar), [wraith](https://heroes.thelazy.net/index.php/Wight_and_Wraith)). Against a neutral stack there is no enemy hero, so drain and channel do nothing. The cost change still applies to the own hero's spells.

## Reference edition vs later edition

The reference edition is the rule set. The later edition changes the following and is not adopted:

- `luckAura`: the upgraded top Inferno-type creature lowers enemy luck by 1 here and by 2 in the later edition ([town 4 list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table)).
- `spellImmunity`: the base top creature of town 9 is fire-immune here; in the later edition it has 50 % fire resistance instead ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table)).
- `nonLiving`: the gargoyles are non-living here and "bloodless" in the later edition ([town 3 list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table), [special ability](https://heroes.thelazy.net/index.php/Special_ability)).
- `mindImmunity` / `undead`: forgetfulness affects undead here; the later edition makes them immune ([undead](https://heroes.thelazy.net/index.php/Undead)).
- `strikeAndReturn`: the later edition lets the unit choose not to return and fixes the binding bug ([strike and return](https://heroes.thelazy.net/index.php/Harpy_and_Harpy_Hag)).
- `areaShot`: in the later edition the fireball can target any hex, and fire-immune units take only the central hex's damage ([fireball attack](https://heroes.thelazy.net/index.php/Gog_and_Magog), [rebirth page, later edition note](https://heroes.thelazy.net/index.php/Firebird_and_Phoenix)).
- `retaliations`: the later edition adds a neutral with unlimited retaliations ([retaliation](https://heroes.thelazy.net/index.php/Retaliation)).
- `spellcaster`: the later edition adds five casting creatures ([spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)).
- Abilities that exist only in the later edition, with no row here: accurate shot, burrowing, casting after a shot, detonation, devouring corpses, ferocity, heat stroke, hypnotizing attack, meditation, repair, bloodless, doubled luck chance, ignoring the attack skill, mechanical, pre-emptive shot, a ranged attack that ignores defense, revenge ([special ability](https://heroes.thelazy.net/index.php/Special_ability), [retaliation](https://heroes.thelazy.net/index.php/Retaliation), [double attack](https://heroes.thelazy.net/index.php/Double_attack)).
- Later-edition creatures left out, 49 in all ([list of creatures](https://heroes.thelazy.net/index.php/List_of_creatures)). Three towns, 45 creatures: [Nymph](https://heroes.thelazy.net/index.php/Nymph), [Oceanid](https://heroes.thelazy.net/index.php/Oceanid), [Crew Mate](https://heroes.thelazy.net/index.php/Crew_Mate), [Seaman](https://heroes.thelazy.net/index.php/Seaman), [Pirate](https://heroes.thelazy.net/index.php/Pirate), [Corsair](https://heroes.thelazy.net/index.php/Corsair), [Sea Dog](https://heroes.thelazy.net/index.php/Sea_Dog), [Stormbird](https://heroes.thelazy.net/index.php/Stormbird), [Ayssid](https://heroes.thelazy.net/index.php/Ayssid), [Sea Witch](https://heroes.thelazy.net/index.php/Sea_Witch), [Sorceress](https://heroes.thelazy.net/index.php/Sorceress), [Nix](https://heroes.thelazy.net/index.php/Nix), [Nix Warrior](https://heroes.thelazy.net/index.php/Nix_Warrior), [Sea Serpent](https://heroes.thelazy.net/index.php/Sea_Serpent), [Haspid](https://heroes.thelazy.net/index.php/Haspid); [Halfling (Factory)](https://heroes.thelazy.net/index.php/Halfling_(Factory)), [Halfling Grenadier](https://heroes.thelazy.net/index.php/Halfling_Grenadier), [Mechanic](https://heroes.thelazy.net/index.php/Mechanic), [Engineer](https://heroes.thelazy.net/index.php/Engineer), [Armadillo](https://heroes.thelazy.net/index.php/Armadillo), [Bellwether Armadillo](https://heroes.thelazy.net/index.php/Bellwether_Armadillo), [Automaton](https://heroes.thelazy.net/index.php/Automaton), [Sentinel Automaton](https://heroes.thelazy.net/index.php/Sentinel_Automaton), [Sandworm](https://heroes.thelazy.net/index.php/Sandworm), [Olgoi-Khorkhoi](https://heroes.thelazy.net/index.php/Olgoi-Khorkhoi), [Gunslinger](https://heroes.thelazy.net/index.php/Gunslinger), [Bounty Hunter](https://heroes.thelazy.net/index.php/Bounty_Hunter), [Couatl](https://heroes.thelazy.net/index.php/Couatl), [Crimson Couatl](https://heroes.thelazy.net/index.php/Crimson_Couatl), [Dreadnought](https://heroes.thelazy.net/index.php/Dreadnought), [Juggernaut](https://heroes.thelazy.net/index.php/Juggernaut); [Kobold](https://heroes.thelazy.net/index.php/Kobold), [Kobold Foreman](https://heroes.thelazy.net/index.php/Kobold_Foreman), [Mountain Ram](https://heroes.thelazy.net/index.php/Mountain_Ram), [Argali](https://heroes.thelazy.net/index.php/Argali), [Snow Elf (HotA)](https://heroes.thelazy.net/index.php/Snow_Elf_(HotA)), [Steel Elf](https://heroes.thelazy.net/index.php/Steel_Elf), [Yeti](https://heroes.thelazy.net/index.php/Yeti), [Yeti Runemaster](https://heroes.thelazy.net/index.php/Yeti_Runemaster), [Shaman](https://heroes.thelazy.net/index.php/Shaman), [Great Shaman](https://heroes.thelazy.net/index.php/Great_Shaman), [Mammoth (HotA)](https://heroes.thelazy.net/index.php/Mammoth_(HotA)), [War Mammoth](https://heroes.thelazy.net/index.php/War_Mammoth), [Jotunn](https://heroes.thelazy.net/index.php/Jotunn), [Jotunn Warlord](https://heroes.thelazy.net/index.php/Jotunn_Warlord). Four neutrals: [Leprechaun](https://heroes.thelazy.net/index.php/Leprechaun), [Satyr](https://heroes.thelazy.net/index.php/Satyr), [Steel Golem](https://heroes.thelazy.net/index.php/Steel_Golem), [Fangarm](https://heroes.thelazy.net/index.php/Fangarm).

## What we adopt

Boundary: the ability mechanics, their triggers, chances, percentages, counts and ordering, the ability ids and the per-creature numbers are game rules and are adopted as facts. The in-game ability descriptions and the creature, town and hero names are expression: none is copied. Creature names appear only in the body text, table cells and wiki links of this file, never in a heading, an id or a parameter name.

- Every row of the coverage table, with the reference-edition rule as written there and in *Formula*.
- Same mechanic, one id: all spell immunities are `spellImmunity`; every hatred, including the elementals' +100 % against their opposite element, is `hatred` ([hate](https://heroes.thelazy.net/index.php/Hate)); every spell-like effect on a hit is `spellOnHit`.
- The user's minimum list maps to ids as follows:

| User's item | Id |
|---|---|
| летает | `flying` |
| стреляет (запас выстрелов) | `shooter` (ammunition is the creature's `shots` stat) |
| без штрафа в ближнем бою | `noMeleePenalty` |
| без штрафа за расстояние | `noRangePenalty` |
| стреляет дважды | `doubleShot` |
| бьёт дважды | `doubleStrike` |
| атакует и возвращается | `strikeAndReturn` |
| без ответного удара на свою атаку | `noRetaliation` |
| неограниченные или N ответных ударов | `retaliations` |
| атака по всем соседним | `attackAllAdjacent` |
| дыхание (для игрока «Сквозной удар») | `breath` |
| атака по площади выстрелом | `areaShot` |
| бесстрашие | `fearless` |
| нежить | `undead` together with `mindImmunity` (the mind-magic part of the clause) |
| иммунитет к школе или уровню | `spellImmunity` |
| сопротивление магии % | `magicResistance` |
| аура морали или удачи | `moraleAura` / `luckAura` |
| снижение защиты цели % | `defenseReduction` |
| регенерация | `regeneration` |
| вампиризм | `lifeDrain` |
| смертельный удар | `deathBlow` |
| яд или ослабление при ударе | `spellOnHit` |
| заклинатель | `spellcaster` |
| ненависть | `hatred` |
| крупное существо на 2 гекса | field `size: 2` (not an ability) |

## What we change and why

- **One parameterised id per mechanic.** The reference names many abilities per creature, such as "fire immunity", "1–3 level immunity" or "hates devils". We merge each mechanic into one id with parameters so that a new creature is pure data. The coverage table has 50 ids.
- **Modifier and adventure abilities become bonuses.** Auras, the resistance aura, the minimum morale, the spell-cost change, the weekly resource and the terrain bonus produce bonus rows of `bonus-system.md` (`bonus/collect.ts`), not special code. The Mechanic cell of each such row names the bonus type, its value and who receives it. New bonus types this brief adds to `BONUS_TYPES`: `moraleMinimum` (morale is at least the value), `resourcePerWeek` (subtype resource; read by the weekly income), `terrainPenaltyRemoval` (subtype terrain; read by the step cost). `magicResistanceAura` reaches the own units on the hexes next to its source, not the source itself: the limiter `radius: { hexes: 1, self: false }` of `BonusLimiter`.
- **Spell-like abilities use the spell library from stage 4.** `spellOnHit`, `spellcaster`, the spell parts of `undead`, and the spell immunities and resistances cast or block library spells (T-43: one library, no separate code). The creature-only effects (petrify, paralyze, aging, disease, acid breath, the lightning strike, dispelling only beneficial spells) are not in the table of hero spells; the abilities that cast them name them (`battle-spells.md` → *Creature-only spells*).
- **Two-hex size is a field.** "Large creature on 2 hexes" is the creature field `size: 2`, not an ability.
- **Teleport merged into flying** (see *Edge cases*). `teleport` is not confirmed as a distinct reference ability and has no row.
- **Conditional ids not confirmed:** `teleport` (as above); `effectOnHit`, because every on-hit effect of the reference edition is spell-like and is carried by `spellOnHit`; `attackIgnore`, because ignoring the enemy's attack skill exists only in the later edition ([special ability](https://heroes.thelazy.net/index.php/Special_ability)).
- **Ids added beyond the first list:** `binding` (spelled as in `STRONG_ABILITIES`); `reviveAlly` (the top Castle-type creature's resurrection and the demon summoning: both revive a fallen allied stack by a health amount per caster); `immuneTargetPenalty` (two elementals deal −50 % damage to targets immune to mind spells or to all magic); `spying` (an adventure ability of a neutral).
- **Parameters added to floor ids.** `spellOnHit` and `spellcaster` also take `power`, because the duration and strength of the cast depend on it ([spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)). `spellOnHit.spell` is a list, because one creature casts two spells on the same hit ([dragon fly](https://heroes.thelazy.net/index.php/Serpent_Fly_and_Dragon_Fly)). `spellOnHit.onRetaliation` marks effects that also trigger on a retaliation ([poisonous](https://heroes.thelazy.net/index.php/Poisonous)). `spellcaster` also takes `powerPerCreature`, `cooldown` and `freeAction` for the neutral casters. `areaShot` takes `livingOnly`.
- **Kinds expressed by abilities.** The reference's "Elemental", "Unliving" and "Dragon" tags are not ids. Elementals and golems carry `fearless`, `nonLiving` and `mindImmunity`; gargoyles carry `nonLiving` only, since they are not mind-immune ([spell immunity](https://heroes.thelazy.net/index.php/Spell_immunity)). "Dragon" carries no rule on the pages read ([breath attack](https://heroes.thelazy.net/index.php/Breath_attack) lists dragons with and without breath), so it is not an ability.
- **Our readings where the pages are silent**, each marked `our value` in *Formula*: one magic-resistance roll per stack and spell; stacking of the same aura from several stacks (counts once, the same-source rule of `bonus-system.md`); the timing of regeneration (start of the unit's turn); the cap of life drain and reviving (the stack's starting count); rounding of the defense reduction (the reduction is floored); only the main target of `attackAllAdjacent` may retaliate; a two-hex unit is hit once by an area attack; the spell-cost change never brings a cost below 0.
- Stopped: the hex set of `frontArcAttack` — the creature page that defines the three-headed attack was not opened within the research budget. The code takes the two hexes next to both the attacking hex and the target hex (`extraMeleeTargets`).
- Stopped: the chance and school level of `spellOnHit` for petrify (two creature pairs), paralyze, aging, disease and acid breath — their pages were not opened within the budget; the rows carry `chance=Stopped`.
- Stopped: the spell lists and targets of the three random casters (`spellcaster` with `choice="random"`) — their creature pages were not opened; casts, school level and power are sourced.
- Stopped: the percent of `damageReflect` and the chance of `spellReflection` — they are the numbers of the matching spells (the reflected-damage shield and the mirror), which the stage-4 spell briefs (T-41) source.
- Stopped: the vulnerability multiplier of `elementVulnerability` — the vulnerability page was not opened; the spell lists are sourced.
- Stopped: the health per caster and the casts of `reviveAlly` for the demon summoning — its page was not opened; the other revive's numbers are sourced.
- Stopped: the amount and condition of `resourcePerWeek`, the exact condition of `terrainPenaltyRemoval`, and the whole rule of `spying` — their pages were not opened; each row exists with its id and parameter names.
- Stopped: the form of the tier-1 neutral shooter's "positive luck" (a +1 aura to itself, or a minimum of +1 like `minimumMorale`) — the luck page was not opened; its per-creature row shows `Stopped`.
- **Research budget.** The research used 53 page loads (39 pages with content and 14 redirect stubs), above the budget of "about 30". That is why the parts above remain stopped instead of opening more pages.

## Formula

Pseudocode per mechanic. `rng()` is the battle's deterministic generator (`createRng` state in `GameState`), returning a number in [0, 1). A chance check `roll(p)` means `rng() < p / 100`. The damage formula and its terms (`base`, the sum of increasers `I`, the product of reducers `R`, the attack–defense difference, the range and melee halving) are those of `core-numbers.md`. This section names only what each ability adds. Ids of effect kind `modifier` or `adventure` give their bonus row instead.

### Damage terms

```
// inside the stack damage of core-numbers.md: damage = base × (1 + ΣI) × Π(1 − R)
if hasAbility(A, "hatred") and D.creature in A.hatred.creatures:          // also for a breath's second hex
    ΣI += A.hatred.percent / 100                                           // 50 or 100 (hate page)
if hasAbility(A, "deathBlow") and roll(A.deathBlow.chance):                // chance 20 (knights page)
    ΣI += DEATH_BLOW_MULTIPLIER − 1                                        // base doubled, bonuses not doubled
if hasAbility(A, "chargeBonus") and not retaliating and not hasAbility(D, "chargeImmunity"):
    ΣI += CHARGE_BONUS_PERCENT_PER_HEX × hexesBetween(startHex, endHex) / 100   // 6 per hex, our value (the jousting page: 5)
if hasAbility(A, "immuneTargetPenalty") and targetMatches(D, A.immuneTargetPenalty.immunity):
    R += [A.immuneTargetPenalty.percent / 100]                             // 50 (town 9 list)
    // immunity "mind": D has mindImmunity or undead; "magic": D has spellImmunity with maxLevel 5
if hasAbility(A, "defenseReduction"):                                      // this attack only
    defenseUsed = D.defense − floor(D.defense × A.defenseReduction.percent / 100)   // total defense; floor: our value
if ranged and hasAbility(A, "noRangePenalty"): skip the distance halving
if A is a shooter in melee and hasAbility(A, "noMeleePenalty"): skip the melee halving
if ranged across a wall and hasAbility(A, "noObstaclePenalty"): skip the wall halving   // stage 5; value in the siege brief
```

Numbers in this block: 50 and 100 ([hate](https://heroes.thelazy.net/index.php/Hate)), 20 and the doubling ([death blow](https://heroes.thelazy.net/index.php/Black_Knight_and_Dread_Knight)), 5 per hex ([jousting](https://heroes.thelazy.net/index.php/Cavalier_and_Champion)), 50 ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table)), total defense for one attack ([defense ignore](https://heroes.thelazy.net/index.php/Behemoth_and_Ancient_Behemoth)).

Hatred on a hated target with base 20 gives 20 × (1 + 0.5) = 30 (`example`, inputs from the hate page). Ignoring 40 % of defense 15 leaves 15 − floor(6) = 9; ignoring 80 % leaves 15 − floor(12) = 3 (`example`). The 40 and 80 come from the [town 7 list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table).

### Attack sequence and retaliation

```
startRound: for each unit u:
    u.retaliationsLeft = hasAbility(u, "retaliations") ? u.retaliations.count : RETALIATIONS_PER_ROUND   // 1; "unlimited" = no limit

meleeAttack(A, D):
    strike(A, D)                                         // damage, then the on-hit effects below
    if not hasAbility(A, "noRetaliation") and D alive and D may act and D.retaliationsLeft > 0:
        strike(D, A, retaliation = true); D.retaliationsLeft −= 1        // unless unlimited
    // noRetaliation: D keeps its retaliation for later attackers (retaliation page)
    if hasAbility(A, "doubleStrike") and A alive and D alive:
        strike(A, D)                                     // second blow with the survivors (double attack page)

rangedAttack(A, D):                                      // needs shots > 0 and no enemy next to A
    shoot(A, D); A.shots −= 1
    if hasAbility(A, "doubleShot") and A alive and D alive and A.shots > 0:
        shoot(A, D); A.shots −= 1                         // a double shooter in melee strikes once (double attack page)

strikeAndReturn(A, D):                                   // A moves next to D like a flier
    start = A.hex; move A next to D; meleeAttack(A, D)   // the retaliation, if any, lands before the return
    if A alive: A.hex = start                            // then a pending binding applies (Edge cases)

attackAllAdjacent(A, D):                                  // D is the chosen target
    for each enemy unit E on a hex next to A (a two-hex unit once): strike(A, E)   // own damage roll each
    only D may retaliate                                 // our value; every reference carrier has noRetaliation
```

Numbers in this block: 1 retaliation per round by default, 2 and unlimited for the exceptions ([retaliation](https://heroes.thelazy.net/index.php/Retaliation)).

Two retaliations: with `count = 2` ([retaliation](https://heroes.thelazy.net/index.php/Retaliation)), three attacks in one round meet two retaliations; with `"unlimited"`, all three are retaliated.

### Movement

```
flying: a move to any free hex within the steps of the turn (hex distance; one hex from inside an enemy zone, battle-zones.md) is legal whatever stands between   // the path is not checked
chargeBonus: hexesBetween(startHex, endHex) counted for the attack after the move; 0 when it attacked without moving
binding(B, T): when B's strike (attack or retaliation) hits T and T survives: T.boundBy = B.id
    a bound unit cannot move; it may still attack an adjacent enemy, shoot or cast (our value)
    the bond ends when B moves, dies or leaves the battle
```

### Area attacks

```
breath(A, D, approach):
    second = the hex behind D on the line from A through D            // breath page
    if A is two-hex and attacks vertically: second = the rear hex on the side A came from,
        or, for a straight vertical approach, the rear hex opposite A's army facing
    hit D; if a unit U (ally or enemy) stands on second and U ≠ D: hit U   // damage computed per unit
areaShot(A, centre):
    hexes = centre and every hex within A.areaShot.radius of it      // radius 1: the 6 neighbours (fireball page)
    for each unit U with a hex in hexes (a two-hex unit once; our value):
        if A.areaShot.livingOnly and (U undead or U nonLiving or U war machine): skip   // death cloud (spell immunity page)
        hit U                                                       // allies too; own damage roll per unit
frontArcAttack: Stopped (hex set, see What we change and why)
wallBreaker: in a siege its ranged action may target a wall section and resolves `attacks` throws   // 1 or 2; hit chance and damage: siege brief (stage 5)
```

Numbers in this block: radius 1 ([fireball attack](https://heroes.thelazy.net/index.php/Gog_and_Magog)), the throws 1 and 2 ([town 7 list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table), [double attack](https://heroes.thelazy.net/index.php/Double_attack)).

### On-hit effects

Order after each blow: damage → `lifeDrain` → `deathStare` → `spellOnHit` → `binding` → the defender's retaliation. Life drain before the retaliation and poison before the counter-blow are on their pages ([life drain](https://heroes.thelazy.net/index.php/Vampire_and_Vampire_Lord), [poisonous](https://heroes.thelazy.net/index.php/Poisonous)). The relative order of the four effects is `our value`.

```
lifeDrain(A, D, damageDealt):                       // not against undead, nonLiving or war machines
    drained = min(damageDealt, D.totalHealthBefore) × LIFE_DRAIN_PERCENT / 100     // 100
    pool = (A.count − 1) × A.maxHp + A.topHp + drained
    pool = min(pool, A.startCount × A.maxHp)        // cap: our value
    A.count = ceil(pool / A.maxHp); A.topHp = pool − (A.count − 1) × A.maxHp

deathStare(A, D):                                   // after an attack or a retaliation; living targets only
    p = A.deathStare.percent                         // 10 (gorgon page)
    k = number of i in 1..A.count with roll(p)       // one roll per creature
    kills = min(k, ceil(A.count × p / 100), D.count) // cap from the gorgon page; kills remove top creatures
    D.count −= kills; D.topHp = D.maxHp when D survives

spellOnHit(A, D, retaliation):
    if retaliation and not A.spellOnHit.onRetaliation: stop
    if D alive and roll(A.spellOnHit.chance):        // poison 30, blind 20, curse 20/25, dispel and weakness 100, lightning 20
        for spell in A.spellOnHit.spell: cast(spell, at schoolLevel, power, on D)   // spell library, stage 4; immunities apply
```

Numbers in this block: 100 ([life drain](https://heroes.thelazy.net/index.php/Vampire_and_Vampire_Lord)), 10 ([death stare](https://heroes.thelazy.net/index.php/Gorgon_and_Mighty_Gorgon)), poison 30 ([poisonous](https://heroes.thelazy.net/index.php/Poisonous)), blind 20 ([unicorn](https://heroes.thelazy.net/index.php/Unicorn_and_War_Unicorn)), curse 20 ([knights](https://heroes.thelazy.net/index.php/Black_Knight_and_Dread_Knight)) and 25 ([spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)), dispel and weakness 100 ([dragon fly](https://heroes.thelazy.net/index.php/Serpent_Fly_and_Dragon_Fly)), lightning 20 ([spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)).

The death-stare cap for 15 creatures is ceil(15 × 10 / 100) = 2 (`example`, inputs from the [gorgon page](https://heroes.thelazy.net/index.php/Gorgon_and_Mighty_Gorgon), which gives 0–2 kills for 11–20 creatures). The poison effect cast by `spellOnHit`, from the [poisonous](https://heroes.thelazy.net/index.php/Poisonous) page: each of `POISON_ROUNDS` (3) rounds, `maxHp −= listedMaxHp × POISON_HP_PERCENT_PER_ROUND / 100` (10) and current health drops by the same amount, but the poison alone never kills a creature. The total loss never exceeds `POISON_MAX_HP_LOSS_PERCENT` (50) of the listed maximum. The lightning strike deals `LIGHTNING_STRIKE_DAMAGE_PER_CREATURE × A.count` (10 per creature, [spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)).

### Turn and round effects

```
regeneration: at the start of the unit's turn (our value): topHp = min(maxHp, topHp + REGENERATION_HP)   // 50; never revives
fear: at the start of each enemy unit E's turn, if any living unit of the other side has fear:
    if not (E has fear or fearless or undead or is a war machine) and roll(fear.chance): E loses its turn   // 10, one roll however many carriers
fearless: morale = 0 and no morale roll (good or bad); immune to fear       // golems, elementals; undead by its own rule
undead: morale as fearless; every living unit of an army that holds an undead unit gets morale −1 (morale page; the rule lives in morale-luck.md)
manaDrain: at the start of each round, for each living carrier stack: enemyHero.mana = max(0, enemyHero.mana − manaDrain.points)   // 2 per stack
```

Numbers in this block: 50 ([regeneration](https://heroes.thelazy.net/index.php/Regeneration)), 10 and the exempt kinds ([fear](https://heroes.thelazy.net/index.php/Azure_Dragon)), morale 0 for golems, elementals and undead and −1 next to undead ([morale](https://heroes.thelazy.net/index.php/Morale)), 2 per stack ([mana drain](https://heroes.thelazy.net/index.php/Wight_and_Wraith)).

### Bonuses (modifier and adventure rows)

```
magicResistance        → bonus magicResistance += percent, to the unit itself                       // 20 / 40
magicResistanceAura    → bonus magicResistance += percent, to own units on adjacent hexes, not the source;
                         one aura however many carriers (unicorn page)                              // 20
moraleAura             → bonus morale += value, side own (every own unit) or enemy (every enemy unit);
                         once per creature kind (same source, our value)                            // +1 / −1
luckAura               → bonus luck += value, side own or enemy, once per creature kind              // −1
minimumMorale          → new bonus moraleMinimum = value; morale = max(morale, moraleMinimum)       // 1
spellCostModifier      → bonus spellCostReduction −= amount, to the hero of side own or enemy, from battle start
                         to battle end if a carrier was present at the start; battle spells only; cost ≥ 0 (our value)
resourcePerWeek        → new bonus resourcePerWeek(subtype resource) += amount, to the player owning the army; read by the
                         weekly income at the start of a week — amount and condition Stopped
terrainPenaltyRemoval  → new bonus terrainPenaltyRemoval(subtype terrain), to the hero leading the army; the step cost on
                         that terrain is the cost of a terrain without penalty — condition Stopped
```

Numbers in this block: 20 and 40 ([town 2 list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table)), 20 for the aura ([unicorn](https://heroes.thelazy.net/index.php/Unicorn_and_War_Unicorn)), +1 and −1 morale, the floor +1 ([morale](https://heroes.thelazy.net/index.php/Morale)), −1 luck ([town 4 list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table)), +2 and −2 spell points ([magic damper](https://heroes.thelazy.net/index.php/Pegasus_and_Silver_Pegasus), [magic channeler](https://heroes.thelazy.net/index.php/Mage_and_Arch_Mage)).

A spell resisted by `magicResistance` is decided by one roll per stack and spell, `roll(total magicResistance)` (`our value`). Neither the list pages nor the aura page says whether the roll is per creature.

### Spells (stage 4)

```
spellImmunity: a spell s cannot target or affect the unit when
    s.school in schools, or s.level ≤ maxLevel, or s.id in spells           // for friendly casts too (spell immunity page)
mindImmunity: immune to every spell the library tags "mind"
spellDamageReduction: spell damage × (1 − percent / 100)                    // 50, 75, 85, 95 (town 3 list, neutral list)
elementVulnerability: damage of the listed spells × (1 + Stopped)
spellReflection: chance Stopped (the mirror spell's number)
damageReflect: after a melee hit on the carrier, the attacker takes percent of the damage dealt (Stopped);
    an attacker immune to fire takes none (spell immunity page)
spellcaster(caster):
    legal while casts remain (or casts = "unlimited")
    power = caster.power × (powerPerCreature ? caster.count : 1)            // 6; 3; 5 × count (spellcaster page)
    choice "fixed": the one spell of the list; "random": the library picks one of the list valid on the chosen target
    freeAction: casts at the start of its turn, every cooldown rounds, and still acts   // 3 (spellcaster page)
manaChannel: when the enemy hero casts for cost c and a carrier lives: ownHero.mana += floor(c × percent / 100)   // 20; once for all stacks
undead: immune to resurrection, sacrifice, bless, curse, death ripple and to mind spells except forgetfulness;
    raised only by animate dead; destroy undead hits only undead (undead page)
```

Numbers in this block: 50, 75, 85 and 95 ([town 3 list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table), [neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)), powers 6, 3 and 5 × count, the cooldown 3 ([spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)), 20 ([magic channel](https://heroes.thelazy.net/index.php/Imp_and_Familiar)).

### Death and revival

```
rebirth (once per battle, when the stack is wiped out):
    n = startCount                                                     // "initial stack", our reading
    reborn = floor(n × percent / 100)                                  // 20 (rebirth page)
    reborn += number of i in 1..(n − reborn) with roll(percent)
    reborn = min(reborn, n); the stack returns with reborn creatures at full health
reviveAlly(caster, target) — the battle action { type: "reviveAlly", targetId }, casts per battle; it is the whole turn of the caster:
    without into: hp = hpPerCreature × caster.count                     // 100 per creature (spellcaster page)
        pool = target's pool + hp, capped at target.startCount × maxHp; same pool rule as lifeDrain
        not on undead, nonLiving or war-machine stacks (spell immunity page)
        not on the caster itself, a stack of the other side, a summoned stack, a copy, or a stack that left no body    // our value
        a stack wiped out: only when every hex of its place is free of stacks and obstacles, natural or cast           // our value
        what is raised stays after the battle                                                                         // our value
    with into: Stopped (the summoning's numbers)
nonLiving and undead: excluded from lifeDrain, deathStare, poison, disease, aging, the livingOnly area shot and reviveAlly
```

Numbers in this block: 20 ([rebirth](https://heroes.thelazy.net/index.php/Firebird_and_Phoenix)), 100 per creature and 1 cast ([spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)).

### Adventure

```
spying: Stopped
```

## config.ts keys

These numbers are fixed by the reference rule for every creature that has the ability:

| Key | Value | Source |
|---|---|---|
| `RETALIATIONS_PER_ROUND` | 1 | [retaliation](https://heroes.thelazy.net/index.php/Retaliation) |
| `DEATH_BLOW_MULTIPLIER` | 2 | [death blow](https://heroes.thelazy.net/index.php/Black_Knight_and_Dread_Knight) |
| `CHARGE_BONUS_PERCENT_PER_HEX` | 6 (`our value`; [jousting](https://heroes.thelazy.net/index.php/Cavalier_and_Champion): 5) | [creature-growth-paths](creature-growth-paths.md#the-charge): at 5 the trait added less than 3 % of value |
| `REGENERATION_HP` | 50 | [regeneration](https://heroes.thelazy.net/index.php/Regeneration) |
| `LIFE_DRAIN_PERCENT` | 100 (health equal to the damage dealt) | [life drain](https://heroes.thelazy.net/index.php/Vampire_and_Vampire_Lord) |
| `POISON_HP_PERCENT_PER_ROUND` | 10 | [poisonous](https://heroes.thelazy.net/index.php/Poisonous) |
| `POISON_ROUNDS` | 3 | [poisonous](https://heroes.thelazy.net/index.php/Poisonous) |
| `POISON_MAX_HP_LOSS_PERCENT` | 50 | [poisonous](https://heroes.thelazy.net/index.php/Poisonous) |
| `LIGHTNING_STRIKE_DAMAGE_PER_CREATURE` | 10 | [spellcaster](https://heroes.thelazy.net/index.php/Spellcaster) |

The three poison keys and the lightning key are numbers of creature-only spell effects. They may stand elsewhere than in `config.ts`, as long as the values stay these. The −1 morale for living units next to undead belongs to `morale-luck.md`.

## Content tables

### Coverage

One row per distinct ability of the reference edition, 50 rows. This table is the oracle of `src/game/content/abilities.test.ts`: its `AbilityId` column equals `Object.keys(ABILITIES)`. Parameter kinds are `number`, `string`, `string[]`, `boolean` and `count`, where `count` is a number or the string `"unlimited"`. A `?` marks an optional parameter. Values marked Stopped are listed under *What we change and why*.

| Ability (wiki link) | Mechanic in our words | AbilityId | Parameters and their meaning | Effect kind (battle / modifier / adventure) | Needs (stage) | Edge cases | Test |
|---|---|---|---|---|---|---|---|
| [Flying](https://heroes.thelazy.net/index.php/Flying) ([town 1 list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table)) | Moves to any free hex within its speed. Units and obstacles in between do not block it. | `flying` | none | battle | 2 | The teleport of the top town-4 creatures is carried as `flying` ([town 4 list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table)). Against walls, a flier crosses them (stage 5). | Tests → `flying` |
| [Ranged attack](https://heroes.thelazy.net/index.php/Ranged_attack) ([town 1 list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table)) | Attacks from a distance while it has ammunition and no enemy stands next to it. Each shot spends 1 shot; with none left, or with an enemy adjacent, it fights in melee. | `shooter` | none. Ammunition is the creature's `shots` stat (12, 24 and others per creature, [town 1 list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table)) | battle | 2 | In melee it deals the halved melee damage of `core-numbers.md`. A double shooter that is engaged in melee strikes once ([double attack](https://heroes.thelazy.net/index.php/Double_attack)). | Tests → `shooter` |
| [No melee penalty](https://heroes.thelazy.net/index.php/Melee_penalty) ([town 1 list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table)) | A shooter that fights in melee deals full damage instead of half. | `noMeleePenalty` | none | battle | 2 | Only shooters carry it in the reference ([town 1 list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table), [town 6 list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table)). | Tests → `noMeleePenalty` |
| [No range penalty](https://heroes.thelazy.net/index.php/Range_penalty) ([neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)) | A shot at a distant target deals full damage instead of half. | `noRangePenalty` | none | battle | 2 | The distance limit is in `core-numbers.md`. | Tests → `noRangePenalty` |
| [No obstacle penalty](https://heroes.thelazy.net/index.php/Obstacle_penalty) ([town 3 list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table)) | A shot across a town wall deals full damage instead of the reduced damage. | `noObstaclePenalty` | none. The wall penalty itself is the siege brief's (T-53) | battle | 5 — enemy hero / war machines / walls | Only walls cause the penalty, so it matters only in a siege. | Tests → `noObstaclePenalty` |
| [Double attack](https://heroes.thelazy.net/index.php/Double_attack) (shoots twice) | Fires two shots at the same target in one action. Each shot spends ammunition. | `doubleShot` | none | battle | 2 | When an enemy is adjacent it strikes once in melee ([double attack](https://heroes.thelazy.net/index.php/Double_attack)). A shot does not cause a retaliation. | Tests → `doubleShot` |
| [Double attack](https://heroes.thelazy.net/index.php/Double_attack) (strikes twice) | Hits its target two times per melee attack. The second blow comes after the defender's retaliation and uses only the attackers that survived it. | `doubleStrike` | none | battle | 2 | If the target dies on the first blow, the second is lost. Order: blow, retaliation, blow ([double attack](https://heroes.thelazy.net/index.php/Double_attack)). | Tests → `doubleStrike` |
| [Strike and return](https://heroes.thelazy.net/index.php/Harpy_and_Harpy_Hag) | Flies next to the target, strikes, takes the retaliation (unless it also has `noRetaliation`), then flies back to the hex it started from. | `strikeAndReturn` | none | battle | 2 | Binding during the retaliation applies after the return, and the reference bug is not copied ([strike and return](https://heroes.thelazy.net/index.php/Harpy_and_Harpy_Hag)). If the start hex is taken meanwhile, it stays next to the target (`our value`). | Tests → `strikeAndReturn` |
| [No enemy retaliation](https://heroes.thelazy.net/index.php/Retaliation) | The unit it attacks in melee does not strike back, and the defender keeps its retaliation for that round. | `noRetaliation` | none | battle | 2 | It does not use up the defender's retaliation, so it cannot clear the way for an ally ([retaliation](https://heroes.thelazy.net/index.php/Retaliation)). | Tests → `noRetaliation` |
| [Retaliations](https://heroes.thelazy.net/index.php/Retaliation) (two / unlimited) | Sets how many times per round the unit strikes back at melee attackers, instead of the usual 1. | `retaliations` | `count` (count): retaliations per round. Reference values: 2 and `"unlimited"` ([retaliation](https://heroes.thelazy.net/index.php/Retaliation)) | battle | 2 | A blinded unit's first retaliation deals 50 % ([retaliation](https://heroes.thelazy.net/index.php/Retaliation)); that rule is a stage-4 spell effect. | Tests → `retaliations` |
| [Attack all adjacent enemies](https://heroes.thelazy.net/index.php/Attack_all_adjacent_enemies) | One melee attack hits every enemy on a hex next to the attacker. Each hit unit takes its own damage. | `attackAllAdjacent` | none | battle | 2 | Allies next to it are not hit ("enemies", [town 8 list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table)). A two-hex enemy is hit once. Only the main target may retaliate (`our value`). | Tests → `attackAllAdjacent` |
| [3-headed attack](https://heroes.thelazy.net/index.php/Hell_Hound_and_Cerberus) ([town 4 list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table), [special ability](https://heroes.thelazy.net/index.php/Special_ability)) | A melee attack that also hits enemies in an arc next to the target. The exact hex set is Stopped. | `frontArcAttack` | none | battle | 2 | Stopped (hex set). | Stopped |
| [Breath attack](https://heroes.thelazy.net/index.php/Breath_attack) | A melee attack that also hits the unit, ally or enemy, on the hex directly behind the target, in the line of the attack. | `breath` | none | battle | 2 | A two-hex target is hit once. A two-hex attacker's vertical attack picks the rear hex by its approach side, or by its army's facing ([breath attack](https://heroes.thelazy.net/index.php/Breath_attack)). Hatred applies on the second hex ([hate](https://heroes.thelazy.net/index.php/Hate)). | Tests → `breath` |
| Breath along a line (`our value`, no counterpart in the reference) | A strike of its own from a standstill that hits every unit, ally or enemy, on a straight line of hexes; nobody retaliates. | `lineBreath` | `element` (string): `fire`, `ice`, `acid`; `length` (number): hexes; `percent` (number): share of the ordinary damage; `uses` (number): per battle | battle | — | [line-breath](line-breath.md#edge-cases) | [line-breath](line-breath.md#tests) |
| [Fireball attack](https://heroes.thelazy.net/index.php/Gog_and_Magog) / [death cloud](https://heroes.thelazy.net/index.php/Death_cloud) | A shot that damages every unit, allies included, on the target hex and the hexes around it. | `areaShot` | `radius` (number): hexes around the target that are hit; reference value 1, the surrounding ring ([fireball attack](https://heroes.thelazy.net/index.php/Gog_and_Magog)). `livingOnly` (boolean): skips undead, non-living units and war machines; reference: true for the death cloud, false for the fireball ([spell immunity](https://heroes.thelazy.net/index.php/Spell_immunity)) | battle | 2 | Allies are hit ([breath attack](https://heroes.thelazy.net/index.php/Breath_attack)). A two-hex unit is hit once (`our value`). Fire-immune units take the full fireball in the reference edition. War machines are skipped by the death cloud (stage 5). | Tests → `areaShot` |
| [Morale](https://heroes.thelazy.net/index.php/Morale) (unaffected) | Morale does nothing to the unit: its morale is always 0, it never gets an extra turn or freezes, and fear does not affect it. | `fearless` | none | battle | 2 | Golems and elementals carry it ([morale](https://heroes.thelazy.net/index.php/Morale)). Undead get the same through `undead`. Fear immunity: [fear](https://heroes.thelazy.net/index.php/Azure_Dragon). | Tests → `fearless` |
| [Undead](https://heroes.thelazy.net/index.php/Undead) | The undead kind. Morale does not affect it (as `fearless`). It counts as not alive for every life test (as `nonLiving`). Living units of an army that contains it get −1 morale. Its healing and raising follow the undead spell rules. | `undead` | none | battle | 2 | Stage-4 edge cases: immune to resurrection, sacrifice, bless, curse and death ripple; raised only by animate dead; destroy undead hits only undead; not immune to forgetfulness in this edition ([undead](https://heroes.thelazy.net/index.php/Undead)). The −1 morale is [morale](https://heroes.thelazy.net/index.php/Morale). | Tests → `undead` |
| [Non-living](https://heroes.thelazy.net/index.php/Non-living) ([town 3 list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table)) | Not alive: life drain, death stare, poison, disease, aging, the living-only area shot and revival do not affect it. | `nonLiving` | none | battle | 2 | It does not protect from fear: gargoyles are not on the fear page's list ([fear](https://heroes.thelazy.net/index.php/Azure_Dragon)). Immunity lists: [poisonous](https://heroes.thelazy.net/index.php/Poisonous), [life drain](https://heroes.thelazy.net/index.php/Vampire_and_Vampire_Lord), [death stare](https://heroes.thelazy.net/index.php/Gorgon_and_Mighty_Gorgon), [spell immunity](https://heroes.thelazy.net/index.php/Spell_immunity). | Tests → `nonLiving` |
| [Mind spell immunity](https://heroes.thelazy.net/index.php/Mind_spell) ([town 3 list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table)) | Mind spells do not affect the unit. | `mindImmunity` | none | battle | 4 — spells | Undead carry it with `undead`. Golems and elementals carry it alone, without `undead` ([mind spell](https://heroes.thelazy.net/index.php/Mind_spell), [spell immunity](https://heroes.thelazy.net/index.php/Spell_immunity)). Forgetfulness still affects undead in this edition ([undead](https://heroes.thelazy.net/index.php/Undead)). Two elementals deal less damage to its carriers (`immuneTargetPenalty`). | Tests → `mindImmunity` |
| [Spell immunity](https://heroes.thelazy.net/index.php/Spell_immunity) | Spells that match a school, a level range or a list cannot target or affect the unit. This includes friendly spells. | `spellImmunity` | `schools?` (string[]): magic schools, reference `[fire]` ([town 4 list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table)). `maxLevel?` (number): every spell of level 1 up to it; reference 3, 4, 5 ([town 2 list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table), [town 6 list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table)). `spells?` (string[]): spell ids, reference e.g. `[meteorShower]`, `[blind, petrify]` ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table), [town 6 list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table)) | battle | 4 — spells | Mass spells skip the unit. Spell-like abilities count too ([spell immunity](https://heroes.thelazy.net/index.php/Spell_immunity)). The artifact-only bolt is left out (*Edge cases*). | Tests → `spellImmunity` |
| [Magic resistance](https://heroes.thelazy.net/index.php/Magic_resistance) | A chance to shrug off a hostile spell aimed at the unit. Bonus: existing type `magicResistance` += `percent`, received by the creature itself. | `magicResistance` | `percent` (number): chance in percent; reference 20, 40, 20 ([town 2 list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table), [neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)) | modifier | 4 — spells | One roll per stack and spell (`our value`). It does not resist the unit's own side's spells. | Tests → `magicResistance` |
| [Aura of magic resistance](https://heroes.thelazy.net/index.php/Unicorn_and_War_Unicorn) | Own units on hexes next to the carrier get magic resistance; the carrier does not. Bonus: existing type `magicResistance` += `percent`, received by own units on adjacent hexes (the radius of 1 hex, `bonus-system.md`, *Radius*), once however many carriers. | `magicResistanceAura` | `percent` (number): reference 20 ([unicorn](https://heroes.thelazy.net/index.php/Unicorn_and_War_Unicorn), [town 2 list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table)) | modifier | 4 — spells | It does not stack with a second carrier ([unicorn](https://heroes.thelazy.net/index.php/Unicorn_and_War_Unicorn)). | Tests → `magicResistanceAura` |
| [Morale](https://heroes.thelazy.net/index.php/Morale) (+1 / −1 to an army) | Changes the morale of every unit of one side while the carrier fights. Bonus: existing type `morale` += `value`, with limiter side own or enemy, received by every unit of that side. | `moraleAura` | `value` (number): morale points; reference +1, −1 ([morale](https://heroes.thelazy.net/index.php/Morale)). `side` (string): `"own"` or `"enemy"` | modifier | 2 | Counts once per creature kind (`our value`, the same-source rule). Units unaffected by morale ignore it. The −3…+3 cap is in `morale-luck.md`. | Tests → `moraleAura` |
| [Luck](https://heroes.thelazy.net/index.php/Luck) (−1 to the enemy) | Changes the luck of every unit of one side while the carrier fights. Bonus: existing type `luck` += `value`, with limiter side own or enemy, received by every unit of that side. | `luckAura` | `value` (number): luck points; reference −1 ([town 4 list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table)). `side` (string): `"own"` or `"enemy"` | modifier | 2 | The upgraded carrier has −1 here and −2 in the later edition. Counts once per creature kind (`our value`). The neutral shooter's positive luck is Stopped. | Tests → `luckAura` |
| [Positive morale](https://heroes.thelazy.net/index.php/Morale) ([town 6 list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table)) | The unit's morale never drops below a floor. Bonus: new type `moraleMinimum` = `value`, received by the creature itself; morale is the larger of the total and the floor. | `minimumMorale` | `value` (number): the floor; reference +1 ([morale](https://heroes.thelazy.net/index.php/Morale)) | modifier | 2 | Applied after the −3…+3 cap of `morale-luck.md`. | Tests → `minimumMorale` |
| [Defense ignore](https://heroes.thelazy.net/index.php/Behemoth_and_Ancient_Behemoth) | During its own attack, the target's total defense counts as reduced by a percentage. | `defenseReduction` | `percent` (number): share of the target's defense ignored; reference 40, 80 ([town 7 list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table), [defense ignore](https://heroes.thelazy.net/index.php/Behemoth_and_Ancient_Behemoth)) | battle | 2 | It reduces the total defense, spell bonuses included, for that attack only, then restores it ([defense ignore](https://heroes.thelazy.net/index.php/Behemoth_and_Ancient_Behemoth)). Rounding: the reduction is floored (`our value`). The attack–defense caps of `core-numbers.md` still apply. | Tests → `defenseReduction` |
| [Regeneration](https://heroes.thelazy.net/index.php/Regeneration) | Each round, the stack's top creature heals a fixed amount, up to its full health. | `regeneration` | none (amount: `REGENERATION_HP` = 50, [regeneration](https://heroes.thelazy.net/index.php/Regeneration)) | battle | 2 | It never raises dead creatures. Timing is the start of the unit's turn (`our value`). | Tests → `regeneration` |
| [Life drain](https://heroes.thelazy.net/index.php/Vampire_and_Vampire_Lord) | After its blow and before the retaliation, the stack regains health equal to the damage it dealt. That health first raises its dead members, then heals the top one. | `lifeDrain` | none (share: `LIFE_DRAIN_PERCENT` = 100, [life drain](https://heroes.thelazy.net/index.php/Vampire_and_Vampire_Lord)) | battle | 2 | It takes at most the target stack's total health. It does nothing against undead, non-living units or war machines ([life drain](https://heroes.thelazy.net/index.php/Vampire_and_Vampire_Lord)). It never exceeds the stack's starting count (`our value`). A fire shield reflects after the drain. | Tests → `lifeDrain` |
| [Death blow](https://heroes.thelazy.net/index.php/Black_Knight_and_Dread_Knight) | A chance on each blow to double the base damage. Skill, luck and attack–defense terms stay single. | `deathBlow` | `chance` (number): percent per blow; reference 20 ([knights](https://heroes.thelazy.net/index.php/Black_Knight_and_Dread_Knight)) | battle | 2 | On a retaliation too (`our value`). The pages describe only attacks. | Tests → `deathBlow` |
| [Death stare](https://heroes.thelazy.net/index.php/Gorgon_and_Mighty_Gorgon) | After it attacks or retaliates, every creature in the stack rolls to kill one creature of the target outright. The kills are capped at a tenth of the stack's size, rounded up. | `deathStare` | `percent` (number): chance per creature, which also sets the cap; reference 10 ([death stare](https://heroes.thelazy.net/index.php/Gorgon_and_Mighty_Gorgon), [town 8 list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table)) | battle | 2 | Only living targets: undead, non-living units and war machines are immune ([death stare](https://heroes.thelazy.net/index.php/Gorgon_and_Mighty_Gorgon)). Kills remove the top creatures, so a surviving stack's top creature is at full health. | Tests → `deathStare` |
| [Spellcaster](https://heroes.thelazy.net/index.php/Spellcaster) (casts after a hit) | With a chance after its blow, casts one or more spells on the target at a set school level and power, through the spell library. | `spellOnHit` | `spell` (string[]): spells cast together, e.g. `[poison]`, `[dispelBeneficial, weakness]`. `chance` (number): percent; reference 30 poison ([poisonous](https://heroes.thelazy.net/index.php/Poisonous)), 20 blind ([unicorn](https://heroes.thelazy.net/index.php/Unicorn_and_War_Unicorn)), 20 curse ([knights](https://heroes.thelazy.net/index.php/Black_Knight_and_Dread_Knight)), 25 curse ([spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)), 100 dispel and weakness ([dragon fly](https://heroes.thelazy.net/index.php/Serpent_Fly_and_Dragon_Fly)), 20 lightning strike ([spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)). `schoolLevel` (number): 1 basic, 2 advanced, 3 expert. `power?` (number): reference 3 ([spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)). `onRetaliation?` (boolean): also after a retaliation; reference true for poison ([poisonous](https://heroes.thelazy.net/index.php/Poisonous)) | battle | 4 — spells | Immunities and anti-magic block it ([spell immunity](https://heroes.thelazy.net/index.php/Spell_immunity)). Poison is rolled before the counter-blow ([poisonous](https://heroes.thelazy.net/index.php/Poisonous)). Dispel removes only beneficial spells and cannot be resisted ([dragon fly](https://heroes.thelazy.net/index.php/Serpent_Fly_and_Dragon_Fly)). The lightning strike deals 10 per creature (`LIGHTNING_STRIKE_DAMAGE_PER_CREATURE`). Petrify, paralyze, aging, disease and acid breath chances: Stopped. | Tests → `spellOnHit` |
| [Spellcaster](https://heroes.thelazy.net/index.php/Spellcaster) (casts as its action) | Casts a spell from its list as its action, a limited number of times per battle, at a set school level and power, through the spell library. | `spellcaster` | `spells` (string[]): the spells it may cast, e.g. `[bloodlust]`. `casts` (count): per battle; reference 3, 5 or `"unlimited"`. `schoolLevel` (number): reference 2, 3. `power` (number): reference 6, 5, 3. `powerPerCreature?` (boolean): power × stack count; reference true for the neutral dragon. `target` (string): `"ally"` or `"enemy"`. `choice` (string): `"fixed"` or `"random"`. `mass?` (boolean). `cooldown?` (number): rounds between casts; reference 3. `freeAction?` (boolean): casts at the start of its turn and still acts. All values from [spellcaster](https://heroes.thelazy.net/index.php/Spellcaster). | battle | 4 — spells | Spell lists and targets of the random casters: Stopped. Spell immunity of the target applies. A free-action caster casts only mass spells ([spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)). | Tests → `spellcaster` |
| [Hate](https://heroes.thelazy.net/index.php/Hate) | Deals more base damage to the listed creatures. | `hatred` | `creatures` (string[]): target creature ids. `percent` (number): base-damage increase; reference 50, and 100 for the elementals against their opposite element ([hate](https://heroes.thelazy.net/index.php/Hate)) | battle | 2 | It also applies on a breath's second hex, even against an ally. It does not touch morale or spell help ([hate](https://heroes.thelazy.net/index.php/Hate)). | Tests → `hatred` |
| [Jousting](https://heroes.thelazy.net/index.php/Cavalier_and_Champion) | Deals more damage the farther it moved in a straight run before the attack: a fixed percentage per hex between the start and end positions. | `chargeBonus` | none (`CHARGE_BONUS_PERCENT_PER_HEX` = 6; 5 on the page: [jousting](https://heroes.thelazy.net/index.php/Cavalier_and_Champion)) | battle | 2 | None on a retaliation. At most 18 hexes, +90 % there, +108 % with ours ([jousting](https://heroes.thelazy.net/index.php/Cavalier_and_Champion)). Targets with `chargeImmunity` take no bonus. | Tests → `chargeBonus` |
| [Immune to jousting](https://heroes.thelazy.net/index.php/Cavalier_and_Champion) ([town 1 list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table)) | Attackers with `chargeBonus` get no charge bonus against this unit. | `chargeImmunity` | none | battle | 2 | — | Tests → `chargeImmunity` |
| [Can attack siege walls](https://heroes.thelazy.net/index.php/Siege_walls) ([town 7 list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table)) | Its ranged attack may target a wall section in a siege. | `wallBreaker` | `attacks` (number): throws per action at a wall; reference 1 and 2 ([town 7 list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table), [double attack](https://heroes.thelazy.net/index.php/Double_attack)) | battle | 5 — enemy hero / war machines / walls | Hit chance and wall damage come from the siege brief (T-53). | Tests → `wallBreaker` |
| [Fear](https://heroes.thelazy.net/index.php/Azure_Dragon) | At the start of each enemy unit's turn, a chance that the unit freezes and loses its turn, like bad morale. One roll however many carriers. | `fear` | `chance` (number): percent; reference 10 ([fear](https://heroes.thelazy.net/index.php/Azure_Dragon)) | battle | 2 | Units with `fear`, `fearless` or `undead`, and war machines (stage 5), are not affected ([fear](https://heroes.thelazy.net/index.php/Azure_Dragon)). | Tests → `fear` |
| [Spell damage reduction](https://heroes.thelazy.net/index.php/Spell_damage_reduction) | Damage the unit takes from spells is reduced by a percentage. | `spellDamageReduction` | `percent` (number): reference 50, 75, 85, 95 ([town 3 list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table), [neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)) | battle | 4 — spells | — | Tests → `spellDamageReduction` |
| [Vulnerability](https://heroes.thelazy.net/index.php/Vulnerability) ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table)) | Takes extra damage from the listed spells. | `elementVulnerability` | `spells` (string[]): e.g. `[iceBolt, frostRing]` ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table)). `percent` (number): extra damage; Stopped | battle | 4 — spells | Stopped (multiplier). | Stopped |
| [Magic mirror](https://heroes.thelazy.net/index.php/Faerie_Dragon) ([neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)) | A permanent copy of the mirror spell: a chance to send a hostile spell back at a unit of the caster's side. | `spellReflection` | `chance` (number): Stopped (the mirror spell's number, T-41) | battle | 4 — spells | Stopped (chance). | Stopped |
| [Magic damper](https://heroes.thelazy.net/index.php/Pegasus_and_Silver_Pegasus) / [magic channeler](https://heroes.thelazy.net/index.php/Mage_and_Arch_Mage) | Changes the spell-point cost of one hero's battle spells for the whole battle, if a carrier was there when the battle started. Bonus: existing type `spellCostReduction` −= `amount`, received by the hero of side `side`. | `spellCostModifier` | `amount` (number): points added to each cost; reference +2 for the enemy hero ([magic damper](https://heroes.thelazy.net/index.php/Pegasus_and_Silver_Pegasus)), −2 for the own hero ([magic channeler](https://heroes.thelazy.net/index.php/Mage_and_Arch_Mage)). `side` (string): `"own"` or `"enemy"` | modifier | 4 — spells | It stays after the carriers die. Adventure spells are not changed ([magic channeler](https://heroes.thelazy.net/index.php/Mage_and_Arch_Mage)). The enemy-hero form needs an enemy hero (stage 5). Cost never below 0 (`our value`). | Tests → `spellCostModifier` |
| [Mana drain](https://heroes.thelazy.net/index.php/Wight_and_Wraith) | Each round, each carrier stack takes spell points from the enemy hero. | `manaDrain` | `points` (number): per stack per round; reference 2 ([mana drain](https://heroes.thelazy.net/index.php/Wight_and_Wraith)) | battle | 5 — enemy hero / war machines / walls | It counts per stack ([mana drain](https://heroes.thelazy.net/index.php/Wight_and_Wraith)). Nothing happens without an enemy hero. Never below 0 (`our value`). | Tests → `manaDrain` |
| [Magic channel](https://heroes.thelazy.net/index.php/Imp_and_Familiar) | When the enemy hero casts a spell, the own hero gains a share of its cost, rounded down, once however many carriers. | `manaChannel` | `percent` (number): reference 20 ([magic channel](https://heroes.thelazy.net/index.php/Imp_and_Familiar)) | battle | 5 — enemy hero / war machines / walls | It does not stack and stops when all carriers are dead ([magic channel](https://heroes.thelazy.net/index.php/Imp_and_Familiar)). | Tests → `manaChannel` |
| [Fire shield](https://heroes.thelazy.net/index.php/Efreeti_and_Efreet_Sultan) ([town 4 list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table)) | A permanent copy of the fire-shield spell: an attacker that hits it in melee takes back a share of the damage. | `damageReflect` | `percent` (number): Stopped (the fire-shield spell's number, T-41) | battle | 4 — spells | Fire-immune attackers take none ([spell immunity](https://heroes.thelazy.net/index.php/Spell_immunity)). It comes after life drain ([life drain](https://heroes.thelazy.net/index.php/Vampire_and_Vampire_Lord)). | Stopped |
| [Rebirth](https://heroes.thelazy.net/index.php/Firebird_and_Phoenix) | Once per battle, when the stack is wiped out, a part of it rises again: a fifth of the starting count for sure, and each of the rest with a 20 % chance. | `rebirth` | `percent` (number): the sure share and the per-creature chance; reference 20 ([rebirth](https://heroes.thelazy.net/index.php/Firebird_and_Phoenix)) | battle | 2 | Once per battle ([rebirth](https://heroes.thelazy.net/index.php/Firebird_and_Phoenix)). "Initial stack" is read as the count at battle start (`our value`). | Tests → `rebirth` |
| [Binding](https://heroes.thelazy.net/index.php/Binding) ([town 2 list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table)) | A unit it hits, by attack or retaliation, is held: it cannot move while the binder stays. | `binding` | none | battle | 2 | The bond ends when the binder moves or dies; the reference bug with returning attackers is not copied ([strike and return](https://heroes.thelazy.net/index.php/Harpy_and_Harpy_Hag)). The bound unit may still attack or cast (`our value`). War machines: no effect ([spell immunity](https://heroes.thelazy.net/index.php/Spell_immunity), stage 5). | Tests → `binding` |
| [Resurrection](https://heroes.thelazy.net/index.php/Angel_and_Archangel) / [summon demons](https://heroes.thelazy.net/index.php/Summon_demons) | As its action, a limited number of times per battle, restores fallen creatures to one allied stack with a health amount per caster. With `into`, it instead raises a fully dead allied stack as another creature. | `reviveAlly` | `hpPerCreature` (number): health per caster; reference 100 ([spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)). `casts` (count): reference 1 ([spellcaster](https://heroes.thelazy.net/index.php/Spellcaster)). `into?` (string): creature raised instead; the summoning's numbers are Stopped | battle | 2 | It does not work on undead, non-living units or war machines ([spell immunity](https://heroes.thelazy.net/index.php/Spell_immunity)). It is blocked like a level-4 spell by spell immunity and anti-magic: stage 4 ([spell immunity](https://heroes.thelazy.net/index.php/Spell_immunity)). | Tests → `reviveAlly` |
| [Damage penalty](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) against immune targets | Deals less damage to targets immune to mind spells, or to all magic. | `immuneTargetPenalty` | `immunity` (string): `"mind"` (target has `mindImmunity` or `undead`) or `"magic"` (target has `spellImmunity` with `maxLevel` 5). `percent` (number): damage reduction; reference 50 ([town 9 list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table)) | battle | 2 | — | Tests → `immuneTargetPenalty` |
| [Crystal generation](https://heroes.thelazy.net/index.php/Crystal_generation) ([neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)) | Owning the creature yields a resource every week. Bonus: new type `resourcePerWeek` (subtype `resource`) += `amount`, received by the player who owns the army; read by the weekly income. Amount and condition: Stopped. | `resourcePerWeek` | `resource` (string): resource id; reference crystal ([neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)). `amount` (number): Stopped | adventure | 2 | Stopped (amount, condition). | Stopped |
| [Sandwalker](https://heroes.thelazy.net/index.php/Sandwalker) ([neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)) | The army moves over one terrain without that terrain's extra cost. Bonus: new type `terrainPenaltyRemoval` (subtype terrain), received by the hero leading the army; read by the step cost. Condition: Stopped. | `terrainPenaltyRemoval` | `terrain` (string): terrain id; reference sand ([neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)) | adventure | 2 | Stopped (whether one carrier suffices and what roads do). | Tests → `terrainPenaltyRemoval` |
| [Spying](https://heroes.thelazy.net/index.php/Spying) ([neutral list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table)) | An adventure-map ability of a neutral. Its rule: Stopped. | `spying` | Stopped | adventure | 2 | Stopped. | Stopped |

### Per-creature abilities

One row per creature of the reference edition, 141 rows: 9 towns (numbered as in `creature-balance.md`) × 7 tiers × base and upgrade, plus 15 neutrals (town 0). `+` marks the upgrade. A creature's numbers come from its town's list page, linked in the Source column, and from the page each coverage row links. `—` means no ability. This table proves completeness and stays in the brief only. Our creatures take their own lists.

| Town | Tier | Creature | Abilities | Source |
|---|---|---|---|---|
| 1 | 1 | [Pikeman](https://heroes.thelazy.net/index.php/Pikeman) | chargeImmunity | [list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table) |
| 1 | 1+ | [Halberdier](https://heroes.thelazy.net/index.php/Halberdier) | chargeImmunity | [list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table) |
| 1 | 2 | [Archer](https://heroes.thelazy.net/index.php/Archer) | shooter | [list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table) |
| 1 | 2+ | [Marksman](https://heroes.thelazy.net/index.php/Marksman) | shooter, doubleShot | [list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table) |
| 1 | 3 | [Griffin](https://heroes.thelazy.net/index.php/Griffin) | flying, retaliations(count=2) | [list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table) |
| 1 | 3+ | [Royal Griffin](https://heroes.thelazy.net/index.php/Royal_Griffin) | flying, retaliations(count="unlimited") | [list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table) |
| 1 | 4 | [Swordsman](https://heroes.thelazy.net/index.php/Swordsman) | — | [list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table) |
| 1 | 4+ | [Crusader](https://heroes.thelazy.net/index.php/Crusader) | doubleStrike | [list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table) |
| 1 | 5 | [Monk](https://heroes.thelazy.net/index.php/Monk) | shooter | [list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table) |
| 1 | 5+ | [Zealot](https://heroes.thelazy.net/index.php/Zealot) | shooter, noMeleePenalty | [list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table) |
| 1 | 6 | [Cavalier](https://heroes.thelazy.net/index.php/Cavalier) | chargeBonus | [list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table) |
| 1 | 6+ | [Champion](https://heroes.thelazy.net/index.php/Champion) | chargeBonus | [list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table) |
| 1 | 7 | [Angel](https://heroes.thelazy.net/index.php/Angel) | flying, hatred(creatures=[Devil, Arch Devil], percent=50), moraleAura(value=1, side="own") | [list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table) |
| 1 | 7+ | [Archangel](https://heroes.thelazy.net/index.php/Archangel) | flying, hatred(creatures=[Devil, Arch Devil], percent=50), moraleAura(value=1, side="own"), reviveAlly(hpPerCreature=100, casts=1) | [list](https://heroes.thelazy.net/index.php/Template:Castle_creature_table) |
| 2 | 1 | [Centaur](https://heroes.thelazy.net/index.php/Centaur) | — | [list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table) |
| 2 | 1+ | [Centaur Captain](https://heroes.thelazy.net/index.php/Centaur_Captain) | — | [list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table) |
| 2 | 2 | [Dwarf](https://heroes.thelazy.net/index.php/Dwarf) | magicResistance(percent=20) | [list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table) |
| 2 | 2+ | [Battle Dwarf](https://heroes.thelazy.net/index.php/Battle_Dwarf) | magicResistance(percent=40) | [list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table) |
| 2 | 3 | [Wood Elf](https://heroes.thelazy.net/index.php/Wood_Elf) | shooter | [list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table) |
| 2 | 3+ | [Grand Elf](https://heroes.thelazy.net/index.php/Grand_Elf) | shooter, doubleShot | [list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table) |
| 2 | 4 | [Pegasus](https://heroes.thelazy.net/index.php/Pegasus) | flying, spellCostModifier(amount=2, side="enemy") | [list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table) |
| 2 | 4+ | [Silver Pegasus](https://heroes.thelazy.net/index.php/Silver_Pegasus) | flying, spellCostModifier(amount=2, side="enemy") | [list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table) |
| 2 | 5 | [Dendroid Guard](https://heroes.thelazy.net/index.php/Dendroid_Guard) | binding | [list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table) |
| 2 | 5+ | [Dendroid Soldier](https://heroes.thelazy.net/index.php/Dendroid_Soldier) | binding | [list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table) |
| 2 | 6 | [Unicorn](https://heroes.thelazy.net/index.php/Unicorn) | spellOnHit(spell=[blind], chance=20, schoolLevel=1, power=3), magicResistanceAura(percent=20) | [list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table) |
| 2 | 6+ | [War Unicorn](https://heroes.thelazy.net/index.php/War_Unicorn) | spellOnHit(spell=[blind], chance=20, schoolLevel=1, power=3), magicResistanceAura(percent=20) | [list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table) |
| 2 | 7 | [Green Dragon](https://heroes.thelazy.net/index.php/Green_Dragon) | flying, breath, spellImmunity(maxLevel=3) | [list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table) |
| 2 | 7+ | [Gold Dragon](https://heroes.thelazy.net/index.php/Gold_Dragon) | flying, breath, spellImmunity(maxLevel=4) | [list](https://heroes.thelazy.net/index.php/Template:Rampart_creature_table) |
| 3 | 1 | [Gremlin](https://heroes.thelazy.net/index.php/Gremlin) | — | [list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table) |
| 3 | 1+ | [Master Gremlin](https://heroes.thelazy.net/index.php/Master_Gremlin) | shooter | [list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table) |
| 3 | 2 | [Stone Gargoyle](https://heroes.thelazy.net/index.php/Stone_Gargoyle) | flying, nonLiving | [list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table) |
| 3 | 2+ | [Obsidian Gargoyle](https://heroes.thelazy.net/index.php/Obsidian_Gargoyle) | flying, nonLiving | [list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table) |
| 3 | 3 | [Stone Golem](https://heroes.thelazy.net/index.php/Stone_Golem) | nonLiving, fearless, mindImmunity, spellDamageReduction(percent=50) | [list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table) |
| 3 | 3+ | [Iron Golem](https://heroes.thelazy.net/index.php/Iron_Golem) | nonLiving, fearless, mindImmunity, spellDamageReduction(percent=75) | [list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table) |
| 3 | 4 | [Mage](https://heroes.thelazy.net/index.php/Mage) | shooter, noMeleePenalty, noObstaclePenalty, spellCostModifier(amount=-2, side="own") | [list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table) |
| 3 | 4+ | [Arch Mage](https://heroes.thelazy.net/index.php/Arch_Mage) | shooter, noMeleePenalty, noObstaclePenalty, spellCostModifier(amount=-2, side="own") | [list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table) |
| 3 | 5 | [Genie](https://heroes.thelazy.net/index.php/Genie) | flying, hatred(creatures=[Efreeti, Efreet Sultan], percent=50) | [list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table) |
| 3 | 5+ | [Master Genie](https://heroes.thelazy.net/index.php/Master_Genie) | flying, hatred(creatures=[Efreeti, Efreet Sultan], percent=50), spellcaster(spells=Stopped, casts=3, schoolLevel=2, power=6, target="ally", choice="random") | [list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table) |
| 3 | 6 | [Naga](https://heroes.thelazy.net/index.php/Naga) | noRetaliation | [list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table) |
| 3 | 6+ | [Naga Queen](https://heroes.thelazy.net/index.php/Naga_Queen) | noRetaliation | [list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table) |
| 3 | 7 | [Giant](https://heroes.thelazy.net/index.php/Giant) | mindImmunity | [list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table) |
| 3 | 7+ | [Titan](https://heroes.thelazy.net/index.php/Titan) | shooter, noMeleePenalty, mindImmunity, hatred(creatures=[Black Dragon], percent=50) | [list](https://heroes.thelazy.net/index.php/Template:Tower_creature_table) |
| 4 | 1 | [Imp](https://heroes.thelazy.net/index.php/Imp) | — | [list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table) |
| 4 | 1+ | [Familiar](https://heroes.thelazy.net/index.php/Familiar) | manaChannel(percent=20) | [list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table) |
| 4 | 2 | [Gog](https://heroes.thelazy.net/index.php/Gog) | shooter | [list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table) |
| 4 | 2+ | [Magog](https://heroes.thelazy.net/index.php/Magog) | shooter, areaShot(radius=1, livingOnly=false) | [list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table) |
| 4 | 3 | [Hell Hound](https://heroes.thelazy.net/index.php/Hell_Hound) | — | [list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table) |
| 4 | 3+ | [Cerberus](https://heroes.thelazy.net/index.php/Cerberus) | noRetaliation, frontArcAttack | [list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table) |
| 4 | 4 | [Demon](https://heroes.thelazy.net/index.php/Demon) | — | [list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table) |
| 4 | 4+ | [Horned Demon](https://heroes.thelazy.net/index.php/Horned_Demon) | — | [list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table) |
| 4 | 5 | [Pit Fiend](https://heroes.thelazy.net/index.php/Pit_Fiend) | — | [list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table) |
| 4 | 5+ | [Pit Lord](https://heroes.thelazy.net/index.php/Pit_Lord) | reviveAlly(hpPerCreature=Stopped, casts=Stopped, into=Demon) | [list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table) |
| 4 | 6 | [Efreeti](https://heroes.thelazy.net/index.php/Efreeti) | flying, spellImmunity(schools=[fire]), hatred(creatures=[Genie, Master Genie], percent=50) | [list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table) |
| 4 | 6+ | [Efreet Sultan](https://heroes.thelazy.net/index.php/Efreet_Sultan) | flying, spellImmunity(schools=[fire]), hatred(creatures=[Genie, Master Genie], percent=50), damageReflect(percent=Stopped) | [list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table) |
| 4 | 7 | [Devil](https://heroes.thelazy.net/index.php/Devil) | flying, noRetaliation, luckAura(value=-1, side="enemy"), hatred(creatures=[Angel, Archangel], percent=50) | [list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table) |
| 4 | 7+ | [Arch Devil](https://heroes.thelazy.net/index.php/Arch_Devil) | flying, noRetaliation, luckAura(value=-1, side="enemy"), hatred(creatures=[Angel, Archangel], percent=50) | [list](https://heroes.thelazy.net/index.php/Template:Inferno_creature_table) |
| 5 | 1 | [Skeleton](https://heroes.thelazy.net/index.php/Skeleton) | undead, mindImmunity | [list](https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table) |
| 5 | 1+ | [Skeleton Warrior](https://heroes.thelazy.net/index.php/Skeleton_Warrior) | undead, mindImmunity | [list](https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table) |
| 5 | 2 | [Walking Dead](https://heroes.thelazy.net/index.php/Walking_Dead) | undead, mindImmunity | [list](https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table) |
| 5 | 2+ | [Zombie](https://heroes.thelazy.net/index.php/Zombie) | undead, mindImmunity, spellOnHit(spell=[disease], chance=Stopped, schoolLevel=Stopped) | [list](https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table) |
| 5 | 3 | [Wight](https://heroes.thelazy.net/index.php/Wight) | undead, mindImmunity, flying, regeneration | [list](https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table) |
| 5 | 3+ | [Wraith](https://heroes.thelazy.net/index.php/Wraith) | undead, mindImmunity, flying, regeneration, manaDrain(points=2) | [list](https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table) |
| 5 | 4 | [Vampire](https://heroes.thelazy.net/index.php/Vampire) | undead, mindImmunity, flying, noRetaliation | [list](https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table) |
| 5 | 4+ | [Vampire Lord](https://heroes.thelazy.net/index.php/Vampire_Lord) | undead, mindImmunity, flying, noRetaliation, lifeDrain | [list](https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table) |
| 5 | 5 | [Lich](https://heroes.thelazy.net/index.php/Lich) | undead, mindImmunity, shooter, areaShot(radius=1, livingOnly=true) | [list](https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table) |
| 5 | 5+ | [Power Lich](https://heroes.thelazy.net/index.php/Power_Lich) | undead, mindImmunity, shooter, areaShot(radius=1, livingOnly=true) | [list](https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table) |
| 5 | 6 | [Black Knight](https://heroes.thelazy.net/index.php/Black_Knight) | undead, mindImmunity, spellOnHit(spell=[curse], chance=20, schoolLevel=2, power=3) | [list](https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table) |
| 5 | 6+ | [Dread Knight](https://heroes.thelazy.net/index.php/Dread_Knight) | undead, mindImmunity, spellOnHit(spell=[curse], chance=20, schoolLevel=2, power=3), deathBlow(chance=20) | [list](https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table) |
| 5 | 7 | [Bone Dragon](https://heroes.thelazy.net/index.php/Bone_Dragon) | undead, mindImmunity, flying, moraleAura(value=-1, side="enemy") | [list](https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table) |
| 5 | 7+ | [Ghost Dragon](https://heroes.thelazy.net/index.php/Ghost_Dragon) | undead, mindImmunity, flying, moraleAura(value=-1, side="enemy"), spellOnHit(spell=[aging], chance=Stopped, schoolLevel=Stopped) | [list](https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table) |
| 6 | 1 | [Troglodyte](https://heroes.thelazy.net/index.php/Troglodyte) | spellImmunity(spells=[blind, petrify]) | [list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table) |
| 6 | 1+ | [Infernal Troglodyte](https://heroes.thelazy.net/index.php/Infernal_Troglodyte) | spellImmunity(spells=[blind, petrify]) | [list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table) |
| 6 | 2 | [Harpy](https://heroes.thelazy.net/index.php/Harpy) | flying, strikeAndReturn | [list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table) |
| 6 | 2+ | [Harpy Hag](https://heroes.thelazy.net/index.php/Harpy_Hag) | flying, strikeAndReturn, noRetaliation | [list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table) |
| 6 | 3 | [Beholder](https://heroes.thelazy.net/index.php/Beholder) | shooter, noMeleePenalty | [list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table) |
| 6 | 3+ | [Evil Eye](https://heroes.thelazy.net/index.php/Evil_Eye) | shooter, noMeleePenalty | [list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table) |
| 6 | 4 | [Medusa](https://heroes.thelazy.net/index.php/Medusa) | shooter, noMeleePenalty, spellOnHit(spell=[petrify], chance=Stopped, schoolLevel=Stopped) | [list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table) |
| 6 | 4+ | [Medusa Queen](https://heroes.thelazy.net/index.php/Medusa_Queen) | shooter, noMeleePenalty, spellOnHit(spell=[petrify], chance=Stopped, schoolLevel=Stopped) | [list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table) |
| 6 | 5 | [Minotaur](https://heroes.thelazy.net/index.php/Minotaur) | minimumMorale(value=1) | [list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table) |
| 6 | 5+ | [Minotaur King](https://heroes.thelazy.net/index.php/Minotaur_King) | minimumMorale(value=1) | [list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table) |
| 6 | 6 | [Manticore](https://heroes.thelazy.net/index.php/Manticore) | flying | [list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table) |
| 6 | 6+ | [Scorpicore](https://heroes.thelazy.net/index.php/Scorpicore) | flying, spellOnHit(spell=[paralyze], chance=Stopped, schoolLevel=Stopped) | [list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table) |
| 6 | 7 | [Red Dragon](https://heroes.thelazy.net/index.php/Red_Dragon) | flying, breath, spellImmunity(maxLevel=3) | [list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table) |
| 6 | 7+ | [Black Dragon](https://heroes.thelazy.net/index.php/Black_Dragon) | flying, breath, spellImmunity(maxLevel=5), hatred(creatures=[Titan], percent=50) | [list](https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table) |
| 7 | 1 | [Goblin](https://heroes.thelazy.net/index.php/Goblin) | — | [list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table) |
| 7 | 1+ | [Hobgoblin](https://heroes.thelazy.net/index.php/Hobgoblin) | — | [list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table) |
| 7 | 2 | [Wolf Rider](https://heroes.thelazy.net/index.php/Wolf_Rider) | — | [list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table) |
| 7 | 2+ | [Wolf Raider](https://heroes.thelazy.net/index.php/Wolf_Raider) | doubleStrike | [list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table) |
| 7 | 3 | [Orc](https://heroes.thelazy.net/index.php/Orc) | shooter | [list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table) |
| 7 | 3+ | [Orc Chieftain](https://heroes.thelazy.net/index.php/Orc_Chieftain) | shooter | [list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table) |
| 7 | 4 | [Ogre](https://heroes.thelazy.net/index.php/Ogre) | — | [list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table) |
| 7 | 4+ | [Ogre Mage](https://heroes.thelazy.net/index.php/Ogre_Mage) | spellcaster(spells=[bloodlust], casts=3, schoolLevel=2, power=6, target="ally", choice="fixed") | [list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table) |
| 7 | 5 | [Roc](https://heroes.thelazy.net/index.php/Roc) | flying | [list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table) |
| 7 | 5+ | [Thunderbird](https://heroes.thelazy.net/index.php/Thunderbird) | flying, spellOnHit(spell=[lightningStrike], chance=20) | [list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table) |
| 7 | 6 | [Cyclops](https://heroes.thelazy.net/index.php/Cyclops) | shooter, wallBreaker(attacks=1) | [list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table) |
| 7 | 6+ | [Cyclops King](https://heroes.thelazy.net/index.php/Cyclops_King) | shooter, wallBreaker(attacks=2) | [list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table) |
| 7 | 7 | [Behemoth](https://heroes.thelazy.net/index.php/Behemoth) | defenseReduction(percent=40) | [list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table) |
| 7 | 7+ | [Ancient Behemoth](https://heroes.thelazy.net/index.php/Ancient_Behemoth) | defenseReduction(percent=80) | [list](https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table) |
| 8 | 1 | [Gnoll](https://heroes.thelazy.net/index.php/Gnoll) | — | [list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table) |
| 8 | 1+ | [Gnoll Marauder](https://heroes.thelazy.net/index.php/Gnoll_Marauder) | — | [list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table) |
| 8 | 2 | [Lizardman](https://heroes.thelazy.net/index.php/Lizardman) | shooter | [list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table) |
| 8 | 2+ | [Lizard Warrior](https://heroes.thelazy.net/index.php/Lizard_Warrior) | shooter | [list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table) |
| 8 | 3 | [Serpent Fly](https://heroes.thelazy.net/index.php/Serpent_Fly) | flying, spellOnHit(spell=[dispelBeneficial], chance=100, schoolLevel=2) | [list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table) |
| 8 | 3+ | [Dragon Fly](https://heroes.thelazy.net/index.php/Dragon_Fly) | flying, spellOnHit(spell=[dispelBeneficial, weakness], chance=100, schoolLevel=2, power=3) | [list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table) |
| 8 | 4 | [Basilisk](https://heroes.thelazy.net/index.php/Basilisk) | spellOnHit(spell=[petrify], chance=Stopped, schoolLevel=Stopped) | [list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table) |
| 8 | 4+ | [Greater Basilisk](https://heroes.thelazy.net/index.php/Greater_Basilisk) | spellOnHit(spell=[petrify], chance=Stopped, schoolLevel=Stopped) | [list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table) |
| 8 | 5 | [Gorgon](https://heroes.thelazy.net/index.php/Gorgon) | — | [list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table) |
| 8 | 5+ | [Mighty Gorgon](https://heroes.thelazy.net/index.php/Mighty_Gorgon) | deathStare(percent=10) | [list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table) |
| 8 | 6 | [Wyvern](https://heroes.thelazy.net/index.php/Wyvern) | flying | [list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table) |
| 8 | 6+ | [Wyvern Monarch](https://heroes.thelazy.net/index.php/Wyvern_Monarch) | flying, spellOnHit(spell=[poison], chance=30, onRetaliation=true) | [list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table) |
| 8 | 7 | [Hydra](https://heroes.thelazy.net/index.php/Hydra) | noRetaliation, attackAllAdjacent | [list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table) |
| 8 | 7+ | [Chaos Hydra](https://heroes.thelazy.net/index.php/Chaos_Hydra) | noRetaliation, attackAllAdjacent | [list](https://heroes.thelazy.net/index.php/Template:Fortress_creature_table) |
| 9 | 1 | [Pixie](https://heroes.thelazy.net/index.php/Pixie) | flying | [list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) |
| 9 | 1+ | [Sprite](https://heroes.thelazy.net/index.php/Sprite) | flying, noRetaliation | [list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) |
| 9 | 2 | [Air Elemental](https://heroes.thelazy.net/index.php/Air_Elemental) | fearless, nonLiving, mindImmunity, spellImmunity(spells=[meteorShower]), elementVulnerability(spells=[lightningBolt, chainLightning, armageddon], percent=Stopped), hatred(creatures=[Earth Elemental, Magma Elemental], percent=100) | [list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) |
| 9 | 2+ | [Storm Elemental](https://heroes.thelazy.net/index.php/Storm_Elemental) | shooter, fearless, nonLiving, mindImmunity, spellImmunity(spells=[meteorShower]), elementVulnerability(spells=[lightningBolt, chainLightning, armageddon], percent=Stopped), hatred(creatures=[Earth Elemental, Magma Elemental], percent=100), spellcaster(spells=[protectionFromAir], casts=3, schoolLevel=2, power=6, target="ally", choice="fixed") | [list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) |
| 9 | 3 | [Water Elemental](https://heroes.thelazy.net/index.php/Water_Elemental) | fearless, nonLiving, mindImmunity, spellImmunity(spells=[iceBolt, frostRing]), elementVulnerability(spells=[fireball, inferno, armageddon], percent=Stopped), hatred(creatures=[Fire Elemental, Energy Elemental], percent=100) | [list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) |
| 9 | 3+ | [Ice Elemental](https://heroes.thelazy.net/index.php/Ice_Elemental) | shooter, fearless, nonLiving, mindImmunity, spellImmunity(spells=[iceBolt, frostRing]), elementVulnerability(spells=[fireball, inferno, armageddon], percent=Stopped), hatred(creatures=[Fire Elemental, Energy Elemental], percent=100), spellcaster(spells=[protectionFromWater], casts=3, schoolLevel=2, power=6, target="ally", choice="fixed") | [list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) |
| 9 | 4 | [Fire Elemental](https://heroes.thelazy.net/index.php/Fire_Elemental) | fearless, nonLiving, mindImmunity, spellImmunity(schools=[fire]), elementVulnerability(spells=[iceBolt, frostRing], percent=Stopped), hatred(creatures=[Water Elemental, Ice Elemental], percent=100) | [list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) |
| 9 | 4+ | [Energy Elemental](https://heroes.thelazy.net/index.php/Energy_Elemental) | flying, fearless, nonLiving, mindImmunity, spellImmunity(schools=[fire]), elementVulnerability(spells=[iceBolt, frostRing], percent=Stopped), hatred(creatures=[Water Elemental, Ice Elemental], percent=100), spellcaster(spells=[protectionFromFire], casts=3, schoolLevel=2, power=6, target="ally", choice="fixed") | [list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) |
| 9 | 5 | [Earth Elemental](https://heroes.thelazy.net/index.php/Earth_Elemental) | fearless, nonLiving, mindImmunity, spellImmunity(spells=[lightningBolt, chainLightning, armageddon]), elementVulnerability(spells=[meteorShower], percent=Stopped), hatred(creatures=[Air Elemental, Storm Elemental], percent=100) | [list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) |
| 9 | 5+ | [Magma Elemental](https://heroes.thelazy.net/index.php/Magma_Elemental) | fearless, nonLiving, mindImmunity, spellImmunity(spells=[lightningBolt, chainLightning, armageddon]), elementVulnerability(spells=[meteorShower], percent=Stopped), hatred(creatures=[Air Elemental, Storm Elemental], percent=100), spellcaster(spells=[protectionFromEarth], casts=3, schoolLevel=2, power=6, target="ally", choice="fixed") | [list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) |
| 9 | 6 | [Psychic Elemental](https://heroes.thelazy.net/index.php/Psychic_Elemental) | fearless, nonLiving, mindImmunity, noRetaliation, attackAllAdjacent, immuneTargetPenalty(immunity="mind", percent=50) | [list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) |
| 9 | 6+ | [Magic Elemental](https://heroes.thelazy.net/index.php/Magic_Elemental) | fearless, nonLiving, mindImmunity, noRetaliation, attackAllAdjacent, spellImmunity(maxLevel=5), immuneTargetPenalty(immunity="magic", percent=50) | [list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) |
| 9 | 7 | [Firebird](https://heroes.thelazy.net/index.php/Firebird) | flying, breath, spellImmunity(schools=[fire]) | [list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) |
| 9 | 7+ | [Phoenix](https://heroes.thelazy.net/index.php/Phoenix) | flying, breath, spellImmunity(schools=[fire]), rebirth(percent=20) | [list](https://heroes.thelazy.net/index.php/Template:Conflux_creature_table) |
| 0 | 1 | [Peasant](https://heroes.thelazy.net/index.php/Peasant) | — | [list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) |
| 0 | 1 | [Halfling](https://heroes.thelazy.net/index.php/Halfling) | shooter; positive luck Stopped (see What we change and why) | [list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) |
| 0 | 2 | [Boar](https://heroes.thelazy.net/index.php/Boar) | — | [list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) |
| 0 | 2 | [Rogue](https://heroes.thelazy.net/index.php/Rogue) | spying (Stopped) | [list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) |
| 0 | 3 | [Mummy](https://heroes.thelazy.net/index.php/Mummy) | undead, mindImmunity, spellOnHit(spell=[curse], chance=25, schoolLevel=2, power=3) | [list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) |
| 0 | 3 | [Nomad](https://heroes.thelazy.net/index.php/Nomad) | terrainPenaltyRemoval(terrain="sand") | [list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) |
| 0 | 4 | [Sharpshooter](https://heroes.thelazy.net/index.php/Sharpshooter) | shooter, noRangePenalty, noObstaclePenalty | [list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) |
| 0 | 5 | [Troll](https://heroes.thelazy.net/index.php/Troll) | regeneration | [list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) |
| 0 | 5 | [Gold Golem](https://heroes.thelazy.net/index.php/Gold_Golem) | nonLiving, fearless, mindImmunity, spellDamageReduction(percent=85) | [list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) |
| 0 | 6 | [Diamond Golem](https://heroes.thelazy.net/index.php/Diamond_Golem) | nonLiving, fearless, mindImmunity, spellDamageReduction(percent=95) | [list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) |
| 0 | 6 | [Enchanter](https://heroes.thelazy.net/index.php/Enchanter) | shooter, noMeleePenalty, noObstaclePenalty, spellcaster(spells=Stopped, casts="unlimited", schoolLevel=3, power=3, target=Stopped, choice="random", mass=true, cooldown=3, freeAction=true) | [list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) |
| 0 | 7 | [Faerie Dragon](https://heroes.thelazy.net/index.php/Faerie_Dragon) | flying, spellcaster(spells=Stopped, casts=5, schoolLevel=2, power=5, powerPerCreature=true, target=Stopped, choice="random"), spellReflection(chance=Stopped) | [list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) |
| 0 | 7 | [Rust Dragon](https://heroes.thelazy.net/index.php/Rust_Dragon) | flying, breath, spellOnHit(spell=[acidBreath], chance=Stopped, schoolLevel=Stopped) | [list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) |
| 0 | 7 | [Crystal Dragon](https://heroes.thelazy.net/index.php/Crystal_Dragon) | magicResistance(percent=20), resourcePerWeek(resource="crystal", amount=Stopped) | [list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) |
| 0 | 7 | [Azure Dragon](https://heroes.thelazy.net/index.php/Azure_Dragon) | flying, breath, fear(chance=10), spellImmunity(maxLevel=3) | [list](https://heroes.thelazy.net/index.php/Template:Neutral_creature_table) |

## Tests

One expected-value case per id. Inputs are `example`. Reference numbers use the brief's values and carry `// brief: docs/mechanics/creature-abilities.md#coverage` in the test. Stage-2 ids go to `src/game/battle/abilities.test.ts`, or to `src/game/bonus/abilities.test.ts` for the `modifier` and `adventure` rows. An id whose rule is not built yet stays in `DEFERRED_ABILITIES`; the list is empty now. A random roll is forced with the `rngStateFor` fixture. "Damage 20" means a base damage of 20 with no other term.

| Id | Situation (`example`) | Expected |
|---|---|---|
| `flying` | Speed 7 (five steps); the straight path to a hex 4 away is blocked by two enemy stacks | the flier reaches it; a walker with the same speed cannot |
| `shooter` | 12 shots, target 5 hexes away; then an enemy moves next to it | first: a ranged attack, 11 shots left; second: only melee is legal; with 0 shots, only melee |
| `noMeleePenalty` | A shooter with damage 20 attacks in melee | 20 (without the ability: 10) |
| `noRangePenalty` | Damage 20, target beyond the range limit of `core-numbers.md` | 20 (without: 10) |
| `noObstaclePenalty` | Stage 5: damage 20, shot across a wall | 20 (without: the siege brief's reduced value) |
| `doubleShot` | 12 shots, target survives the first shot | two shots, 10 shots left, no retaliation; with an enemy adjacent, one melee blow |
| `doubleStrike` | 10 attackers strike; the retaliation kills 4 | the second blow is dealt by 6 attackers, after the retaliation |
| `strikeAndReturn` | Starts on hex S, attacks a target 4 hexes away, the target retaliates | it takes the retaliation and ends its turn on S |
| `noRetaliation` | Attacks a defender with 1 retaliation left | no retaliation; the defender still has 1, and a second attacker is retaliated |
| `retaliations` | `count = 2`; three melee attacks on it in one round | 2 retaliations; with `"unlimited"`, 3 |
| `attackAllAdjacent` | Three enemies and one ally next to it; it attacks one enemy | three enemies damaged, the ally untouched, at most one retaliation (from the chosen target) |
| `frontArcAttack` | Stopped | Stopped |
| `breath` | Attacks a target; an allied stack stands on the hex behind it in line | both take damage, computed separately; a two-hex target spanning both hexes takes it once |
| `areaShot` | `radius = 1`; around the target: 2 enemies, 1 ally, 1 undead enemy | `livingOnly = false`: 5 units hit (target, 2 enemies, ally, undead); `true`: the undead is skipped, 4 hit |
| `fearless` | Army morale +3; a fear roll forced to hit | morale 0, no extra turn, it still acts |
| `undead` | Army with one undead and one living stack | living stack morale −1; undead morale 0 and no roll; a life drain on the undead heals 0 |
| `nonLiving` | A death stare with 15 attackers and all rolls forced to hit, on a `nonLiving` stack | 0 kills; a life drain on it heals 0 |
| `mindImmunity` | Stage 4: a mind spell cast on it | refused, no effect |
| `spellImmunity` | `maxLevel = 3`: a level-3 and a level-4 spell | level 3: no effect; level 4: applies; `schools = [fire]`: every fire spell refused |
| `magicResistance` | `percent = 20`, hostile spell; roll 0.19, then 0.20 | first resisted, second applies |
| `magicResistanceAura` | `percent = 20`; an own unit next to the carrier, the carrier itself, a second carrier next to the same unit | the neighbour has `magicResistance` 20, the carrier 0, and with two carriers still 20 |
| `moraleAura` | `value = 1, side = "own"`, base morale 0; two carrier stacks; a `fearless` unit | every own unit +1 (not +2); the fearless unit stays 0 |
| `luckAura` | `value = −1, side = "enemy"`, enemy luck 0 | every enemy unit −1 |
| `minimumMorale` | `value = 1`; morale −2, then +2 | 1, then 2 |
| `defenseReduction` | `percent = 40`, target defense 15; then `percent = 80` | defense used 9, then 3; after the attack the target's defense is 15 again |
| `regeneration` | Max health 40, top creature at 5 at its turn start; another stack at 20 of max 100 | 40 (capped), and 70; no dead creature raised |
| `lifeDrain` | Max health 40, start count 10, now 7 with top at 20; deals 70 damage | pool 260 + 70 = 330: count 9, top 10; with 400 damage on a target of 30 total health, only 30 is drained |
| `deathBlow` | `chance = 20`, damage 20; roll 0.10, then 0.50 | 40, then 20 |
| `deathStare` | `percent = 10`, 15 attackers, rolls forced so that 3 hit | 2 kills (cap ceil(1.5) = 2) |
| `spellOnHit` | Poison `chance = 30`, roll 0.29; target listed max health 100 | poisoned; max health 90, 80, 70 over 3 rounds; a second poisoning stops at 50; roll 0.30: no poison |
| `spellcaster` | `spells = [bloodlust], casts = 3, power = 6` | three casts are legal and the fourth is refused; the effect lasts 6 rounds |
| `hatred` | `percent = 50`, damage 20 against a listed creature and against another | 30 and 20 |
| `chargeBonus` | Damage 20, moves 6 hexes then attacks | 27; against a `chargeImmunity` unit 20; as a retaliation 20 |
| `chargeImmunity` | A `chargeBonus` attacker moves 6 hexes and attacks it | damage 20 (no +36 %) |
| `wallBreaker` | Stage 5: `attacks = 2`, targets a wall section | two throws resolved |
| `fear` | `chance = 10`; an enemy unit's turn starts; roll 0.05, then 0.50; an undead enemy with roll 0.05 | it loses its turn, then it acts; the undead acts |
| `spellDamageReduction` | `percent = 50`, a spell deals 100 | 50 |
| `elementVulnerability` | Stopped | Stopped |
| `spellReflection` | Stopped | Stopped |
| `spellCostModifier` | Own `amount = −2`: spell cost 10; enemy `amount = 2`: the enemy's cost 10; all carriers die mid-battle | 8; 12; still 8 and 12 afterwards |
| `manaDrain` | Stage 5: `points = 2`, two carrier stacks, enemy hero mana 20 | 16 after one round; at 1 mana, 0 |
| `manaChannel` | Stage 5: `percent = 20`, the enemy hero casts for 24, two carrier stacks | own hero +4 (floor 4.8), once |
| `damageReflect` | Stopped | Stopped |
| `rebirth` | `percent = 20`, start count 4, wiped out; the 4 rolls give 0.10, 0.50, 0.15, 0.90 | 0 sure + 2 rolled = 2 reborn; start count 10: 2 sure, 8 rolled; a second wipe-out: no rebirth |
| `binding` | The binder retaliates against an attacker that survives | the attacker cannot move on its next turn; after the binder moves, it can |
| `reviveAlly` | `hpPerCreature = 100, casts = 1`, 3 casters; target max health 25, start count 10, now 6 at full health | 300 health: back to 10 (capped); a second cast is refused |
| `immuneTargetPenalty` | `immunity = "mind", percent = 50`, damage 40 against a `mindImmunity` target and against another | 20 and 40 |
| `resourcePerWeek` | Stopped | Stopped |
| `terrainPenaltyRemoval` | `terrain = "sand"`: a step on sand | costs as a step on terrain without penalty (`core-numbers.md`); the condition is Stopped |
| `spying` | Stopped | Stopped |

## Sources

Study line of T-20: `Creature_abilities`, `Creatures` and the creature pages. Both named pages are redirects, and both were opened. The creature pages are covered by the town and neutral list pages plus each member page opened below.

**Counts.** The list of creatures holds **141** creatures of the reference edition: 9 towns × 7 tiers × base and upgrade = 126, plus 15 neutrals. That is the per-creature table's row count. It also holds **49** creatures of the later edition only, which are left out: 45 in three later-edition towns and 4 neutrals, named under *Reference edition vs later edition*.

Pages read (53 loads: 39 with content and 14 redirect stubs; raw text via `?action=raw` unless marked):

- Study line: https://heroes.thelazy.net/index.php/Creature_abilities (redirects to the spell immunity page), https://heroes.thelazy.net/index.php/Creatures (redirects to the list of creatures), https://heroes.thelazy.net/index.php/List_of_creatures (raw, and once rendered to read the later-edition tables)
- Ability lists: https://heroes.thelazy.net/index.php/Special_ability, https://heroes.thelazy.net/index.php/Spell_immunity
- Town and neutral list pages: https://heroes.thelazy.net/index.php/Template:Castle_creature_table, https://heroes.thelazy.net/index.php/Template:Rampart_creature_table, https://heroes.thelazy.net/index.php/Template:Tower_creature_table, https://heroes.thelazy.net/index.php/Template:Inferno_creature_table, https://heroes.thelazy.net/index.php/Template:Necropolis_creature_table, https://heroes.thelazy.net/index.php/Template:Dungeon_creature_table, https://heroes.thelazy.net/index.php/Template:Stronghold_creature_table, https://heroes.thelazy.net/index.php/Template:Fortress_creature_table, https://heroes.thelazy.net/index.php/Template:Conflux_creature_table, https://heroes.thelazy.net/index.php/Template:Neutral_creature_table
- Ability pages: https://heroes.thelazy.net/index.php/Spellcaster, https://heroes.thelazy.net/index.php/Hate, https://heroes.thelazy.net/index.php/Breath_attack, https://heroes.thelazy.net/index.php/Regeneration, https://heroes.thelazy.net/index.php/Poisonous, https://heroes.thelazy.net/index.php/Undead, https://heroes.thelazy.net/index.php/Morale, https://heroes.thelazy.net/index.php/Double_attack, https://heroes.thelazy.net/index.php/Retaliation
- Redirect stubs, each followed to the creature page below: https://heroes.thelazy.net/index.php/Death_blow, https://heroes.thelazy.net/index.php/Life_drain, https://heroes.thelazy.net/index.php/Strike_and_return, https://heroes.thelazy.net/index.php/Aura_of_magic_resistance, https://heroes.thelazy.net/index.php/Death_stare, https://heroes.thelazy.net/index.php/Fireball_attack, https://heroes.thelazy.net/index.php/Jousting, https://heroes.thelazy.net/index.php/Rebirth, https://heroes.thelazy.net/index.php/Magic_damper, https://heroes.thelazy.net/index.php/Magic_channeler, https://heroes.thelazy.net/index.php/Magic_channel, https://heroes.thelazy.net/index.php/Mana_drain
- Creature pages (ability sections): https://heroes.thelazy.net/index.php/Serpent_Fly_and_Dragon_Fly, https://heroes.thelazy.net/index.php/Black_Knight_and_Dread_Knight, https://heroes.thelazy.net/index.php/Vampire_and_Vampire_Lord, https://heroes.thelazy.net/index.php/Behemoth_and_Ancient_Behemoth, https://heroes.thelazy.net/index.php/Harpy_and_Harpy_Hag, https://heroes.thelazy.net/index.php/Unicorn_and_War_Unicorn, https://heroes.thelazy.net/index.php/Gorgon_and_Mighty_Gorgon, https://heroes.thelazy.net/index.php/Gog_and_Magog, https://heroes.thelazy.net/index.php/Azure_Dragon, https://heroes.thelazy.net/index.php/Cavalier_and_Champion, https://heroes.thelazy.net/index.php/Firebird_and_Phoenix, https://heroes.thelazy.net/index.php/Pegasus_and_Silver_Pegasus, https://heroes.thelazy.net/index.php/Mage_and_Arch_Mage, https://heroes.thelazy.net/index.php/Imp_and_Familiar, https://heroes.thelazy.net/index.php/Wight_and_Wraith
- Opened while looking for a combined ability table (it has none): https://heroes.thelazy.net/index.php/Comparison_of_Level_6_Creatures
- Read later, to give golems and elementals `mindImmunity` (4 more loads, not counted above): https://heroes.thelazy.net/index.php/Mind_spell, https://heroes.thelazy.net/index.php/Template:Elementals, https://heroes.thelazy.net/index.php/Template:Golems, and https://heroes.thelazy.net/index.php/Spell_immunity again (its mind-spell exceptions for the elemental and golem columns)

The links in the coverage table's first column name each ability's own wiki page. Pages that this list does not name were not opened, and no fact in this brief rests on them.

Project files read: `docs/mechanics/creature-balance.md` (town numbering, strong abilities), `docs/mechanics/bonus-system.md` and `src/game/core/types.ts` (`BONUS_TYPES`), `src/game/content/abilities.ts` (`STRONG_ABILITIES`), `src/game/testing/balanceMethod.ts` (ability weight keys), `PROJECT.md` §9 (source catalogue).

// The figure of every creature lies in an atlas of its own: public/assets/creatures/<id>.{webp,json}, packed by
// scripts/pack-creature.mjs, with the stance for the map in public/assets/creatures/map/<id>.{webp,json}. An id the game
// does not know is ignored (creatureFigures in sprites.ts reads the table).

/** `projectile`: the frame of the thing it shoots; left out, it shoots what the base of its line shoots. */
export const CREATURE_ATLASES: Record<string, { projectile?: string }> = {
  // The Order: every line from its base, then the onslaught, then the fortitude.
  slinger: {}, hurler: {}, accurateHurler: {}, fireHurler: {}, shieldSlinger: {}, watchSlinger: {}, slingerForeman: {},
  shieldbearer: {}, spearman: {}, halberdier: {}, duellist: {}, ironclad: {}, lineGuard: {}, unbreakable: {},
  wolfhound: {}, warhound: {}, dawnHound: {}, sunHound: {}, watchdog: {}, chainDog: {}, houndLeader: {},
  crossbowman: {}, siegeCrossbowman: {}, masterCrossbowman: {}, dawnCrossbowman: {}, heavyCrossbowman: {}, paviseBearer: {}, shooterCaptain: {},
  standardBearer: {}, vanguardBearer: {}, commander: {}, lineMarshal: {}, guardCaptain: {}, bannerKeeper: {}, dawnVoice: {},
  templar: {}, paladin: {}, dawnKnight: {}, punishingKnight: {}, oathkeeper: {}, faithShield: {}, lightbearer: {},
  sunLion: {}, giantLion: {}, fireManeLion: {}, skyLion: {}, guardianLion: {}, stoneManeLion: {}, bulwarkLion: {},
  // The Forest.
  hornetSwarm: {}, poisonSwarm: {}, bloodSwarm: {}, stormSwarm: {}, royalSwarm: {}, denseSwarm: {}, eternalSwarm: {},
  falconer: {}, masterFalconer: {}, eagler: {}, hawkMaster: {}, forestFalconer: {}, watchFalconer: {}, birdLord: {},
  boar: {}, tusker: {}, ironBoar: {}, giantBoar: {}, bristleback: {}, seasonedBoar: {}, indomitableBoar: {},
  brownBear: {}, rogueBear: {}, caveBear: {}, ancientBear: {}, stoneBear: {}, sleepingMountain: {}, mossBear: {},
  druid: {}, thornDruid: {}, thunderDruid: {}, stormDruid: {}, archdruid: {}, groveKeeper: {}, forestSpeaker: {},
  werewolf: {}, packLeader: {}, greyHunter: {}, werewolfPrince: {}, moonWerewolf: {}, oldWerewolf: {}, cursedLeader: {},
  emeraldSerpent: {}, fangedSerpent: {}, stormSerpent: {}, progenitorSerpent: {}, ancientSerpent: {}, scalySerpent: {}, eternitySerpent: {},
  // The neutral creatures and the summoned spirits.
  militia: {}, archer: {}, swordsman: {}, bandit: {}, cultist: {}, sentinel: {}, marauder: {}, warden: {}, boneWarrior: {}, airSpirit: {}, fireSpirit: {}, earthSpirit: {}, waterSpirit: {},
};

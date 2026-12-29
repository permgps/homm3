// Sound effects and music via HTMLAudioElement. Browsers block audio until the
// first user gesture, so music starts on the first click.
import type { School } from "../game";
import { TOWN_ART } from "../render/sprites";

const BASE = import.meta.env.BASE_URL;

/** What a creature sounds like when it is hit or dies. */
export type CreatureSoundKind = "human" | "beast" | "flier" | "large" | "undead";

export type Sfx =
  | "step"
  | "coins"
  | "wood"
  | "ore"
  | "pickup"
  | "door"
  | "page"
  | "chest"
  | "click"
  | "confirm"
  | "error"
  | "open"
  | "close"
  | "monster"
  | "battle"
  | "magic"
  | "recruit"
  | "build"
  | "levelUp"
  | "castAir"
  | "castEarth"
  | "castFire"
  | "castWater"
  | "breathFire"
  | "breathIce"
  | "breathAcid"
  | "burn"
  | `hit_${CreatureSoundKind}`
  | `death_${CreatureSoundKind}`;

/** The files of each sound (without `.mp3`) under public/assets/sfx, or under public when the name has a folder; a sound with several files rotates through them. */
export const SFX_FILES: Record<Sfx, string[]> = {
  step: ["step00", "step01", "step02", "step03", "step04"],
  coins: ["coins"],
  wood: ["wood"],
  ore: ["ore"],
  pickup: ["pickup"],
  door: ["door"],
  page: ["page"],
  chest: ["chest"],
  click: ["click"],
  confirm: ["confirm"],
  error: ["error"],
  open: ["open"],
  close: ["close"],
  monster: ["monster"],
  battle: ["battle"],
  magic: ["magic"],
  recruit: ["recruit"],
  build: ["build"],
  levelUp: ["levelUp"],
  castAir: ["castAir"],
  castEarth: ["castEarth"],
  castFire: ["castFire"],
  castWater: ["castWater"],
  breathFire: ["sounds/breath_fire"],
  breathIce: ["sounds/breath_ice"],
  breathAcid: ["sounds/breath_acid"],
  burn: ["sounds/burn"],
  hit_human: ["hit_human"],
  hit_beast: ["hit_beast"],
  hit_flier: ["hit_flier"],
  hit_large: ["hit_large"],
  hit_undead: ["hit_undead"],
  death_human: ["death_human"],
  death_beast: ["death_beast"],
  death_flier: ["death_flier"],
  death_large: ["death_large"],
  death_undead: ["death_undead"],
};

/**
 * The sound kind of every creature and war machine: the undead rattle, the winged and the spirits of
 * air and fire screech, the two-hex bodies and machines thud, hounds, wolves and bears growl, the rest is human.
 */
export const CREATURE_SOUND_KINDS: Record<string, CreatureSoundKind> = {
  militia: "human",
  archer: "human",
  swordsman: "human",
  bandit: "human",
  cultist: "human",
  sentinel: "human",
  marauder: "human",
  warden: "human",
  boneWarrior: "undead",
  airSpirit: "flier",
  fireSpirit: "flier",
  earthSpirit: "large",
  waterSpirit: "large",
  slinger: "human",
  hurler: "human",
  shieldSlinger: "human",
  accurateHurler: "human",
  watchSlinger: "human",
  fireHurler: "human",
  slingerForeman: "human",
  shieldbearer: "human",
  spearman: "human",
  ironclad: "human",
  halberdier: "human",
  lineGuard: "human",
  duellist: "human",
  unbreakable: "human",
  wolfhound: "beast",
  warhound: "beast",
  watchdog: "beast",
  dawnHound: "beast",
  chainDog: "beast",
  sunHound: "beast",
  houndLeader: "beast",
  crossbowman: "human",
  siegeCrossbowman: "human",
  heavyCrossbowman: "human",
  masterCrossbowman: "human",
  paviseBearer: "human",
  dawnCrossbowman: "human",
  shooterCaptain: "human",
  standardBearer: "human",
  vanguardBearer: "human",
  guardCaptain: "human",
  commander: "human",
  bannerKeeper: "human",
  lineMarshal: "human",
  dawnVoice: "human",
  templar: "human",
  paladin: "human",
  oathkeeper: "human",
  dawnKnight: "human",
  faithShield: "human",
  punishingKnight: "human",
  lightbearer: "human",
  sunLion: "large",
  giantLion: "large",
  guardianLion: "large",
  fireManeLion: "large",
  stoneManeLion: "large",
  skyLion: "large",
  bulwarkLion: "large",
  hornetSwarm: "flier",
  poisonSwarm: "flier",
  royalSwarm: "flier",
  bloodSwarm: "flier",
  denseSwarm: "flier",
  stormSwarm: "flier",
  eternalSwarm: "flier",
  falconer: "human",
  masterFalconer: "human",
  forestFalconer: "human",
  eagler: "human",
  watchFalconer: "human",
  hawkMaster: "human",
  birdLord: "human",
  boar: "large",
  tusker: "large",
  bristleback: "large",
  ironBoar: "large",
  seasonedBoar: "large",
  giantBoar: "large",
  indomitableBoar: "large",
  brownBear: "large",
  rogueBear: "large",
  stoneBear: "large",
  caveBear: "large",
  sleepingMountain: "large",
  ancientBear: "large",
  mossBear: "large",
  druid: "human",
  thornDruid: "human",
  archdruid: "human",
  thunderDruid: "human",
  groveKeeper: "human",
  stormDruid: "human",
  forestSpeaker: "human",
  werewolf: "beast",
  packLeader: "beast",
  moonWerewolf: "beast",
  greyHunter: "beast",
  oldWerewolf: "beast",
  werewolfPrince: "beast",
  cursedLeader: "beast",
  emeraldSerpent: "large",
  fangedSerpent: "large",
  ancientSerpent: "large",
  stormSerpent: "large",
  scalySerpent: "large",
  progenitorSerpent: "large",
  eternitySerpent: "large",
  ballista: "large",
  ammoCart: "large",
  firstAidTent: "large",
  catapult: "large",
};

const soundKind = (id: string): CreatureSoundKind => CREATURE_SOUND_KINDS[id] ?? "human";

/** The sound of a stack of this creature (or war machine) being hit. */
export const hitSfx = (creatureId: string): Sfx => `hit_${soundKind(creatureId)}`;

/** The sound of a stack of this creature (or war machine) dying. */
export const deathSfx = (creatureId: string): Sfx => `death_${soundKind(creatureId)}`;

/** The sound of a spell of this school being cast. */
export const castSfx = (school: School): Sfx => `cast${school[0].toUpperCase()}${school.slice(1)}` as Sfx;

const BREATH_SFX: Record<string, Sfx> = { fire: "breathFire", ice: "breathIce", acid: "breathAcid" };

/** The sound of a breath of this element. */
export const breathSfx = (element: string): Sfx => BREATH_SFX[element] ?? "breathFire";

/** Where the file of a sound lies under public. */
export const sfxPath = (file: string): string => `${file.includes("/") ? file : `assets/sfx/${file}`}.mp3`;

/** The town theme every town without music of its own plays. */
const TOWN_THEME = "town-theme";

class AudioManager {
  private pools = new Map<string, HTMLAudioElement[]>();
  private music: HTMLAudioElement | null = null;
  private track = TOWN_THEME;
  private variant = 0;
  sfxVolume = 0.6;
  musicVolume = 0.35;
  muted = false;

  play(name: Sfx, volume = 1): void {
    if (this.muted) return;
    const files = SFX_FILES[name];
    const file = files[this.variant++ % files.length];
    const pool = this.pools.get(file) ?? [];
    this.pools.set(file, pool);
    let el = pool.find((a) => a.paused || a.ended);
    if (!el) {
      if (pool.length >= 4) return;
      el = new Audio(`${BASE}${sfxPath(file)}`);
      pool.push(el);
    }
    el.volume = Math.min(1, this.sfxVolume * volume);
    el.currentTime = 0;
    void el.play().catch(() => {});
  }

  startMusic(): void {
    if (this.music || this.muted) return;
    this.startTrack(this.track);
  }

  private startTrack(track: string): void {
    if (typeof Audio === "undefined") return;
    const el = new Audio(`${BASE}assets/music/${track}.mp3`);
    el.loop = true;
    el.volume = this.musicVolume;
    this.music = el;
    this.track = track;
    void el.play().catch(() => {
      if (this.music === el) this.music = null;
    });
  }

  /** Plays a music track in place of the current one (nothing happens when it already plays). */
  playTrack(track: string): void {
    this.track = track;
    if (this.muted) return;
    if (this.music && this.music.src.endsWith(`/${track}.mp3`)) {
      if (this.music.paused) void this.music.play().catch(() => {});
      return;
    }
    this.music?.pause();
    this.music = null;
    this.startTrack(track);
  }

  /** Volumes are 0–1; the music volume applies immediately. */
  setVolumes(music: number, sfx: number): void {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    if (this.music) this.music.volume = music;
  }

  setMuted(muted: boolean): void {
    if (muted === this.muted) return;
    this.muted = muted;
    if (muted) {
      this.music?.pause();
    } else if (this.music) {
      void this.music.play().catch(() => {});
    } else {
      this.startMusic();
    }
  }
}

export const audio = new AudioManager();

/** A town screen opens: the faction's own town music when it has one, else the town theme. */
export function playTownMusic(faction: string): void {
  audio.playTrack((TOWN_ART as Record<string, { music?: string } | undefined>)[faction]?.music ?? TOWN_THEME);
}

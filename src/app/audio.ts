// Sound effects and music via HTMLAudioElement. Browsers block audio until the
// first user gesture, so music starts on the first click.
const BASE = import.meta.env.BASE_URL;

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
  | "magic";

const FILES: Record<Sfx, string[]> = {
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
};

class AudioManager {
  private pools = new Map<string, HTMLAudioElement[]>();
  private music: HTMLAudioElement | null = null;
  private variant = 0;
  sfxVolume = 0.6;
  musicVolume = 0.35;
  muted = false;

  play(name: Sfx, volume = 1): void {
    if (this.muted) return;
    const files = FILES[name];
    const file = files[this.variant++ % files.length];
    const pool = this.pools.get(file) ?? [];
    this.pools.set(file, pool);
    let el = pool.find((a) => a.paused || a.ended);
    if (!el) {
      if (pool.length >= 4) return;
      el = new Audio(`${BASE}assets/sfx/${file}.mp3`);
      pool.push(el);
    }
    el.volume = Math.min(1, this.sfxVolume * volume);
    el.currentTime = 0;
    void el.play().catch(() => {});
  }

  startMusic(): void {
    if (this.music || this.muted) return;
    this.music = new Audio(`${BASE}assets/music/town-theme.mp3`);
    this.music.loop = true;
    this.music.volume = this.musicVolume;
    void this.music.play().catch(() => {
      this.music = null;
    });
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

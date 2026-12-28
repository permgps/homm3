// Particle-and-flash effects of the battle spells (PixiJS Graphics driven by the shared ticker).
// One effect per school, plus own ones for area damage, chain lightning, summoning and
// resurrection. Every effect builds a few dozen small stable Graphics (animated by their
// transforms, never redrawn per frame; the chain bolt is the one exception), runs for about
// 0.5–1.2 s at speed 1 and then destroys everything it created and removes its ticker callback.
// The effects know no rules: BattleScene tells them where to play and in which colour.
import { Container, Graphics, Ticker } from "pixi.js";

export type EffectId = "air" | "earth" | "fire" | "water" | "area" | "chain" | "summon" | "resurrect";

export interface FxPoint {
  x: number;
  y: number;
}

/** What an effect hands to the player loop: its length in seconds and the frame function. */
export interface Running {
  duration: number;
  /** `e` seconds into the effect (already scaled by speed), `k` = e / duration in 0–1. */
  frame: (e: number, k: number) => void;
}

type Builder = (root: Container, points: FxPoint[], color: number) => Running;

/** A hard cap on live particles of one effect (the frame-rate check of a battle with many stacks). */
const MAX_PARTICLES = 140;
/** A frame longer than this is played as this long (a stalled tab must not skip the whole effect). */
const MAX_FRAME_MS = 100;
/** Field perspective: circles on the ground are squashed to this height ratio. */
const TILT = 0.6;

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const easeOut = (k: number) => 1 - (1 - k) * (1 - k);
export const bell = (k: number) => Math.sin(clamp01(k) * Math.PI);

/** Linear blend of two 0xRRGGBB colours. */
function mix(a: number, b: number, f: number): number {
  const ch = (shift: number) => Math.round(((a >> shift) & 255) * (1 - f) + ((b >> shift) & 255) * f);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** A small deterministic generator, so an effect at one place always looks the same. */
export function seeded(points: FxPoint[], salt: number): () => number {
  let s = (Math.floor(points[0].x * 7 + points[0].y * 13) + salt * 9973) >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Particles per point so that all points together stay under the cap. */
const perPoint = (points: FxPoint[], want: number) => Math.max(3, Math.min(want, Math.floor(MAX_PARTICLES / points.length)));

export function dot(root: Container, r: number, color: number, add = true): Graphics {
  const g = new Graphics().circle(0, 0, r).fill(0xffffff);
  g.tint = color;
  if (add) g.blendMode = "add";
  root.addChild(g);
  return g;
}

export function shard(root: Container, size: number, color: number, add = false): Graphics {
  const g = new Graphics().poly([0, -size, size * 0.45, 0, 0, size * 0.7, -size * 0.45, 0]).fill(0xffffff);
  g.tint = color;
  if (add) g.blendMode = "add";
  root.addChild(g);
  return g;
}

function streak(root: Container, len: number, width: number, color: number): Graphics {
  const g = new Graphics().moveTo(0, 0).lineTo(len, 0).stroke({ width, color: 0xffffff, cap: "round" });
  g.tint = color;
  g.blendMode = "add";
  root.addChild(g);
  return g;
}

function ring(root: Container, r: number, width: number, color: number): Graphics {
  const g = new Graphics().circle(0, 0, r).stroke({ width, color: 0xffffff });
  g.tint = color;
  g.blendMode = "add";
  root.addChild(g);
  return g;
}

// ---------------------------------------------------------------------------
// The eight effects

/** Air: swirling streaks around each point and sparks flung outward. */
const air: Builder = (root, points, color) => {
  const rnd = seeded(points, 1);
  const n = perPoint(points, 12);
  const bright = mix(color, 0xffffff, 0.55);
  const parts = points.flatMap((p) => {
    const streaks = Array.from({ length: n }, (_, i) => ({ g: streak(root, 10 + rnd() * 10, 2, i % 3 === 0 ? bright : color), a0: rnd() * Math.PI * 2, spin: 6 + rnd() * 3, r: 14 + rnd() * 26 }));
    const sparks = Array.from({ length: Math.ceil(n / 2) }, () => ({ g: dot(root, 1.8, 0xffffff), a: rnd() * Math.PI * 2, d: 20 + rnd() * 40 }));
    return [{ p, streaks, sparks }];
  });
  const flash = points.map((p) => {
    const g = dot(root, 22, bright);
    g.position.set(p.x, p.y);
    return g;
  });
  return {
    duration: 0.9,
    frame: (e, k) => {
      for (const f of flash) {
        f.alpha = 0.7 * (1 - clamp01(k * 4));
        f.scale.set(0.5 + k * 2);
      }
      for (const { p, streaks, sparks } of parts) {
        for (const s of streaks) {
          const a = s.a0 + e * s.spin;
          const r = 6 + s.r * easeOut(k);
          s.g.position.set(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * TILT - 12 * k);
          s.g.rotation = a + Math.PI / 2;
          s.g.alpha = bell(k);
        }
        for (const s of sparks) {
          const r = s.d * easeOut(k);
          s.g.position.set(p.x + Math.cos(s.a) * r, p.y + Math.sin(s.a) * r * TILT - 10);
          s.g.alpha = 1 - k;
        }
      }
    },
  };
};

/** Earth: dust clouds and rock shards bursting up and falling back. */
const earth: Builder = (root, points, color) => {
  const rnd = seeded(points, 2);
  const n = perPoint(points, 12);
  const dark = mix(color, 0x3a2a14, 0.45);
  const parts = points.map((p) => ({
    p,
    dust: Array.from({ length: Math.ceil(n / 2) }, () => ({ g: dot(root, 9 + rnd() * 7, mix(color, 0xd8c8a0, 0.35), false), dx: (rnd() - 0.5) * 70, dy: (rnd() - 0.5) * 24 })),
    rocks: Array.from({ length: n }, (_, i) => ({ g: shard(root, 4 + rnd() * 4, i % 2 ? color : dark), vx: (rnd() - 0.5) * 90, vy: -(120 + rnd() * 90), spin: (rnd() - 0.5) * 12 })),
  }));
  return {
    duration: 0.85,
    frame: (e, k) => {
      for (const { p, dust, rocks } of parts) {
        for (const d of dust) {
          d.g.position.set(p.x + d.dx * easeOut(k), p.y + d.dy * easeOut(k) + 6);
          d.g.scale.set(0.5 + k * 1.4);
          d.g.alpha = 0.55 * (1 - k);
        }
        for (const r of rocks) {
          r.g.position.set(p.x + r.vx * e, p.y + r.vy * e + 260 * e * e);
          r.g.rotation = r.spin * e;
          r.g.alpha = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25;
        }
      }
    },
  };
};

/** Fire: a flash and a burst of flames rising and shrinking. */
const fire: Builder = (root, points, color) => {
  const rnd = seeded(points, 3);
  const n = perPoint(points, 14);
  const hot = mix(color, 0xffe48a, 0.7);
  const parts = points.map((p) => {
    const flash = dot(root, 26, hot);
    const flames = Array.from({ length: n }, (_, i) => ({ g: dot(root, 7 + rnd() * 6, i % 2 ? color : mix(color, 0xffb040, 0.5)), dx: (rnd() - 0.5) * 56, rise: 24 + rnd() * 40, lag: rnd() * 0.25 }));
    return { p, flash, flames };
  });
  return {
    duration: 0.8,
    frame: (_e, k) => {
      for (const { p, flash, flames } of parts) {
        flash.position.set(p.x, p.y);
        flash.alpha = 0.9 * (1 - clamp01(k * 3.5));
        flash.scale.set(0.4 + k * 2.2);
        for (const f of flames) {
          const q = clamp01((k - f.lag) / (1 - f.lag));
          f.g.position.set(p.x + f.dx * easeOut(q), p.y - f.rise * easeOut(q));
          f.g.scale.set(Math.max(0.05, bell(q) * 1.1));
          f.g.alpha = 0.9 * (1 - q * 0.7);
        }
      }
    },
  };
};

/** Water: droplets in arcs, ice shards rising and a spreading ripple. */
const water: Builder = (root, points, color) => {
  const rnd = seeded(points, 4);
  const n = perPoint(points, 12);
  const pale = mix(color, 0xffffff, 0.65);
  const parts = points.map((p) => ({
    p,
    ripple: ring(root, 12, 2.5, pale),
    drops: Array.from({ length: n }, () => ({ g: dot(root, 2.6 + rnd() * 1.6, color, false), vx: (rnd() - 0.5) * 100, vy: -(90 + rnd() * 90) })),
    ice: Array.from({ length: Math.ceil(n / 3) }, () => ({ g: shard(root, 7 + rnd() * 4, pale, true), dx: (rnd() - 0.5) * 40, rise: 20 + rnd() * 26, tilt: (rnd() - 0.5) * 0.9 })),
  }));
  return {
    duration: 0.9,
    frame: (e, k) => {
      for (const { p, ripple, drops, ice } of parts) {
        ripple.position.set(p.x, p.y + 6);
        ripple.scale.set((1 + easeOut(k) * 3.6), (1 + easeOut(k) * 3.6) * TILT);
        ripple.alpha = 1 - k;
        for (const d of drops) {
          d.g.position.set(p.x + d.vx * e, p.y + d.vy * e + 300 * e * e);
          d.g.alpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
        }
        for (const s of ice) {
          s.g.position.set(p.x + s.dx, p.y + 8 - s.rise * easeOut(clamp01(k * 1.6)));
          s.g.rotation = s.tilt;
          s.g.scale.set(0.3 + 0.7 * easeOut(clamp01(k * 2.5)));
          s.g.alpha = bell(clamp01(k * 1.1)) ;
        }
      }
    },
  };
};

/** Area damage: one blast ring from the first point growing until it covers every point, with debris and a flash. */
const area: Builder = (root, points, color) => {
  const rnd = seeded(points, 5);
  const c = points[0];
  const reach = Math.max(60, ...points.map((p) => Math.hypot(p.x - c.x, (p.y - c.y) / TILT))) + 36;
  const hot = mix(color, 0xffffff, 0.6);
  const flash = dot(root, 40, hot);
  flash.position.set(c.x, c.y);
  const waves = [0, 0.18].map((lag) => ({ g: ring(root, 20, 5, lag ? color : hot), lag }));
  for (const w of waves) w.g.position.set(c.x, c.y);
  const debris = Array.from({ length: Math.min(40, MAX_PARTICLES) }, (_, i) => ({ g: i % 3 ? dot(root, 2.5 + rnd() * 2, color) : shard(root, 4 + rnd() * 3, mix(color, 0x402818, 0.4)), a: rnd() * Math.PI * 2, d: 0.35 + rnd() * 0.65, spin: (rnd() - 0.5) * 10 }));
  return {
    duration: 1.1,
    frame: (_e, k) => {
      flash.alpha = 0.9 * (1 - clamp01(k * 3));
      flash.scale.set(0.5 + k * 3);
      for (const w of waves) {
        const q = clamp01((k - w.lag) / (1 - w.lag));
        const s = (reach / 20) * easeOut(q);
        w.g.scale.set(s, s * TILT);
        w.g.alpha = q <= 0 ? 0 : 1 - q * q;
      }
      for (const d of debris) {
        const r = reach * d.d * easeOut(k);
        d.g.position.set(c.x + Math.cos(d.a) * r, c.y + Math.sin(d.a) * r * TILT - bell(k) * 18);
        d.g.rotation = d.spin * k;
        d.g.alpha = 1 - k * k;
      }
    },
  };
};

/** A jagged line through the points up to `upTo` (0–1 of the whole length); the jag is redrawn, so it flickers. */
function boltPath(points: FxPoint[], upTo: number, rnd: () => number): number[][] {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.y - points[i].y));
  const total = lengths.reduce((s, l) => s + l, 0) || 1;
  let left = upTo * total;
  const out: number[][] = [];
  for (let i = 0; i < lengths.length && left > 0; i++) {
    const a = points[i];
    const b = points[i + 1];
    const len = Math.min(left, lengths[i]);
    const frac = len / (lengths[i] || 1);
    const steps = Math.max(2, Math.round(len / 14));
    const nx = lengths[i] ? -(b.y - a.y) / lengths[i] : 0;
    const ny = lengths[i] ? (b.x - a.x) / lengths[i] : 0;
    const seg: number[] = [];
    for (let s = 0; s <= steps; s++) {
      const f = (s / steps) * frac;
      const off = s === 0 || (s === steps && frac === 1) ? 0 : (rnd() - 0.5) * 18;
      seg.push(a.x + (b.x - a.x) * f + nx * off, a.y + (b.y - a.y) * f + ny * off);
    }
    out.push(seg);
    left -= len;
  }
  return out;
}

/** Chain lightning: a bolt jumping between the points in order, a flash at each. */
const chain: Builder = (root, points, color) => {
  const rnd = seeded(points, 6);
  const core = mix(color, 0xffffff, 0.8);
  const glow = new Graphics();
  glow.blendMode = "add";
  const bolt = new Graphics();
  bolt.blendMode = "add";
  root.addChild(glow, bolt);
  const flashes = points.map((p) => {
    const g = dot(root, 20, core);
    g.position.set(p.x, p.y - 14);
    g.alpha = 0;
    return g;
  });
  const hops = Math.max(1, points.length - 1);
  const duration = Math.min(1.2, 0.5 + 0.12 * hops);
  const travel = 0.7;
  return {
    duration,
    frame: (_e, k) => {
      const lift = points.map((p) => ({ x: p.x, y: p.y - 14 }));
      const grow = clamp01(k / travel);
      const fade = k < travel ? 1 : 1 - (k - travel) / (1 - travel);
      glow.clear();
      bolt.clear();
      if (lift.length > 1) {
        for (const seg of boltPath(lift, grow, rnd)) {
          glow.poly(seg, false).stroke({ width: 7, color, alpha: 0.35 * fade, join: "round", cap: "round" });
          bolt.poly(seg, false).stroke({ width: 2.2, color: core, alpha: fade, join: "round", cap: "round" });
        }
      }
      flashes.forEach((f, i) => {
        const at = (i / hops) * travel;
        const q = clamp01((k - at) / 0.25);
        f.alpha = k < at ? 0 : 0.9 * (1 - q);
        f.scale.set(0.6 + q * 1.4);
      });
    },
  };
};

/** Summoning: a glowing column rising from the first point with a spiral of motes. */
const summon: Builder = (root, points, color) => {
  const rnd = seeded(points, 7);
  const p = points[0];
  const light = mix(color, 0xffffff, 0.5);
  const column = new Graphics().rect(-14, -96, 28, 96).fill(0xffffff);
  column.tint = color;
  column.blendMode = "add";
  column.position.set(p.x, p.y + 8);
  const base = ring(root, 14, 3, light);
  base.position.set(p.x, p.y + 8);
  root.addChild(column);
  const motes = Array.from({ length: 36 }, (_, i) => ({ g: dot(root, 2.2 + rnd() * 1.6, i % 2 ? light : color), a0: (i / 36) * Math.PI * 4, lag: (i / 36) * 0.5 }));
  return {
    duration: 1.1,
    frame: (_e, k) => {
      const rise = easeOut(clamp01(k * 2.2));
      column.scale.set(1 - 0.6 * k, rise);
      column.alpha = 0.55 * bell(clamp01(k * 1.15));
      base.scale.set(1 + k * 1.6, (1 + k * 1.6) * TILT);
      base.alpha = bell(k);
      for (const m of motes) {
        const q = clamp01((k - m.lag) / 0.5);
        const a = m.a0 + q * 6;
        const r = 20 * (1 - q * 0.5);
        m.g.position.set(p.x + Math.cos(a) * r, p.y + 8 - 90 * q + Math.sin(a) * r * 0.4);
        m.g.alpha = q <= 0 ? 0 : bell(q);
      }
    },
  };
};

/** Resurrection: light rays and motes descending onto each point. */
const resurrect: Builder = (root, points, color) => {
  const rnd = seeded(points, 8);
  const n = perPoint(points, 10);
  const light = mix(color, 0xfff4c0, 0.7);
  const parts = points.map((p) => ({
    p,
    glow: dot(root, 24, light),
    rays: Array.from({ length: 5 }, (_, i) => {
      const g = new Graphics().poly([-3, -110, 3, -110, 9, 0, -9, 0]).fill(0xffffff);
      g.tint = i % 2 ? light : color;
      g.blendMode = "add";
      root.addChild(g);
      return { g, dx: (i - 2) * 9 };
    }),
    motes: Array.from({ length: n }, () => ({ g: dot(root, 1.8 + rnd(), light), dx: (rnd() - 0.5) * 36, lag: rnd() * 0.5 })),
  }));
  return {
    duration: 1.2,
    frame: (_e, k) => {
      for (const { p, glow, rays, motes } of parts) {
        glow.position.set(p.x, p.y + 4);
        glow.scale.set(1, TILT);
        glow.alpha = 0.7 * bell(clamp01((k - 0.2) / 0.8));
        for (const r of rays) {
          r.g.position.set(p.x + r.dx, p.y + 4);
          r.g.alpha = 0.5 * bell(clamp01(k * 1.2));
          r.g.scale.set(0.6 + 0.4 * bell(k), 1);
        }
        for (const m of motes) {
          const q = clamp01((k - m.lag) / 0.5);
          m.g.position.set(p.x + m.dx, p.y - 100 * (1 - easeOut(q)));
          m.g.alpha = q <= 0 ? 0 : bell(q);
        }
      }
    },
  };
};

const BUILDERS: Record<EffectId, Builder> = { air, earth, fire, water, area, chain, summon, resurrect };

/**
 * Plays an effect at the given field points on `layer` and resolves when it has finished, destroyed
 * every display object it created and removed its ticker callback. `speed` (default 1) multiplies the
 * effect's clock, so its duration is divided by it. An empty point list plays nothing.
 */
export function playSpellEffect(layer: Container, effect: EffectId, points: FxPoint[], opts: { color: number; speed?: number }): Promise<void> {
  if (points.length === 0 || layer.destroyed) return Promise.resolve();
  return playRunning(layer, (root) => BUILDERS[effect](root, points, opts.color), opts.speed);
}

/** Builds an effect in a container of its own on `layer`, runs it by the shared ticker and destroys everything it created; resolves when it is over. */
export function playRunning(layer: Container, build: (root: Container) => Running, pace = 1): Promise<void> {
  const speed = Math.max(0.1, pace);
  const root = new Container();
  layer.addChild(root);
  const run = build(root);
  return new Promise<void>((resolve) => {
    let e = 0;
    const finish = () => {
      Ticker.shared.remove(step);
      if (!root.destroyed) root.destroy({ children: true });
      resolve();
    };
    const step = (ticker: Ticker) => {
      if (root.destroyed || layer.destroyed) return finish();
      e += (Math.min(ticker.deltaMS, MAX_FRAME_MS) / 1000) * speed;
      if (e >= run.duration) return finish();
      run.frame(e, e / run.duration);
    };
    run.frame(0, 0);
    Ticker.shared.add(step);
  });
}

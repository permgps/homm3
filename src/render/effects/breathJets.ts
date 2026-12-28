// The jets of a breath along a line, one form for each element: fire is a tongue that widens on its way, ice a hail of
// straight shards, acid a stream of falling drops. They are built like the spell effects (spellEffects.ts): small stable
// Graphics moved by their transforms, gone when the jet is over. They know no rules.
import { Graphics, type Container } from "pixi.js";
import { BREATH_JET_COLORS } from "../sprites";
import { bell, clamp01, dot, easeOut, playRunning, seeded, shard, type FxPoint, type Running } from "./spellEffects";

/** The way of a jet: from the mouth to the end of the line, and the direction along it. */
interface Way {
  from: FxPoint;
  length: number;
  angle: number;
}

/** `width`: the width of a hex. */
type Jet = (root: Container, way: Way, colors: readonly number[], width: number) => Running;

/** The point `along` the way and `across` it. */
const at = ({ from, angle }: Way, along: number, across: number): FxPoint => ({
  x: from.x + Math.cos(angle) * along - Math.sin(angle) * across,
  y: from.y + Math.sin(angle) * along + Math.cos(angle) * across,
});

/** Fire: puffs that grow and spread as they fly, bright at the mouth and dark at the end. */
const fire: Jet = (root, way, [core, flame, edge], width) => {
  const rnd = seeded([way.from], 21);
  root.sortableChildren = true;
  const puffs = Array.from({ length: 110 }, (_, i) => {
    const heart = i % 3 === 0;
    // The dark edge lies under the flame, the bright heart glows over both.
    const g = dot(root, width * (heart ? 0.1 : 0.17), heart ? core : i % 3 === 1 ? flame : edge, heart);
    g.zIndex = heart ? 2 : i % 3 === 1 ? 1 : 0;
    return { g, lag: (i / 110) * 0.55, side: (rnd() - 0.5) * 2 * (heart ? 0.4 : 1), reach: 0.85 + rnd() * 0.15 };
  });
  return {
    duration: 1.05,
    frame: (_e, k) => {
      for (const { g, lag, side, reach } of puffs) {
        const q = clamp01((k - lag) / 0.45);
        const p = at(way, way.length * reach * easeOut(q), side * width * (0.03 + 0.45 * easeOut(q)));
        g.position.set(p.x, p.y - width * 0.1 * q);
        g.scale.set(0.35 + 1.5 * easeOut(q));
        g.alpha = q <= 0 || q >= 1 ? 0 : 0.9 * (1 - q * q * q);
      }
    },
  };
};

/** Ice: long sharp shards that all fly straight along the line, side by side, and burst at its end. */
const ice: Jet = (root, way, [core, body], width) => {
  const rnd = seeded([way.from], 22);
  const shards = Array.from({ length: 44 }, (_, i) => {
    const g = shard(root, width * (0.3 + rnd() * 0.2), i % 3 === 0 ? core : body);
    g.rotation = way.angle + Math.PI / 2;
    g.scale.x = 0.34;
    return { g, lag: (i / 44) * 0.55, side: (rnd() - 0.5) * width * 0.7 };
  });
  const splinters = Array.from({ length: 24 }, (_, i) => ({ g: shard(root, width * 0.09, core, true), when: 0.35 + (i / 24) * 0.5, along: (0.25 + rnd() * 0.75) * way.length, side: (rnd() - 0.5) * width, turn: rnd() * 6 }));
  return {
    duration: 0.95,
    frame: (_e, k) => {
      for (const { g, lag, side } of shards) {
        const q = clamp01((k - lag) / 0.36);
        const p = at(way, way.length * q, side);
        g.position.set(p.x, p.y);
        g.alpha = q <= 0 || q >= 1 ? 0 : Math.min(1, (1 - q) * 5);
      }
      for (const { g, when, along, side, turn } of splinters) {
        const q = clamp01((k - when) / 0.15);
        const p = at(way, along, side * (0.5 + q));
        g.position.set(p.x, p.y);
        g.rotation = turn;
        g.alpha = q >= 1 ? 0 : bell(q);
      }
    },
  };
};

/** Acid: drops thrown in arcs that fall along the whole line, each leaving a splash on the ground. */
const acid: Jet = (root, way, [core, body, dark], width) => {
  const rnd = seeded([way.from], 23);
  const drops = Array.from({ length: 60 }, (_, i) => {
    const along = way.length * (0.2 + 0.8 * ((i * 0.618) % 1));
    const splash = new Graphics().ellipse(0, 0, width * 0.16, width * 0.07).fill(0xffffff);
    splash.tint = i % 2 ? dark : body;
    root.addChild(splash);
    const size = width * (0.04 + rnd() * 0.04);
    // A drop: a round body with a tail.
    const g = new Graphics().poly([-size * 2.6, 0, 0, -size * 0.9, 0, size * 0.9]).circle(0, 0, size).fill(0xffffff);
    g.tint = i % 4 === 0 ? core : body;
    root.addChild(g);
    return { g, splash, lag: rnd() * 0.45, along, side: (rnd() - 0.5) * width * 0.5, high: width * (0.35 + rnd() * 0.35) };
  });
  return {
    duration: 1.15,
    frame: (_e, k) => {
      for (const { g, splash, lag, along, side, high } of drops) {
        const q = clamp01((k - lag) / 0.32);
        const place = (s: number) => {
          const p = at(way, along * s, side * s);
          return { x: p.x, y: p.y - high * Math.sin(Math.PI * s) + width * 0.18 * s };
        };
        const [p, next] = [place(q), place(q + 0.03)];
        g.position.set(p.x, p.y);
        g.rotation = Math.atan2(next.y - p.y, next.x - p.x);
        g.alpha = q <= 0 || q >= 1 ? 0 : 0.95;
        const s = clamp01((k - lag - 0.32) / 0.23);
        splash.position.set(p.x, p.y);
        splash.scale.set(0.4 + s * 1.2);
        splash.alpha = q < 1 ? 0 : 0.8 * (1 - s);
      }
    },
  };
};

const JETS: Record<string, Jet> = { fire, ice, acid };

/** The part of a jet's time in which its first puffs, shards or drops come to the end of the line. */
const LANDED = 0.45;

/**
 * Plays the jet of the element on `layer` from the mouth to `to` (field points) and resolves when it is over. `width`:
 * the width of a hex, `speed` as in playSpellEffect, `landed` is called when the jet has come to the end of the line.
 * An element without a jet plays nothing.
 */
export function playBreath(layer: Container, element: string, from: FxPoint, to: FxPoint, opts: { width: number; speed?: number; landed?: () => void }): Promise<void> {
  const jet = JETS[element];
  if (!jet || layer.destroyed) return Promise.resolve();
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const build = (root: Container): Running => {
    const run = jet(root, { from, length: Math.hypot(dx, dy), angle: Math.atan2(dy, dx) }, BREATH_JET_COLORS[element], opts.width);
    let flying = true;
    return {
      duration: run.duration,
      frame: (e, k) => {
        run.frame(e, k);
        if (!flying || k < LANDED) return;
        flying = false;
        opts.landed?.();
      },
    };
  };
  return playRunning(layer, build, opts.speed);
}

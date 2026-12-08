// Debug measurements for dev builds (window.__game): loaded on demand by the
// controller, so the production main chunk does not carry them. Browser APIs only.

/** The frame rate over a measured span. */
export interface FpsReport {
  /** Frames per second over the whole span (frames ÷ elapsed seconds). */
  average: number;
  /** The fewest frames counted in one whole 1-second window from the first frame. */
  minWindow: number;
  /** Frames recorded during the span. */
  frames: number;
  /** The requested span in milliseconds. */
  durationMs: number;
}

/**
 * Samples requestAnimationFrame for `durationMs` and reports the frame rate. The windows are the consecutive
 * whole seconds counted from the first frame; a partial last window is ignored. A span below 1000 ms has no
 * whole window: the promise rejects at once with a RangeError and nothing is sampled.
 */
export function measureFps(durationMs = 10_000): Promise<FpsReport> {
  if (!(durationMs >= 1000)) return Promise.reject(new RangeError(`measureFps needs at least 1000 ms, got ${durationMs}`));
  return new Promise((resolve) => {
    const stamps: number[] = [];
    const tick = (now: number) => {
      stamps.push(now);
      if (now - stamps[0] < durationMs) {
        requestAnimationFrame(tick);
        return;
      }
      resolve(fpsReport(stamps, durationMs));
    };
    requestAnimationFrame(tick);
  });
}

/** The report of the frame timestamps (ms) of one span. */
function fpsReport(stamps: number[], durationMs: number): FpsReport {
  const first = stamps[0];
  const elapsed = stamps[stamps.length - 1] - first;
  const windows = Math.floor(elapsed / 1000);
  const counts = new Array<number>(windows).fill(0);
  for (const t of stamps) {
    const w = Math.floor((t - first) / 1000);
    if (w < windows) counts[w]++;
  }
  return {
    average: elapsed > 0 ? stamps.length / (elapsed / 1000) : 0,
    minWindow: windows > 0 ? Math.min(...counts) : 0,
    frames: stamps.length,
    durationMs,
  };
}

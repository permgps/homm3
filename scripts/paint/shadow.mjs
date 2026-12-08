// Shadows of the pre-rendered figures: the soft blur, the baked cast shadow on
// the ground (towards the bottom right, away from the top-left light) with a
// contact shadow at the foot, and the shadow's downsampling to the output size.
// A shadow is its own frame (`<name>_shadow`): alpha only, drawn under the
// figure by the renderer.
//
// Exports
//   blur(src, n, radius, passes) -> Float32Array
//       separable box blur of an n×n buffer, `passes` times (edge pixels repeat).
//   castShadow(sc) -> Float32Array
//       shadow mask (0..1) of a render3d Scene in its internal size. A scene with
//       a ground buffer (height fields) blurs that buffer (radius 9, 3 passes);
//       otherwise each covered pixel is thrown towards the bottom right by its
//       height above the foot (x + 0.45·h, foot y + 0.1·h − 6), an elliptic
//       contact shadow is laid at the foot (half width from the figure's lowest
//       40 px + 12, clamped to 30..140, 16 px tall), and the whole is blurred
//       (radius 7, 3 passes).
//   downsampleShadow(frame, s) -> Uint8Array
//       RGBA (black, alpha = mean of the frame.ss × frame.ss block) of
//       frame.out × frame.out.
import { clamp } from "./lib.mjs";

/** Separable box blur of an n×n buffer, `passes` times. */
export function blur(src, n, radius, passes) {
  const N = n;
  let a = Float32Array.from(src);
  let b = new Float32Array(N * N);
  const w = 2 * radius + 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < N; y++) {
      let s = 0;
      for (let x = -radius; x <= radius; x++) s += a[y * N + clamp(x, 0, N - 1)];
      for (let x = 0; x < N; x++) {
        b[y * N + x] = s / w;
        s += a[y * N + Math.min(N - 1, x + radius + 1)] - a[y * N + Math.max(0, x - radius)];
      }
    }
    for (let x = 0; x < N; x++) {
      let s = 0;
      for (let y = -radius; y <= radius; y++) s += b[clamp(y, 0, N - 1) * N + x];
      for (let y = 0; y < N; y++) {
        a[y * N + x] = s / w;
        s += b[Math.min(N - 1, y + radius + 1) * N + x] - b[Math.max(0, y - radius) * N + x];
      }
    }
  }
  return a;
}

/** Cast shadow on the ground, towards the bottom right, plus a contact shadow at the foot. */
export function castShadow(sc) {
  const { n: N, gx: GX, gy: GY } = sc.frame;
  if (sc.ground) return blur(sc.ground, N, 9, 3);
  const s = new Float32Array(N * N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      if (sc.mat[y * N + x] < 0) continue;
      const h = Math.max(0, GY - y);
      const px = Math.round(x + h * 0.45);
      const py = Math.round(GY + h * 0.1 - 6);
      for (let dy = 0; dy < 2; dy++)
        for (let dx = 0; dx < 2; dx++) {
          const qx = px + dx;
          const qy = py + dy;
          if (qx >= 0 && qy >= 0 && qx < N && qy < N) s[qy * N + qx] = 1;
        }
    }
  let x0 = N;
  let x1 = 0;
  for (let y = GY - 40; y < GY; y++)
    for (let x = 0; x < N; x++)
      if (sc.mat[y * N + x] >= 0) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
      }
  const rx = clamp((x1 - x0) / 2 + 12, 30, 140);
  const cx = x1 >= x0 ? (x0 + x1) / 2 + 6 : GX + 6;
  for (let y = GY - 30; y < Math.min(N, GY + 30); y++)
    for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(N, cx + rx); x++) {
      const d = Math.hypot((x - cx) / rx, (y - GY) / 16);
      if (d < 1) s[y * N + x] = Math.max(s[y * N + x], 1 - d * d);
    }
  return blur(s, N, 7, 3);
}

/** The shadow mask at output size: black RGBA whose alpha is the mean of each SS×SS block. */
export function downsampleShadow(frame, s) {
  const { out: OUT, n: N, ss: SS } = frame;
  const out = new Uint8Array(OUT * OUT * 4);
  for (let y = 0; y < OUT; y++)
    for (let x = 0; x < OUT; x++) {
      let a = 0;
      for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) a += s[(y * SS + dy) * N + x * SS + dx];
      out[(y * OUT + x) * 4 + 3] = Math.round(clamp(a / (SS * SS)) * 255);
    }
  return out;
}

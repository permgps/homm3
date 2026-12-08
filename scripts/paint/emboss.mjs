// Embossed emblems and bas-reliefs: a flat design given as signed distance
// fields is turned into a height field and rasterised into a render3d.mjs
// Scene (z towards the viewer, per-pixel normals, material ids), so it is lit
// by render3d `shade` exactly like the 3D figures: one light from the top left,
// wrap-around diffuse, self-shadow marched through the height field, ambient
// occlusion and the material ramps of palette.mjs. The technique is the
// height-field lighting of paint-ui.mjs, moved onto the shared renderer.
// Rendered at render3d `SS`× the output size; atlas.mjs downsamples it.
//
// Exports
//   iconFrame(out) -> frame       a square render3d frame of `out` output px
//                                 centred on the frame (no foot).
//   Shapes: functions (u, v) -> signed distance in frame units, where u (right)
//   and v (down) run from -1 to 1 across the frame; negative inside.
//     circle(cx, cy, r)           a disc.
//     ellipse(cx, cy, rx, ry)     an ellipse (approximate distance).
//     box(cx, cy, hw, hh, round)  a rectangle with rounded corners.
//     seg(ax, ay, bx, by, r0, r1) a capsule from a to b, radius r0 → r1.
//     poly(points)                a polygon [[u, v], …] (any winding).
//     star(cx, cy, r0, r1, n, rot) a star of n points, inner radius r0, outer r1.
//     ring(shape, w)              the band of width 2w along a shape's edge.
//     union(...shapes), cut(a, b), inter(a, b)
//     move(shape, du, dv), turn(shape, a, cu, cv), scale(shape, k, cu, cv), mirrorU(shape)
//     arc(cx, cy, r, w, a0, a1)   a band of a circle between angles a0 and a1 (radians, 0 = right, clockwise).
//   emboss(frame, layers, materials) -> Scene
//     layers in back-to-front order; a later layer covers an earlier one where
//     it is inside. Each layer { shape, mat, z = 0, height = 0.08, bevel = 0.06,
//     profile = "dome" | "bevel" | "flat", tone = 0, grain = 0, seed = 1,
//     bump = 0 } — z the base height, height the rise over the bevel width
//     (both in frame units), grain a tone noise, bump a height noise.
//     materials: a Scene materials map (render3d.mjs Scene).
import { clamp, smooth, vnoise } from "./lib.mjs";
import { Scene, SS, makeFrame } from "./render3d.mjs";

/** A square icon frame centred on its middle. */
export function iconFrame(out) {
  const n = out * SS;
  return makeFrame(out, n / 2, n / 2);
}

// ---------------------------------------------------------------------------
// Signed distance shapes (frame units)

export const circle = (cx, cy, r) => (u, v) => Math.hypot(u - cx, v - cy) - r;

export const ellipse = (cx, cy, rx, ry) => (u, v) => {
  const x = (u - cx) / rx;
  const y = (v - cy) / ry;
  const k = Math.hypot(x, y);
  return (k - 1) * Math.min(rx, ry);
};

export const box = (cx, cy, hw, hh, round = 0) => (u, v) => {
  const qx = Math.abs(u - cx) - hw + round;
  const qy = Math.abs(v - cy) - hh + round;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - round;
};

export const seg = (ax, ay, bx, by, r0, r1 = r0) => (u, v) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = clamp(((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy || 1));
  return Math.hypot(u - ax - dx * t, v - ay - dy * t) - (r0 + (r1 - r0) * t);
};

export const poly = (points) => (u, v) => {
  let d = Infinity;
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[j];
    const [bx, by] = points[i];
    const dx = bx - ax;
    const dy = by - ay;
    const t = clamp(((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy || 1));
    d = Math.min(d, Math.hypot(u - ax - dx * t, v - ay - dy * t));
    if (ay > v !== by > v && u < ((bx - ax) * (v - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside ? -d : d;
};

export const star = (cx, cy, r0, r1, n, rot = -Math.PI / 2) => {
  const pts = [];
  for (let k = 0; k < n * 2; k++) {
    const a = rot + (k * Math.PI) / n;
    const r = k % 2 ? r0 : r1;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return poly(pts);
};

export const ring = (shape, w) => (u, v) => Math.abs(shape(u, v)) - w;
export const union = (...shapes) => (u, v) => Math.min(...shapes.map((s) => s(u, v)));
export const cut = (a, b) => (u, v) => Math.max(a(u, v), -b(u, v));
export const inter = (a, b) => (u, v) => Math.max(a(u, v), b(u, v));
export const move = (shape, du, dv) => (u, v) => shape(u - du, v - dv);
export const turn = (shape, a, cu = 0, cv = 0) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return (u, v) => shape(cu + (u - cu) * c + (v - cv) * s, cv - (u - cu) * s + (v - cv) * c);
};
export const scale = (shape, k, cu = 0, cv = 0) => (u, v) => shape(cu + (u - cu) / k, cv + (v - cv) / k) * k;
export const mirrorU = (shape) => (u, v) => shape(-u, v);

export const arc = (cx, cy, r, w, a0, a1) => {
  const mid = (a0 + a1) / 2;
  const half = (a1 - a0) / 2;
  return (u, v) => {
    const a = Math.atan2(v - cy, u - cx);
    let da = Math.atan2(Math.sin(a - mid), Math.cos(a - mid));
    if (Math.abs(da) <= half) return Math.abs(Math.hypot(u - cx, v - cy) - r) - w;
    const e = mid + Math.sign(da || 1) * half;
    return Math.hypot(u - cx - Math.cos(e) * r, v - cy - Math.sin(e) * r) - w;
  };
};

// ---------------------------------------------------------------------------
// Height field → Scene

const PROFILES = {
  dome: (x) => Math.sqrt(1 - (1 - x) * (1 - x)),
  bevel: (x) => smooth(0, 1, x),
  flat: () => 1,
};

/** Height and owning layer at (u, v): the last layer that covers the point. */
function sample(layers, u, v) {
  for (let k = layers.length - 1; k >= 0; k--) {
    const L = layers[k];
    const d = L.shape(u, v);
    if (d < 0) {
      const x = clamp(-d / L.bevel);
      let h = L.z + L.height * PROFILES[L.profile](x);
      if (L.bump) h += (vnoise(u * 9, v * 9, 4096, L.seed) - 0.5) * L.bump * x;
      return { h, k };
    }
  }
  return null;
}

/** Rasterises the layers into a Scene of `frame`; heights in frame units become internal px. */
export function emboss(frame, layers, materials) {
  const N = frame.n;
  const sc = new Scene(frame, materials);
  const ls = layers.map((l) => ({ z: 0, height: 0.08, bevel: 0.06, profile: "dome", tone: 0, grain: 0, seed: 1, bump: 0, ...l }));
  const unit = N / 2;
  const e = 1 / unit;
  const hAt = (u, v) => sample(ls, u, v)?.h ?? -Infinity;
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = (x + 0.5) / unit - 1;
      const v = (y + 0.5) / unit - 1;
      const s = sample(ls, u, v);
      if (!s) continue;
      const L = ls[s.k];
      // Central differences; a neighbour outside the shape reuses the centre height.
      const hr = Math.max(hAt(u + e, v), -1e6);
      const hl = Math.max(hAt(u - e, v), -1e6);
      const hd = Math.max(hAt(u, v + e), -1e6);
      const hu = Math.max(hAt(u, v - e), -1e6);
      const fix = (h) => (h < -1e5 ? s.h : h);
      const gx = (fix(hr) - fix(hl)) / (2 * e);
      const gy = (fix(hd) - fix(hu)) / (2 * e);
      const nl = Math.hypot(gx, gy, 1);
      let tone = L.tone;
      if (L.grain) tone += (vnoise(u * 14, v * 14, 4096, L.seed + 3) - 0.5) * L.grain + (vnoise(u * 40, v * 40, 4096, L.seed + 5) - 0.5) * L.grain * 0.5;
      sc.put(y * N + x, s.h * unit, -gx / nl, -gy / nl, 1 / nl, L.mat, tone);
    }
  return sc;
}

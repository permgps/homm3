// Adventure-map ground drawn by one fragment shader: painted terrain textures,
// organic borders between terrain types, relief shading at the borders,
// beaches and surf, water depth with moving glints, and cobbled roads.
//
// The shader gets four small data textures built from the map:
//   weights A/B/C (one texel per tile, linear): membership of each terrain type,
//     plus water depth. Bilinear filtering + domain warp turn the square tiles
//     into smooth, irregular regions.
//   road field (ROAD_RES texels per tile, linear): distance to the road network
//     (R), forest shade (G) and the road kind of the nearest road (B), which
//     picks the road tint.
import { BufferImageSource, Mesh, MeshGeometry, Shader, Texture } from "pixi.js";
import { DIRS8, inBounds, tileAt, type GameMap, type RoadKind, type TerrainId } from "../game";
import { ROAD_TINTS, TERRAIN_ORDER, TILE } from "./sprites";

const ROAD_RES = 8;
/** Distance range stored in the road field, in tiles. */
const ROAD_MAX = 0.5;
/** Water depth reaches 1 this many tiles from the shore. */
const DEPTH_TILES = 3.5;

const vertex = /* glsl */ `#version 300 es
in vec2 aPosition;
in vec2 aUV;
out vec2 vPos;

uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;

void main() {
  mat3 mvp = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((mvp * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vPos = aPosition + aUV * 0.0;
}`;

const fragment = /* glsl */ `#version 300 es
precision highp float;

in vec2 vPos;
out vec4 finalColor;

uniform sampler2D uGrass;
uniform sampler2D uDirt;
uniform sampler2D uSand;
uniform sampler2D uRough;
uniform sampler2D uSnow;
uniform sampler2D uSwamp;
uniform sampler2D uWater;
uniform sampler2D uLava;
uniform sampler2D uCave;
uniform sampler2D uRoad;
uniform sampler2D uWeightsA;
uniform sampler2D uWeightsB;
uniform sampler2D uWeightsC;
uniform sampler2D uRoadField;

uniform vec2 uMapSize;
uniform float uTile;
uniform vec3 uRoadTintDirt;
uniform vec3 uRoadTintGravel;
uniform vec3 uRoadTintCobble;
uniform float uTime;
uniform vec4 uColor;
uniform vec4 uWorldColorAlpha;

// Terrain indices: 0 grass, 1 dirt, 2 sand, 3 rough, 4 snow, 5 swamp, 6 water,
// 7 lava, 8 subterranean. Higher terrains overlap lower ones and cast a shadow
// on them at the border.
const float PRI[9] = float[9](5.0, 3.0, 2.0, 4.0, 6.0, 1.0, 0.0, 4.5, 3.5);
const vec2 TO_LIGHT = vec2(-0.63, -0.77);

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * vnoise(p);
    p = p * 2.03 + vec2(17.1, 9.7);
    a *= 0.5;
  }
  return s / 0.9375;
}

// Two offset lookups mixed by low-frequency noise hide the 4-tile repeat.
// Gradients are passed in because the terrain id differs between neighbouring
// pixels, so implicit derivatives would be undefined.
vec3 tex2(sampler2D s, vec2 uv, vec2 gx, vec2 gy, float n) {
  vec3 a = textureGrad(s, uv, gx, gy).rgb;
  vec3 b = textureGrad(s, uv + vec2(0.37, 0.61), gx, gy).rgb;
  return mix(a, b, smoothstep(0.485, 0.515, n));
}

vec3 terrainColor(int id, vec2 uv, vec2 gx, vec2 gy, float n) {
  if (id == 0) return tex2(uGrass, uv, gx, gy, n);
  if (id == 1) return tex2(uDirt, uv, gx, gy, n);
  if (id == 2) return tex2(uSand, uv, gx, gy, n);
  if (id == 3) return tex2(uRough, uv, gx, gy, n);
  if (id == 4) return tex2(uSnow, uv, gx, gy, n);
  if (id == 5) return tex2(uSwamp, uv, gx, gy, n);
  if (id == 7) return tex2(uLava, uv, gx, gy, n);
  if (id == 8) return tex2(uCave, uv, gx, gy, n);
  return tex2(uWater, uv, gx, gy, n);
}

vec3 waterColor(vec2 t, vec2 gx, vec2 gy, float depth, float shore) {
  vec2 uv1 = t / 4.0 + vec2(uTime * 0.011, uTime * 0.006);
  vec2 uv2 = t / 5.7 + vec2(-uTime * 0.008, uTime * 0.010) + 0.5;
  vec3 a = textureGrad(uWater, uv1, gx, gy).rgb;
  vec3 b = textureGrad(uWater, uv2, gx * 0.7, gy * 0.7).rgb;
  vec3 tex = (a + b) * 0.5;
  float d = clamp(depth, 0.0, 1.0);
  vec3 tint = mix(vec3(1.05, 1.32, 1.1), vec3(0.92, 0.97, 1.0), smoothstep(0.0, 0.3, d));
  tint = mix(tint, vec3(0.5, 0.62, 0.82), smoothstep(0.3, 1.0, d));
  vec3 col = tex * tint;
  // Glints where the crests of both wave layers meet.
  float g = a.b * b.b;
  col += vec3(0.8, 0.93, 1.0) * smoothstep(0.6, 0.78, g) * 0.5;
  // Surf: a white line at the shore and slow waves rolling in.
  float fw = fwidth(shore) + 0.015;
  float line = 1.0 - smoothstep(0.03, 0.03 + fw * 2.0, shore);
  float wave = fract(shore * 2.4 - uTime * 0.22 + vnoise(t * 2.0) * 0.6);
  float band = smoothstep(0.0, 0.08, wave) * (1.0 - smoothstep(0.08, 0.22, wave)) * (1.0 - smoothstep(0.1, 0.55, shore));
  col = mix(col, vec3(0.93, 0.98, 1.0), clamp(line * 0.85 + band * 0.4, 0.0, 1.0));
  return col;
}

void main() {
  vec2 t = vPos / uTile;

  // Road distance (tiles) and forest-floor shade. Derivatives are taken here,
  // outside any branch.
  vec4 rf = texture(uRoadField, t / uMapSize);
  float rd = rf.r * ${ROAD_MAX.toFixed(2)} + (vnoise(t * 1.3 + 70.0) - 0.5) * 0.025;
  float rpx = fwidth(rd);
  vec2 rgrad = vec2(dFdx(rd), dFdy(rd));
  vec2 rOut = rgrad / max(length(rgrad), 1e-6);
  float forest = rf.g;
  // Road kind: 0 dirt, 0.5 gravel, 1 cobblestone (blended where kinds meet).
  float rk = rf.b;
  vec3 roadTint = rk < 0.5 ? mix(uRoadTintDirt, uRoadTintGravel, rk * 2.0) : mix(uRoadTintGravel, uRoadTintCobble, rk * 2.0 - 1.0);

  // Organic borders: warp the lookup into the per-tile weights.
  vec2 warp = vec2(fbm(t * 0.9), fbm(t * 0.9 + vec2(31.7, 11.3))) - 0.5;
  vec2 fine = vec2(vnoise(t * 4.0 + 3.1), vnoise(t * 4.0 + 8.7)) - 0.5;
  vec2 q = t + warp * 0.7 + fine * 0.18;
  vec4 A = texture(uWeightsA, q / uMapSize);
  vec4 B = texture(uWeightsB, q / uMapSize);
  vec4 C = texture(uWeightsC, q / uMapSize);
  float w[9] = float[9](A.r, A.g, A.b, A.a, B.r, B.g, B.b, C.r, C.g);

  int i1 = 0;
  int i2 = 0;
  float w1 = -1.0;
  float w2 = -1.0;
  for (int i = 0; i < 9; i++) {
    float v = w[i];
    if (v > w1) { w2 = w1; i2 = i1; w1 = v; i1 = i; }
    else if (v > w2) { w2 = v; i2 = i; }
  }
  // Margin to the nearest border: 0 on it, growing by about 2 per tile.
  float m = w1 - w2;

  vec2 uv = t / 4.0;
  vec2 gx = dFdx(uv);
  vec2 gy = dFdy(uv);
  float sel = vnoise(t * 0.35 + 40.0);
  float fwm = fwidth(m) * 1.2 + 0.01;
  float edge = 1.0 - smoothstep(0.0, fwm, m);

  vec3 col;
  if (i1 == 6) {
    col = waterColor(t, gx, gy, B.a, m);
  } else {
    col = terrainColor(i1, uv, gx, gy, sel);

    if (i2 == 6 && w2 > 0.0) {
      // Beach: a band of sand along the water, wet and darker at the waterline,
      // then the surf line where it meets the water.
      vec3 sand = tex2(uSand, uv, gx, gy, sel);
      float beach = 1.0 - smoothstep(0.2, 0.34, m + (vnoise(t * 3.0) - 0.5) * 0.12);
      float wet = 1.0 - smoothstep(0.0, 0.1, m);
      sand *= 1.0 - 0.3 * wet;
      col = mix(col, sand, beach);
      col = mix(col, waterColor(t, gx, gy, 0.0, 0.0), 0.5 * edge);
    } else if (w2 > 0.0) {
      col = mix(col, terrainColor(i2, uv, gx, gy, sel), 0.5 * edge);
      // As on genre maps, two land types never touch directly: a narrow strip of
      // worn earth runs between them. Dirt and sand are themselves the strip.
      if (i1 != 1 && i2 != 1 && i1 != 2 && i2 != 2) {
        float strip = 1.0 - smoothstep(0.1, 0.2, m + (vnoise(t * 3.3 + 11.0) - 0.5) * 0.14);
        vec3 dirt = tex2(uDirt, uv, gx, gy, sel) * vec3(0.95, 0.93, 0.9);
        col = mix(col, dirt, strip * 0.92);
      }
      // Relief: the lower terrain is shadowed by the higher one, the higher one
      // gets a dark rim and a faint lit lip.
      vec2 grad = vec2(dFdx(m), dFdy(m));
      vec2 toBorder = -grad / max(length(grad), 1e-5);
      float facing = 0.45 + 0.55 * clamp(dot(toBorder, TO_LIGHT) * 0.5 + 0.5, 0.0, 1.0);
      if (PRI[i1] < PRI[i2]) {
        float near = 1.0 - smoothstep(0.0, 0.5, m);
        col *= 1.0 - 0.5 * near * near * facing;
      } else {
        float rim = 1.0 - smoothstep(0.0, 0.06 + fwm, m);
        float lip = smoothstep(0.05, 0.1, m) * (1.0 - smoothstep(0.1, 0.22, m));
        col *= 1.0 - 0.35 * rim;
        col += lip * 0.07 * (1.0 - facing);
      }
    }

    // Forest floor: darker and cooler under the trees.
    col *= 1.0 - 0.3 * forest;
    col = mix(col, col * vec3(0.82, 0.96, 1.05), forest * 0.4);

    // Roads: cobbles inside, a kerb of larger stones with a bevel, dark joints,
    // a crisp outline and a short contact shadow on the ground outside.
    float hw = 0.23;
    float kw = 0.07;
    float inRoad = 1.0 - smoothstep(hw - rpx * 0.75, hw + rpx * 0.75, rd);
    float halo = (1.0 - smoothstep(hw, hw + 0.07, rd)) * (1.0 - inRoad);
    float lightSide = dot(rOut, TO_LIGHT);
    col *= 1.0 - halo * (0.3 - 0.12 * lightSide);
    if (inRoad > 0.0) {
      vec3 rc = textureGrad(uRoad, uv * 1.6, gx * 1.6, gy * 1.6).rgb;
      vec3 kc = textureGrad(uRoad, uv * 0.85 + vec2(0.31, 0.17), gx * 0.85, gy * 0.85).rgb * vec3(1.12, 1.07, 0.98);
      float s = clamp((rd - (hw - kw)) / kw, 0.0, 1.0);
      float bevel = smoothstep(0.6, 1.0, s) * lightSide - (1.0 - smoothstep(0.0, 0.35, s)) * lightSide;
      kc *= 1.0 + 0.4 * bevel;
      float inKerb = smoothstep(hw - kw - rpx, hw - kw + rpx, rd);
      rc = mix(rc * 0.9, kc, inKerb);
      float joint = 1.0 - smoothstep(rpx * 0.6, rpx * 1.8, abs(rd - (hw - kw)));
      float outline = 1.0 - smoothstep(rpx * 0.4, rpx * 1.6, abs(rd - hw + rpx * 0.8));
      rc *= 1.0 - 0.5 * joint;
      rc *= 1.0 - 0.55 * outline;
      rc *= roadTint;
      col = mix(col, rc, inRoad);
    }
  }

  // Large-scale light and colour drift, like brush washes over the map.
  float tone = fbm(t * 0.11 + 5.0);
  col *= 0.86 + 0.28 * tone;
  col = mix(col, col * vec3(1.06, 1.0, 0.9), smoothstep(0.45, 0.8, fbm(t * 0.06 + 11.0)));

  finalColor = vec4(col, 1.0) * uColor * uWorldColorAlpha;
}`;

export type GroundTextures = Record<TerrainId | "road", Texture>;

export class TerrainLayer {
  readonly mesh: Mesh<MeshGeometry, Shader>;
  private sources: BufferImageSource[];

  /** `forest`: one byte per tile, non-zero where trees grow (darkens the ground). */
  constructor(map: GameMap, textures: GroundTextures, forest: Uint8Array) {
    const { width, height } = map;
    const [weightsA, weightsB, weightsC] = buildWeights(map);
    this.sources = [
      dataSource(weightsA, width, height),
      dataSource(weightsB, width, height),
      dataSource(weightsC, width, height),
      dataSource(buildRoadField(map, forest), width * ROAD_RES, height * ROAD_RES),
    ];
    const W = width * TILE;
    const H = height * TILE;
    const geometry = new MeshGeometry({
      positions: new Float32Array([0, 0, W, 0, W, H, 0, H]),
      uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
      indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
    });
    const shader = Shader.from({
      gl: { vertex, fragment },
      resources: {
        uGrass: textures.grass.source,
        uDirt: textures.dirt.source,
        uSand: textures.sand.source,
        uRough: textures.rough.source,
        uSnow: textures.snow.source,
        uSwamp: textures.swamp.source,
        uWater: textures.water.source,
        uLava: textures.lava.source,
        uCave: textures.subterranean.source,
        uRoad: textures.road.source,
        uWeightsA: this.sources[0],
        uWeightsB: this.sources[1],
        uWeightsC: this.sources[2],
        uRoadField: this.sources[3],
        terrainUniforms: {
          uMapSize: { value: new Float32Array([width, height]), type: "vec2<f32>" },
          uTile: { value: TILE, type: "f32" },
          uTime: { value: 0, type: "f32" },
          uRoadTintDirt: { value: rgb(ROAD_TINTS.dirt), type: "vec3<f32>" },
          uRoadTintGravel: { value: rgb(ROAD_TINTS.gravel), type: "vec3<f32>" },
          uRoadTintCobble: { value: rgb(ROAD_TINTS.cobblestone), type: "vec3<f32>" },
        },
      },
    });
    this.mesh = new Mesh({ geometry, shader });
  }

  /** Advances the water animation. */
  setTime(seconds: number): void {
    // Wrap to keep float precision; the animation has no visible period this long.
    this.mesh.shader!.resources.terrainUniforms.uniforms.uTime = seconds % 3600;
  }

  destroy(): void {
    const { geometry, shader } = this.mesh;
    this.mesh.destroy();
    shader?.destroy();
    geometry.destroy();
    for (const s of this.sources) s.destroy();
  }
}

/** 0xRRGGBB as a 0..1 vec3. */
function rgb(color: number): Float32Array {
  return new Float32Array([((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255]);
}

/** Road kind as stored in the road field's B channel (shader: 0 dirt, 0.5 gravel, 1 cobblestone). */
const ROAD_KIND_LEVEL: Record<RoadKind, number> = { dirt: 0, gravel: 128, cobblestone: 255 };

function dataSource(data: Uint8Array, width: number, height: number): BufferImageSource {
  return new BufferImageSource({
    resource: data,
    width,
    height,
    format: "rgba8unorm",
    alphaMode: "no-premultiply-alpha",
    scaleMode: "linear",
  });
}

/**
 * Per-tile terrain membership (9 channels over three textures) and water depth
 * (B alpha).
 */
function buildWeights(map: GameMap): [Uint8Array, Uint8Array, Uint8Array] {
  const { width, height } = map;
  const a = new Uint8Array(width * height * 4);
  const b = new Uint8Array(width * height * 4);
  const c = new Uint8Array(width * height * 4);
  const depth = waterDepth(map);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const k = TERRAIN_ORDER.indexOf(tileAt(map, x, y).terrain);
      if (k < 4) a[i * 4 + k] = 255;
      else if (k < 7) b[i * 4 + k - 4] = 255;
      else c[i * 4 + k - 7] = 255;
      b[i * 4 + 3] = Math.round(Math.min(1, depth[i] / DEPTH_TILES) * 255);
    }
  }
  return [a, b, c];
}

/** Tiles from the nearest land, 0 on land (8-connected BFS). */
function waterDepth(map: GameMap): Float32Array {
  const { width, height } = map;
  const d = new Float32Array(width * height).fill(Infinity);
  const queue: number[] = [];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (tileAt(map, x, y).terrain !== "water") {
        d[y * width + x] = 0;
        queue.push(y * width + x);
      }
  for (let h = 0; h < queue.length; h++) {
    const i = queue[h];
    const x = i % width;
    const y = Math.floor(i / width);
    for (const dir of DIRS8) {
      const nx = x + dir.x;
      const ny = y + dir.y;
      if (!inBounds(map, nx, ny)) continue;
      const j = ny * width + nx;
      if (d[j] > d[i] + 1) {
        d[j] = d[i] + 1;
        queue.push(j);
      }
    }
  }
  for (let i = 0; i < d.length; i++) if (!Number.isFinite(d[i])) d[i] = DEPTH_TILES;
  return d;
}

/**
 * Distance to the road network, ROAD_RES texels per tile, and the kind of the
 * nearest road. Roads join the centres of neighbouring road tiles; a diagonal
 * link is used only when no straight pair already connects the two tiles.
 */
function buildRoadField(map: GameMap, forest: Uint8Array): Uint8Array {
  const { width, height } = map;
  const W = width * ROAD_RES;
  const H = height * ROAD_RES;
  const dist = new Float32Array(W * H).fill(ROAD_MAX);
  const kind = new Uint8Array(W * H);
  const road = (x: number, y: number) => inBounds(map, x, y) && tileAt(map, x, y).road !== null;
  const kindAt = (x: number, y: number) => ROAD_KIND_LEVEL[tileAt(map, x, y).road ?? "dirt"];

  /** A road from tile centre (ax, ay) to (bx, by); each half takes the kind of its own tile. */
  const segment = (ax: number, ay: number, bx: number, by: number) => {
    const kindA = kindAt(Math.floor(ax), Math.floor(ay));
    const kindB = kindAt(Math.floor(bx), Math.floor(by));
    const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - ROAD_MAX) * ROAD_RES));
    const x1 = Math.min(W - 1, Math.ceil((Math.max(ax, bx) + ROAD_MAX) * ROAD_RES));
    const y0 = Math.max(0, Math.floor((Math.min(ay, by) - ROAD_MAX) * ROAD_RES));
    const y1 = Math.min(H - 1, Math.ceil((Math.max(ay, by) + ROAD_MAX) * ROAD_RES));
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const x = (px + 0.5) / ROAD_RES;
        const y = (py + 0.5) / ROAD_RES;
        const t = len2 > 0 ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / len2)) : 0;
        const d = Math.hypot(x - (ax + dx * t), y - (ay + dy * t));
        const i = py * W + px;
        if (d < dist[i]) {
          dist[i] = d;
          kind[i] = t < 0.5 ? kindA : kindB;
        }
      }
    }
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!road(x, y)) continue;
      segment(x + 0.5, y + 0.5, x + 0.5, y + 0.5);
      for (const d of DIRS8) {
        const nx = x + d.x;
        const ny = y + d.y;
        if (!road(nx, ny)) continue;
        if (ny < y || (ny === y && nx < x)) continue;
        if (d.x !== 0 && d.y !== 0 && (road(x + d.x, y) || road(x, y + d.y))) continue;
        segment(x + 0.5, y + 0.5, nx + 0.5, ny + 0.5);
      }
    }
  }

  // Round the corners of turns: a light blur of the distance field.
  const smoothDist = boxBlur(dist, W, H, 1);
  for (let i = 0; i < W * H; i++) dist[i] = smoothDist[i];

  // Forest shade: the tile mask, raised slightly (crowns overhang the tile
  // behind) and blurred to soft edges.
  let shade: Float32Array = new Float32Array(W * H);
  const lift = Math.round(ROAD_RES * 0.3);
  for (let py = 0; py < H; py++)
    for (let px = 0; px < W; px++) {
      const ty = Math.min(height - 1, Math.floor((py + lift) / ROAD_RES));
      shade[py * W + px] = forest[ty * width + Math.floor(px / ROAD_RES)] ? 1 : 0;
    }
  for (let pass = 0; pass < 2; pass++) shade = boxBlur(shade, W, H, Math.round(ROAD_RES * 0.35));

  const out = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    out[i * 4] = Math.round((dist[i] / ROAD_MAX) * 255);
    out[i * 4 + 1] = Math.round(shade[i] * 255);
    out[i * 4 + 2] = kind[i];
    out[i * 4 + 3] = 255;
  }
  return out;
}

/** Separable box blur with clamped edges. */
function boxBlur(src: Float32Array, W: number, H: number, r: number): Float32Array {
  const tmp = new Float32Array(W * H);
  const out = new Float32Array(W * H);
  const n = 2 * r + 1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += src[y * W + Math.min(W - 1, Math.max(0, x + k))];
      tmp[y * W + x] = s / n;
    }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += tmp[Math.min(H - 1, Math.max(0, y + k)) * W + x];
      out[y * W + x] = s / n;
    }
  return out;
}

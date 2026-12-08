// Comparison sheets of the town, hero and map-object painters: a canvas filled
// with a colour or a painted texture, on which atlas frames are blended at
// their anchors (scaled, tinted, or as a 45 % cast shadow), written as a PNG.
// Frames can come from this run's frame list or from an atlas already on disk
// (the nature atlas beside the new art for scale).
//
// Exports
//   new Sheet(w, h, fill = 0x3f8a2a)
//                      a w × h RGBA canvas; `fill` is a 0xRRGGBB colour or an image
//                      { w, h, data } tiled over it.
//     .draw(img, ax, ay, { k = 1, shadow = false, tint })
//                      blends `img` ({ w, h, data, anchor }) with its anchor at (ax, ay),
//                      scaled by k (bilinear, premultiplied); `shadow` darkens the
//                      canvas by 45 % of the image's alpha; `tint` (0xRRGGBB)
//                      multiplies its colour, as a runtime tint does.
//     .rect(x, y, w, h, color)   a filled rectangle.
//     .write(file)               the PNG.
//   imageOf(frame) -> { w, h, data, anchor }   a frame of a painter's list.
//   readAtlas(path) -> (name) -> image | null
//                      the frames of an atlas json on disk (its webp decoded with
//                      `dwebp`, paint/preview.mjs readWebp), untrimmed, with anchors.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { clamp, hex, pngRGBA } from "./lib.mjs";
import { readWebp } from "./preview.mjs";

export class Sheet {
  constructor(w, h, fill = 0x3f8a2a) {
    this.w = w;
    this.h = h;
    this.data = new Uint8Array(w * h * 4);
    const c = typeof fill === "number" ? hex(fill).map((v) => Math.round(v * 255)) : null;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const d = (y * w + x) * 4;
        if (c) {
          this.data[d] = c[0];
          this.data[d + 1] = c[1];
          this.data[d + 2] = c[2];
        } else {
          const s = ((y % fill.h) * fill.w + (x % fill.w)) * 4;
          this.data[d] = fill.data[s];
          this.data[d + 1] = fill.data[s + 1];
          this.data[d + 2] = fill.data[s + 2];
        }
        this.data[d + 3] = 255;
      }
  }

  rect(x, y, w, h, color) {
    const c = hex(color).map((v) => Math.round(v * 255));
    for (let yy = Math.max(0, y); yy < Math.min(this.h, y + h); yy++)
      for (let xx = Math.max(0, x); xx < Math.min(this.w, x + w); xx++) {
        const d = (yy * this.w + xx) * 4;
        this.data[d] = c[0];
        this.data[d + 1] = c[1];
        this.data[d + 2] = c[2];
      }
  }

  draw(img, ax, ay, { k = 1, shadow = false, tint } = {}) {
    const tc = tint === undefined ? [1, 1, 1] : hex(tint);
    const ox = ax - img.anchor.x * img.w * k;
    const oy = ay - img.anchor.y * img.h * k;
    const x0 = Math.max(0, Math.floor(ox));
    const y0 = Math.max(0, Math.floor(oy));
    const x1 = Math.min(this.w, Math.ceil(ox + img.w * k));
    const y1 = Math.min(this.h, Math.ceil(oy + img.h * k));
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) {
        const sx = (x + 0.5 - ox) / k - 0.5;
        const sy = (y + 0.5 - oy) / k - 0.5;
        const ix = Math.floor(sx);
        const iy = Math.floor(sy);
        const fx = sx - ix;
        const fy = sy - iy;
        let a = 0;
        const rgb = [0, 0, 0];
        for (const [dx, dy, wgt] of [
          [0, 0, (1 - fx) * (1 - fy)],
          [1, 0, fx * (1 - fy)],
          [0, 1, (1 - fx) * fy],
          [1, 1, fx * fy],
        ]) {
          const xx = ix + dx;
          const yy = iy + dy;
          if (xx < 0 || yy < 0 || xx >= img.w || yy >= img.h) continue;
          const s = (yy * img.w + xx) * 4;
          const sa = img.data[s + 3] / 255;
          a += wgt * sa;
          for (let c = 0; c < 3; c++) rgb[c] += wgt * (img.data[s + c] / 255) * sa;
        }
        if (a <= 0) continue;
        const d = (y * this.w + x) * 4;
        if (shadow) {
          for (let c = 0; c < 3; c++) this.data[d + c] = Math.round(this.data[d + c] * (1 - 0.45 * a));
          continue;
        }
        for (let c = 0; c < 3; c++) this.data[d + c] = Math.round(clamp(this.data[d + c] / 255 * (1 - a) + rgb[c] * tc[c]) * 255);
      }
  }

  write(file) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, pngRGBA(this.w, this.h, this.data));
  }
}

export const imageOf = (f) => ({ w: f.out, h: f.out, data: f.px, anchor: f.anchor });

/** The frames of an atlas on disk, by name (all pages), untrimmed with their anchors. */
export function readAtlas(path) {
  const pages = [];
  const first = JSON.parse(readFileSync(path, "utf8"));
  const dir = dirname(path);
  for (const json of [first, ...(first.meta.related_multi_packs ?? []).map((p) => JSON.parse(readFileSync(join(dir, p), "utf8")))]) {
    pages.push({ json, img: null });
  }
  return (name) => {
    const page = pages.find((p) => p.json.frames[name]);
    if (!page) return null;
    page.img ??= readWebp(join(dir, page.json.meta.image));
    const f = page.json.frames[name];
    const w = f.sourceSize.w;
    const h = f.sourceSize.h;
    const data = new Uint8Array(w * h * 4);
    for (let y = 0; y < f.frame.h; y++)
      for (let x = 0; x < f.frame.w; x++) {
        const s = ((f.frame.y + y) * page.img.w + f.frame.x + x) * 4;
        const d = ((f.spriteSourceSize.y + y) * w + f.spriteSourceSize.x + x) * 4;
        for (let c = 0; c < 4; c++) data[d + c] = page.img.data[s + c];
      }
    return { w, h, data, anchor: f.anchor ?? { x: 0, y: 0 } };
  };
}

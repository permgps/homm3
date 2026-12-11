import { useEffect, useState } from "react";
import type { ResourceId } from "../game";
import { ICONS, RESOURCE_ICONS, type AtlasRef } from "../render/sprites";
import { usePictureSize, type PictureKind } from "./pictures";

const BASE = import.meta.env.BASE_URL;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A frame of a painted atlas page: where it lies in the page image and where in its untrimmed box. */
interface PaintedFrame {
  image: string;
  page: { w: number; h: number };
  frame: Rect;
  offset: Rect;
  source: { w: number; h: number };
}

type Frames = Map<string, PaintedFrame>;

interface SheetJson {
  frames: Record<string, { frame: Rect; spriteSourceSize: Rect; sourceSize: { w: number; h: number } }>;
  meta: { image: string; size: { w: number; h: number }; related_multi_packs?: string[] };
}

// Loaded on first use (never at app start), once per atlas, and shared by every image of it.
const loaded = new Map<string, Frames>();
const pending = new Map<string, Promise<Frames>>();

/** Reads one page of `atlas` (a json beside its image) and, for the first page, the other pages it lists. */
async function loadPage(dir: string, file: string, frames: Frames, first: boolean): Promise<void> {
  const sheet = (await (await fetch(`${BASE}assets/${dir}${file}`)).json()) as SheetJson;
  const image = `${BASE}assets/${dir}${sheet.meta.image}`;
  for (const [name, f] of Object.entries(sheet.frames)) {
    frames.set(name, { image, page: sheet.meta.size, frame: f.frame, offset: f.spriteSourceSize, source: f.sourceSize });
  }
  if (first) await Promise.all((sheet.meta.related_multi_packs ?? []).map((p) => loadPage(dir, p, frames, false)));
}

function loadAtlas(atlas: string): Promise<Frames> {
  let p = pending.get(atlas);
  if (!p) {
    const cut = atlas.lastIndexOf("/") + 1;
    const frames: Frames = new Map();
    p = loadPage(atlas.slice(0, cut), `${atlas.slice(cut)}.json`, frames, true).then(() => {
      loaded.set(atlas, frames);
      return frames;
    });
    pending.set(atlas, p);
  }
  return p;
}

/** The frame of `image` once its atlas has loaded (the component redraws then), else undefined. */
function useFrame(image: AtlasRef): PaintedFrame | undefined {
  const [, setLoads] = useState(0);
  const frames = loaded.get(image.atlas);
  useEffect(() => {
    if (loaded.has(image.atlas)) return;
    let live = true;
    void loadAtlas(image.atlas).then(() => live && setLoads((n) => n + 1));
    return () => {
      live = false;
    };
  }, [image.atlas]);
  return frames?.get(image.frame);
}

/**
 * A frame of one of our painted atlases that covers its parent box (the parent is positioned) at any aspect: the
 * picture keeps its proportions, fills the box and is cropped at the centre (the town list pictures, 2:1, in the
 * wide panel slot and the square drawer slot). Pure CSS: the box is a size container and the picture's span is
 * the larger of the box's width and its height × the picture's aspect, with percentage background coordinates.
 */
export function PaintedCover({ image }: { image: AtlasRef }) {
  const f = useFrame(image);
  if (!f) return <span className="painted-cover" />;
  const { frame, page } = f;
  const pct = (at: number, size: number, total: number) => (total === size ? 0 : (at / (total - size)) * 100);
  return (
    <span className="painted-cover">
      <span
        style={{
          aspectRatio: `${frame.w} / ${frame.h}`,
          width: `max(100cqw, calc(100cqh * ${frame.w / frame.h}))`,
          backgroundImage: `url(${f.image})`,
          backgroundSize: `${(page.w / frame.w) * 100}% ${(page.h / frame.h) * 100}%`,
          backgroundPosition: `${pct(frame.x, frame.w, page.w)}% ${pct(frame.y, frame.h, page.h)}%`,
        }}
      />
    </span>
  );
}

/**
 * A frame of one of our painted atlases (portraits, game icons) fitted into a
 * `size`×`size` box. Until its atlas has loaded it is an empty box of the
 * same size, so the layout does not move.
 */
export function PaintedImage({ image, size, className }: { image: AtlasRef; size: number; className?: string }) {
  const f = useFrame(image);
  const cls = className ? `painted-img ${className}` : "painted-img";
  if (!f) return <span className={cls} style={{ width: size, height: size }} />;
  const k = size / Math.max(f.source.w, f.source.h);
  return (
    <span className={cls} style={{ width: size, height: size }}>
      <span
        style={{
          left: (f.offset.x + (Math.max(f.source.w, f.source.h) - f.source.w) / 2) * k,
          top: (f.offset.y + (Math.max(f.source.w, f.source.h) - f.source.h) / 2) * k,
          width: f.frame.w * k,
          height: f.frame.h * k,
          backgroundImage: `url(${f.image})`,
          backgroundSize: `${f.page.w * k}px ${f.page.h * k}px`,
          backgroundPosition: `${-f.frame.x * k}px ${-f.frame.y * k}px`,
        }}
      />
    </span>
  );
}

/** The painted picture of a resource (resource bar, costs, market, kingdom overview, reward lines). */
export function ResourceIcon({ resource, size }: { resource: ResourceId; size: number }) {
  return <PaintedImage image={RESOURCE_ICONS[resource]} size={size} />;
}

/** A skill icon with its level as 1-3 pips along the bottom (no text). */
export function SkillPicture({ skill, level, size }: { skill: string; level: number; size: number }) {
  const image = ICONS.skills[skill];
  return (
    <span className="skill-pic" style={{ width: size, height: size }}>
      {image ? <PaintedImage image={image} size={size} /> : null}
      <span className="skill-pips" aria-hidden="true">
        {Array.from({ length: Math.max(0, Math.min(3, level)) }, (_, i) => (
          <i key={i} />
        ))}
      </span>
    </span>
  );
}

/** A painted picture at the display size of `kind` in the current layout (docs/mechanics/visual-study.md). */
export function Picture({ image, kind, className }: { image: AtlasRef; kind: PictureKind; className?: string }) {
  return <PaintedImage image={image} size={usePictureSize(kind)} className={className} />;
}

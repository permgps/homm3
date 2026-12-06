import { useEffect, useState } from "react";
import { frame } from "../render/sprites";

const BASE = import.meta.env.BASE_URL;

interface Atlas {
  frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>;
  size: { w: number; h: number };
}

// Loaded once per page and shared by every portrait.
let atlas: Atlas | null = null;
let pending: Promise<void> | null = null;
function loadAtlas(): Promise<void> {
  pending ??= fetch(`${BASE}assets/atlas/medieval@2x.json`)
    .then((r) => r.json())
    .then((j) => {
      atlas = { frames: j.frames, size: j.meta.size };
    });
  return pending;
}

/** A sprite from the map atlas, fitted into a `size`×`size` box (portraits, army slots). */
export function AtlasImage({ name, size }: { name: string; size: number }) {
  const [, setReady] = useState(atlas !== null);
  useEffect(() => {
    if (!atlas) void loadAtlas().then(() => setReady(true));
  }, []);
  const f = atlas?.frames[frame(name)]?.frame;
  if (!atlas || !f) return <span className="atlas-img" style={{ width: size, height: size }} />;
  const k = Math.min(size / f.w, size / f.h);
  return (
    <span className="atlas-img" style={{ width: size, height: size }}>
      <span
        style={{
          width: f.w * k,
          height: f.h * k,
          backgroundImage: `url(${BASE}assets/atlas/medieval@2x.png)`,
          backgroundSize: `${atlas.size.w * k}px ${atlas.size.h * k}px`,
          backgroundPosition: `${-f.x * k}px ${-f.y * k}px`,
        }}
      />
    </span>
  );
}

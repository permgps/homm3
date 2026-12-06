// Converts Kenney's Starling-style XML atlas into a PixiJS spritesheet JSON.
// Usage: npm run atlas
import { readFileSync, writeFileSync } from "node:fs";

const src = "assets-src/kenney-medieval-rts/medievalRTS_spritesheet@2.xml";
const out = "public/assets/atlas/medieval@2x.json";

const xml = readFileSync(src, "utf8");
const frames = {};
const re = /<SubTexture name="([^"]+)" x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)"\/>/g;
for (const m of xml.matchAll(re)) {
  const [, name, x, y, w, h] = m;
  frames[name.replace(/\.png$/, "")] = {
    frame: { x: +x, y: +y, w: +w, h: +h },
  };
}

const data = {
  frames,
  meta: {
    image: "medieval@2x.png",
    size: { w: 1104, h: 1100 },
    scale: "2",
    source: "Kenney Medieval RTS (CC0) — https://kenney.nl/assets/medieval-rts",
  },
};
writeFileSync(out, JSON.stringify(data, null, 1));
console.log(`Wrote ${Object.keys(frames).length} frames to ${out}`);

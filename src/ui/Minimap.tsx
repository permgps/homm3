import { useEffect, useRef } from "react";
import { controller } from "../app/controller";
import { useUI } from "../app/store";
import { footprint, visibleObjects } from "../game";
import { MINIMAP_TERRAIN_COLORS, NEUTRAL_COLOR, PLAYER_COLORS, cssColor } from "../render/sprites";

const SIZE = 216;

/** Terrain, the objects the player sees (visibleObjects), heroes and the camera frame; click, tap or drag to move the camera. */
export function Minimap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const baseRef = useRef<HTMLCanvasElement | null>(null);
  // The press being dragged, set only when it began here: not one that came from outside or only stopped a
  // walking hero (useWalkStop). Pointer capture cannot tell: a touch is captured by its target on its own.
  const dragId = useRef<number | null>(null);
  const version = useUI((s) => s.version);
  const game = useUI((s) => s.game);

  // Static layer: redrawn when the game changes.
  useEffect(() => {
    if (!game) return;
    const { width, height } = game.map;
    const base = baseRef.current ?? document.createElement("canvas");
    baseRef.current = base;
    base.width = width;
    base.height = height;
    const ctx = base.getContext("2d")!;
    const img = ctx.createImageData(width, height);
    const explored = game.players[game.currentPlayer].explored;
    for (let i = 0; i < width * height; i++) {
      const t = game.map.tiles[i];
      let color = MINIMAP_TERRAIN_COLORS[t.terrain];
      if (t.road) color = 0xc89048;
      const shade = explored[i] ? 1 : 0;
      img.data[i * 4] = ((color >> 16) & 255) * shade;
      img.data[i * 4 + 1] = ((color >> 8) & 255) * shade;
      img.data[i * 4 + 2] = (color & 255) * shade;
      img.data[i * 4 + 3] = 255;
    }
    // Objects as the player sees them: on explored tiles, plus those a reveal shows beyond the fog.
    const visible = new Set(visibleObjects(game, game.currentPlayer));
    for (const o of game.objects) {
      if (!visible.has(o.id)) continue;
      let color: number | null = null;
      if (o.kind === "obstacle") color = o.w ? 0x4a3e33 : 0x24402a;
      if (o.kind === "town" || o.kind === "mine")
        color = o.owner === null ? NEUTRAL_COLOR : PLAYER_COLORS[game.players[o.owner].color];
      if (o.kind === "monster") color = 0x7a1d1d;
      if (color === null) continue;
      const tiles = o.kind === "town" ? controller.townTiles(o) : o.kind === "obstacle" ? footprint(o).blocked : [o];
      for (const p of tiles) {
        const j = (p.y * width + p.x) * 4;
        img.data[j] = (color >> 16) & 255;
        img.data[j + 1] = (color >> 8) & 255;
        img.data[j + 2] = color & 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    draw();
  }, [game, version]);

  useEffect(() => controller.subscribeCamera(draw), []);

  function draw() {
    const canvas = canvasRef.current;
    const base = baseRef.current;
    const g = useUI.getState().game;
    if (!canvas || !base || !g) return;
    const ctx = canvas.getContext("2d")!;
    const scale = SIZE / Math.max(g.map.width, g.map.height);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.drawImage(base, 0, 0, g.map.width * scale, g.map.height * scale);
    for (const h of g.heroes) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(h.x * scale - 1, h.y * scale - 1, scale + 2, scale + 2);
      ctx.fillStyle = cssColor(PLAYER_COLORS[g.players[h.owner].color]);
      ctx.fillRect(h.x * scale, h.y * scale, scale, scale);
    }
    const v = controller.viewRect();
    if (v) {
      ctx.strokeStyle = "#ffe9a0";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(v.x * scale, v.y * scale, v.w * scale, v.h * scale);
    }
  }

  function endDrag() {
    dragId.current = null;
  }

  function onPointer(e: React.PointerEvent<HTMLCanvasElement>) {
    if (e.type === "pointermove" && (e.buttons !== 1 || dragId.current !== e.pointerId)) return;
    if (e.type === "pointerdown") {
      dragId.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const g = useUI.getState().game;
    if (!g) return;
    // The canvas may be shown larger than its SIZE pixels (CSS --minimap-size).
    const r = e.currentTarget.getBoundingClientRect();
    const scale = r.width / Math.max(g.map.width, g.map.height);
    controller.centerOnTile(Math.floor((e.clientX - r.left) / scale), Math.floor((e.clientY - r.top) / scale));
  }

  return (
    <canvas
      ref={canvasRef}
      className="minimap"
      width={SIZE}
      height={SIZE}
      onPointerDown={onPointer}
      onPointerMove={onPointer}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    />
  );
}

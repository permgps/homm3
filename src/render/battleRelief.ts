// The painted relief of a battlefield: one picture per hex, under the grid, the marks and the stacks
// (docs/mechanics/battle-relief.md). It only shows BattleState.relief, which never changes during a battle.
import { Sprite, type Container, type Texture } from "pixi.js";
import { hash2, type BattleState, type Hex } from "../game";
import { battleReliefImage } from "./sprites";

/** Puts the picture of every relief hex into `layer`; `height` is the height of a hex in the layer's pixels. */
export function drawBattleRelief(layer: Container, battle: BattleState, textures: Record<string, Texture>, center: (h: Hex) => { x: number; y: number }, height: number): void {
  for (const { x, y, kind } of battle.relief) {
    const texture = textures[battleReliefImage(kind, battle.terrain, Math.floor(hash2(x, y, 9) * 2)).frame];
    if (!texture) continue;
    const s = new Sprite({ texture, anchor: 0.5 });
    s.scale.set(height / texture.height);
    s.position.copyFrom(center({ x, y }));
    layer.addChild(s);
  }
}

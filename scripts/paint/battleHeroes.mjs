// Heroes on the battlefield: each side's hero stands on the strip beside its
// edge of the field (src/render/BattleScene.ts setHeroes), mounted, as the
// reference game shows its heroes beside the battle. One figure per hero class
// (HERO_CLASSES id): the horse and rider of scripts/paint/mounted.mjs (dressed
// after the class's people of scripts/paint/heroes.mjs), seen from the battle
// camera (creatures.mjs FIGURE_ELEV, a three-quarter turn towards the viewer)
// and standing still, a foreleg raised. Our own design, no third-party images.
//
// The left-facing figure is the mirrored model, never a mirrored image, so the
// light stays at the top left (render3d.mjs shade). The banner cloth is cut out
// of the same render as its own layer in the light neutral grey `pennant` ramp,
// so BattleScene tints it with the side's colour; a baked soft cast shadow
// towards the bottom right (paint/shadow.mjs) is its own frame per facing.
//
// Exports
//   BATTLE_HERO_YAW    the turn of the figure towards the viewer.
//   battleHeroFrame(classId) -> "battlehero_<classId>" (the frame base name).
//   buildBattleHero(classId, facing) -> Scene
//                      the figure facing "right" (side 0) or "left" (side 1) in a
//                      creatures.mjs battleFrame(2) frame: 256 output px, the foot
//                      at (0.5, 0.82) of the frame, like a machine or a 2-hex
//                      creature.
//   paintBattleHeroes(classes, sink)
//                      pushes, per class, the frames `battlehero_<class>`,
//                      `battlehero_<class>_flag`, `battlehero_<class>_shadow` (right
//                      facing) and the same with `_l` (left facing) onto
//                      sink.frames, all in the group `battlehero_<class>` (one page).
import { Scene } from "./render3d.mjs";
import { FIGURE_ELEV, Rig, battleFrame } from "./creatures.mjs";
import { ARCH_MATERIALS, pushFrame, pushShadow, renderLayers, seedFrom } from "./architecture.mjs";
import { drawMounted } from "./mounted.mjs";

export const BATTLE_HERO_YAW = 0.45;
/** Gait phase of the standing pose: legs under the body, one foreleg raised (a restless horse), the banner still. */
const STAND_T = 0;

export const battleHeroFrame = (classId) => `battlehero_${classId}`;

export function buildBattleHero(classId, facing) {
  const sc = new Scene(battleFrame(2), ARCH_MATERIALS);
  drawMounted(new Rig(sc, { facing, yaw: BATTLE_HERO_YAW, elev: FIGURE_ELEV }), classId, "e", STAND_T);
  return sc;
}

export function paintBattleHeroes(classes, sink) {
  for (const classId of classes) {
    const t0 = Date.now();
    const base = battleHeroFrame(classId);
    const seed = 7000 + seedFrom(base);
    for (const [facing, sfx] of [
      ["right", ""],
      ["left", "_l"],
    ]) {
      const sc = buildBattleHero(classId, facing);
      const [body, cloth] = renderLayers(sc, seed, [(m) => m !== "pennant", (m) => m === "pennant"]);
      pushFrame(sink.frames, `${base}${sfx}`, body, sc.frame, base);
      pushFrame(sink.frames, `${base}_flag${sfx}`, cloth, sc.frame, base);
      pushShadow(sink.frames, `${base}_shadow${sfx}`, buildBattleHero(classId, facing), base);
    }
    console.log(`${base}: ${Date.now() - t0} ms`);
  }
}

// The window of a scene of two bonded heroes: each with its portrait and line, what the meeting gave, and one button.
import { controller } from "../../app/controller";
import { shownScene, useBondNews } from "../../app/bonds/news";
import { useCaptivityNews } from "../../app/captivity/news";
import { useReturnNews } from "../../app/errands/news";
import { t } from "../../i18n";
import { NewsWindow } from "../NewsWindow";
import { PaintedImage } from "../PaintedImage";
import { heroPic } from "../pictures";

export function BondSceneWindow() {
  // Read so that the window follows the windows that stand before it.
  useBondNews();
  useCaptivityNews((s) => s.open);
  useReturnNews((s) => s.open);
  const scene = shownScene();
  if (!scene) return null;
  return (
    <NewsWindow key={scene.rows.map((r) => r.line).join()} name="bond-scene" icon="hero" title={scene.title} close={t.bonds.close} onClose={() => controller.readBondScene()}>
      {scene.rows.map((r) => (
        <li key={r.defId} className="bond-row" data-hero-def={r.defId}>
          <span className="slot portrait">
            <PaintedImage image={heroPic(r.defId)} size={56} />
          </span>
          <span className="bond-said">
            <b>{r.name}</b>
            <span>{r.line}</span>
          </span>
        </li>
      ))}
      {scene.effect ? <li className="bond-effect">{scene.effect}</li> : null}
    </NewsWindow>
  );
}

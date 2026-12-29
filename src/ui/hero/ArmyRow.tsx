// The hero's army: 7 cells. Tap a stack, then a cell: an empty cell moves it,
// the same creature merges, another creature swaps. Long-press (or right
// click) for the stack's card.
import { controller } from "../../app/controller";
import { useHeroUI, type Picked } from "../../app/hero/heroController";
import { traitNames } from "../../app/describe";
import { levelLines, stackLabel, stackMark } from "../../app/stackLevels";
import { CREATURES, MAX_ARMY_SLOTS, stepsOfSpeed, type ArmySlot, type Hero } from "../../game";
import { creatureName, t } from "../../i18n";
import { PaintedImage, Picture } from "../PaintedImage";
import { creaturePic, usePictureSize } from "../pictures";
import { ReadyMark, StackMark } from "../StackMark";
import { withReady } from "../../app/authorityView";
import type { CardSpec } from "./InfoCard";
import { useLongPress } from "./useLongPress";

const CELLS = Array.from({ length: MAX_ARMY_SLOTS }, (_, i) => i);

export function stackCard(stack: ArmySlot): CardSpec {
  const def = CREATURES[stack.creature];
  const b = t.ui.battle;
  return {
    title: creatureName(stack.creature),
    icon: <Picture image={creaturePic(stack.creature)} kind="large" />,
    text: t.hero.screen.stackCard(creatureName(stack.creature), stack.count),
    numbers: true,
    rows: def
      ? [
          { label: b.attack, value: String(def.attack) },
          { label: b.defense, value: String(def.defense) },
          { label: b.damage, value: `${def.minDamage}–${def.maxDamage}` },
          { label: b.health, value: String(def.hp) },
          { label: b.speed, value: String(def.speed) },
          { label: b.steps, value: String(stepsOfSpeed(def.speed)) },
        ]
      : undefined,
    note: def ? b.speedNote : undefined,
    traits: traitNames(stack.creature, stack.path),
    lines: levelLines(stack),
    line: stack,
  };
}

function Cell({ hero, index, picked, onCard, readOnly }: { hero: Hero; index: number; picked: Picked; onCard: (c: CardSpec) => void; readOnly: boolean }) {
  const stack: ArmySlot | undefined = hero.army[index];
  const selected = picked?.kind === "stack" && picked.ref.heroId === hero.id && picked.slot === index;
  const size = usePictureSize("small");
  const info = () => onCard(stack ? stackCard(stack) : { title: t.hero.screen.armyEmpty });
  // An empty cell names the army's length: the stack is appended. Read-only, a tap only tells about the stack.
  const press = useLongPress(info, readOnly ? info : () => void controller.hero.tapStack({ kind: "hero", heroId: hero.id }, Math.min(index, hero.army.length)));
  return (
    <button
      type="button"
      className={`slot hs-cell ${stack ? "full" : ""} ${selected ? "selected" : ""}`}
      data-army={index}
      aria-pressed={selected}
      aria-label={stack ? withReady(stackLabel(stack), stack) : t.hero.screen.armyEmpty}
      {...press}
    >
      {stack ? (
        <>
          <PaintedImage image={creaturePic(stack.creature)} size={size} />
          <StackMark mark={stackMark(stack)} />
          <ReadyMark stack={stack} />
          <span className="hs-cell-name">{creatureName(stack.creature)}</span>
          <b className="hs-cell-count">{stack.count}</b>
        </>
      ) : (
        <span className="hs-cell-name muted">{t.hero.screen.armyEmpty}</span>
      )}
    </button>
  );
}

export function ArmyRow({ hero, onCard, readOnly = false }: { hero: Hero; onCard: (c: CardSpec) => void; readOnly?: boolean }) {
  const picked = useHeroUI((s) => s.picked);
  return (
    <div className="hs-army" role="list" aria-label={t.hero.screen.army}>
      {CELLS.map((i) => (
        <Cell key={i} hero={hero} index={i} picked={picked} onCard={onCard} readOnly={readOnly} />
      ))}
    </div>
  );
}

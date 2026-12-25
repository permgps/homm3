// The hero's paper doll and backpack. Tap an artifact (or an occupied slot) to
// pick it up, tap a slot to equip it or the backpack button to put it away;
// long-press (or right click) for its card, which carries «Разобрать» on an
// assembled combination. The four war-machine slots are drawn empty: nothing
// fills them before the war machines exist.
import { controller } from "../../app/controller";
import { useHeroUI, type Picked } from "../../app/hero/heroController";
import { SLOT_IDS, SLOT_KIND_OF, artifactDef, type ArtifactLocation, type Hero, type SlotId } from "../../game";
import { t } from "../../i18n";
import { PaintedImage, Picture } from "../PaintedImage";
import { artifactPic, markPic, usePictureSize } from "../pictures";
import type { CardSpec } from "./InfoCard";
import { artifactName, bonusLines, plain } from "./heroText";
import { useLongPress } from "./useLongPress";
import { More } from "../More";

/** Sprite key of a slot: "slot" + the slot id with a capital letter. */
export const slotSprite = (slot: SlotId): string => `slot${slot[0].toUpperCase()}${slot.slice(1)}`;

/** Does the picked artifact sit in this place of this hero? */
function isPicked(picked: Picked, heroId: number, location: ArtifactLocation): boolean {
  if (picked?.kind !== "artifact" || picked.heroId !== heroId) return false;
  const from = picked.from;
  return ("slot" in from && "slot" in location && from.slot === location.slot) || ("backpack" in from && "backpack" in location && from.backpack === location.backpack);
}

/** The information card of an artifact; an assembled combination in a slot gets «Разобрать», or the reason it is `refused` now. */
export function artifactCard(hero: Hero, id: string, location: ArtifactLocation, readOnly = false, refused: string | null = null): CardSpec {
  const text = t.hero.screen.artifactCard;
  const def = artifactDef(id);
  const icon = <Picture image={artifactPic(id)} kind="icon" />;
  if (!def) return { title: artifactName(id), icon, text: text.unknown };
  const rows = [
    { label: text.class, value: t.artifactClasses[def.class] },
    { label: text.value, value: plain(def.value) },
    { label: text.slot, value: t.hero.screen.slotKinds[def.slot] },
  ];
  const lines = [
    ...(def.parts ? [`${text.parts}: ${def.parts.map(artifactName).join(", ")}`] : []),
    ...(def.bonuses.length > 0 ? bonusLines(def) : [text.noBonuses]),
  ];
  const slot = "slot" in location ? location.slot : null;
  const apart = def.parts !== undefined && slot !== null && !readOnly;
  if (apart && refused) lines.push(refused);
  return {
    title: artifactName(id),
    icon,
    text: t.artifacts[id]?.description,
    rows,
    lines,
    action: apart && !refused ? { label: text.disassemble, run: () => void controller.hero.disassemble(hero.id, slot) } : undefined,
  };
}

function DollSlot({ hero, slot, picked, onCard, readOnly, refused }: { hero: Hero; slot: SlotId; picked: Picked; onCard: (c: CardSpec) => void; readOnly: boolean; refused: string | null }) {
  const id = hero.artifacts.equipped[slot];
  const locked = hero.artifacts.locked.includes(slot);
  const slotName = t.slots[slot];
  const selected = isPicked(picked, hero.id, { slot });
  const size = usePictureSize("icon");
  const info = () => onCard(id ? artifactCard(hero, id, { slot }, readOnly, refused) : { title: slotName, text: locked ? t.hero.screen.slotLocked : t.hero.screen.slotEmpty });
  const press = useLongPress(info, () => {
    if (readOnly || (slot === "spellbook" && picked === null && id)) info();
    else void controller.hero.tapArtifact(hero.id, { slot });
  });
  if (SLOT_KIND_OF[slot] === "warMachine") {
    return (
      <div className="slot hs-slot machine" data-slot={slot} aria-label={`${slotName}: ${t.hero.screen.machineEmpty}`}>
        <span className="hs-slot-icon">
          <PaintedImage image={markPic(slotSprite(slot))} size={26} />
        </span>
        <span className="hs-slot-name">{slotName}</span>
      </div>
    );
  }
  const label = id ? artifactName(id) : locked ? t.hero.screen.slotLockedShort : t.hero.screen.slotEmpty;
  return (
    <button
      type="button"
      className={`slot hs-slot ${id ? "full" : ""} ${locked ? "locked" : ""} ${selected ? "selected" : ""}`}
      data-slot={slot}
      aria-pressed={selected}
      aria-label={`${slotName}: ${label}`}
      {...press}
    >
      <span className="hs-slot-icon">
        {id ? <PaintedImage image={artifactPic(id)} size={size} /> : <PaintedImage image={markPic(slotSprite(slot))} size={26} />}
      </span>
      <span className="hs-slot-name">{id ? label : slotName}</span>
      {id ? null : <span className="hs-slot-sub">{label}</span>}
    </button>
  );
}

function BackpackCell({ hero, index, picked, onCard, readOnly }: { hero: Hero; index: number; picked: Picked; onCard: (c: CardSpec) => void; readOnly: boolean }) {
  const id = hero.artifacts.backpack[index];
  const selected = isPicked(picked, hero.id, { backpack: index });
  const size = usePictureSize("icon");
  const info = () => onCard(artifactCard(hero, id, { backpack: index }, readOnly));
  const press = useLongPress(info, readOnly ? info : () => void controller.hero.tapArtifact(hero.id, { backpack: index }));
  return (
    <button type="button" className={`slot hs-slot full ${selected ? "selected" : ""}`} data-backpack={index} aria-pressed={selected} aria-label={artifactName(id)} {...press}>
      <span className="hs-slot-icon">
        <PaintedImage image={artifactPic(id)} size={size} />
      </span>
      <span className="hs-slot-name">{artifactName(id)}</span>
    </button>
  );
}

/** `refused`: why nothing may change its place now, in words; the reason itself stands in the head of the hero screen. */
export function PaperDoll({ hero, onCard, readOnly = false, refused = null }: { hero: Hero; onCard: (c: CardSpec) => void; readOnly?: boolean; refused?: string | null }) {
  const picked = useHeroUI((s) => s.picked);
  const pickedFromSlot = picked?.kind === "artifact" && picked.heroId === hero.id && "slot" in picked.from;
  return (
    <>
      <section className="hs-section hs-doll-section" aria-label={t.hero.screen.doll}>
        <h3 className="hs-h">{t.hero.screen.doll}</h3>
        <div className="hs-doll">
          {SLOT_IDS.map((slot) => (
            <DollSlot key={slot} hero={hero} slot={slot} picked={picked} onCard={onCard} readOnly={readOnly} refused={refused} />
          ))}
        </div>
      </section>
      <section className="hs-section hs-pack-section" aria-label={t.hero.screen.backpack}>
        <h3 className="hs-h">{t.hero.screen.backpack}</h3>
        <div className="hs-backpack" role="list">
          {hero.artifacts.backpack.length === 0 ? <p className="muted hs-pack-empty">{t.hero.screen.backpackEmpty}</p> : null}
          {hero.artifacts.backpack.map((_, i) => (
            <BackpackCell key={i} hero={hero} index={i} picked={picked} onCard={onCard} readOnly={readOnly} />
          ))}
          <More />
        </div>
        {readOnly ? null : (
          <button
            type="button"
            className="btn hs-drop"
            disabled={!pickedFromSlot || refused !== null}
            onClick={() => void controller.hero.tapArtifact(hero.id, { backpack: hero.artifacts.backpack.length })}
          >
            {t.hero.screen.backpackDrop}
          </button>
        )}
      </section>
    </>
  );
}

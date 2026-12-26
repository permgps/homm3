import { controller } from "../../app/controller";
import type { AbsentHero } from "../../app/errands/models";
import type { Hero } from "../../game";
import { t } from "../../i18n";
import { Picture } from "../PaintedImage";
import { heroPic } from "../pictures";
import { Icon } from "../Icon";
import { ScrollList, SlotRow } from "./ScrollList";
import { UI_ICON_COLORS, cssColor } from "../../render/sprites";

/** The current player's heroes, those away last: a column with arrows (panel) or a scrolling row (drawer). */
export function HeroList({ heroes, absent, selectedId, variant, onPick }: {
  heroes: Hero[];
  absent: AbsentHero[];
  selectedId: number | null;
  variant: "panel" | "drawer";
  onPick?: () => void;
}) {
  const items: (Hero | AbsentHero)[] = [...heroes, ...absent];
  const render = (h: Hero | AbsentHero) =>
    "heroId" in h ? <AbsentSlot key={h.heroId} hero={h} onPick={onPick} /> : <HeroSlot key={h.id} hero={h} selected={h.id === selectedId} onPick={onPick} />;
  if (variant === "panel") return <ScrollList label={t.ui.side.heroes} items={items} render={render} />;
  return <SlotRow label={t.ui.side.heroes} items={items} render={render} empty={t.ui.kingdom.noHeroes} />;
}

function HeroSlot({ hero, selected, onPick }: { hero: Hero; selected: boolean; onPick?: () => void }) {
  const pick = () => {
    // A first tap selects the hero and centres the map on it; a second tap on the same hero opens its screen.
    controller.hero.tapListHero(hero.id);
    onPick?.();
  };
  return (
    <button
      className={`slot hero-slot ${selected ? "selected" : ""} ${hero.asleep ? "asleep" : ""}`}
      onClick={pick}
      onDoubleClick={() => controller.onTileInfo(hero.x, hero.y)}
      title={t.ui.side.heroSlot(hero.name, !!hero.asleep, hero.mp, hero.maxMp)}
      aria-label={t.ui.side.heroSlot(hero.name, !!hero.asleep, hero.mp, hero.maxMp)}
    >
      <Picture image={heroPic(hero.defId)} kind="list" />
      <span className="mp-bar vertical">
        <span style={{ height: `${(100 * hero.mp) / hero.maxMp}%` }} />
      </span>
      {hero.asleep ? <Icon name="sleep" size={14} color="#cfe0ff" /> : null}
    </button>
  );
}

/** A hero away on an errand: a tap opens its screen, read-only; the map stays where it is. */
function AbsentSlot({ hero, onPick }: { hero: AbsentHero; onPick?: () => void }) {
  const label = t.errands.absent.label(hero.name, hero.status);
  const open = () => {
    if (controller.hero.openDirect(hero.heroId)) onPick?.();
  };
  return (
    <button type="button" className="slot hero-slot absent" data-absent={hero.heroId} onClick={open} title={label} aria-label={label}>
      <Picture image={heroPic(hero.defId)} kind="list" />
      <Icon name="quest" size={14} color={cssColor(UI_ICON_COLORS.bright)} />
      <span className="absent-days">{hero.short}</span>
    </button>
  );
}

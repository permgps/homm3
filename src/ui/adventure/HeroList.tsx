import { controller } from "../../app/controller";
import type { Hero } from "../../game";
import { t } from "../../i18n";
import { Picture } from "../PaintedImage";
import { heroPic } from "../pictures";
import { Icon } from "../Icon";
import { ScrollList, SlotRow } from "./ScrollList";

/** The current player's heroes: a column with arrows (panel) or a scrolling row (drawer). */
export function HeroList({ heroes, selectedId, variant, onPick }: {
  heroes: Hero[];
  selectedId: number | null;
  variant: "panel" | "drawer";
  onPick?: () => void;
}) {
  const render = (h: Hero) => <HeroSlot key={h.id} hero={h} selected={h.id === selectedId} onPick={onPick} />;
  if (variant === "panel") return <ScrollList label={t.ui.side.heroes} items={heroes} render={render} />;
  return <SlotRow label={t.ui.side.heroes} items={heroes} render={render} empty={t.ui.kingdom.noHeroes} />;
}

function HeroSlot({ hero, selected, onPick }: { hero: Hero; selected: boolean; onPick?: () => void }) {
  const pick = () => {
    // A tap on the already selected hero opens its screen (the portrait in the info window centres the map).
    if (selected) controller.hero.showHero(hero.id);
    else controller.selectHero(hero.id);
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
      <Picture image={heroPic(hero.defId)} kind="small" />
      <span className="mp-bar vertical">
        <span style={{ height: `${(100 * hero.mp) / hero.maxMp}%` }} />
      </span>
      {hero.asleep ? <Icon name="sleep" size={14} color="#cfe0ff" /> : null}
    </button>
  );
}

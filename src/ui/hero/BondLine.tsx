// The «Связи» line of the hero screen: the portraits of the heroes it is bonded to, each with what that hero is to
// it; a tap names the other hero and tells what the bond gives.
import { bondChips } from "../../app/bonds/models";
import type { Hero } from "../../game";
import { t } from "../../i18n";
import { PaintedImage } from "../PaintedImage";
import { heroPic } from "../pictures";
import type { CardSpec } from "./InfoCard";

export function BondLine({ hero, onCard }: { hero: Hero; onCard: (c: CardSpec) => void }) {
  const chips = bondChips(hero.defId);
  if (chips.length === 0) return null;
  return (
    <section className="hs-section hs-bonds" aria-label={t.bonds.label}>
      <h3 className="hs-h">{t.bonds.label}</h3>
      <div className="hs-bond-list">
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            className="slot hs-info hs-bond"
            data-bond={c.id}
            aria-label={`${c.role}: ${c.name}`}
            onClick={() => onCard({ ...c.card, icon: <PaintedImage image={heroPic(c.defId)} size={48} /> })}
          >
            <PaintedImage image={heroPic(c.defId)} size={40} />
            <span>{c.role}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

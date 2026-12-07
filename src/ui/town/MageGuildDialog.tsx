// The mage guild: one shelf per built guild level. In stage 3 the shelves are
// empty and say so; the spells arrive with the magic module.
import { controller } from "../../app/controller";
import type { TownObject } from "../../game";
import { t } from "../../i18n";
import { TownModal } from "./shared";

export function MageGuildDialog({ town }: { town: TownObject }) {
  const g = t.town.guild;
  return (
    <TownModal title={g.title} className="ts-guild-dialog" onClose={() => controller.town.closeDialog()}>
      {town.guild.length === 0 ? <p className="muted">{g.none}</p> : null}
      <div className="ts-shelves">
        {town.guild.map((spells, i) => (
          <section key={i} className="slot ts-shelf" data-shelf={i + 1} aria-label={g.shelf(i + 1)}>
            <h3 className="hs-h">{g.shelf(i + 1)}</h3>
            {spells.length === 0 ? <p className="muted ts-shelf-empty">{g.shelfEmpty}</p> : <p>{spells.length}</p>}
          </section>
        ))}
      </div>
    </TownModal>
  );
}

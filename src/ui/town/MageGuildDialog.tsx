// The mage guild: one shelf per built guild level with the spells rolled for it
// (town.guild[level - 1]) as cards — icon, name, school, level, cost — marked
// when the visiting hero knows them; a tap or a long press opens the spell's
// card. A visiting hero without a book is offered «Купить книгу».
import { useState } from "react";
import { controller } from "../../app/controller";
import { phaseReason } from "../../app/lands/shell";
import { useUI } from "../../app/store";
import { SPELL_BOOK_PRICE, hasSpellBook, spellDef, type Hero, type TownObject } from "../../game";
import { t } from "../../i18n";
import { Picture } from "../PaintedImage";
import { spellPic } from "../pictures";
import { InfoCard } from "../hero/InfoCard";
import { useLongPress } from "../hero/useLongPress";
import { schoolNames, spellDescription, spellName } from "../magic/spellText";
import { TownModal } from "./shared";

function GuildSpell({ spell, learned, onCard }: { spell: string; learned: boolean | null; onCard: (spell: string) => void }) {
  const g = t.town.guild;
  const def = spellDef(spell);
  const open = () => onCard(spell);
  const press = useLongPress(open, open);
  if (!def) return null;
  return (
    <button type="button" className={`slot gd-spell ${learned ? "learned" : ""}`} data-spell={spell} aria-label={`${spellName(spell)}, ${g.level(def.level)}`} {...press}>
      <Picture image={spellPic(spell)} kind="icon" />
      <span className="gd-spell-text">
        <b>{spellName(spell)}</b>
        <span className="muted">
          {schoolNames(def.schools)} · {g.level(def.level)} · {g.cost(def.cost[0])}
        </span>
        {learned === null ? null : <span className={`gd-mark ${learned ? "on" : ""}`}>{learned ? g.learned : g.notLearned}</span>}
      </span>
    </button>
  );
}

export function MageGuildDialog({ town }: { town: TownObject }) {
  const g = t.town.guild;
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  const [card, setCard] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<string | null>(null);
  const visitor: Hero | undefined = town.visitingHeroId === null ? undefined : game?.heroes.find((h) => h.id === town.visitingHeroId);
  const def = card ? spellDef(card) : undefined;
  const refused = game ? phaseReason(game, "buySpellBook") : null;
  const buy = async () => {
    if (!visitor) return;
    setRefusal(await controller.magic.buyBook(town.id, visitor.id));
  };
  return (
    <TownModal title={g.title} className="ts-guild-dialog" onClose={() => controller.town.closeDialog()}>
      {town.guild.length === 0 ? <p className="muted">{g.none}</p> : null}
      <div className="gd-visitor">
        <p className="muted">{visitor ? g.visitor(visitor.name) : g.noVisitor}</p>
        {visitor && !hasSpellBook(visitor) ? (
          <div className="gd-buy">
            <p className="gd-no-book">{g.noBook(visitor.name)}</p>
            <button type="button" className="btn primary gd-buy-btn" disabled={refused !== null} onClick={() => void buy()}>
              {g.buyBook(SPELL_BOOK_PRICE)}
            </button>
            {refused ? <p className="ts-reason" data-reason>{refused}</p> : null}
          </div>
        ) : null}
        {refusal ? (
          <p className="ts-error" role="alert">
            {refusal}
          </p>
        ) : null}
      </div>
      <p className="muted gd-hint">{g.infoHint}</p>
      <div className="ts-shelves">
        {town.guild.map((spells, i) => (
          <section key={i} className="slot ts-shelf" data-shelf={i + 1} aria-label={g.shelf(i + 1)}>
            <h3 className="hs-h">{g.shelf(i + 1)}</h3>
            {spells.length === 0 ? <p className="muted ts-shelf-empty">{g.shelfEmpty}</p> : null}
            <div className="gd-spells">
              {spells.map((spell) => (
                <GuildSpell key={spell} spell={spell} learned={visitor ? visitor.spells.includes(spell) : null} onCard={setCard} />
              ))}
            </div>
          </section>
        ))}
      </div>
      {card && def ? (
        <InfoCard
          card={{
            title: spellName(card),
            icon: <Picture image={spellPic(card)} kind="icon" />,
            text: spellDescription(card),
            rows: [
              { label: t.magic.book.schoolsLabel, value: schoolNames(def.schools) },
              { label: t.magic.book.levelLabel, value: String(def.level) },
            ],
            lines: [g.cost(def.cost[0]), ...(visitor ? [visitor.spells.includes(card) ? g.learned : g.notLearned] : [])],
          }}
          onClose={() => setCard(null)}
        />
      ) : null}
    </TownModal>
  );
}

// The spell book: school tabs and "all", the battle / map toggle, the hero's
// spells as cards (icon, name, level, cost, school level, effect summary). Tap
// selects a card; a second tap on it or the cast button casts or starts targeting;
// a long press opens the spell's description. Desktop: a two-page book (list
// left, the selected card right); compact-landscape: full screen, two columns,
// details in a bottom strip; portrait: one page as a list, the details open
// under the selected card (src/ui/styles.css, `.app[data-layout]`).
// docs/mechanics/spell-book.md#our-design
import { controller } from "../../app/controller";
import { cardRefusal, creatureSpells, humanSide, useMagicUI, type BookMode, type BookState } from "../../app/magic/magicController";
import { REVIVE, canRaise, reviveSummary } from "../../app/magic/revive";
import { useUI } from "../../app/store";
import {
  casterSchoolLevel,
  manaCost,
  maxMana,
  schoolLevel,
  spellDef,
  type CasterRef,
  type GameState,
  type School,
} from "../../game";
import { creatureName, t } from "../../i18n";
import { PaintedImage, Picture } from "../PaintedImage";
import { artifactPic, spellPic } from "../pictures";
import { InfoCard } from "../hero/InfoCard";
import { useLongPress } from "../hero/useLongPress";
import { effectSummary, schoolNames, spellDescription, spellName } from "./spellText";
import { More } from "../More";

type Level = 0 | 1 | 2 | 3;
const SCHOOLS: School[] = ["air", "earth", "fire", "water"];
const VIEWS: BookMode[] = ["battle", "map"];

/** What one card shows, computed once per render of the book. */
interface CardModel {
  spell: string;
  /** The circle; null for the raising of the fallen, which is no spell. */
  level: number | null;
  /** Mana for the hero; null for a creature's cast (it pays none). */
  cost: number | null;
  affordable: boolean;
  schoolLevel: Level | null;
  summary: string;
  /** Why it cannot be cast now (shown on the card), or null. */
  refusal: string | null;
}

/** Who casts from the open book: the creature, or the hero on the human's side of the battle (side 0 outside a battle). */
function casterOf(book: BookState, game: GameState): CasterRef {
  const side = game.battle ? humanSide(game, game.battle) : 0;
  return book.unitId !== null ? { kind: "creature", unitId: book.unitId } : { kind: "hero", side, heroId: book.heroId };
}

/** The cards of the open book: the hero's (or the creature's) spells of the school tab and the toggle's kind, by level then name. */
function cardsOf(game: GameState, book: BookState, playerTurn: boolean): CardModel[] {
  const hero = game.heroes.find((h) => h.id === book.heroId);
  const unit = book.unitId !== null ? game.battle?.units.find((u) => u.id === book.unitId) : undefined;
  const known = unit ? creatureSpells(unit.creature, unit.path) : (hero?.spells ?? []);
  const caster = casterOf(book, game);
  const raising: CardModel[] =
    unit && canRaise(unit) && book.school === "all"
      ? [{ spell: REVIVE, level: null, cost: null, affordable: true, schoolLevel: null, summary: reviveSummary(unit), refusal: cardRefusal(game, book, REVIVE, playerTurn) }]
      : [];
  const spells = known
    .filter((spell) => {
      const def = spellDef(spell);
      return !!def && def.kind === (book.view === "battle" ? "battle" : "adventure") && (book.school === "all" || def.schools.includes(book.school));
    })
    .map((spell): CardModel => {
      const def = spellDef(spell)!;
      const level = (unit && game.battle ? Math.max(0, Math.min(3, casterSchoolLevel(game, game.battle, caster, spell))) : schoolLevel(game, book.heroId, spell)) as Level;
      const cost = unit ? null : manaCost(game, book.heroId, spell);
      return {
        spell,
        level: def.level,
        cost,
        affordable: cost === null || (hero?.mana ?? 0) >= cost,
        schoolLevel: level,
        summary: effectSummary(game, caster, spell, level, game.battle),
        refusal: cardRefusal(game, book, spell, playerTurn),
      };
    })
    .sort((a, b) => a.level! - b.level! || spellName(a.spell).localeCompare(spellName(b.spell), t.ui.locale));
  return [...raising, ...spells];
}

function SpellCard({ card, selected }: { card: CardModel; selected: boolean }) {
  const b = t.magic.book;
  const press = useLongPress(
    () => controller.magic.showInfo(card.spell),
    () => controller.magic.selectSpell(card.spell),
  );
  return (
    <div className={`sb-card-wrap ${selected ? "on" : ""}`}>
      <button
        type="button"
        className={`slot sb-card ${selected ? "on" : ""} ${card.refusal ? "dim" : ""}`}
        data-spell={card.spell}
        aria-pressed={selected}
        aria-label={`${spellName(card.spell)}${card.level === null ? "" : `, ${b.level(card.level)}`}${card.cost === null ? "" : `, ${b.cost(card.cost)}`}`}
        {...press}
      >
        <span className="sb-icon">
          <Picture image={spellPic(card.spell)} kind="icon" />
        </span>
        <span className="sb-card-text">
          <span className="sb-name">{spellName(card.spell)}</span>
          <span className="sb-meta">
            {card.level === null ? null : <span>{b.level(card.level)}</span>}
            {card.cost === null ? null : (
              <span className={`sb-cost ${card.affordable ? "" : "short"}`} data-cost={card.cost}>
                {b.cost(card.cost)}
              </span>
            )}
            {card.schoolLevel === null ? null : <span className="sb-school-level">{b.schoolLevels[card.schoolLevel]}</span>}
          </span>
          <span className="sb-summary">{card.summary}</span>
          {card.refusal ? <span className="sb-reason">{card.refusal}</span> : null}
        </span>
      </button>
      {selected ? <SpellDetail card={card} inline /> : null}
    </div>
  );
}

/** The selected spell: description, schools and the cast button (desktop's right page, the landscape strip, the portrait card). */
function SpellDetail({ card, inline = false }: { card: CardModel | null; inline?: boolean }) {
  const b = t.magic.book;
  if (!card) {
    return (
      <div className={`sb-detail ${inline ? "inline" : "page"}`}>
        <p className="muted">{b.selectHint}</p>
      </div>
    );
  }
  const def = spellDef(card.spell);
  return (
    <div className={`sb-detail ${inline ? "inline" : "page"}`} data-detail={card.spell}>
      {inline ? null : (
        <div className="sb-detail-head">
          <Picture image={spellPic(card.spell)} kind="icon" />
          <b>{spellName(card.spell)}</b>
        </div>
      )}
      <p className="sb-desc">{spellDescription(card.spell)}</p>
      {def && card.schoolLevel !== null ? (
        <p className="muted sb-line">
          {t.town.guild.school(schoolNames(def.schools))} · {b.schoolLevelLine(b.schoolLevels[card.schoolLevel])}
        </p>
      ) : null}
      <p className="sb-line">{card.summary}</p>
      {card.refusal ? <p className="sb-reason">{card.refusal}</p> : null}
      <button type="button" className="btn primary sb-cast" disabled={card.refusal !== null} onClick={() => void controller.magic.castSelected()}>
        {card.spell === REVIVE ? spellName(REVIVE) : b.cast}
      </button>
      <More />
    </div>
  );
}

function SpellBookBody({ game, book }: { game: GameState; book: BookState }) {
  const b = t.magic.book;
  const info = useMagicUI((s) => s.info);
  const inBattle = useUI((s) => s.battle !== null);
  const playerTurn = inBattle ? controller.battlePlayerTurn : true;
  const hero = game.heroes.find((h) => h.id === book.heroId);
  const unit = book.unitId !== null ? game.battle?.units.find((u) => u.id === book.unitId) : undefined;
  const cards = cardsOf(game, book, playerTurn);
  const selected = cards.find((c) => c.spell === book.selected) ?? null;
  const title = unit ? t.magic.target.creatureChoice(creatureName(unit.creature)) : b.title(hero?.name ?? "");
  const infoDef = info ? spellDef(info) : undefined;
  return (
    <div className="sb-backdrop">
      <section className="sb frame" role="dialog" aria-modal="true" aria-label={title} data-mode={book.mode} data-view={book.view}>
        <header className="sb-head">
          <span className="slot sb-head-icon">
            <PaintedImage image={artifactPic("spellbook")} size={36} />
          </span>
          <div className="sb-head-text">
            <div className="sb-title">{title}</div>
            {hero && !unit ? (
              <div className="muted sb-mana" data-mana={hero.mana}>
                {b.mana(hero.mana, maxMana(game, hero))}
              </div>
            ) : null}
          </div>
          <button type="button" className="btn sb-close" onClick={() => controller.magic.closeBook()}>
            {b.close}
          </button>
        </header>
        <nav className="sb-tabs" role="tablist" aria-label={b.schoolTabs}>
          {(["all", ...SCHOOLS] as const).map((school) => (
            <button
              key={school}
              type="button"
              role="tab"
              aria-selected={book.school === school}
              className={`btn sb-tab ${book.school === school ? "on" : ""}`}
              data-school={school}
              onClick={() => controller.magic.setSchool(school)}
            >
              {school === "all" ? b.all : t.schools[school]}
            </button>
          ))}
        </nav>
        {unit ? null : (
          <div className="sb-toggle" role="group" aria-label={b.kindToggle}>
            {VIEWS.map((view) => (
              <button
                key={view}
                type="button"
                aria-pressed={book.view === view}
                className={`btn sb-view ${book.view === view ? "on" : ""}`}
                data-view={view}
                onClick={() => controller.magic.setView(view)}
              >
                {view === "battle" ? b.battle : b.map}
              </button>
            ))}
          </div>
        )}
        <div className="sb-pages">
          <div className="sb-list" data-count={cards.length}>
            {cards.length === 0 ? <p className="muted sb-empty">{b.empty}</p> : null}
            {cards.map((card) => (
              <SpellCard key={card.spell} card={card} selected={card.spell === book.selected} />
            ))}
            <More />
          </div>
          <SpellDetail card={selected} />
        </div>
      </section>
      {info && (infoDef || info === REVIVE) ? (
        <InfoCard
          card={{
            title: spellName(info),
            icon: <Picture image={spellPic(info)} kind="icon" />,
            text: spellDescription(info),
            rows: infoDef
              ? [
                  { label: b.schoolsLabel, value: schoolNames(infoDef.schools) },
                  { label: b.levelLabel, value: String(infoDef.level) },
                ]
              : [],
          }}
          onClose={() => controller.magic.showInfo(null)}
        />
      ) : null}
    </div>
  );
}

/** Mounted once; renders nothing while the book is closed. */
export function SpellBook() {
  const book = useMagicUI((s) => s.book);
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  if (!book || !game) return null;
  return <SpellBookBody game={game} book={book} />;
}

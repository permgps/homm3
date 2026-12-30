// An information card on the hero screen: a title, optional rows, lines and
// text, an optional action and a close button. It closes only by its button
// (or Esc), never by a tap beside it: the click that ends a long press would
// land there.
import { useRef, type ReactNode } from "react";
import { t } from "../../i18n";
import { lineTree, openLineTree, type LineOf } from "../../app/lineTree";
import { RankNames } from "./RankNames";
import { More } from "../More";
import { Ranges } from "../Ranges";

export interface CardSpec {
  title: string;
  icon?: ReactNode;
  rows?: { label: string; value: string }[];
  /** The rows are the short numbers of a creature: two of them stand side by side on a phone held sideways. */
  numbers?: boolean;
  /** What the rows do not say by themselves. */
  note?: string;
  /** The abilities of a creature by name, under a heading of their own as on the battle card. */
  traits?: readonly string[];
  lines?: string[];
  /** Titles (RANK_TITLES keys) with their icons and what each gives. */
  ranks?: readonly string[];
  text?: string;
  action?: { label: string; run: () => void };
  /** The creature of the card: it gets the button of the tree of its line. */
  line?: LineOf;
}

/** The finger that opened the card is still down; its release must not press a button under it. */
const SETTLE_MS = 450;

/** The dot stays with the name before it: no line begins with one. */
const TRAIT_GAP = "\u00a0· ";

export function InfoCard({ card, onClose }: { card: CardSpec; onClose: () => void }) {
  const run = card.action?.run;
  const opened = useRef(performance.now());
  const settled = () => performance.now() - opened.current > SETTLE_MS;
  return (
    <div className="hs-modal-backdrop">
      <div className="dialog hs-card" role="dialog" aria-modal="true" aria-label={card.title}>
        <div className="dialog-title">
          {card.icon}
          <span>{card.title}</span>
        </div>
        {card.text ? (
          <p className="hs-card-text">
            <Ranges text={card.text} />
          </p>
        ) : null}
        {card.rows ? (
          <ul className={`hs-card-rows ${card.numbers ? "numbers" : ""}`}>
            {card.rows.map((r, i) => (
              <li key={i}>
                <span>{r.label}</span>
                <b>
                  <Ranges text={r.value} />
                </b>
              </li>
            ))}
          </ul>
        ) : null}
        {card.note ? <p className="muted hs-card-note">{card.note}</p> : null}
        {card.traits && card.traits.length > 0 ? (
          <div className="hs-card-text" data-traits>
            <div className="battle-card-section">{t.battle.card.abilities}</div>
            <div className="battle-card-abilities">{card.traits.join(TRAIT_GAP)}</div>
          </div>
        ) : null}
        {card.ranks ? <RankNames ranks={card.ranks} size={48} gives /> : null}
        {card.lines ? (
          <ul className="hs-card-lines">
            {card.lines.map((l, i) => (
              <li key={i}>
                <Ranges text={l} />
              </li>
            ))}
          </ul>
        ) : null}
        <div className="dialog-buttons">
          {card.action && run ? (
            <button type="button" className="btn primary" onClick={() => {
                if (!settled()) return;
                run();
                onClose();
              }}>
              {card.action.label}
            </button>
          ) : null}
          {card.line && lineTree(card.line) ? (
            <button type="button" className="btn lt-open" onClick={() => settled() && openLineTree(card.line!)}>
              {t.lineTree.open}
            </button>
          ) : null}
          <button type="button" className="btn" onClick={() => settled() && onClose()}>
            {t.hero.screen.cardClose}
          </button>
        </div>
        <More />
      </div>
    </div>
  );
}

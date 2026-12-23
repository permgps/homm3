// The tavern's section «Поручения»: a card per errand of the board, with the heroes standing in this town and the
// chance of each. Every chance and reason is in the view model (app/errands/models.ts), taken from the core.
import { controller } from "../../app/controller";
import type { ErrandBoard as Board, ErrandCard, ErrandHeroChoice } from "../../app/errands/models";
import { t } from "../../i18n";

function HeroChoice({ slot, choice }: { slot: number; choice: ErrandHeroChoice }) {
  const x = t.errands.board;
  return (
    <div className="er-choice" data-hero-id={choice.heroId}>
      <button
        type="button"
        className="btn er-send"
        aria-label={x.sendLabel(choice.name, choice.chance)}
        disabled={choice.refusal !== null}
        onClick={() => controller.town.askSend(choice.heroId, slot)}
      >
        <span className="er-who">
          <b>{choice.name}</b>
          <span className="er-role">
            {choice.inGarrison ? x.garrison : x.visiting}
            {choice.fits ? ` · ${x.matches}` : ""}
          </span>
        </span>
        <span className="er-go">
          <b data-chance={choice.chance}>{x.chance(choice.chance)}</b>
          <span>{x.send}</span>
        </span>
      </button>
      {choice.reason ? (
        <span className="ts-reason" data-reason>
          {choice.reason}
        </span>
      ) : null}
    </div>
  );
}

function Card({ card }: { card: ErrandCard }) {
  const x = t.errands.board;
  return (
    <article className="cp-card er-card" data-errand-slot={card.slot}>
      <h4 className="er-title">{card.title}</h4>
      {card.chain ? <span className="er-step">{card.chain.line}</span> : null}
      <span className="er-meta">
        {x.difficulty[card.difficulty]} · {x.days(card.days)}
      </span>
      <p className="er-text muted">{card.description}</p>
      <span>{card.chain ? x.stepReward(card.reward) : x.reward(card.reward)}</span>
      {card.chain ? <span>{x.chainReward(card.chain.result)}</span> : null}
      <span className="muted">{x.fits(card.fits)}</span>
      {card.heroes.map((choice) => (
        <HeroChoice key={choice.heroId} slot={card.slot} choice={choice} />
      ))}
    </article>
  );
}

export function ErrandBoard({ board }: { board: Board }) {
  return (
    <div className="er-board">
      {board.noHeroes && board.cards.length > 0 ? <p className="ts-reason" data-reason="no-heroes">{board.noHeroes}</p> : null}
      {board.cards.map((card) => (
        <Card key={card.slot} card={card} />
      ))}
      {board.emptyNote ? (
        <p className="muted er-empty" data-empty>
          {board.emptyNote}
        </p>
      ) : null}
    </div>
  );
}

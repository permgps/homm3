// The card of one region: what the human knows of it and what can be done with it now. Its facts, actions and reasons
// are regionCardModel's; a button that cannot be pressed stands with its reason under it.
import { regionCardModel, type Attacker, type Mover } from "../../app/lands/models";
import { closeRegion } from "../../app/lands/ui";
import { controller } from "../../app/controller";
import type { GameState } from "../../game";
import { creatureName, t } from "../../i18n";
import { PaintedImage } from "../PaintedImage";
import { creaturePic, heroPic, townPic } from "../pictures";
import { OwnerMark } from "./OwnerMark";
import { More } from "../More";

/** `busy`: a computer player moves, no order is taken. */
export function RegionCard({ game, regionId, busy }: { game: GameState; regionId: number; busy: boolean }) {
  const card = regionCardModel(game, game.currentPlayer, regionId);
  const x = t.lands;
  const faction = game.objects.find((o) => o.id === regionId);
  return (
    <aside className="lands-card" role="dialog" aria-label={card.name} data-region-card={regionId}>
      <header className="lands-card-head">
        {card.known && faction?.kind === "town" ? <PaintedImage image={townPic(faction.faction)} size={44} /> : null}
        <span className="lands-card-title">
          <b>{card.name}</b>
          <span className="lands-owner">
            <OwnerMark owner={card.owner} color={card.color} /> {card.ownerText}
          </span>
        </span>
        <button type="button" className="btn lands-close" onClick={closeRegion}>
          {x.closeCard}
        </button>
      </header>
      <div className="lands-card-body">
        {card.openTown ? (
          <button type="button" className="btn primary" disabled={busy} onClick={() => controller.showTown(regionId)}>
            {x.openTown}
          </button>
        ) : null}
        {card.attackers.length ? (
          <section>
            <h3>{x.attackTitle}</h3>
            {card.attackers.map((a) => (
              <AttackRow key={a.heroId} attacker={a} regionId={regionId} busy={busy} />
            ))}
          </section>
        ) : null}
        {card.movers.length ? (
          <section>
            <h3>{x.moveTitle}</h3>
            {card.movers.map((m) => (
              <MoveRow key={m.heroId} mover={m} regionId={regionId} busy={busy} />
            ))}
          </section>
        ) : null}
        {card.exchange ? (
          <div className="lands-row">
            <button type="button" className="btn lands-wide" data-act="exchange" disabled={busy || card.exchange.refusal !== null} onClick={() => controller.showExchange(...card.exchange!.pair)}>
              {x.exchange}
            </button>
            {card.exchange.refusal ? (
              <p className="lands-reason" data-reason="exchange">
                {card.exchange.refusal}
              </p>
            ) : null}
          </div>
        ) : null}
        {card.note ? <p className="lands-note">{card.note}</p> : null}
        {card.known ? (
          <>
            <ul className="lands-facts">
              {card.facts.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <h3>{card.garrison.length ? x.garrison : x.noGarrison}</h3>
            {card.garrison.length ? (
              <div className="lands-army">
                {card.garrison.map((s, i) => (
                  <span key={i} className="slot army-slot" role="img" aria-label={`${creatureName(s.creature)}: ${s.count}`}>
                    <PaintedImage image={creaturePic(s.creature)} size={30} />
                    <b>{s.count}</b>
                  </span>
                ))}
              </div>
            ) : null}
            {card.heroes.length ? <h3>{x.heroes}</h3> : null}
            {card.heroes.map((h) => (
              <div key={h.heroId} className="lands-row">
                <PaintedImage image={heroPic(h.defId)} size={40} />
                <span className="lands-row-text">
                  <b>{h.line}</b>
                  <span className="muted">{h.army}</span>
                </span>
                {h.own ? (
                  <button type="button" className="btn" disabled={busy} onClick={() => controller.showHero(h.heroId)}>
                    {x.openHero}
                  </button>
                ) : null}
              </div>
            ))}
            {card.captives ? <p className="lands-note">{card.captives}</p> : null}
          </>
        ) : null}
        <More />
      </div>
    </aside>
  );
}

function AttackRow({ attacker, regionId, busy }: { attacker: Attacker; regionId: number; busy: boolean }) {
  const off = busy || attacker.refusal !== null;
  const attack = (quick: boolean) => () => controller.attackRegion(attacker.heroId, regionId, quick);
  return (
    <div className="lands-row lands-attack" data-attacker={attacker.heroId}>
      <PaintedImage image={heroPic(attacker.defId)} size={40} />
      <span className="lands-row-text">
        <b>{attacker.name}</b>
        <span data-strength={attacker.strength}>{attacker.strengthText}</span>
      </span>
      <div className="lands-row-buttons">
        <button type="button" className="btn primary" data-act="attack" disabled={off} onClick={attack(false)}>
          {t.lands.attack}
        </button>
        <button type="button" className="btn" data-act="quick" disabled={off} onClick={attack(true)}>
          {t.lands.quickAttack}
        </button>
      </div>
      {attacker.refusal ? <p className="lands-reason">{attacker.refusal}</p> : null}
    </div>
  );
}

function MoveRow({ mover, regionId, busy }: { mover: Mover; regionId: number; busy: boolean }) {
  return (
    <div className="lands-row" data-mover={mover.heroId}>
      <PaintedImage image={heroPic(mover.defId)} size={40} />
      <span className="lands-row-text">
        <b>{mover.name}</b>
        {mover.refusal ? <span className="lands-reason">{mover.refusal}</span> : null}
      </span>
      <button type="button" className="btn primary" data-act="move" disabled={busy || mover.refusal !== null} onClick={() => void controller.run({ type: "moveHeroToRegion", heroId: mover.heroId, regionId })}>
        {t.lands.moveHere}
      </button>
    </div>
  );
}

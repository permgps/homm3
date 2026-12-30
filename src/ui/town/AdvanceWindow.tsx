// The advancement window of a stack in a town: the stack now on the left, a card per direction on the right, under them
// what waits further on each road; for an advanced stack also its replenishment (./ReplenishPart). Everything shown is the
// view model (app/town/advanceModel.ts), which asks the core. docs/mechanics/town-buildings.md#the-advancement-window
import { useEffect, useState } from "react";
import { controller } from "../../app/controller";
import { creatureCard } from "../../app/describe";
import { openLineTree } from "../../app/lineTree";
import { phaseReason } from "../../app/lands/shell";
import { levelLines } from "../../app/stackLevels";
import { advanceModel, replenishedWeight, type AdvanceCard, type AdvanceModel, type StatLine } from "../../app/town/advanceModel";
import { authorityOf, stacksOf, townOfRef } from "../../app/town/stackModel";
import { CREATURES, MAX_ARMY_SLOTS, type ArmyRef, type GameState } from "../../game";
import { creatureName, t } from "../../i18n";
import { Picture } from "../PaintedImage";
import { Ranges } from "../Ranges";
import { creaturePic } from "../pictures";
import { SplitDialog } from "../hero/SplitDialog";
import { useLongPress } from "../hero/useLongPress";
import { ReplenishNote, ReplenishPart, replenishNow, useReplenishing } from "./ReplenishPart";
import { CostChips, TownModal } from "./shared";

type Part = "advance" | "replenish";

const CHANGE_SIGNS = { up: "▲", down: "▼" } as const;

/** The look of a creature with its name; a tap or a long press opens its card. */
function Head({ id, path, name, under }: { id: string; path: readonly string[] | undefined; name: string; under: string }) {
  const card = { ...creatureCard(id, undefined, path), icon: <Picture image={creaturePic(id)} kind="large" /> };
  const open = () => controller.town.openCard(card);
  const press = useLongPress(open, open);
  return (
    <button type="button" className="slot adv-head" {...press}>
      <Picture image={creaturePic(id)} kind="small" />
      <span className="adv-name">
        <b>{name}</b>
        <span className="muted">{under}</span>
      </span>
    </button>
  );
}

function Stats({ stats }: { stats: StatLine[] }) {
  return (
    <ul className="adv-stats">
      {stats.map((s) => (
        <li key={s.key} data-stat={s.key} className={s.change ?? undefined}>
          <span>{s.label}</span>
          <b>
            <Ranges text={String(s.value)} />
            {s.change ? <i aria-hidden="true">{CHANGE_SIGNS[s.change]}</i> : null}
          </b>
        </li>
      ))}
    </ul>
  );
}

/** `limit` is the Authority of the hero who leads the stack; null for a garrison, where the card says the weight alone. */
function Card({ card, limit, onGo }: { card: AdvanceCard; limit: number | null; onGo: () => void }) {
  const a = t.town.advance;
  return (
    <section className="adv-col adv-card" data-to={card.to} aria-label={`${card.direction}: ${card.name}`}>
      <Head id={card.to} path={card.path} name={card.name} under={card.direction} />
      <Stats stats={card.stats} />
      <div className="adv-traits">
        {card.traits.length === 0 ? <p className="muted">{a.noTrait}</p> : null}
        {card.traits.map((trait) => (
          <p key={trait.name} data-trait>
            <b>{trait.name}.</b> {trait.text}
          </p>
        ))}
      </div>
      <p className="adv-cost" data-up-cost={card.cost}>
        <span>{a.cost}:</span> <CostChips cost={{ gold: card.cost }} />
      </p>
      <p className="adv-weight" data-up-weight={card.weight.after}>
        <span>{a.weight(card.weight.now, card.weight.after)}</span>
        {card.authorityAfter === null || limit === null ? null : <span data-authority-after={card.authorityAfter}>{t.authority.afterAdvance(card.authorityAfter, limit)}</span>}
      </p>
      <div className="adv-go">
        <button type="button" className="btn primary ts-upgrade" disabled={card.reason !== null} onClick={onGo}>
          {card.button}
        </button>
        {card.reason ? (
          <p className="ts-reason" data-reason>
            {card.reason}
          </p>
        ) : card.note ? (
          <p className="adv-part" data-part-note>
            {card.note}
          </p>
        ) : null}
      </div>
    </section>
  );
}

function Advancement({ model, onGo }: { model: AdvanceModel; onGo: (card: AdvanceCard) => void }) {
  const a = t.town.advance;
  const { now, cards, further, authority } = model;
  return (
    <>
      <div className="adv-grid" style={{ gridTemplateColumns: `repeat(${cards.length + 1}, minmax(0, 1fr))` }}>
        <section className="adv-col adv-now" data-creature={now.id} aria-label={`${a.now}: ${now.name}`}>
          <Head id={now.id} path={now.path} name={now.name} under={a.now} />
          <Stats stats={now.stats} />
          <div className="adv-traits">
            {now.abilities.length === 0 ? <p className="muted">{a.noAbilities}</p> : null}
            {now.abilities.map((name) => (
              <p key={name}>{name}</p>
            ))}
          </div>
          <p className="adv-cost">{a.gold(model.gold)}</p>
          <p className="adv-weight" data-authority>
            {authority ? t.authority.line(authority.weight, authority.limit) : null}
          </p>
          <div />
        </section>
        {cards.map((card) => (
          <Card key={card.to} card={card} limit={authority?.limit ?? null} onGo={() => onGo(card)} />
        ))}
        {cards.length === 0 && CREATURES[now.id].stage > 0 ? (
          <p className="adv-last" data-last-stage>
            {t.town.rejection.lastStage}
          </p>
        ) : null}
      </div>
      <p className="ts-line muted" data-speed>
        {t.ui.battle.speedNote}
      </p>
      {further.length > 0 ? (
        <section className="adv-further" aria-label={a.further}>
          <h3 className="hs-h">{a.further}</h3>
          <div className="adv-roads">
            {further.map((road) => (
              <div key={road.direction} data-road={road.direction}>
                <b>{road.name}</b>
                {road.steps.map((step) => (
                  <p key={step.id} data-further={step.id}>
                    {a.step(step.sign, step.name)}: <span className="muted">{step.traits.join(", ")}</span>
                  </p>
                ))}
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}

export function AdvanceWindow({ game, armyRef, slot, onClose, withSplit }: { game: GameState; armyRef: ArmyRef; slot: number; onClose: () => void; withSplit: boolean }) {
  const u = t.town.advance;
  const [part, setPart] = useState<Part | null>(null);
  const [confirming, setConfirming] = useState<AdvanceCard | null>(null);
  const [splitting, setSplitting] = useState(false);
  useEffect(() => controller.town.clearError(), []);
  const army = stacksOf(game, armyRef);
  const stack = army[slot];
  const town = townOfRef(game, armyRef);
  const replenishing = useReplenishing(game, town, armyRef, slot);
  const model = advanceModel(game, armyRef, slot);
  if (!stack || !model) return null;

  const advanced = CREATURES[stack.creature].stage > 0;
  const shown: Part = advanced ? (part ?? (model.cards.length > 0 ? "advance" : "replenish")) : "advance";
  const canSplit = withSplit && phaseReason(game, "splitArmyStack") === null && stack.count > 1 && army.length < MAX_ARMY_SLOTS && !(armyRef.kind === "garrison" && town?.garrisonHeroId != null);
  const authority = authorityOf(game, armyRef);
  const weightAfterReplenish = replenishedWeight(game, armyRef, slot, replenishing.count);
  const reason = shown === "replenish" ? (phaseReason(game, "replenishStack") ?? replenishing.reason) : null;

  const advance = (card: AdvanceCard) =>
    void controller.town.advanceStack(armyRef, slot, card.count, card.to).then((ok) => {
      setConfirming(null);
      if (ok) onClose();
    });

  return (
    <>
      <TownModal
        title={`${creatureName(stack.creature)}: ${stack.count}`}
        className="ts-upgrade-card adv-window"
        onClose={onClose}
        closeLabel={u.close}
        note={
          shown === "replenish" ? (
            <div className="ts-note">
              <ReplenishNote stack={stack} game={game} state={replenishing} />
              {authority ? (
                <p className="ts-line" data-authority>
                  {t.authority.line(authority.weight, authority.limit)}
                  {replenishing.count > 0 && weightAfterReplenish !== null ? `, ${t.authority.afterReplenish(weightAfterReplenish)}` : ""}
                </p>
              ) : null}
              {reason ? (
                <p className="ts-reason" data-reason>
                  {reason}
                </p>
              ) : null}
            </div>
          ) : null
        }
        footer={
          <>
            {shown === "replenish" ? (
              <button type="button" className="btn primary ts-replenish" disabled={replenishing.count < 1 || reason !== null} onClick={() => void replenishNow(armyRef, slot, replenishing).then((ok) => ok && onClose())}>
                {t.town.replenish.go(replenishing.count)}
              </button>
            ) : null}
            {withSplit ? (
              <button type="button" className="btn ts-split" disabled={!canSplit} onClick={() => setSplitting(true)}>
                {u.split}
              </button>
            ) : null}
            <button type="button" className="btn adv-tree" onClick={() => openLineTree(stack)}>
              {t.lineTree.open}
            </button>
          </>
        }
      >
        {advanced ? (
          <div className="ts-switch" role="group" aria-label={u.parts}>
            {(["advance", "replenish"] as const).map((p) => (
              <button key={p} type="button" className={`btn ${shown === p ? "on" : ""}`} aria-pressed={shown === p} data-part-button={p} onClick={() => setPart(p)}>
                {p === "advance" ? u.title : t.town.replenish.title}
              </button>
            ))}
          </div>
        ) : null}
        {shown === "replenish" ? <ReplenishPart state={replenishing} /> : <Advancement model={model} onGo={setConfirming} />}
        <p className="ts-line muted" data-level>
          {levelLines(stack).join(". ")}
        </p>
      </TownModal>
      {confirming ? (
        <div className="ts-modal-backdrop ts-confirm-backdrop">
          <div className="dialog ts-confirm" role="dialog" aria-modal="true" aria-label={u.confirmTitle}>
            <h2 className="dialog-title ts-dialog-title">{u.confirmTitle}</h2>
            <p className="dialog-text">{u.confirmText(creatureName(stack.creature), confirming.name, confirming.count)}</p>
            <CostChips cost={{ gold: confirming.cost }} />
            <div className="dialog-buttons">
              <button type="button" className="btn primary ts-confirm-yes" onClick={() => advance(confirming)}>
                {u.yes}
              </button>
              <button type="button" className="btn ts-confirm-no" onClick={() => setConfirming(null)}>
                {u.no}
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {splitting && stack.count > 1 ? (
        <SplitDialog
          stack={stack}
          onCancel={() => setSplitting(false)}
          onConfirm={(n) => {
            setSplitting(false);
            void controller.town.splitArmyStack(armyRef, slot, army.length, n).then((ok) => ok && onClose());
          }}
        />
      ) : null}
    </>
  );
}

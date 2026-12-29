// The card of a stack in a town. «Развитие»: the creatures of the next stage beside the present one, the price, the weight
// against the hero's Authority, and the button that advances the stack or, when Authority allows only a part of it, splits
// that part off and advances it. «Пополнение»: for an advanced stack (./ReplenishPart). The core's `advanceCheck` and
// `replenishCheck` decide what is allowed.
import { useEffect, useState } from "react";
import { controller } from "../../app/controller";
import { phaseReason } from "../../app/lands/shell";
import { levelLines } from "../../app/stackLevels";
import { authorityOf, stacksOf, townOfRef } from "../../app/town/stackModel";
import { CREATURES, MAX_ARMY_SLOTS, advanceCheck, stackWeight, type ArmyRef, type GameState } from "../../game";
import { creatureName, t } from "../../i18n";
import { Picture } from "../PaintedImage";
import { creaturePic } from "../pictures";
import { SplitDialog } from "../hero/SplitDialog";
import { ReplenishNote, ReplenishPart, replenishNow, useReplenishing } from "./ReplenishPart";
import { StageTable } from "./StageTable";
import { CostChips, TownModal } from "./shared";

type Part = "advance" | "replenish";

export function StackUpgradeCard({ game, armyRef, slot, onClose, withSplit }: { game: GameState; armyRef: ArmyRef; slot: number; onClose: () => void; withSplit: boolean }) {
  const u = t.town.advance;
  const [part, setPart] = useState<Part | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [splitting, setSplitting] = useState(false);
  useEffect(() => controller.town.clearError(), []);
  const army = stacksOf(game, armyRef);
  const stack = army[slot];
  const town = townOfRef(game, armyRef);
  const replenishing = useReplenishing(game, town, armyRef, slot);
  if (!stack) return null;

  const def = CREATURES[stack.creature];
  const whole = advanceCheck(game, town?.id ?? -1, armyRef, slot);
  const chosen = whole.find((o) => o.to === picked) ?? whole[0];
  // Authority allows a part only: the price and the weight are those of the part.
  const partial = chosen?.refusal === "authority" && chosen.most > 0;
  const count = partial ? chosen.most : stack.count;
  const option = chosen && (partial ? advanceCheck(game, town?.id ?? -1, armyRef, slot, count).find((o) => o.to === chosen.to)! : chosen);
  const advanced = def !== undefined && def.stage > 0;
  const shown: Part = advanced ? (part ?? (option ? "advance" : "replenish")) : "advance";
  const full = army.length >= MAX_ARMY_SLOTS;
  const canSplit = withSplit && phaseReason(game, "splitArmyStack") === null && stack.count > 1 && !full && !(armyRef.kind === "garrison" && town?.garrisonHeroId != null);
  const authority = authorityOf(game, armyRef);

  // The phase of the turn takes nothing here: said in the words of the other windows.
  let reason = phaseReason(game, shown === "replenish" ? "replenishStack" : "advanceStack");
  if (reason) {
    // Said before what the town or the stack would lack.
  } else if (shown === "replenish") reason = replenishing.reason;
  else if (partial) reason = full ? u.partNoRoom(count) : u.partOnly(count, stack.count);
  else if (chosen?.refusal) reason = t.town.rejection[chosen.refusal];
  const allowed = option !== undefined && option.refusal === null && !(partial && full);

  const advance = () =>
    void controller.town.advanceStack(armyRef, slot, count, option!.to).then((ok) => {
      setConfirming(false);
      if (ok) onClose();
    });

  return (
    <>
      <TownModal
        title={`${creatureName(stack.creature)}: ${stack.count}`}
        className={`ts-upgrade-card${option && shown === "advance" ? " ts-choice" : ""}`}
        onClose={onClose}
        closeLabel={u.close}
        note={
          <div className="ts-note">
            {shown === "replenish" ? <ReplenishNote stack={stack} game={game} state={replenishing} /> : null}
            {shown === "advance" && option ? (
              <>
                <p className="ts-line" data-up-cost>
                  {u.cost}: <CostChips cost={{ gold: option.cost }} have={game.players[game.currentPlayer].resources} />
                </p>
                <p className="ts-line" data-up-weight>
                  {u.weight(stackWeight({ ...stack, count }), option.weight)}
                  {authority ? `. ${t.authority.taken(authority.weight, authority.limit)}` : ""}
                </p>
              </>
            ) : null}
            {reason ? (
              <p className="ts-reason" data-reason>
                {reason}
              </p>
            ) : null}
          </div>
        }
        footer={
          <>
            {shown === "replenish" ? (
              <button type="button" className="btn primary ts-replenish" disabled={replenishing.count < 1 || replenishing.reason !== null} onClick={() => void replenishNow(armyRef, slot, replenishing).then((ok) => ok && onClose())}>
                {t.town.replenish.go(replenishing.count)}
              </button>
            ) : option ? (
              <button type="button" className="btn primary ts-upgrade" disabled={!allowed} onClick={() => setConfirming(true)}>
                {partial ? u.goPart(count) : u.go}
              </button>
            ) : null}
            {withSplit ? (
              <button type="button" className="btn ts-split" disabled={!canSplit} onClick={() => setSplitting(true)}>
                {u.split}
              </button>
            ) : null}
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
        <p className="ts-line" data-level>
          {levelLines(stack).join(". ")}
        </p>
        {shown === "replenish" ? (
          <ReplenishPart state={replenishing} />
        ) : option ? (
          <StageTable now={stack.creature} next={whole.map((o) => o.to)} picked={option.to} onPick={setPicked} />
        ) : (
          <div className="ts-up-side" data-creature={stack.creature}>
            <Picture image={creaturePic(stack.creature)} kind="large" />
            {def?.stage ? <b data-last-stage>{t.town.rejection.lastStage}</b> : null}
          </div>
        )}
        {shown === "advance" ? (
          <p className="ts-line muted" data-speed>
            {t.ui.battle.speedNote}
          </p>
        ) : null}
      </TownModal>
      {confirming && option ? (
        <div className="ts-modal-backdrop ts-confirm-backdrop">
          <div className="dialog ts-confirm" role="dialog" aria-modal="true" aria-label={u.confirmTitle}>
            <h2 className="dialog-title ts-dialog-title">{u.confirmTitle}</h2>
            <p className="dialog-text">{u.confirmText(creatureName(stack.creature), creatureName(option.to), count)}</p>
            <CostChips cost={{ gold: option.cost }} />
            <div className="dialog-buttons">
              <button type="button" className="btn primary ts-confirm-yes" onClick={advance}>
                {u.yes}
              </button>
              <button type="button" className="btn ts-confirm-no" onClick={() => setConfirming(false)}>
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

// The stack-upgrade card: the stack's creature and the upgraded one side by
// side, the price, the upgrade button (then a confirmation), and in the town's rows
// the split button. The core's `upgradeCheck` decides whether it is allowed.
import { useEffect, useState } from "react";
import { controller } from "../../app/controller";
import { creatureCard } from "../../app/describe";
import { veteranLines } from "../../app/veterans";
import { garrisonRow, MAX_ARMY_SLOTS, upgradeCheck, type ArmyRef, type ArmySlot, type GameState } from "../../game";
import { creatureName, t } from "../../i18n";
import { Picture } from "../PaintedImage";
import { creaturePic } from "../pictures";
import { SplitDialog } from "../hero/SplitDialog";
import { CostChips, TownModal } from "./shared";

/** The stacks of an army reference. */
function armyOf(game: GameState, ref: ArmyRef): ArmySlot[] {
  if (ref.kind === "garrison") {
    const town = game.objects.find((o) => o.id === ref.townId);
    return town?.kind === "town" ? garrisonRow(game, town) : [];
  }
  return game.heroes.find((h) => h.id === ref.heroId)?.army ?? [];
}

function CreatureSide({ id, count, label }: { id: string; count: number; label: string }) {
  const card = creatureCard(id);
  return (
    <div className="ts-up-side" data-creature={id}>
      <span className="muted">{label}</span>
      <Picture image={creaturePic(id)} kind="large" />
      <b>{creatureName(id)}</b>
      <span className="muted">{t.town.upgrade.count(count)}</span>
      <span className="ts-up-stats">
        {(card.rows ?? []).slice(0, 5).map((r) => (
          <span key={r.label}>
            {r.label}: <b>{r.value}</b>
          </span>
        ))}
      </span>
    </div>
  );
}

export function StackUpgradeCard({ game, armyRef, slot, onClose, withSplit }: { game: GameState; armyRef: ArmyRef; slot: number; onClose: () => void; withSplit: boolean }) {
  const u = t.town.upgrade;
  const [confirming, setConfirming] = useState(false);
  const [splitting, setSplitting] = useState(false);
  useEffect(() => controller.town.clearError(), []);
  const army = armyOf(game, armyRef);
  const stack = army[slot];
  if (!stack) return null;
  const check = upgradeCheck(game, armyRef, slot);
  const canSplit = withSplit && stack.count > 1 && army.length < MAX_ARMY_SLOTS;
  const reason = check.ok ? null : check.reason === "resources" ? t.town.rejection.resources : u.notHere;
  return (
    <>
      <TownModal
        title={u.title}
        className="ts-upgrade-card"
        onClose={onClose}
        closeLabel={u.close}
        footer={
          <>
            <button type="button" className="btn primary ts-upgrade" disabled={!check.ok} onClick={() => setConfirming(true)}>
              {u.go}
            </button>
            {withSplit ? (
              <button type="button" className="btn ts-split" disabled={!canSplit} onClick={() => setSplitting(true)}>
                {u.split}
              </button>
            ) : null}
          </>
        }
      >
        <div className="ts-up-pair">
          <CreatureSide id={stack.creature} count={stack.count} label={u.from} />
          {check.ok ? (
            <>
              <span className="ts-up-arrow" aria-hidden="true">→</span>
              <CreatureSide id={check.to} count={stack.count} label={u.to} />
            </>
          ) : null}
        </div>
        <p className="ts-line" data-veteran>
          {veteranLines(stack.exp, true, stack.creature).join(". ")}
        </p>
        {check.ok ? (
          <p className="ts-line" data-up-cost>
            {u.cost}: <CostChips cost={check.cost} have={game.players[game.currentPlayer].resources} />
          </p>
        ) : null}
        {reason ? <p className="ts-reason" data-reason>{reason}</p> : null}
      </TownModal>
      {confirming && check.ok ? (
        <div className="ts-modal-backdrop ts-confirm-backdrop">
          <div className="dialog ts-confirm" role="dialog" aria-modal="true" aria-label={u.confirmTitle}>
            <h2 className="dialog-title ts-dialog-title">{u.confirmTitle}</h2>
            <p className="dialog-text">{u.confirmText(creatureName(stack.creature), creatureName(check.to), stack.count)}</p>
            <CostChips cost={check.cost} />
            <div className="dialog-buttons">
              <button
                type="button"
                className="btn primary ts-confirm-yes"
                onClick={() =>
                  void controller.town.upgradeStack(armyRef, slot, stack.count).then((ok) => {
                    setConfirming(false);
                    if (ok) onClose();
                  })
                }
              >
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
          onConfirm={(count) => {
            setSplitting(false);
            void controller.town.splitArmyStack(armyRef, slot, army.length, count).then((ok) => ok && onClose());
          }}
        />
      ) : null}
    </>
  );
}

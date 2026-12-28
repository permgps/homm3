// The stack-upgrade card: the stack's creature and the upgraded one side by
// side (a choice of the variant where there are several), the price, the
// upgrade button (then a confirmation), and in the town's rows the split
// button. The core's `upgradeCheck` decides what is allowed.
import { useEffect, useState } from "react";
import { controller } from "../../app/controller";
import { creatureCard } from "../../app/describe";
import { phaseReason } from "../../app/lands/shell";
import { veteranLines } from "../../app/veterans";
import { garrisonRow, MAX_ARMY_SLOTS, upgradeCheck, type ArmyRef, type ArmySlot, type GameState } from "../../game";
import { creatureName, t } from "../../i18n";
import { Picture } from "../PaintedImage";
import { creaturePic } from "../pictures";
import { SplitDialog } from "../hero/SplitDialog";
import { CostChips, TownModal } from "./shared";
import { VariantTable } from "./VariantTable";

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
        {(card.rows ?? []).slice(0, 6).map((r) => (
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
  const [picked, setPicked] = useState<string | null>(null);
  const [splitting, setSplitting] = useState(false);
  useEffect(() => controller.town.clearError(), []);
  const army = armyOf(game, armyRef);
  const stack = army[slot];
  if (!stack) return null;
  // What the town can make of the stack, the player short of the price included.
  const variants = upgradeCheck(game, armyRef, slot).filter((v) => v.refusal !== "rule");
  const variant = variants.find((v) => v.to === picked) ?? variants[0];
  const refused = phaseReason(game, "upgradeStack");
  const canSplit = withSplit && phaseReason(game, "splitArmyStack") === null && stack.count > 1 && army.length < MAX_ARMY_SLOTS;
  const reason = refused ? refused : !variant ? u.notHere : variant.refusal ? t.town.rejection[variant.refusal] : null;
  const reasonLine = reason ? <p className="ts-reason" data-reason>{reason}</p> : null;
  const costLine = variant ? (
    <p className="ts-line" data-up-cost>
      {u.cost}: <CostChips cost={variant.cost} have={game.players[game.currentPlayer].resources} />
    </p>
  ) : null;
  // Several variants are compared in one table, the stack beside them; a single upgrade is shown as a pair.
  const choice = variants.length > 1;
  return (
    <>
      <TownModal
        title={u.title}
        className={`ts-upgrade-card${choice ? " ts-choice" : ""}`}
        onClose={onClose}
        closeLabel={u.close}
        note={
          choice ? (
            <div className="ts-note">
              {costLine}
              {reasonLine}
            </div>
          ) : null
        }
        footer={
          <>
            <button type="button" className="btn primary ts-upgrade" disabled={refused !== null || !variant || variant.refusal !== null} onClick={() => setConfirming(true)}>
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
        {choice ? (
          <VariantTable
            attr="data-variant"
            label={u.variant}
            costLabel={t.town.compare.cost}
            columns={[
              { id: stack.creature, note: `${u.from}: ${stack.count}`, keepNote: true, cost: null },
              ...variants.map((v) => ({ id: v.to, note: t.town.compare.variant, cost: v.cost, picked: v === variant, onPick: () => setPicked(v.to) })),
            ]}
          />
        ) : (
          <div className="ts-up-pair">
            <CreatureSide id={stack.creature} count={stack.count} label={u.from} />
            {variant ? (
              <>
                <span className="ts-up-arrow" aria-hidden="true">→</span>
                <CreatureSide id={variant.to} count={stack.count} label={u.to} />
              </>
            ) : null}
          </div>
        )}
        {variant && t.creatureNotes[variant.to] ? (
          <p className="ts-line" data-note>
            {t.creatureNotes[variant.to]}
          </p>
        ) : null}
        <p className="ts-line muted" data-speed>
          {t.ui.battle.speedNote}
        </p>
        <p className="ts-line" data-veteran>
          {veteranLines(stack.exp, true, stack.creature).join(". ")}
        </p>
        {choice ? null : (
          <div className="ts-up-sum">
            {costLine}
            {reasonLine}
          </div>
        )}
      </TownModal>
      {confirming && variant ? (
        <div className="ts-modal-backdrop ts-confirm-backdrop">
          <div className="dialog ts-confirm" role="dialog" aria-modal="true" aria-label={u.confirmTitle}>
            <h2 className="dialog-title ts-dialog-title">{u.confirmTitle}</h2>
            <p className="dialog-text">{u.confirmText(creatureName(stack.creature), creatureName(variant.to), stack.count)}</p>
            <CostChips cost={variant.cost} />
            <div className="dialog-buttons">
              <button
                type="button"
                className="btn primary ts-confirm-yes"
                onClick={() =>
                  void controller.town.upgradeStack(armyRef, slot, stack.count, variant.to).then((ok) => {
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

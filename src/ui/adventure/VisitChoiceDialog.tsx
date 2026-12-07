// The choice a hero's pending visit waits for (Hero.pendingVisit): a treasure
// chest's gold or experience, or a visitable object's options with a decline
// button when the choice may be declined. It is rebuilt from the state, so it
// comes back after a load; a tap sends resolveChest or resolveVisit. No map
// hotkey acts while it is open: every answer is a button.
import { useEffect } from "react";
import { controller } from "../../app/controller";
import { visitChoiceText } from "../../app/describe";
import { useUI } from "../../app/store";
import { getObject, type GameState } from "../../game";
import { t } from "../../i18n";
import { Icon } from "../Icon";

/** The first hero of the current human player with a pending visit, or undefined. */
function pendingHero(game: GameState) {
  if (!game.players[game.currentPlayer]?.isHuman || game.battle) return undefined;
  return game.heroes.find((h) => h.owner === game.currentPlayer && h.pendingVisit !== null);
}

interface Answer {
  label: string;
  primary?: boolean;
  run: () => void;
}

function ChoiceView({ title, text, icon, answers }: { title: string; text: string; icon: "chest" | "map"; answers: Answer[] }) {
  // Hotkeys stay off while the choice waits (the App handler would act on the map).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (useUI.getState().dialog) return;
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  return (
    <div className="dialog-backdrop visit-backdrop">
      <div className="dialog visit-choice" role="dialog" aria-modal="true" aria-label={title}>
        <div className="dialog-title">
          <Icon name={icon} size={28} color="#e9c46a" />
          <span>{title}</span>
        </div>
        <div className="dialog-text">{text}</div>
        <div className="dialog-buttons visit-options">
          {answers.map((a, i) => (
            <button key={i} type="button" className={`btn ${a.primary ? "primary" : ""}`} data-option={i} onClick={a.run}>
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Mounted once (src/ui/Overlays.tsx); renders nothing while no visit of the current human player is pending. */
export function VisitChoiceDialog() {
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  const hero = game ? pendingHero(game) : undefined;
  const pending = hero?.pendingVisit ?? null;
  if (!game || !hero || !pending) return null;
  const obj = getObject(game, pending.objectId);
  const heroId = hero.id;
  const objectId = pending.objectId;

  if (obj?.kind === "chest") {
    const choose = (choice: "gold" | "exp") => () => void controller.run({ type: "resolveChest", heroId, objectId, choice });
    return (
      <ChoiceView
        title={t.events.chestTitle}
        text={t.events.chestText}
        icon="chest"
        answers={[
          { label: t.events.chestGold(obj.gold), primary: true, run: choose("gold") },
          { label: t.events.chestExp(obj.exp), run: choose("exp") },
        ]}
      />
    );
  }

  const choice = visitChoiceText(controller.world, heroId);
  if (!choice) return null;
  const answers: Answer[] = choice.options.map((label, i) => ({
    label,
    primary: i === 0,
    run: () => void controller.run({ type: "resolveVisit", heroId, objectId, choice: i }),
  }));
  if (pending.declinable) answers.push({ label: t.visit.decline, run: () => void controller.run({ type: "resolveVisit", heroId, objectId, choice: null }) });
  return <ChoiceView title={choice.title} text={choice.text} icon="map" answers={answers} />;
}

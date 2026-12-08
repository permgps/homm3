import { controller } from "../app/controller";
import { useUI } from "../app/store";
import { t } from "../i18n";
import { RESOURCE_COLORS, cssColor } from "../render/sprites";
import { Icon } from "./Icon";
import { Picture } from "./PaintedImage";
import { dialogPicture } from "./dialogPictures";
import { VisitChoiceDialog } from "./adventure/VisitChoiceDialog";
import { HeroExchangeScreen } from "./hero/HeroExchangeScreen";

/**
 * The overlays above every screen, in stacking order: the exchange screen of two
 * heroes who met, the choice of a pending visit, then the event dialog or info
 * card (mounted last in App, so they cover the option windows).
 */
export function DialogView() {
  return (
    <>
      <HeroExchangeScreen />
      <VisitChoiceDialog />
      <EventDialog />
    </>
  );
}

function EventDialog() {
  const dialog = useUI((s) => s.dialog);
  if (!dialog) return null;
  const picture = dialogPicture(dialog);
  return (
    <div className="dialog-backdrop">
      <div className="dialog" role="dialog" aria-label={dialog.title}>
        <div className="dialog-title">
          {picture ? <Picture image={picture.image} kind={picture.kind} /> : dialog.icon && <Icon name={dialog.icon} size={28} color="#e9c46a" />}
          <span>{dialog.title}</span>
        </div>
        <div className="dialog-text">{dialog.text}</div>
        {dialog.rewards && (
          <div className="rewards">
            {dialog.rewards.map((r, i) => (
              <span key={i} className="reward">
                {r.resource !== "exp" && <Icon name={r.resource} size={22} color={cssColor(RESOURCE_COLORS[r.resource])} />}
                {r.amount}
              </span>
            ))}
          </div>
        )}
        <div className="dialog-buttons">
          {dialog.buttons.map((b, i) => (
            <button key={i} className={`btn ${b.primary ? "primary" : ""}`} autoFocus={b.primary} onClick={() => controller.closeDialog(b)}>
              {b.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Toasts() {
  const toasts = useUI((s) => s.toasts);
  return (
    <div className="toasts">
      {toasts.map((toast) => (
        <div key={toast.id} className="toast">
          {toast.icon && <Icon name={toast.icon} size={18} color="#f2d68a" />}
          {toast.text}
        </div>
      ))}
    </div>
  );
}

export function StatusBar() {
  const status = useUI((s) => s.status);
  const moving = useUI((s) => s.moving && s.battle === null);
  return <div className="status-bar">{moving ? t.ui.heroMoving : status || " "}</div>;
}

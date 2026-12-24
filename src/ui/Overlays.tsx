import { controller } from "../app/controller";
import { useMagicUI } from "../app/magic/magicController";
import { useUI } from "../app/store";
import { RESOURCE_IDS, type ResourceId } from "../game";
import { t } from "../i18n";
import { Icon } from "./Icon";
import { PaintedImage, Picture, ResourceIcon } from "./PaintedImage";
import { dialogPicture } from "./dialogPictures";
import { heroPic } from "./pictures";
import { VisitChoiceDialog } from "./adventure/VisitChoiceDialog";
import { HeroExchangeScreen } from "./hero/HeroExchangeScreen";
import { CaptivityNews } from "./captivity/CaptivityNews";
import { ReturnNews } from "./errands/ReturnNews";
import { focusStill } from "./focus";
import { RankNames } from "./hero/RankNames";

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
      <ReturnNews />
      <CaptivityNews />
      <EventDialog />
    </>
  );
}

const isResourceId = (name: string): name is ResourceId => (RESOURCE_IDS as readonly string[]).includes(name);

/** A dialog or toast icon: the painted picture of a resource, otherwise an interface SVG icon. */
function DialogIcon({ name, size, color }: { name: string; size: number; color: string }) {
  return isResourceId(name) ? <ResourceIcon resource={name} size={size} /> : <Icon name={name} size={size} color={color} />;
}

function EventDialog() {
  const dialog = useUI((s) => s.dialog);
  if (!dialog) return null;
  const picture = dialogPicture(dialog);
  const ranked = !!dialog.ranks?.length;
  return (
    <div className="dialog-backdrop">
      <div className={`dialog ${ranked ? "ranked" : ""}`} role="dialog" aria-label={dialog.title}>
        <div className="dialog-title">
          {picture ? <Picture image={picture.image} kind={picture.kind} /> : dialog.icon && <DialogIcon name={dialog.icon} size={28} color="#e9c46a" />}
          <span>{dialog.title}</span>
        </div>
        {dialog.ranks ? <RankNames ranks={dialog.ranks} size={36} gives /> : null}
        <div className="dialog-text">{dialog.text}</div>
        {dialog.rewards && (
          <div className="rewards">
            {dialog.rewards.map((r, i) => (
              <span key={i} className="reward">
                {r.resource !== "exp" && <ResourceIcon resource={r.resource} size={24} />}
                {r.amount}
              </span>
            ))}
          </div>
        )}
        <div className="dialog-buttons">
          {dialog.buttons.map((b, i) => (
            <button key={i} className={`btn ${b.primary ? "primary" : ""}`} ref={b.primary ? focusStill : undefined} onClick={() => controller.closeDialog(b)}>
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
          {toast.hero ? <PaintedImage image={heroPic(toast.hero)} size={36} /> : toast.icon && <DialogIcon name={toast.icon} size={20} color="#f2d68a" />}
          {toast.text}
        </div>
      ))}
    </div>
  );
}

export function StatusBar() {
  const status = useUI((s) => s.status);
  const moving = useUI((s) => s.moving && s.battle === null);
  const aiming = useMagicUI((s) => s.targeting?.kind === "battle");
  // The zone of the banner is added to what the line says, and a spell says much: then it may take more than one line, to be read whole.
  const whole = !moving && (aiming || status.includes(t.battle.banner.zoneName));
  return <div className={`status-bar${whole ? " whole" : ""}${aiming ? " aiming" : ""}`}>{moving ? t.ui.heroMoving : status || " "}</div>;
}

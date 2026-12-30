import { useEffect, useState } from "react";
import { useBattleUI } from "../app/battle/battleUI";
import { useBondNews } from "../app/bonds/news";
import { useCaptivityNews } from "../app/captivity/news";
import { controller, useExchangeUI } from "../app/controller";
import { useReturnNews } from "../app/errands/news";
import { useHeroUI } from "../app/hero/heroController";
import { useMagicUI } from "../app/magic/magicController";
import { useUI } from "../app/store";
import { useTown } from "../app/town/townController";
import { walkLine } from "../app/walkLine";
import { RESOURCE_IDS, type ResourceId } from "../game";
import { t } from "../i18n";
import { Icon } from "./Icon";
import { PaintedImage, Picture, ResourceIcon } from "./PaintedImage";
import { Ranges } from "./Ranges";
import { dialogPicture } from "./dialogPictures";
import { heroPic } from "./pictures";
import { VisitChoiceDialog } from "./adventure/VisitChoiceDialog";
import { HeroExchangeScreen } from "./hero/HeroExchangeScreen";
import { PartMoveDialog } from "./hero/PartMoveDialog";
import { CaptivityNews } from "./captivity/CaptivityNews";
import { LandsNews } from "./lands/LandsNews";
import { ReturnNews } from "./errands/ReturnNews";
import { focusStill } from "./focus";
import { RankNames } from "./hero/RankNames";
import { LineTreeWindow } from "./LineTreeWindow";
import { openLineTree, lineTree } from "../app/lineTree";
import { More } from "./More";
import { UI_ICON_COLORS, cssColor } from "../render/sprites";

/**
 * The overlays above every screen, in stacking order: the exchange screen of two
 * heroes who met, the choice of a pending visit, then the event dialog or info
 * card (mounted last in App, so they cover the option windows).
 */
export function DialogView() {
  return (
    <>
      <HeroExchangeScreen />
      <PartMoveDialog />
      <VisitChoiceDialog />
      <ReturnNews />
      <CaptivityNews />
      <LandsNews />
      <EventDialog />
      <LineTreeWindow />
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
      <div className={`dialog event ${ranked ? "ranked" : ""}`} role="dialog" aria-label={dialog.title}>
        <div className="dialog-title">
          {picture ? <Picture image={picture.image} kind={picture.kind} /> : dialog.icon && <DialogIcon name={dialog.icon} size={28} color="#e9c46a" />}
          <span>{dialog.title}</span>
        </div>
        {dialog.ranks ? <RankNames ranks={dialog.ranks} size={36} gives /> : null}
        <div className="dialog-text">
          <Ranges text={dialog.text} />
        </div>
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
          {dialog.line && lineTree(dialog.line) ? (
            <button type="button" className="btn lt-open" onClick={() => openLineTree(dialog.line!)}>
              {t.lineTree.open}
            </button>
          ) : null}
          {dialog.buttons.map((b, i) => (
            <button key={i} className={`btn ${b.primary ? "primary" : ""}`} ref={b.primary ? focusStill : undefined} onClick={() => controller.closeDialog(b)}>
              {b.label}
            </button>
          ))}
        </div>
        <More />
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
          {toast.hero ? <PaintedImage image={heroPic(toast.hero)} size={36} /> : toast.icon && <DialogIcon name={toast.icon} size={20} color={cssColor(UI_ICON_COLORS.bright)} />}
          {toast.text}
        </div>
      ))}
    </div>
  );
}

/** A hex below this part of the screen's height may be covered by the grown status line at the bottom. */
const LOW_HEX = 0.6;

/** Whether the hex the status line is about stands low on the field; asked again as the field is panned and zoomed under a finger. */
function useLowAim(on: boolean): boolean {
  const hex = useBattleUI((s) => s.line?.hex ?? s.pointer);
  const [low, setLow] = useState(false);
  useEffect(() => {
    if (!on || !hex) return setLow(false);
    const look = () => setLow((controller.battleHexDepth(hex) ?? 0) > LOW_HEX);
    look();
    const events = ["pointermove", "pointerup", "wheel"] as const;
    for (const type of events) window.addEventListener(type, look);
    return () => {
      for (const type of events) window.removeEventListener(type, look);
    };
  }, [on, hex]);
  return on && low;
}

export function StatusBar() {
  const status = useUI((s) => s.status);
  // Read so that the line of a walking hero follows the windows that hold the walk.
  useUI((s) => s.moving);
  useUI((s) => s.inputMode);
  useUI((s) => s.dialog);
  useUI((s) => s.version);
  useBondNews();
  useCaptivityNews((s) => s.open);
  useReturnNews((s) => s.open);
  useHeroUI();
  useTown((s) => s.townId ?? s.dwellingId);
  useExchangeUI();
  const walking = walkLine();
  const aiming = useMagicUI((s) => s.targeting?.kind === "battle");
  const phoneBattle = useUI((s) => s.layout !== "desktop" && s.battle !== null);
  const sideways = useUI((s) => s.layout === "compact-landscape" && s.battle !== null);
  const low = useLowAim(sideways);
  // The zone of the banner is added to what the line says, a spell says much, and a phone is narrow (the shots left stand
  // at the end of an aimed shot): then it may take more than one line, to be read whole.
  const whole = walking === null && (aiming || phoneBattle || status.includes(t.battle.banner.zoneName));
  return <div className={`status-bar${whole ? " whole" : ""}${aiming ? " aiming" : ""}${whole && low ? " top" : ""}`}><Ranges text={walking ?? (status || " ")} /></div>;
}

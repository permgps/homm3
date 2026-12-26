// A window of messages: a title, a list that scrolls on its own, what is always in sight under it (`note`) and one
// button. All but the list stay in place whatever the number of rows, so the window opens at its first line.
import type { ReactNode } from "react";
import { Icon } from "./Icon";
import { More } from "./More";
import { UI_ICON_COLORS, cssColor } from "../render/sprites";

export function NewsWindow({ name, icon, title, note, close, onClose, children }: { name: string; icon: string; title: string; note?: ReactNode; close: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="dialog-backdrop" {...{ [`data-${name}`]: true }}>
      <div className="dialog news-window" role="dialog" aria-label={title}>
        <div className="dialog-title">
          <Icon name={icon} size={28} color={cssColor(UI_ICON_COLORS.title)} />
          <span>{title}</span>
        </div>
        <ul className="news-list">
          {children}
          <More as="li" />
        </ul>
        {note}
        <div className="dialog-buttons">
          <button type="button" className="btn primary" autoFocus onClick={onClose}>
            {close}
          </button>
        </div>
      </div>
    </div>
  );
}

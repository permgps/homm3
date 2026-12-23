// A window of messages: a title, a list that scrolls on its own and one button. The title and the button stay in
// place whatever the number of rows, so the window opens at its first line.
import type { ReactNode } from "react";
import { Icon } from "./Icon";

export function NewsWindow({ name, icon, title, close, onClose, children }: { name: string; icon: string; title: string; close: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="dialog-backdrop" {...{ [`data-${name}`]: true }}>
      <div className="dialog news-window" role="dialog" aria-label={title}>
        <div className="dialog-title">
          <Icon name={icon} size={28} color="#e9c46a" />
          <span>{title}</span>
        </div>
        <ul className="news-list">{children}</ul>
        <div className="dialog-buttons">
          <button type="button" className="btn primary" autoFocus onClick={onClose}>
            {close}
          </button>
        </div>
      </div>
    </div>
  );
}

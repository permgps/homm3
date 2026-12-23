// The window of the captivity messages at the start of the human's turn: one list, one button. Event dialogs stack
// above it (Overlays.tsx).
import { useCaptivityNews, closeNews } from "../../app/captivity/news";
import { useUI } from "../../app/store";
import { t } from "../../i18n";
import { Icon } from "../Icon";

export function CaptivityNews() {
  const open = useCaptivityNews((s) => s.open);
  const lines = useCaptivityNews((s) => s.lines);
  const hidden = useUI((s) => s.battle !== null || s.screen !== "game" || s.aiTurn !== null);
  if (!open || hidden || lines.length === 0) return null;
  return (
    <div className="dialog-backdrop" data-captivity-news>
      <div className="dialog cp-news" role="dialog" aria-label={t.captivity.newsTitle}>
        <div className="dialog-title">
          <Icon name="hero" size={28} color="#e9c46a" />
          <span>{t.captivity.newsTitle}</span>
        </div>
        <ul className="cp-news-list">
          {lines.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
        <div className="dialog-buttons">
          <button type="button" className="btn primary" autoFocus onClick={closeNews}>
            {t.captivity.newsClose}
          </button>
        </div>
      </div>
    </div>
  );
}

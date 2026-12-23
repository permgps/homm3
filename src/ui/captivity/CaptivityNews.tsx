// The window of the captivity messages at the start of the human's turn: one list, one button. Event dialogs stack
// above it (Overlays.tsx).
import { useCaptivityNews, closeNews } from "../../app/captivity/news";
import { useUI } from "../../app/store";
import { t } from "../../i18n";
import { NewsWindow } from "../NewsWindow";

export function CaptivityNews() {
  const open = useCaptivityNews((s) => s.open);
  const lines = useCaptivityNews((s) => s.lines);
  const hidden = useUI((s) => s.battle !== null || s.screen !== "game" || s.aiTurn !== null);
  if (!open || hidden || lines.length === 0) return null;
  return (
    <NewsWindow name="captivity-news" icon="hero" title={t.captivity.newsTitle} close={t.captivity.newsClose} onClose={closeNews}>
      {lines.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </NewsWindow>
  );
}

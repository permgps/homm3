// The window of the news of the regions. Event dialogs stack above it (Overlays.tsx).
import { closeLandsNews, useLandsNews } from "../../app/lands/news";
import { useUI } from "../../app/store";
import { t } from "../../i18n";
import { NewsWindow } from "../NewsWindow";

export function LandsNews() {
  const open = useLandsNews((s) => s.open);
  const lines = useLandsNews((s) => s.lines);
  const hidden = useUI((s) => s.battle !== null || s.screen !== "game" || s.aiTurn !== null);
  if (!open || hidden || lines.length === 0) return null;
  return (
    <NewsWindow name="lands-news" icon="kingdom" title={t.lands.events.newsTitle} close={t.lands.events.newsClose} onClose={closeLandsNews}>
      {lines.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </NewsWindow>
  );
}

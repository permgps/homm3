// A hero's titles as the screens show them: the icon beside the name and, where there is room, what the title gives.
import { PaintedImage } from "../PaintedImage";
import { rankPic } from "../pictures";
import { rankLines, rankName } from "./heroText";

export function RankNames({ ranks, size, gives = false, className = "" }: { ranks: readonly string[]; size: number; gives?: boolean; className?: string }) {
  if (ranks.length === 0) return null;
  return (
    <ul className={`rank-names ${className}`}>
      {ranks.map((id) => (
        <li key={id} data-rank={id}>
          <PaintedImage image={rankPic(id)} size={size} className="rank-icon" />
          <span className="rank-text">
            <span className="rank-name">{rankName(id)}</span>
            {gives ? <span className="rank-gives">{rankLines(id).join(" · ")}</span> : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

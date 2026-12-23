// The stars of a veteran stack on its picture (docs/mechanics/stack-experience.md). They are drawn, not typed: every
// font shows them alike, also at the smallest slot. The slot's label says them in words (stackLabel).
import { veteranRank } from "../game";

const STAR = "M12 1.8 15 8.7 22.4 9.4 16.8 14.4 18.5 21.7 12 17.9 5.5 21.7 7.2 14.4 1.6 9.4 9 8.7Z";

export function Stars({ exp }: { exp?: number }) {
  const rank = veteranRank(exp);
  if (rank === 0) return null;
  return (
    <span className="vet-stars" data-stars={rank} aria-hidden="true">
      {Array.from({ length: rank }, (_, i) => (
        <svg key={i} viewBox="0 0 24 24">
          <path d={STAR} />
        </svg>
      ))}
    </span>
  );
}

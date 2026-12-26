// The owner of a region as a shape and a colour: a flag for the human, crossed swords for the other player, a ring for
// nobody and a question mark for a region out of sight. The shape tells them apart without the colour.
import type { OwnerKind } from "../../app/lands/models";
import type { PlayerColor } from "../../game";
import { NEUTRAL_COLOR, PLAYER_COLORS, REGION_MAP_COLORS, cssColor } from "../../render/sprites";

const SHAPES: Record<OwnerKind, string> = {
  own: "M5 2h2v1h11l-3 4.5 3 4.5H7v10H5z",
  foe: "M4 3l3 0 13 13 1 4-1 1-4-1L3 7zM20 3l-3 0-6 6 3 3 6-5zM8 13l3 3-3 4-4 1-1-1 1-4z",
  neutral: "M12 3a9 9 0 1 0 .01 0zm0 4a5 5 0 1 1-.01 0z",
  unknown: "M7 8a5 5 0 1 1 7.5 4.3c-1 .6-1.3 1.1-1.3 2.2h-3c0-2.2.8-3.200 2.4-4.200A2 2 0 1 0 10 8zm3 9h3.400v3.600H10z",
};

export const ownerColor = (color: PlayerColor | null): string => cssColor(color ? PLAYER_COLORS[color] : NEUTRAL_COLOR);

export function OwnerMark({ owner, color, size = 20 }: { owner: OwnerKind; color: PlayerColor | null; size?: number }) {
  return (
    <svg className="owner-mark" data-owner={owner} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path d={SHAPES[owner]} fillRule="evenodd" fill={owner === "unknown" ? cssColor(REGION_MAP_COLORS.unknownOwner) : ownerColor(color)} stroke={cssColor(REGION_MAP_COLORS.markEdge)} strokeWidth="1.5" paintOrder="stroke" />
    </svg>
  );
}

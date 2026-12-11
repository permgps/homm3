// The owner's flag pole of the adventure map (dwellings, mines, towns), built
// from the architecture.mjs kit. Our own design. The still map objects are the
// painted atlas map/painted (docs/assets.md).
//
// Units: 1 design unit = MAP_K internal px of a map frame (a map tile is 64
// world px = 128 output px = 256 internal px = 128 units). The origin is the
// foot of the pole.
//
// Exports
//   MAP_K                       internal px per design unit on the map.
//   drawFlagPole(b, t)          an owner's flag on a pole, the cloth in `pennant`.

export const MAP_K = 2;

export function drawFlagPole(b, t) {
  b.flag(0, 0, 0, 0, 70, 0);
  b.cloth(0, 70, 0, 34, 22, t, "pennant");
}

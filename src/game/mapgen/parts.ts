// The parts of the combination a challenge asks for, on the map: each guarded, reachable and outside the starting
// zones. In every other challenge nothing is drawn or placed here. docs/mechanics/challenges.md#formula
import { pick, shuffle, tileIndex, type Point } from "../core";
import { artifactDef } from "../content";
import { addGuardedArtifact, type Placement } from "./objects";

/** The zones that are nobody's start: the centre first, then the others in random order. */
function openZones(p: Placement): number[] {
  const of = (kind: string) => p.plan.zones.filter((z) => z.kind === kind).map((z) => z.id);
  return [...of("centre"), ...shuffle(p.rng, of("intermediate"))];
}

/** Puts the part there with the guard of its class in that zone. */
function put(p: Placement, zone: number, at: Point, part: string): void {
  addGuardedArtifact(p, zone, at, artifactDef(part)!.class, () => part);
}

/** One part in the centre and each other in a zone of its own, as far as there are zones with room; which part goes where is drawn. */
export function placeGoalParts(p: Placement): void {
  if (p.parts.length === 0) return;
  const zones = openZones(p);
  shuffle(p.rng, [...p.parts]).forEach((part, i) => {
    for (let k = 0; k < zones.length; k++) {
      const zone = zones[(i + k) % zones.length];
      const at = p.gen.findFreeInZone(zone);
      if (at) return put(p, zone, at, part);
    }
  });
}

/**
 * The check of the finished map: a part that found no room, or that no way leads to, is put on a free tile that can
 * be walked to, outside the starting zones. Throws when the map has none (no map of the three sizes is so full).
 */
export function ensureGoalParts(p: Placement, start: Point): void {
  const { gen, plan } = p;
  const { width } = gen.map;
  for (const part of p.parts) {
    const reach = gen.walkable(start);
    const lying = gen.objects.find((o) => o.kind === "artifact" && o.artifact === part);
    if (lying && reach[tileIndex(gen.map, lying.x, lying.y)]) continue;
    gen.objects = gen.objects.filter((o) => o !== lying);
    const free = plan.tileZone.flatMap((zone, i) => (reach[i] && plan.zones[zone].kind !== "start" && gen.isFree(i % width, Math.floor(i / width)) ? [i] : []));
    if (free.length === 0) throw new Error(`generateGame: no place for ${part}`);
    const i = pick(p.rng, free);
    put(p, plan.tileZone[i], { x: i % width, y: Math.floor(i / width) }, part);
  }
}

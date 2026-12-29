// The two rows of a town: the garrison (its hero's portrait, or the town's
// banner) and the visiting hero, seven stack slots each. Tap a stack to pick
// it, tap a slot of either row to move it there (empty: move, same creature:
// merge, another: swap); a second tap on the picked stack opens its card. What a
// garrison hero could not take is a row of its own between them.
import { controller } from "../../app/controller";
import { creatureCard } from "../../app/describe";
import { phaseReason } from "../../app/lands/shell";
import { useTown } from "../../app/town/townController";
import { stackLabel, stackMark } from "../../app/stackLevels";
import { MAX_ARMY_SLOTS, garrisonHero, visitingHero, type ArmyRef, type ArmySlot, type AuthorityChange, type GameState, type Hero, type TownObject } from "../../game";
import { creatureName, t } from "../../i18n";
import { MAP_PAINTED_ATLAS, TOWN_ART } from "../../render/sprites";
import { PaintedCover, PaintedImage, Picture } from "../PaintedImage";
import { creaturePic, heroPic } from "../pictures";
import { ReadyLine, ReadyMark, StackMark } from "../StackMark";
import { armyKey, pickForecast, withReady } from "../../app/authorityView";
import { authorityOf, stacksOf } from "../../app/town/stackModel";
import { AuthorityLine, SwapLegend, SwapWeights } from "../Authority";
import { useLongPress } from "../hero/useLongPress";

const CELLS = Array.from({ length: MAX_ARMY_SLOTS }, (_, i) => i);

function Slot({ row, index, stack, refTo, disabled, swap }: { row: "garrison" | "rest" | "visiting"; index: number; stack: ArmySlot | undefined; refTo: ArmyRef | null; disabled: boolean; swap?: AuthorityChange[] }) {
  const selected = useTown((s) => s.selected);
  const picked = refTo !== null && selected !== null && selected.slot === index && (selected.ref.kind === "garrison" ? refTo.kind === "garrison" : refTo.kind === "hero" && selected.ref.heroId === refTo.heroId);
  const card = stack ? { ...creatureCard(stack.creature, stack), icon: <Picture image={creaturePic(stack.creature)} kind="large" /> } : null;
  const press = useLongPress(
    () => card && controller.town.openCard(card),
    () => refTo && void controller.town.selectSlot(refTo, index),
  );
  const label = stack ? withReady(stackLabel(stack), stack) : t.town.rows.emptySlot;
  return (
    <button type="button" className={`slot ts-slot ${stack ? "full" : ""} ${picked ? "selected" : ""}`} data-row={row} data-slot={index} data-creature={stack?.creature} data-count={stack?.count} aria-pressed={picked} aria-label={label} disabled={disabled} {...press}>
      {stack ? (
        <>
          {/* Covers the inside of the slot's frame (an opaque square of the "small" size would spill out of it). */}
          <PaintedCover image={creaturePic(stack.creature)} />
          <StackMark mark={stackMark(stack)} />
          <ReadyMark stack={stack} />
          <SwapWeights changes={swap} />
          <b className="ts-slot-count">{stack.count}</b>
        </>
      ) : null}
    </button>
  );
}

function Badge({ hero, town, label }: { hero: Hero | undefined; town: TownObject | null; label: string }) {
  if (hero) {
    return (
      <button type="button" className="slot portrait ts-badge-hero" data-hero={hero.id} aria-label={t.town.rows.heroOpen(hero.name)} onClick={() => controller.hero.showHero(hero.id)}>
        <PaintedCover image={heroPic(hero.defId)} />
      </button>
    );
  }
  return (
    <span className="slot portrait ts-badge-empty" aria-label={label}>
      {town && TOWN_ART[town.faction] ? (
        // Wrapped: a slot whose direct child is a painted image takes the image's size, this one keeps the slot's.
        <span className="atlas-img">
          <PaintedImage image={{ atlas: MAP_PAINTED_ATLAS, frame: TOWN_ART[town.faction].mapFrame }} size={36} />
        </span>
      ) : null}
    </span>
  );
}

/** `hint`, when given, replaces the line under the rows (the town screen names the building under the mouse there). */
export function GarrisonRows({ game, town, hint = null }: { game: GameState; town: TownObject; hint?: string | null }) {
  const r = t.town.rows;
  const selected = useTown((s) => s.selected);
  const dialog = useTown((s) => s.dialog);
  const error = useTown((s) => s.error);
  const inside = garrisonHero(game, town);
  const visitor = visitingHero(game, town);
  const garrisonArmy = inside?.army ?? town.garrison;
  const townRef: ArmyRef = { kind: "garrison", townId: town.id };
  // The army of the hero who leads the garrison is named by the hero; the town's own reference then means what stayed.
  const garrisonRef: ArmyRef = inside ? { kind: "hero", heroId: inside.id } : townRef;
  const rest = inside ? town.garrison : [];
  const visitorRef: ArmyRef | null = visitor ? { kind: "hero", heroId: visitor.id } : null;
  // In the regions mode the rows give nothing away after the gathering: a tap tells about the stack.
  const refused = phaseReason(game, "moveStack");
  const pickedStack = selected ? stacksOf(game, selected.ref)[selected.slot] : undefined;
  // The heroes of the two rows in their order: the lines of Authority and the numbers of a swap follow it.
  const forecast = pickForecast(game, [garrisonRef, ...(visitorRef ? [visitorRef] : [])], refused ? null : selected);
  const swapOf = (ref: ArmyRef | null, slot: number) => (ref ? forecast.swaps.get(`${armyKey(ref)}:${slot}`) : undefined);
  const leaders = [inside, visitor].filter((h): h is Hero => h !== undefined);
  return (
    <section className="ts-rows" aria-label={`${r.garrison}, ${r.visiting}`}>
      <div className="ts-row-line" data-line="garrison">
        <Badge hero={inside} town={town} label={r.banner} />
        <div className="ts-slots" role="list" aria-label={r.garrison}>
          {CELLS.map((i) => (
            <Slot key={i} row="garrison" index={i} stack={garrisonArmy[i]} refTo={garrisonRef} disabled={false} swap={swapOf(garrisonRef, i)} />
          ))}
        </div>
      </div>
      {rest.length > 0 ? (
        <div className="ts-row-line ts-rest" data-line="rest">
          <span className="ts-rest-label">{r.rest}</span>
          <div className="ts-slots" role="list" aria-label={r.rest}>
            {rest.map((stack, i) => (
              <Slot key={i} row="rest" index={i} stack={stack} refTo={townRef} disabled={false} />
            ))}
          </div>
        </div>
      ) : null}
      <div className="ts-row-line" data-line="visiting">
        <Badge hero={visitor} town={null} label={r.noHero} />
        <div className="ts-slots" role="list" aria-label={r.visiting}>
          {CELLS.map((i) => (
            <Slot key={i} row="visiting" index={i} stack={visitor?.army[i]} refTo={visitorRef} disabled={!visitor} swap={swapOf(visitorRef, i)} />
          ))}
        </div>
      </div>
      {leaders.map((hero) => (
        <AuthorityLine key={hero.id} name={leaders.length > 1 || !inside ? hero.name : null} authority={authorityOf(game, { kind: "hero", heroId: hero.id })!} after={forecast.transfer.get(hero.id)} />
      ))}
      {forecast.swaps.size > 0 ? <SwapLegend changes={[...forecast.swaps.values()][0]} heroes={leaders} /> : null}
      <ReadyLine stacks={[...garrisonArmy, ...rest, ...(visitor?.army ?? [])]} className="ts-ready" />
      <p className="muted ts-rows-hint" data-hint>
        {refused ? [refused, ...(hint ? [hint] : [])].join(" · ") : (hint ?? (pickedStack ? r.selected(creatureName(pickedStack.creature), pickedStack.count) : rest.length > 0 ? r.restHint : r.pickHint))}
      </p>
      {error && dialog === null ? (
        <p className="ts-reason" role="alert" data-reason>
          {error}
        </p>
      ) : null}
      <button type="button" className="btn ts-swap" disabled={(!inside && !visitor) || phaseReason(game, "swapTownHeroes") !== null} onClick={() => void controller.town.swapTownHeroes()}>
        {r.swap}
      </button>
      {game.lands && inside && visitor ? (
        <button type="button" className="btn ts-swap" data-act="exchange" disabled={phaseReason(game, "transferArtifact") !== null} onClick={() => controller.showExchange(visitor.id, inside.id)}>
          {t.lands.exchange}
        </button>
      ) : null}
      {!inside && !visitor ? <span className="muted ts-hint-line">{r.swapBlocked}</span> : null}
    </section>
  );
}

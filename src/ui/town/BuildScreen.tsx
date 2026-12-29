// The building screen: «Существа», a row per creature level with the dwelling and its upgrades, and «Город», a row
// per group of the other buildings. Every building shows its state as an icon and a word (never colour alone) and
// its price while it may be ordered; a tap or a long press opens its card. docs/mechanics/town-screen.md#our-design
//
// On touch a tap on the town hall in the panorama opens this screen, and the browser's compatibility
// `click` that follows the tap lands on whatever is under the finger by then: a building. The
// guard below swallows it (see GhostClickGuard).
//
// The screen stays mounted under the card of a building, so it is scrolled where it was when the card closes.
import { useRef, useState } from "react";
import { controller } from "../../app/controller";
import { costText } from "../../app/describe";
import { STATE_ICONS, buildRows, stateWord, type BuildStep, type CreatureRow, type StageStep, type TownRow } from "../../app/town/buildRows";
import { RESOURCE_IDS, dwellingId, type GameState, type TownObject } from "../../game";
import { buildingLine, buildingName, creatureName, t } from "../../i18n";
import { BUILDING_ICONS } from "../../render/sprites";
import { PaintedImage, ResourceIcon } from "../PaintedImage";
import { useLongPress } from "../hero/useLongPress";
import { creaturePic } from "../pictures";
import { TownModal } from "./shared";

/** How long after the screen opens a click without its own pointerdown counts as the leftover of the opening tap (ms). */
export const GHOST_CLICK_MS = 400;

/**
 * Tells a real click from the compatibility click of the tap that opened the dialog. A real click
 * follows a pointerdown inside the dialog; the leftover of the opening tap does not (its pointerdown
 * was on the panorama), and arrives within a moment of the dialog opening.
 */
export class GhostClickGuard {
  private fresh = false;

  constructor(private readonly openedAt: number) {}

  /** A pointer went down inside the dialog: the clicks after it are the user's own. */
  pointerDown(): void {
    this.fresh = true;
  }

  /** Whether a click at time `now` (ms) is the user's own. */
  allowsClick(now: number): boolean {
    return this.fresh || now - this.openedAt >= GHOST_CLICK_MS;
  }
}

/** The states in which the price is shown: the building may still be ordered once the player can pay or the phase comes. */
const PRICED = new Set(["available", "resources", "phase"]);

/** The price, one part per resource; a resource the owner lacks is framed and marked, not only coloured. */
function Price({ step }: { step: BuildStep }) {
  return (
    <span className="ts-price">
      {RESOURCE_IDS.filter((r) => (step.cost[r] ?? 0) > 0).map((r) => {
        const short = step.short.includes(r);
        return (
          <span key={r} className={`ts-price-part ${short ? "short" : ""}`} data-res={r} data-short={short || undefined}>
            <ResourceIcon resource={r} size={16} />
            {step.cost[r]}
            {short ? <b aria-hidden="true">!</b> : null}
          </span>
        );
      })}
    </span>
  );
}

interface StepProps {
  game: GameState;
  step: BuildStep;
  /** What the building is called, with its line when it is a dwelling: the first part of the button's name. */
  label: string;
  jumped: boolean;
  className?: string;
  /** What is shown above the state. */
  head: React.ReactNode;
  /** What is shown under the price. */
  foot?: React.ReactNode;
  /** The words of `foot`, for the button's name. */
  notes?: string[];
}

/** One building: a button that opens its card. */
function Step({ game, step, label, jumped, className = "", head, foot, notes = [] }: StepProps) {
  const open = () => controller.town.openDialog("building", { building: step.id, fromGrid: true });
  const press = useLongPress(open, open);
  const word = stateWord(game, step.state);
  const priced = PRICED.has(step.state);
  const name = [`${label}: ${word}`, ...(priced ? [costText(step.cost)] : []), ...notes].join(", ");
  return (
    <button type="button" className={`slot ts-step ts-step-${step.state} ${className}`} data-building={step.id} data-state={step.state} data-jumped={jumped || undefined} aria-label={name} {...press}>
      {head}
      <span className="ts-step-state">
        <span className="ts-step-icon" aria-hidden="true">
          {STATE_ICONS[step.state]}
        </span>
        <span className="ts-step-word">{word}</span>
      </span>
      {priced ? <Price step={step} /> : null}
      {foot}
    </button>
  );
}

function StageCell({ game, town, step, jumped }: { game: GameState; town: TownObject; step: StageStep; jumped: boolean }) {
  const h = t.town.hall;
  const notes = [...(step.level === null ? [] : [h.forLevel(step.level)]), ...(step.waiting > 0 ? [h.waiting(step.waiting)] : [])];
  return (
    <Step
      game={game}
      step={step}
      jumped={jumped}
      label={`${buildingName(town.faction, step.id)}, ${buildingLine(town.faction, step.id)}`}
      notes={notes}
      head={
        <span className="ts-step-title" data-stage={step.stage}>
          {step.stage > 0 ? <span aria-hidden="true">→ </span> : null}
          {h.stages[step.stage]}
        </span>
      }
      foot={
        <>
          {step.level === null ? null : <span className="ts-step-level muted">{h.forLevel(step.level)}</span>}
          {step.waiting > 0 ? (
            <span className="ts-step-waiting" data-waiting={step.waiting}>
              <span aria-hidden="true">▲ </span>
              {h.waiting(step.waiting)}
            </span>
          ) : null}
        </>
      }
    />
  );
}

function CreatureLevel({ game, town, row, jumped }: { game: GameState; town: TownObject; row: CreatureRow; jumped: string | null }) {
  const h = t.town.hall;
  return (
    <li className="ts-hall-row ts-hall-creature" data-tier={row.tier}>
      <div className="ts-hall-who">
        <b className="ts-hall-tier" aria-label={h.tierLine(row.tier)}>
          {row.tier}
        </b>
        <PaintedImage image={creaturePic(row.creature)} size={44} />
        <span className="ts-hall-names">
          <b>{creatureName(row.creature)}</b>
          <span>{buildingName(town.faction, dwellingId(row.tier))}</span>
          <span className="muted">{h.tierLine(row.tier)}</span>
        </span>
      </div>
      <div className="ts-hall-steps">
        {row.stages.map((step) => (
          <StageCell key={step.id} game={game} town={town} step={step} jumped={jumped === step.id} />
        ))}
        {row.growth.map((step) => (
          <Step
            key={step.id}
            game={game}
            step={step}
            jumped={jumped === step.id}
            className="ts-step-wide"
            label={`${h.growth}: ${buildingName(town.faction, step.id)}`}
            head={
              <span className="ts-step-title">
                {h.growth}: {buildingName(town.faction, step.id)}
              </span>
            }
          />
        ))}
      </div>
    </li>
  );
}

function TownLine({ game, town, row, jumped }: { game: GameState; town: TownObject; row: TownRow; jumped: string | null }) {
  return (
    <li className="ts-hall-row" data-group={row.group}>
      <h4 className="ts-hall-group">{t.town.hall.groups[row.group]}</h4>
      <div className={`ts-hall-steps ${row.chain ? "ts-hall-chain" : ""}`}>
        {row.steps.map((step) => {
          const name = buildingName(town.faction, step.id);
          const picture = BUILDING_ICONS[town.faction]?.[step.id];
          return (
            <Step
              key={step.id}
              game={game}
              step={step}
              jumped={jumped === step.id}
              label={name}
              head={
                <>
                  {picture ? <PaintedImage image={picture} size={40} /> : null}
                  <span className="ts-step-title">{name}</span>
                </>
              }
            />
          );
        })}
      </div>
    </li>
  );
}

/** `covered`: the card of a building is over the screen. */
export function BuildScreen({ game, town, covered = false }: { game: GameState; town: TownObject; covered?: boolean }) {
  const h = t.town.hall;
  const [guard] = useState(() => new GhostClickGuard(performance.now()));
  const root = useRef<HTMLDivElement>(null);
  const [jumped, setJumped] = useState<string | null>(null);
  const rows = buildRows(game, town.id);
  /** Scrolls to the next building that can be ordered, from the top again after the last. */
  const jump = () => {
    const next = rows.ready[(rows.ready.indexOf(jumped ?? "") + 1) % rows.ready.length];
    if (!next) return;
    setJumped(next);
    const cell = root.current?.querySelector<HTMLElement>(`[data-building="${next}"]`);
    cell?.scrollIntoView({ block: "center" });
    cell?.focus({ preventScroll: true });
  };
  return (
    <div
      ref={root}
      style={{ display: "contents" }}
      inert={covered}
      onPointerDownCapture={() => guard.pointerDown()}
      onClickCapture={(e) => {
        if (guard.allowsClick(performance.now())) return;
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      <TownModal
        title={t.town.grid.title}
        className="ts-hall-dialog"
        onClose={() => controller.town.closeDialog()}
        top={
          <button type="button" className="btn ts-hall-jump" data-ready={rows.ready.length} disabled={rows.ready.length === 0} onClick={jump}>
            {h.ready(rows.ready.length)}
          </button>
        }
      >
        <p className="muted ts-hint">{t.town.grid.hint}</p>
        <h3 className="hs-h">{h.creatures}</h3>
        <ul className="ts-hall">
          {rows.creatures.map((row) => (
            <CreatureLevel key={row.tier} game={game} town={town} row={row} jumped={jumped} />
          ))}
        </ul>
        <h3 className="hs-h">{h.town}</h3>
        <ul className="ts-hall">
          {rows.town.map((row) => (
            <TownLine key={row.group} game={game} town={town} row={row} jumped={jumped} />
          ))}
        </ul>
      </TownModal>
    </div>
  );
}

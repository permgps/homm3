// The screen of the regions mode: the turn and the goal, the twelve regions on one picture that always fits, the two
// buttons of the turn and the card of a tapped region. A phone held upright shows the same country turned on its side
// (x and y swapped), so that a region stays large enough for a finger.
import { audio } from "../../app/audio";
import { goalModel } from "../../app/challenge/models";
import { controller } from "../../app/controller";
import { canFullscreen } from "../../app/fullscreen";
import { regionMapModel, type RegionShape } from "../../app/lands/models";
import { openRegion, useLandsUI } from "../../app/lands/ui";
import { useUI } from "../../app/store";
import type { GameState, Point } from "../../game";
import { t } from "../../i18n";
import { GROUND_TEXTURES, REGION_MAP_COLORS, cssColor } from "../../render/sprites";
import { Icon } from "../Icon";
import { PaintedImage } from "../PaintedImage";
import { heroPic, townPic } from "../pictures";
import { useFullscreen } from "../useFullscreen";
import { OwnerMark, ownerColor } from "./OwnerMark";
import { RegionCard } from "./RegionCard";
import { More } from "../More";

const BASE = import.meta.env.BASE_URL;
/** The country in cell units (LandsState.regions[].outline). */
const WIDTH = 4;
const HEIGHT = 3;

export function LandsScreen() {
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  if (!game?.lands) return null;
  return <LandsView game={game} />;
}

function LandsView({ game }: { game: GameState }) {
  const upright = useUI((s) => s.layout === "portrait");
  const compact = useUI((s) => s.layout !== "desktop");
  const busy = useUI((s) => s.aiTurn !== null);
  const selected = useLandsUI((s) => s.regionId);
  const fullscreen = useFullscreen();
  const model = regionMapModel(game, game.currentPlayer);
  // Read anew at every redraw: the state is changed in place, so nothing made of it may be kept by its identity.
  const goal = goalModel(game);
  const x = t.lands;
  const turned = (p: Point): Point => (upright ? { x: p.y, y: p.x } : p);
  const points = (list: Point[]) => list.map((p) => `${turned(p).x},${turned(p).y}`).join(" ");
  const [w, h] = upright ? [HEIGHT, WIDTH] : [WIDTH, HEIGHT];
  const picked = model.regions.find((r) => r.id === selected);
  const select = (id: number) => {
    audio.startMusic();
    audio.play("click", 0.4);
    openRegion(id);
  };
  return (
    <section className="lands-screen" aria-label={x.mapLabel} data-phase={model.phase} data-turn={model.turn} data-card={selected !== null || undefined}>
      <header className="lands-head">
        <b className="lands-turn">
          {x.turn(model.turn)} · {x.phases[model.phase]}
        </b>
        {goal ? (
          <span className="lands-goal">
            <b>{goal.name}</b> {goal.lines.join(" · ")}
          </span>
        ) : null}
        <span className="lands-legend">
          <i aria-hidden="true" /> {x.closedBorder}
        </span>
        <More />
      </header>
      <div className="lands-map">
        <div className="lands-board" style={{ "--w": w, "--h": h } as React.CSSProperties}>
          <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
            <defs>
              {Object.entries(GROUND_TEXTURES).map(([terrain, path]) => (
                <pattern key={terrain} id={`ground-${terrain}`} patternUnits="userSpaceOnUse" width="1" height="1">
                  <image href={`${BASE}assets/${path}`} width="1" height="1" preserveAspectRatio="xMidYMid slice" />
                </pattern>
              ))}
            </defs>
            {model.regions.map((r) => (
              <g key={r.id} className="lands-region" role="button" tabIndex={0} aria-label={r.label} aria-pressed={r.id === selected} data-region={r.id} data-owner={r.owner} onClick={() => select(r.id)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && select(r.id)}>
                <polygon points={points(r.outline)} fill={r.terrain ? `url(#ground-${r.terrain})` : cssColor(REGION_MAP_COLORS.unseen)} />
                {r.owner === "own" || r.owner === "foe" ? <polygon points={points(r.outline)} fill={ownerColor(r.color)} fillOpacity="0.35" /> : null}
                <polygon className="lands-edge" points={points(r.outline)} fill="none" />
              </g>
            ))}
            {model.regions.flatMap((r) => r.closed.map((side, i) => <polyline key={`${r.id}-${i}`} className="lands-closed" points={points(side)} />))}
            {picked ? <polygon className="lands-picked" points={points(picked.outline)} fill="none" /> : null}
          </svg>
          {model.regions.map((r) => (
            <Marker key={r.id} region={r} at={turned(r.center)} w={w} h={h} large={!compact} />
          ))}
        </div>
      </div>
      <nav className="lands-actions" aria-label={t.ui.mobile.actions}>
        <button type="button" className="btn primary" data-act="campaign" disabled={busy || !model.buttons.campaign} onClick={() => void controller.run({ type: "beginCampaign" })}>
          {x.toCampaign}
        </button>
        <button type="button" className="btn" data-act="end-turn" disabled={busy || !model.buttons.endTurn} onClick={() => controller.requestEndTurn()}>
          {x.endTurn}
        </button>
        <button type="button" className="btn" data-act="kingdom" onClick={() => controller.openKingdom()}>
          {compact ? x.overview : t.ui.kingdom.title}
        </button>
        {compact && canFullscreen() ? (
          <button type="button" className="btn lands-icon" aria-label={fullscreen ? t.ui.mobile.fullscreenOffTitle : t.ui.mobile.fullscreenOnTitle} onClick={() => controller.toggleFullscreen()}>
            <Icon name="fullscreen" size={22} />
          </button>
        ) : null}
        <button type="button" className="btn lands-icon" data-act="menu" aria-label={t.ui.side.systemOptions} onClick={() => controller.openSettings("system")}>
          <Icon name="settings" size={22} />
        </button>
        <More />
      </nav>
      {selected !== null ? <RegionCard game={game} regionId={selected} busy={busy} /> : null}
    </section>
  );
}

/** What stands in the middle of a region: the town (a question mark out of sight), the owner's mark, the name and the heroes seen there. */
function Marker({ region, at, w, h, large }: { region: RegionShape; at: Point; w: number; h: number; large: boolean }) {
  return (
    <div className="lands-marker" data-owner={region.owner} style={{ left: `${(at.x / w) * 100}%`, top: `${(at.y / h) * 100}%` }}>
      <span className="lands-marker-pics">
        {region.faction ? <PaintedImage image={townPic(region.faction)} size={large ? 64 : 34} /> : <span className="lands-question">?</span>}
        {region.heroes.map((hero) => (
          <span key={hero.defId} className={`lands-face${hero.own ? " own" : ""}`}>
            <PaintedImage image={heroPic(hero.defId)} size={large ? 44 : 24} />
          </span>
        ))}
      </span>
      <span className="lands-name">
        <OwnerMark owner={region.owner} color={region.color} size={14} /> {region.name}
      </span>
    </div>
  );
}

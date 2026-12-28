import { controller } from "../../app/controller";
import { planTurns, type GameState, type Hero } from "../../game";
import { viewerId } from "../../app/describe";
import { stackLabel, stackMark } from "../../app/stackLevels";
import { t } from "../../i18n";
import { PaintedCover, PaintedImage } from "../PaintedImage";
import { creaturePic, heroPic } from "../pictures";
import { Icon } from "../Icon";
import { StackMark } from "../StackMark";

/** The status window: the selected hero, or the map when no hero is selected. */
export function InfoWindow({ hero, game }: { hero: Hero | null; game: GameState }) {
  return <div className="frame info-window">{hero ? <HeroInfo hero={hero} game={game} /> : <WeekInfo game={game} />}</div>;
}

export function HeroInfo({ hero, game }: { hero: Hero; game: GameState }) {
  const slots = Array.from({ length: 7 }, (_, i) => hero.army[i] ?? null);
  const plan = hero.path.length ? planTurns(game.map, hero, hero.path) : [];
  const days = plan.length ? plan[plan.length - 1].turn + 1 : 0;
  return (
    <div className="hero-info">
      <div className="hero-info-head">
        <button className="slot portrait" onClick={() => controller.centerOnSelected()} aria-label={t.ui.side.centerOnHero}>
          <PaintedImage image={heroPic(hero.defId)} size={48} />
        </button>
        <div>
          <div className="hero-info-name">{hero.name}</div>
          <div className="muted">{t.ui.side.levelExp(hero.level, hero.exp)}</div>
          <div className="muted">{t.ui.side.movePoints(hero.mp, hero.maxMp)}</div>
        </div>
      </div>
      <div className="army">
        {slots.map((s, i) =>
          s ? (
            <button
              key={i}
              className="slot army-slot"
              title={stackLabel(s)}
              aria-label={stackLabel(s)}
              onClick={() => controller.showArmyStack(hero.id, i)}
            >
              <PaintedCover image={creaturePic(s.creature)} />
              <StackMark mark={stackMark(s)} />
              <b>{s.count}</b>
            </button>
          ) : (
            <span key={i} className="slot army-slot empty" />
          ),
        )}
      </div>
      <button type="button" className="btn hero-open" onClick={() => { controller.hero.showHero(hero.id); controller.closeDrawer(); }}>
        <Icon name="hero" size={18} /> {t.hero.screen.open}
      </button>
      <div className="hero-route muted">
        {hero.asleep ? t.ui.side.asleep : plan.length ? t.ui.side.route(plan.length, days) : t.ui.side.noRoute}
      </div>
    </div>
  );
}

export function WeekInfo({ game }: { game: GameState }) {
  return (
    <div className="week-info">
      <div className="hero-info-name">{t.ui.side.mapSeed(game.seed)}</div>
      <div className="muted">{game.heroes.some((h) => h.owner === viewerId(game)) ? t.ui.side.pickHero : t.ui.side.noHeroHere}</div>
    </div>
  );
}

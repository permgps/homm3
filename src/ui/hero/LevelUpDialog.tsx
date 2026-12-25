// The level-up dialog: the primary skill a new level raised and the skill
// offers to choose from, one dialog per pending level, in order; at some levels
// a second step follows, the choice of a title (docs/mechanics/rank-titles.md).
// It cannot be closed without a choice; every choice is a tap on a card (or the
// confirm button when the level has nothing to offer).
import type { ReactNode } from "react";
import { controller } from "../../app/controller";
import { useHeroUI } from "../../app/hero/heroController";
import { useUI } from "../../app/store";
import { pendingRank, type Hero, type LevelUpOffer, type PrimarySkills, type SkillId, type SkillOffer } from "../../game";
import { t } from "../../i18n";
import { PaintedImage, Picture, SkillPicture } from "../PaintedImage";
import { classPic, heroPic, markPic, rankPic, usePictureSize } from "../pictures";
import { rankLines, rankName } from "./heroText";
import { More } from "../More";

/** Sprite key of a primary skill: "primary" + the skill name with a capital letter. */
const primarySprite = (k: keyof PrimarySkills) => `primary${k[0].toUpperCase()}${k.slice(1)}`;

function SkillCard({ offer, onChoose }: { offer: SkillOffer; onChoose: () => void }) {
  const text = t.skills[offer.skill as SkillId];
  const size = usePictureSize("icon");
  return (
    <button type="button" className="levelup-card" onClick={onChoose}>
      <span className="levelup-card-icon slot">
        <SkillPicture skill={offer.skill} level={offer.level} size={size} />
      </span>
      <span className="levelup-card-body">
        <span className="levelup-card-name">{text.name}</span>
        <span className="levelup-card-level">
          {t.hero.levelUp.levelWords[offer.level - 1]}
          {offer.level === 1 ? `, ${t.hero.levelUp.newSkill}` : ""}
        </span>
        <span className="levelup-card-text">{text.levels[offer.level - 1]}</span>
      </span>
    </button>
  );
}

/** A title to pick: its icon, its name and, in numbers, what it gives. */
function RankCard({ rank, onChoose }: { rank: string; onChoose: () => void }) {
  const size = usePictureSize("title");
  return (
    <button type="button" className="levelup-card rank-card" data-rank={rank} onClick={onChoose}>
      <span className="levelup-card-icon slot">
        <PaintedImage image={rankPic(rank)} size={size} />
      </span>
      <span className="levelup-card-body">
        <span className="levelup-card-name">{rankName(rank)}</span>
        {rankLines(rank).map((line) => (
          <span key={line} className="levelup-card-text">
            {line}
          </span>
        ))}
      </span>
    </button>
  );
}

/** The skill of a new level. */
function SkillStep({ offer }: { offer: LevelUpOffer }) {
  return (
    <>
      <div className="levelup-primary">
        <span className="slot">
          <PaintedImage image={markPic(primarySprite(offer.primary))} size={30} />
        </span>
        <span>{t.primary[offer.primary]}</span>
        <b>{t.hero.levelUp.plusOne}</b>
      </div>
      {offer.skills.length > 0 ? (
        <>
          <div className="levelup-prompt">{t.hero.levelUp.prompt}</div>
          <div className="levelup-cards">
            {offer.skills.map((s, i) => (
              <SkillCard key={s.skill} offer={s} onChoose={() => void controller.hero.choose(i as 0 | 1)} />
            ))}
          </div>
        </>
      ) : (
        <div className="dialog-buttons">
          <button type="button" className="btn primary levelup-confirm" onClick={() => void controller.hero.choose(null)}>
            {t.hero.levelUp.confirm}
          </button>
        </div>
      )}
    </>
  );
}

/** The title of a level: two of the hero's class side by side, one of them for good. */
function RankStep({ titles }: { titles: readonly string[] }) {
  return (
    <>
      <div className="levelup-prompt">{t.ranks.prompt}</div>
      <div className="levelup-cards rank-cards">
        {titles.map((rank) => (
          <RankCard key={rank} rank={rank} onChoose={() => void controller.hero.chooseRank(rank)} />
        ))}
      </div>
      <div className="muted levelup-hint">{t.ranks.hint}</div>
    </>
  );
}

/** What the hero's dialog asks now: the title of a level it has reached goes before the skill of the next one. */
function stepOf(hero: Hero): { key: string; level: number; body: ReactNode } | null {
  const rank = pendingRank(hero);
  if (rank) return { key: `rank-${rank.level}`, level: rank.level, body: <RankStep titles={rank.titles} /> };
  const offer = hero.levelUps[0];
  return offer ? { key: `skill-${offer.level}`, level: offer.level, body: <SkillStep offer={offer} /> } : null;
}

export function LevelUpDialog() {
  const heroId = useHeroUI((s) => s.levelUpHeroId);
  // The offer changes after each choice: re-render with the state.
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  const hero = heroId === null ? undefined : game?.heroes.find((h) => h.id === heroId);
  const step = hero ? stepOf(hero) : null;
  if (!hero || !step) return null;
  const title = t.hero.levelUp.title(hero.name, step.level);

  return (
    <div className="dialog-backdrop levelup-backdrop">
      <div key={step.key} className="dialog levelup" data-step={step.key} role="dialog" aria-modal="true" aria-label={title}>
        <div className="dialog-title levelup-title">
          <span className="slot portrait">
            <Picture image={heroPic(hero.defId)} kind="small" />
          </span>
          <PaintedImage image={classPic(hero.classId)} size={32} className="class-icon" />
          <span>{title}</span>
        </div>
        {step.body}
        <More />
      </div>
    </div>
  );
}

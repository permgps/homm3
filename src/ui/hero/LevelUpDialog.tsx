// The level-up dialog: the primary skill a new level raised and the skill
// offers to choose from, one dialog per pending level, in order. It cannot be
// closed without a choice; every choice is a tap on a card (or the confirm
// button when the level has nothing to offer).
import { controller } from "../../app/controller";
import { useHeroUI } from "../../app/hero/heroController";
import { useUI } from "../../app/store";
import type { PrimarySkills, SkillId, SkillOffer } from "../../game";
import { t } from "../../i18n";
import { AtlasImage } from "../AtlasImage";
import { PaintedImage, Picture, SkillPicture } from "../PaintedImage";
import { classPic, heroPic, usePictureSize } from "../pictures";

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

export function LevelUpDialog() {
  const heroId = useHeroUI((s) => s.levelUpHeroId);
  // The offer changes after each choice: re-render with the state.
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  const hero = heroId === null ? undefined : game?.heroes.find((h) => h.id === heroId);
  const offer = hero?.levelUps[0];
  if (!hero || !offer) return null;
  const title = t.hero.levelUp.title(hero.name, offer.level);

  return (
    <div className="dialog-backdrop levelup-backdrop">
      <div key={offer.level} className="dialog levelup" role="dialog" aria-modal="true" aria-label={title}>
        <div className="dialog-title levelup-title">
          <span className="slot portrait">
            <Picture image={heroPic(hero.defId)} kind="small" />
          </span>
          <PaintedImage image={classPic(hero.classId)} size={32} className="class-icon" />
          <span>{title}</span>
        </div>
        <div className="levelup-primary">
          <span className="slot">
            <AtlasImage name={primarySprite(offer.primary)} size={30} />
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
      </div>
    </div>
  );
}

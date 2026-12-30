// The hero screen: portrait, primary skills, experience and spell points,
// morale and luck with their sources, secondary skills, specialty, paper doll,
// backpack and army, with split and dismissal. It reads the hero from the game
// state on every render, so a change made on it shows at once; every change is
// a command through controller.hero. Everything is reachable by tap: tap or
// long-press for information, tap and tap again to move. Desktop shows one
// window; phones show full-screen tabs (src/ui/styles.css, `.app[data-layout]`).
import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { controller } from "../../app/controller";
import { heroScreenView, type AbsentHero } from "../../app/errands/models";
import { useHeroUI } from "../../app/hero/heroController";
import { warMachineCard } from "../../app/describe";
import { phaseReason } from "../../app/lands/shell";
import { partMoveOpen } from "../../app/partMove";
import { useUI } from "../../app/store";
import {
  LEVEL_EXP,
  MAX_ARMY_SLOTS,
  MAX_SECONDARY_SKILLS,
  MORALE_MAX,
  MORALE_MIN,
  SLOT_IDS,
  SLOT_KIND_OF,
  armyMorale,
  breakdown,
  canDismissHero,
  hasSpellBook,
  heroBonuses,
  maxMana,
  stackWeight,
  total,
  type BonusType,
  type GameState,
  type Hero,
  type PrimarySkills,
  type SkillId,
  type SlotId,
} from "../../game";
import { creatureName, t } from "../../i18n";
import { Icon } from "../Icon";
import { PaintedImage, Picture, SkillPicture } from "../PaintedImage";
import { artifactPic, classPic, heroPic, machinePic, markPic, usePictureSize } from "../pictures";
import { AdvanceWindow } from "../town/AdvanceWindow";
import { lineTreeOpen } from "../../app/lineTree";
import { authorityOf } from "../../app/town/stackModel";
import { ReadyLine } from "../StackMark";
import { ArmyRow } from "./ArmyRow";
import { BondLine } from "./BondLine";
import { InfoCard, type CardSpec } from "./InfoCard";
import { PaperDoll, slotSprite } from "./PaperDoll";
import { RankNames } from "./RankNames";
import { SplitDialog } from "./SplitDialog";
import { breakable, plain, signed, sourceName, specialtyOf, specialtyText } from "./heroText";
import { useLongPress } from "./useLongPress";
import { More } from "../More";
import { UI_ICON_COLORS, cssColor } from "../../render/sprites";

type Tab = "hero" | "artifacts" | "army";
const TABS: Tab[] = ["hero", "artifacts", "army"];
const PRIMARY: (keyof PrimarySkills)[] = ["attack", "defense", "power", "knowledge"];
const SKILL_CELLS = Array.from({ length: MAX_SECONDARY_SKILLS }, (_, i) => i);

const primarySprite = (k: keyof PrimarySkills) => `primary${k[0].toUpperCase()}${k.slice(1)}`;
const primaryBonus = (k: keyof PrimarySkills): BonusType => (k === "power" ? "spellPower" : k);

/** A row of a breakdown card: what adds to a value and by how much. */
type BreakdownRow = { label: string; value: number };

/**
 * A card that lists what a value is made of: one row per bonus source, then
 * the `extra` rows (the army's make-up for morale), then the total (`value`
 * when given, else the bonus total).
 */
function breakdownCard(
  game: GameState,
  hero: Hero,
  title: string,
  type: BonusType,
  icon: CardSpec["icon"],
  extra: BreakdownRow[] = [],
  value?: number,
): CardSpec {
  const bonuses = heroBonuses(game, hero.id);
  const rows = [...breakdown(bonuses, type).map((r) => ({ label: sourceName(r.source), value: r.value })), ...extra].map((r) => ({
    label: r.label,
    value: signed(r.value),
  }));
  const s = t.hero.screen;
  return {
    title: s.breakdownTitle(title),
    icon,
    text: rows.length === 0 ? s.breakdownEmpty : undefined,
    rows: [...rows, { label: s.breakdownTotal, value: plain(value ?? total(bonuses, type)) }],
  };
}

/**
 * The hero's morale as the screen shows it: the bonus total plus the army's
 * make-up, clamped to the morale range, with the make-up rows of its card.
 */
function heroMorale(game: GameState, hero: Hero): { value: number; extra: BreakdownRow[] } {
  const extra = armyMorale(game, hero.army, hero.id).map((m) => ({ label: t.hero.moraleSources[m.kind], value: m.value }));
  const sum = total(heroBonuses(game, hero.id), "morale") + extra.reduce((acc, r) => acc + r.value, 0);
  return { value: Math.max(MORALE_MIN, Math.min(MORALE_MAX, sum)), extra };
}

/** A cell that shows a value; a tap, a click or a long press opens its card. */
function InfoCell({ className, label, onCard, children }: { className: string; label: string; onCard: () => void; children: React.ReactNode }) {
  const press = useLongPress(onCard, onCard);
  return (
    <button type="button" className={`slot hs-info ${className}`} aria-label={label} {...press}>
      {children}
    </button>
  );
}

function PrimaryStats({ game, hero, onCard }: { game: GameState; hero: Hero; onCard: (c: CardSpec) => void }) {
  const bonuses = heroBonuses(game, hero.id);
  return (
    <section className="hs-section" aria-label={t.hero.screen.stats}>
      <h3 className="hs-h">{t.hero.screen.stats}</h3>
      <div className="hs-stats">
        {PRIMARY.map((k) => {
          const icon = <PaintedImage image={markPic(primarySprite(k))} size={32} />;
          const value = total(bonuses, primaryBonus(k));
          return (
            <InfoCell
              key={k}
              className="hs-stat"
              label={`${t.primary[k]}: ${plain(value)}`}
              onCard={() => onCard(breakdownCard(game, hero, t.primary[k], primaryBonus(k), icon))}
            >
              {icon}
              <span className="hs-stat-name">{t.primary[k]}</span>
              <b data-stat={k}>{plain(value)}</b>
            </InfoCell>
          );
        })}
      </div>
    </section>
  );
}

function ExperienceMana({ game, hero, onCard }: { game: GameState; hero: Hero; onCard: (c: CardSpec) => void }) {
  const s = t.hero.screen;
  const next = hero.level + 1 < LEVEL_EXP.length ? LEVEL_EXP[hero.level + 1] : null;
  const max = maxMana(game, hero);
  return (
    <section className="hs-section hs-expmana" aria-label={`${s.experience}, ${s.mana}`}>
      <InfoCell className="hs-exp" label={`${s.experience}: ${hero.exp}`} onCard={() => onCard({ title: s.experience, text: s.experienceCard(hero.level, hero.exp, next) })}>
        <span className="muted">{s.experience}</span>
        <b data-exp>{hero.exp}</b>
        <span className="muted hs-sub">{next === null ? "" : `/ ${next}`}</span>
      </InfoCell>
      <InfoCell className="hs-mana" label={`${s.mana}: ${s.manaValue(hero.mana, max)}`} onCard={() => onCard({ title: s.mana, text: s.manaCard(hero.mana, max) })}>
        <span className="muted">{s.mana}</span>
        <b data-mana>{s.manaValue(hero.mana, max)}</b>
      </InfoCell>
    </section>
  );
}

/** «Книга заклинаний»: opens the hero's book on the map; disabled, with the reason as text, without a book in its slot. */
function SpellBookButton({ hero }: { hero: Hero }) {
  const s = t.hero.screen;
  const has = hasSpellBook(hero);
  return (
    <section className="hs-section hs-book" aria-label={s.spellBook}>
      <div className="hs-action">
        <button type="button" className="btn hs-book-btn" disabled={!has} onClick={() => controller.magic.openBook(hero.id, "map")}>
          <PaintedImage image={artifactPic("spellbook")} size={32} />
          {s.spellBook}
        </button>
        {has ? null : <span className="muted hs-hint-line">{s.noSpellBook}</span>}
      </div>
    </section>
  );
}

function MoraleLuck({ game, hero, onCard }: { game: GameState; hero: Hero; onCard: (c: CardSpec) => void }) {
  const s = t.hero.screen;
  const bonuses = heroBonuses(game, hero.id);
  return (
    <section className="hs-section hs-mood" aria-label={`${s.morale}, ${s.luck}`}>
      {(["morale", "luck"] as const).map((type) => {
        const title = type === "morale" ? s.morale : s.luck;
        const morale = type === "morale" ? heroMorale(game, hero) : null;
        const value = morale ? morale.value : total(bonuses, type);
        return (
          <InfoCell
            key={type}
            className={`hs-${type}`}
            label={`${title}: ${signed(value)}`}
            onCard={() => onCard(breakdownCard(game, hero, title, type, undefined, morale?.extra, morale?.value))}
          >
            <span className="muted">{title}</span>
            <b data-stat={type}>{signed(value)}</b>
          </InfoCell>
        );
      })}
    </section>
  );
}

function SkillCell({ skill, onCard }: { skill: Hero["skills"][number] | undefined; onCard: (c: CardSpec) => void }) {
  const text = skill ? t.skills[skill.id as SkillId] : undefined;
  const size = usePictureSize("icon");
  const open = () =>
    text && skill && onCard({ title: text.name, icon: <SkillPicture skill={skill.id} level={skill.level} size={48} />, text: text.levels[skill.level - 1], lines: [t.hero.levelUp.levelWords[skill.level - 1]] });
  const press = useLongPress(open, open);
  if (!skill || !text) {
    return (
      <div className="slot hs-skill empty" aria-hidden="true">
        <span className="muted">{t.hero.screen.skillEmpty}</span>
      </div>
    );
  }
  return (
    <button type="button" className="slot hs-skill" data-skill={skill.id} aria-label={`${text.name}: ${t.hero.levelUp.levelWords[skill.level - 1]}`} {...press}>
      <SkillPicture skill={skill.id} level={skill.level} size={size} />
      <span className="hs-skill-name">{breakable(text.name)}</span>
      <span className="muted hs-sub">{t.hero.levelUp.levelWords[skill.level - 1]}</span>
    </button>
  );
}

function Skills({ hero, onCard }: { hero: Hero; onCard: (c: CardSpec) => void }) {
  return (
    <section className="hs-section" aria-label={t.hero.screen.skills}>
      <h3 className="hs-h">{t.hero.screen.skills}</h3>
      <div className="hs-skills">
        {SKILL_CELLS.map((i) => (
          <SkillCell key={i} skill={hero.skills[i]} onCard={onCard} />
        ))}
      </div>
    </section>
  );
}

function Specialty({ hero, onCard }: { hero: Hero; onCard: (c: CardSpec) => void }) {
  const spec = specialtyOf(hero);
  const s = t.hero.screen;
  if (!spec) return null;
  const sprite = `specialty${spec.kind[0].toUpperCase()}${spec.kind.slice(1)}`;
  const text = specialtyText(spec);
  return (
    <section className="hs-section" aria-label={s.specialty}>
      <h3 className="hs-h">{s.specialty}</h3>
      <InfoCell className="hs-spec" label={`${s.specialty}: ${t.specialties.kinds[spec.kind]}`} onCard={() => onCard({ title: s.specialty, icon: <PaintedImage image={markPic(sprite)} size={32} />, text })}>
        <PaintedImage image={markPic(sprite)} size={28} />
        <span className="hs-spec-text">
          <b>{t.specialties.kinds[spec.kind]}</b>
          <span>{text}</span>
        </span>
      </InfoCell>
    </section>
  );
}

function Army({ game, hero, readOnly, onCard, onSplit, onDismiss, onUpgrade }: { game: GameState; hero: Hero; readOnly: boolean; onCard: (c: CardSpec) => void; onSplit: () => void; onDismiss: () => void; onUpgrade: () => void }) {
  const s = t.hero.screen;
  const picked = useHeroUI((st) => st.picked);
  const pickedSlot = picked?.kind === "stack" && picked.ref.heroId === hero.id ? picked.slot : 0;
  const stack = hero.army[pickedSlot];
  const full = hero.army.length >= MAX_ARMY_SLOTS;
  const [noSplit, noUpgrade] = [phaseReason(game, "splitArmyStack"), phaseReason(game, "advanceStack")];
  const canSplit = stack !== undefined && stack.count > 1 && !full && !noSplit;
  const canDismiss = canDismissHero(game, hero.id);
  const authority = authorityOf(game, { kind: "hero", heroId: hero.id });
  const weighs = picked?.kind === "stack" && picked.ref.heroId === hero.id && stack ? stackWeight(stack) : 0;
  const splitHint = full ? s.splitFull : s.splitHint;
  // The card of a stack is offered to a hero standing in a town of the player (its visiting or garrison hero).
  const inTown = controller.town.townOfHero({ kind: "hero", heroId: hero.id }) !== undefined;
  return (
    <section className="hs-section hs-army-section" aria-label={s.army}>
      <h3 className="hs-h">{s.army}</h3>
      <ArmyRow hero={hero} onCard={onCard} readOnly={readOnly} />
      <p className="hs-authority" data-authority>
        {authority ? t.authority.line(authority.weight, authority.limit) : null}
        {weighs > 0 ? `, ${t.authority.stackTakes(weighs)}` : ""}
      </p>
      <ReadyLine stacks={hero.army} className="hs-ready" />
      <div className="hs-actions" hidden={readOnly}>
        <div className="hs-action">
          <button type="button" className="btn hs-split-btn" disabled={!canSplit} onClick={onSplit}>
            {s.split}
          </button>
          {canSplit || noSplit ? null : <span className="muted hs-hint-line">{splitHint}</span>}
        </div>
        <div className="hs-action">
          <button type="button" className="btn hs-upgrade-btn" disabled={!inTown || stack === undefined || noUpgrade !== null} onClick={onUpgrade}>
            {t.town.advance.open}
          </button>
          {inTown || noUpgrade ? null : <span className="muted hs-hint-line">{t.town.advance.notHere}</span>}
        </div>
        <div className="hs-action">
          <button type="button" className="btn hs-dismiss-btn" disabled={!canDismiss} onClick={onDismiss}>
            {s.dismiss}
          </button>
          {canDismiss ? null : <span className="muted hs-hint-line">{s.dismissBlocked}</span>}
        </div>
      </div>
    </section>
  );
}

const MACHINE_SLOTS = SLOT_IDS.filter((slot) => SLOT_KIND_OF[slot] === "warMachine");

/**
 * Fills the paper doll's four war-machine places with what the hero holds. The
 * doll (PaperDoll.tsx) draws those places as empty frames; each one gets its
 * machine cell rendered into it, so a held machine shows in its own doll slot
 * (its frame and name; tap or long-press for its card).
 */
function DollMachines({ hero, pane, onCard }: { hero: Hero; pane: HTMLElement | null; onCard: (c: CardSpec) => void }) {
  const [places, setPlaces] = useState<HTMLElement[]>([]);
  useLayoutEffect(() => {
    if (!pane) return;
    setPlaces(MACHINE_SLOTS.map((slot) => pane.querySelector<HTMLElement>(`.hs-doll > .hs-slot.machine[data-slot="${slot}"]`)).filter((el): el is HTMLElement => el !== null));
  }, [pane, hero.id]);
  return (
    <>
      {places.map((place) => {
        const slot = place.dataset.slot as SlotId;
        return createPortal(<MachineCell hero={hero} slot={slot} place={place} onCard={onCard} />, place, slot);
      })}
    </>
  );
}

function MachineCell({ hero, slot, place, onCard }: { hero: Hero; slot: SlotId; place: HTMLElement; onCard: (c: CardSpec) => void }) {
  const held = hero.artifacts.equipped[slot];
  const name = held ? (t.warMachines[held as keyof typeof t.warMachines]?.name ?? held) : t.slots[slot];
  const label = `${t.slots[slot]}: ${held ? name : t.town.machines.empty}`;
  // The doll draws the place with a fixed "no machine yet" name; give the place the name of what it shows.
  useLayoutEffect(() => {
    place.setAttribute("aria-label", label);
  }, [place, label]);
  const open = () => {
    if (!held) return onCard({ title: t.slots[slot], text: t.hero.screen.machineEmpty });
    const card = warMachineCard(held);
    onCard({ ...card, icon: <Picture image={machinePic(held)} kind="icon" /> });
  };
  const press = useLongPress(open, open);
  const size = usePictureSize("icon");
  return (
    <button type="button" className={`hs-machine-fill ${held ? "full" : ""}`} data-machine={held ?? ""} aria-label={label} {...press}>
      <span className="hs-slot-icon">
        {held ? <PaintedImage image={machinePic(held)} size={size} /> : <PaintedImage image={markPic(slotSprite(slot))} size={26} />}
      </span>
      <span className="hs-slot-name">{name}</span>
      {held ? null : <span className="hs-slot-sub">{t.town.machines.empty}</span>}
    </button>
  );
}

/** The class and the level, and under them the hero's titles; a tap on a hero with titles tells what each one gives. */
function ClassAndRanks({ hero, onCard }: { hero: Hero; onCard: (c: CardSpec) => void }) {
  const line = (
    <>
      <PaintedImage image={classPic(hero.classId)} size={32} className="class-icon" />
      {/* The dot goes with the level: a line that breaks never ends with it. */}
      {t.heroClasses[hero.classId] ?? hero.classId} <span className="hs-level">· {t.hero.screen.level(hero.level)}</span>
    </>
  );
  const open = () => onCard({ title: t.ranks.label, ranks: hero.ranks });
  const press = useLongPress(open, open);
  if (hero.ranks.length === 0) return <div className="muted hs-class">{line}</div>;
  return (
    <button type="button" className="hs-ranks" {...press}>
      <span className="muted hs-class">{line}</span>
      <RankNames ranks={hero.ranks} size={22} />
    </button>
  );
}

function PickedHint({ hero }: { hero: Hero }) {
  const picked = useHeroUI((s) => s.picked);
  let what: string | null = null;
  if (picked?.kind === "stack") {
    const stack = hero.army[picked.slot];
    if (stack) what = t.hero.screen.pickedStack(creatureName(stack.creature), stack.count);
  } else if (picked?.kind === "artifact") {
    const id = "slot" in picked.from ? hero.artifacts.equipped[picked.from.slot] : hero.artifacts.backpack[picked.from.backpack];
    if (id) what = t.artifacts[id]?.name ?? id;
  }
  return <p className="hs-hint muted">{what === null ? " " : t.hero.screen.picked(what)}</p>;
}

function HeroScreenBody({ game, hero, away }: { game: GameState; hero: Hero; away: AbsentHero | null }) {
  const s = t.hero.screen;
  const [tab, setTab] = useState<Tab>("hero");
  const [card, setCard] = useState<CardSpec | null>(null);
  const [splitting, setSplitting] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const [upgrading, setUpgrading] = useState(false);
  const [artifactsPane, setArtifactsPane] = useState<HTMLDivElement | null>(null);
  const picked = useHeroUI((st) => st.picked);
  // On a desktop the line of bonds stands in the header: in a pane it would push the army below the window.
  const desktop = useUI((st) => st.layout === "desktop");
  const subOpen = card !== null || splitting || dismissing || upgrading;

  // Esc closes the open card or dialog first; with none open it reaches the hotkey handler, which closes the screen.
  useEffect(() => {
    if (!subOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || partMoveOpen() || lineTreeOpen()) return;
      e.stopImmediatePropagation();
      setCard(null);
      setSplitting(false);
      setDismissing(false);
      setUpgrading(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [subOpen]);

  const pickedSlot = picked?.kind === "stack" && picked.ref.heroId === hero.id ? picked.slot : 0;
  const splitStack = hero.army[pickedSlot];
  const title = s.title(hero.name);
  // Stacks and artifacts keep their places outside the gathering of a turn of regions: said before anything is pressed.
  const refused = away ? null : phaseReason(game, "transferArtifact");
  const portrait = usePictureSize("large");

  return (
    <div className="hs-backdrop">
      <section className="hs frame" role="dialog" aria-modal="true" aria-label={title} data-tab={tab} data-hero={hero.id}>
        <header className="hs-head">
          <span className="slot portrait">
            <PaintedImage image={heroPic(hero.defId)} size={portrait} />
          </span>
          <div className="hs-head-text">
            <div className="hs-name">{hero.name}</div>
            <ClassAndRanks hero={hero} onCard={setCard} />
          </div>
          {desktop ? <BondLine hero={hero} onCard={setCard} /> : null}
          <button type="button" className="btn hs-close" onClick={() => controller.hero.closeHero()}>
            {s.close}
          </button>
        </header>
        <nav className="hs-tabs" role="tablist" aria-label={title}>
          {TABS.map((id) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} className={`btn hs-tab ${tab === id ? "on" : ""}`} onClick={() => setTab(id)}>
              {s.tabs[id]}
            </button>
          ))}
        </nav>
        {away ? (
          <p className="hs-hint hs-away" data-away>
            <Icon name="quest" size={16} color={cssColor(UI_ICON_COLORS.title)} /> {t.errands.absent.readOnly(away.status)}
          </p>
        ) : refused ? (
          <p className="hs-hint hs-away" data-phase-note>
            {refused}
          </p>
        ) : (
          <PickedHint hero={hero} />
        )}
        <div className="hs-body">
          <div className="hs-pane hs-pane-hero" data-pane="hero">
            {away ? null : <SpellBookButton hero={hero} />}
            <PrimaryStats game={game} hero={hero} onCard={setCard} />
            <div className="hs-row4">
              <ExperienceMana game={game} hero={hero} onCard={setCard} />
              <MoraleLuck game={game} hero={hero} onCard={setCard} />
            </div>
            <Specialty hero={hero} onCard={setCard} />
            <Skills hero={hero} onCard={setCard} />
            {desktop ? null : <BondLine hero={hero} onCard={setCard} />}
          </div>
          <div className="hs-pane hs-pane-artifacts" data-pane="artifacts" ref={setArtifactsPane}>
            <PaperDoll hero={hero} onCard={setCard} readOnly={away !== null} refused={refused} />
            <DollMachines hero={hero} pane={artifactsPane} onCard={setCard} />
          </div>
          <div className="hs-pane hs-pane-army" data-pane="army">
            <Army game={game} hero={hero} readOnly={away !== null} onCard={setCard} onSplit={() => setSplitting(true)} onDismiss={() => setDismissing(true)} onUpgrade={() => setUpgrading(true)} />
          </div>
          <More />
        </div>
      </section>
      {card ? <InfoCard card={card} onClose={() => setCard(null)} /> : null}
      {splitting && splitStack && splitStack.count > 1 ? (
        <SplitDialog
          stack={splitStack}
          onCancel={() => setSplitting(false)}
          onConfirm={(count) => {
            setSplitting(false);
            void controller.hero.split({ kind: "hero", heroId: hero.id }, pickedSlot, hero.army.length, count);
          }}
        />
      ) : null}
      {upgrading && hero.army[pickedSlot] ? (
        <AdvanceWindow game={game} armyRef={{ kind: "hero", heroId: hero.id }} slot={pickedSlot} onClose={() => setUpgrading(false)} withSplit={false} />
      ) : null}
      {dismissing ? (
        <div className="hs-modal-backdrop">
          <div className="dialog hs-confirm" role="dialog" aria-modal="true" aria-label={s.dismissTitle(hero.name)}>
            <div className="dialog-title">
              <span>{s.dismissTitle(hero.name)}</span>
            </div>
            <p className="dialog-text">{s.dismissText}</p>
            <div className="dialog-buttons">
              <button type="button" className="btn primary hs-dismiss-confirm" onClick={() => void controller.hero.dismiss(hero.id)}>
                {s.dismissConfirm}
              </button>
              <button type="button" className="btn hs-dismiss-cancel" onClick={() => setDismissing(false)}>
                {s.dismissCancel}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Mounted once; renders nothing while no hero of the game has its screen open. */
export function HeroScreen() {
  const heroId = useHeroUI((s) => s.heroScreenId);
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  const view = game && heroId !== null ? heroScreenView(game, heroId) : null;
  if (!view) return null;
  return <HeroScreenBody key={view.hero.id} {...view} />;
}

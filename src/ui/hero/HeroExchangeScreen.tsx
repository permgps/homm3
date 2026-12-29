// The exchange screen of two heroes who met (docs/mechanics/hero-meeting.md,
// Our design): per hero its portrait, primary skills, army, equipment and
// backpack. Tap a stack or an artifact, then a place at either hero: a stack
// moves (moveStack), an artifact moves between the heroes (transferArtifact)
// or within one hero (equip, unequip). «Разделить» splits the picked stack;
// long-press shows a card. Desktop and phone landscape show two columns;
// portrait shows both armies and one hero's equipment at a time, with a
// switch. The open pair is view state of the controller (useExchangeUI); the
// pick is this screen's own; every change is a command.
import { useEffect, useState } from "react";
import { controller, useExchangeUI } from "../../app/controller";
import { warMachineCard } from "../../app/describe";
import { partMoveOpen } from "../../app/partMove";
import { useUI } from "../../app/store";
import { stackLabel, stackMark } from "../../app/stackLevels";
import {
  MAX_ARMY_SLOTS,
  SLOT_IDS,
  SLOT_KIND_OF,
  heroBonuses,
  total,
  type AuthorityChange,
  type ArtifactLocation,
  type BonusType,
  type Command,
  type GameState,
  type Hero,
  type PrimarySkills,
  type SlotId,
} from "../../game";
import { creatureName, t } from "../../i18n";
import { PaintedImage, Picture } from "../PaintedImage";
import { artifactPic, classPic, creaturePic, heroPic, machinePic, markPic } from "../pictures";
import { ReadyLine, ReadyMark, StackMark } from "../StackMark";
import { armyKey, pickForecast, withReady, type PickForecast } from "../../app/authorityView";
import { lineTreeOpen } from "../../app/lineTree";
import { authorityOf } from "../../app/town/stackModel";
import { AuthorityLine, SwapLegend, SwapWeights } from "../Authority";
import { stackCard } from "./ArmyRow";
import { InfoCard, type CardSpec } from "./InfoCard";
import { artifactCard, slotSprite } from "./PaperDoll";
import { SplitDialog } from "./SplitDialog";
import { artifactName, plain } from "./heroText";
import { useLongPress } from "./useLongPress";
import { More } from "../More";

/** What the player has picked on this screen, waiting for a destination. */
type Pick = { kind: "stack"; heroId: number; slot: number } | { kind: "artifact"; heroId: number; from: ArtifactLocation } | null;

const PRIMARY: (keyof PrimarySkills)[] = ["attack", "defense", "power", "knowledge"];
const CELLS = Array.from({ length: MAX_ARMY_SLOTS }, (_, i) => i);
const primarySprite = (k: keyof PrimarySkills) => `primary${k[0].toUpperCase()}${k.slice(1)}`;
const primaryBonus = (k: keyof PrimarySkills): BonusType => (k === "power" ? "spellPower" : k);

const sameLocation = (a: ArtifactLocation, b: ArtifactLocation) =>
  ("slot" in a && "slot" in b && a.slot === b.slot) || ("backpack" in a && "backpack" in b && a.backpack === b.backpack);

/** The artifact or war machine at a place of the hero (undefined when empty). */
function itemAt(hero: Hero, at: ArtifactLocation): string | undefined {
  return "slot" in at ? hero.artifacts.equipped[at.slot] : hero.artifacts.backpack[at.backpack];
}

/** The name of an artifact or a war machine. */
function itemName(id: string): string {
  return t.warMachines[id as keyof typeof t.warMachines]?.name ?? artifactName(id);
}

/** The card of the item at a place: a war machine's or an artifact's. */
function itemCard(hero: Hero, id: string, at: ArtifactLocation): CardSpec {
  if ("slot" in at && SLOT_KIND_OF[at.slot] === "warMachine") return { ...warMachineCard(id), icon: <Picture image={machinePic(id)} kind="icon" /> };
  return artifactCard(hero, id, at);
}

/** The command that moves the picked item to `to` at hero `heroId`, or null when there is nothing to do. */
function artifactCommand(pick: Extract<Pick, { kind: "artifact" }>, heroId: number, to: ArtifactLocation): Command | null {
  if (pick.heroId !== heroId) return { type: "transferArtifact", fromHeroId: pick.heroId, toHeroId: heroId, from: pick.from, to };
  if ("slot" in to) return { type: "equipArtifact", heroId, from: pick.from, to: to.slot };
  if ("slot" in pick.from) return { type: "unequipArtifact", heroId, slot: pick.from.slot };
  return null;
}

function StackCell({ hero, index, pick, onTap, onCard, swap }: { hero: Hero; index: number; pick: Pick; onTap: (heroId: number, slot: number) => void; onCard: (c: CardSpec) => void; swap?: AuthorityChange[] }) {
  const stack = hero.army[index];
  const selected = pick?.kind === "stack" && pick.heroId === hero.id && pick.slot === index;
  const press = useLongPress(
    () => onCard(stack ? stackCard(stack) : { title: t.hero.screen.armyEmpty }),
    () => onTap(hero.id, index),
  );
  return (
    <button
      type="button"
      className={`slot hs-cell ${stack ? "full" : ""} ${selected ? "selected" : ""}`}
      data-army={index}
      aria-pressed={selected}
      aria-label={stack ? withReady(stackLabel(stack), stack) : t.hero.screen.armyEmpty}
      {...press}
    >
      {stack ? (
        <>
          <Picture image={creaturePic(stack.creature)} kind="small" />
          <StackMark mark={stackMark(stack)} />
          <ReadyMark stack={stack} />
          <SwapWeights changes={swap} />
          <span className="hs-cell-name">{creatureName(stack.creature)}</span>
          <b className="hs-cell-count">{stack.count}</b>
        </>
      ) : (
        <span className="hs-cell-name muted">{t.hero.screen.armyEmpty}</span>
      )}
    </button>
  );
}

function ItemCell({ hero, at, pick, onTap, onCard }: { hero: Hero; at: ArtifactLocation; pick: Pick; onTap: (heroId: number, at: ArtifactLocation) => void; onCard: (c: CardSpec) => void }) {
  const id = itemAt(hero, at);
  const slot: SlotId | null = "slot" in at ? at.slot : null;
  const selected = pick?.kind === "artifact" && pick.heroId === hero.id && sameLocation(pick.from, at);
  const title = slot ? t.slots[slot] : t.exchange.backpack;
  const press = useLongPress(
    () => onCard(id ? itemCard(hero, id, at) : { title, text: t.hero.screen.slotEmpty }),
    () => onTap(hero.id, at),
  );
  const label = id ? itemName(id) : t.hero.screen.slotEmpty;
  return (
    <button
      type="button"
      className={`slot hs-slot xs-item ${id ? "full" : ""} ${selected ? "selected" : ""}`}
      data-slot={slot ?? undefined}
      data-backpack={"backpack" in at ? at.backpack : undefined}
      aria-pressed={selected}
      aria-label={`${title}: ${label}`}
      {...press}
    >
      <span className="hs-slot-icon">
        {id ? (
          <Picture image={slot && SLOT_KIND_OF[slot] === "warMachine" ? machinePic(id) : artifactPic(id)} kind="icon" />
        ) : (
          <PaintedImage image={markPic(slot ? slotSprite(slot) : "")} size={24} />
        )}
      </span>
      <span className="hs-slot-name">{id ? label : title}</span>
    </button>
  );
}

function Stat({ game, hero, skill, onCard }: { game: GameState; hero: Hero; skill: keyof PrimarySkills; onCard: (c: CardSpec) => void }) {
  const value = total(heroBonuses(game, hero.id), primaryBonus(skill));
  const icon = <PaintedImage image={markPic(primarySprite(skill))} size={22} />;
  const open = () => onCard({ title: t.primary[skill], icon, text: `${t.primary[skill]}: ${plain(value)}` });
  const press = useLongPress(open, open);
  return (
    <button type="button" className="slot hs-info xs-stat" aria-label={`${t.primary[skill]}: ${plain(value)}`} {...press}>
      {icon}
      <b data-stat={skill}>{plain(value)}</b>
    </button>
  );
}

interface PanelProps {
  game: GameState;
  hero: Hero;
  pick: Pick;
  gear: boolean;
  onStack: (heroId: number, slot: number) => void;
  onItem: (heroId: number, at: ArtifactLocation) => void;
  onCard: (c: CardSpec) => void;
  onSplit: (heroId: number) => void;
  forecast: PickForecast;
}

function HeroPanel({ game, hero, pick, gear, onStack, onItem, onCard, onSplit, forecast }: PanelProps) {
  const x = t.exchange;
  const picked = pick?.kind === "stack" && pick.heroId === hero.id ? hero.army[pick.slot] : undefined;
  const canSplit = picked !== undefined && picked.count > 1 && hero.army.length < MAX_ARMY_SLOTS;
  const fromSlot = pick?.kind === "artifact" && "slot" in pick.from;
  return (
    <section className="xs-panel" data-hero={hero.id} aria-label={hero.name}>
      <header className="xs-hero">
        <span className="slot portrait">
          <Picture image={heroPic(hero.defId)} kind="small" />
        </span>
        <div className="xs-hero-text">
          <div className="hs-name xs-name">
            <PaintedImage image={classPic(hero.classId)} size={24} className="class-icon" />
            {hero.name}
          </div>
          <div className="muted">{t.hero.screen.level(hero.level)}</div>
        </div>
      </header>
      <div className="xs-stats">
        {PRIMARY.map((k) => (
          <Stat key={k} game={game} hero={hero} skill={k} onCard={onCard} />
        ))}
      </div>
      <h3 className="hs-h">{x.army}</h3>
      <div className="xs-army" role="list" aria-label={`${x.army}: ${hero.name}`}>
        {CELLS.map((i) => (
          <StackCell key={i} hero={hero} index={i} pick={pick} onTap={onStack} onCard={onCard} swap={forecast.swaps.get(`${armyKey({ kind: "hero", heroId: hero.id })}:${i}`)} />
        ))}
      </div>
      <AuthorityLine name={null} authority={authorityOf(game, { kind: "hero", heroId: hero.id })!} after={forecast.transfer.get(hero.id)} />
      <ReadyLine stacks={hero.army} />
      <div className="xs-actions">
        <button type="button" className="btn xs-split" disabled={!canSplit} onClick={() => onSplit(hero.id)}>
          {x.split}
        </button>
        {canSplit ? null : <span className="muted xs-hint-line">{x.splitHint}</span>}
      </div>
      {gear ? (
        <>
          <h3 className="hs-h">{x.doll}</h3>
          <div className="xs-doll">
            {SLOT_IDS.map((slot) => (
              <ItemCell key={slot} hero={hero} at={{ slot }} pick={pick} onTap={onItem} onCard={onCard} />
            ))}
          </div>
          <h3 className="hs-h">{x.backpack}</h3>
          <div className="xs-pack" role="list" aria-label={`${x.backpack}: ${hero.name}`}>
            {hero.artifacts.backpack.length === 0 ? <p className="muted xs-pack-empty">{x.backpackEmpty}</p> : null}
            {hero.artifacts.backpack.map((_, i) => (
              <ItemCell key={i} hero={hero} at={{ backpack: i }} pick={pick} onTap={onItem} onCard={onCard} />
            ))}
          </div>
          <button
            type="button"
            className="btn xs-drop"
            data-drop={hero.id}
            disabled={pick?.kind !== "artifact" || (pick.heroId === hero.id && !fromSlot)}
            onClick={() => onItem(hero.id, { backpack: hero.artifacts.backpack.length })}
          >
            {x.toBackpack}
          </button>
        </>
      ) : null}
    </section>
  );
}

/** The hint line: what is picked, or how to move things. */
function pickText(game: GameState, pick: Pick): string {
  if (pick?.kind === "stack") {
    const stack = game.heroes.find((h) => h.id === pick.heroId)?.army[pick.slot];
    if (stack) return t.exchange.picked(t.exchange.pickedStack(creatureName(stack.creature), stack.count));
  }
  if (pick?.kind === "artifact") {
    const hero = game.heroes.find((h) => h.id === pick.heroId);
    const id = hero ? itemAt(hero, pick.from) : undefined;
    if (id) return t.exchange.picked(itemName(id));
  }
  return t.exchange.hint;
}

function ExchangeBody({ game, a, b, portrait }: { game: GameState; a: Hero; b: Hero; portrait: boolean }) {
  const x = t.exchange;
  const [pick, setPick] = useState<Pick>(null);
  const [card, setCard] = useState<CardSpec | null>(null);
  const [splitHero, setSplitHero] = useState<number | null>(null);
  const [active, setActive] = useState(0);
  const subOpen = card !== null || splitHero !== null;

  // The screen is modal: no map hotkey acts while it is open; Esc closes the card or dialog, then the screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // The number choice over the screen closes first, by itself.
      if (useUI.getState().dialog || partMoveOpen() || lineTreeOpen()) return;
      e.stopImmediatePropagation();
      if (e.key !== "Escape") return;
      if (subOpen) {
        setCard(null);
        setSplitHero(null);
      } else controller.closeExchange();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [subOpen]);

  const heroes = [a, b];
  const byId = (id: number) => heroes.find((h) => h.id === id);

  const onStack = (heroId: number, slot: number) => {
    const hero = byId(heroId);
    if (!hero) return;
    if (pick?.kind !== "stack") {
      setPick(slot < hero.army.length ? { kind: "stack", heroId, slot } : null);
      return;
    }
    setPick(null);
    if (pick.heroId === heroId && pick.slot === slot) return;
    void controller.run({
      type: "moveStack",
      from: { kind: "hero", heroId: pick.heroId },
      fromSlot: pick.slot,
      to: { kind: "hero", heroId },
      toSlot: Math.min(slot, hero.army.length),
    });
  };

  const onItem = (heroId: number, at: ArtifactLocation) => {
    const hero = byId(heroId);
    if (!hero) return;
    if (pick?.kind !== "artifact") {
      setPick(itemAt(hero, at) === undefined ? null : { kind: "artifact", heroId, from: at });
      return;
    }
    setPick(null);
    if (pick.heroId === heroId && sameLocation(pick.from, at)) return;
    const cmd = artifactCommand(pick, heroId, at);
    if (cmd) void controller.runResult(cmd);
  };

  const forecast = pickForecast(
    game,
    heroes.map((h) => ({ kind: "hero", heroId: h.id })),
    pick?.kind === "stack" ? { ref: { kind: "hero", heroId: pick.heroId }, slot: pick.slot } : null,
  );
  const splitting = splitHero === null ? undefined : byId(splitHero);
  const splitSlot = pick?.kind === "stack" && pick.heroId === splitHero ? pick.slot : -1;
  const splitStack = splitting?.army[splitSlot];

  return (
    <div className="hs-backdrop xs-backdrop">
      <section className="hs frame xs" role="dialog" aria-modal="true" aria-label={x.title} data-active={active}>
        <header className="hs-head xs-head">
          <div className="hs-head-text">
            <div className="hs-name">{x.title}</div>
          </div>
          <button type="button" className="btn hs-close xs-close" onClick={() => controller.closeExchange()}>
            {x.close}
          </button>
        </header>
        {portrait ? (
          <nav className="xs-switch" role="tablist" aria-label={x.title}>
            {heroes.map((h, i) => (
              <button key={h.id} type="button" role="tab" aria-selected={active === i} className={`btn hs-tab ${active === i ? "on" : ""}`} aria-label={x.switchTo(h.name)} onClick={() => setActive(i)}>
                {h.name}
              </button>
            ))}
          </nav>
        ) : null}
        <p className="hs-hint muted xs-hint">{pickText(game, pick)}</p>
        {forecast.swaps.size > 0 ? <SwapLegend changes={[...forecast.swaps.values()][0]} heroes={heroes} /> : null}
        <div className="xs-body">
          {heroes.map((h, i) => (
            <HeroPanel key={h.id} game={game} hero={h} pick={pick} gear={!portrait || active === i} onStack={onStack} onItem={onItem} onCard={setCard} onSplit={setSplitHero} forecast={forecast} />
          ))}
          <More />
        </div>
      </section>
      {card ? <InfoCard card={card} onClose={() => setCard(null)} /> : null}
      {splitting && splitStack && splitStack.count > 1 ? (
        <SplitDialog
          stack={splitStack}
          onCancel={() => setSplitHero(null)}
          onConfirm={(count) => {
            setSplitHero(null);
            setPick(null);
            void controller.runResult({ type: "splitArmyStack", ref: { kind: "hero", heroId: splitting.id }, fromSlot: splitSlot, toSlot: splitting.army.length, count });
          }}
        />
      ) : null}
    </div>
  );
}

/** Mounted once (src/ui/Overlays.tsx); renders nothing while no exchange is open. */
export function HeroExchangeScreen() {
  const pair = useExchangeUI((s) => s.pair);
  useUI((s) => s.version);
  const game = useUI((s) => s.game);
  const portrait = useUI((s) => s.layout === "portrait");
  const a = pair ? game?.heroes.find((h) => h.id === pair[0]) : undefined;
  const b = pair ? game?.heroes.find((h) => h.id === pair[1]) : undefined;
  if (!game || !a || !b) return null;
  return <ExchangeBody key={`${a.id}:${b.id}`} game={game} a={a} b={b} portrait={portrait} />;
}

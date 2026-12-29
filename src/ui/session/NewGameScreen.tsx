import { useState } from "react";
import {
  CHALLENGES,
  CHALLENGE_DAY_LIMITS,
  CHALLENGE_GOLD,
  DEFAULT_CHALLENGE,
  HERO_DEF_NAMES,
  HEROES,
  PLAYER_COLOR_IDS,
  type Difficulty,
  type GameSetup,
  MAP_DENSITIES,
  type LandsGoalId,
  type MapDensity,
  type MapSize,
  type PlayerColor,
} from "../../game";
import { audio } from "../../app/audio";
import { FACTION_IDS, RANDOM, chosenHeroes, heroesOf, resolvePlayers, type Row } from "../../app/session/newGameRows";
import { sessionController } from "../../app/session/sessionController";
import { t } from "../../i18n";
import { PLAYER_COLORS, cssColor } from "../../render/sprites";
import { PaintedImage } from "../PaintedImage";
import { heroPic } from "../pictures";
import { specialtyText } from "../hero/heroText";
import { More } from "../More";

const SIZES: MapSize[] = ["S", "M", "L"];
const COUNTS = [2, 3, 4];
const DIFFICULTIES: Difficulty[] = [0, 1, 2, 3, 4];
const MAX_PLAYERS = 4;
const SEED_LIMIT = 1_000_000;
const LANDS_GOALS: LandsGoalId[] = ["lastRuler", "crownLands"];

const randomSeed = () => Math.floor(Math.random() * SEED_LIMIT);
const capitalized = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function initialRows(): Row[] {
  return Array.from({ length: MAX_PLAYERS }, (_, i) => ({
    color: PLAYER_COLOR_IDS[i],
    faction: i === 0 ? FACTION_IDS[0] : RANDOM,
    hero: RANDOM,
  }));
}

/**
 * The new-game setup (docs/mechanics/session-screens.md, Our design 2): map size, the number of players and a
 * row per player (colour, faction, starting hero; row 1 is the human), difficulty and seed; «Начать» starts the
 * game, «Назад» returns to the menu. There is no hot-seat, campaign, scenario, editor or underground option.
 */
export function NewGameScreen() {
  const [size, setSize] = useState<MapSize>("M");
  const [density, setDensity] = useState<MapDensity>(() => sessionController.density);
  const [count, setCount] = useState(3);
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [difficulty, setDifficulty] = useState<Difficulty>(1);
  const [seed, setSeed] = useState(() => String(randomSeed()));
  const [picking, setPicking] = useState<number | null>(null);
  const [challenge, setChallenge] = useState<string>(DEFAULT_CHALLENGE);
  const [limited, setLimited] = useState(false);
  const [mode, setMode] = useState<"ordinary" | "lands">("ordinary");
  const [goal, setGoal] = useState<LandsGoalId>("lastRuler");
  const lands = mode === "lands";
  const s = t.setup;
  // The regions mode has two seats and no size of a map.
  const shown = rows.slice(0, lands ? 2 : count);

  const updateRow = (i: number, patch: Partial<Row>) => setRows((all) => all.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const changeCount = (n: number) => {
    audio.play("click", 0.4);
    // A row coming into view takes a free colour if its own is used by a row already shown.
    setRows((all) => {
      const next = [...all];
      for (let i = 0; i < n; i++) {
        const used = new Set(next.slice(0, i).map((r) => r.color));
        if (used.has(next[i].color)) next[i] = { ...next[i], color: PLAYER_COLOR_IDS.find((c) => !used.has(c))! };
      }
      return next;
    });
    setCount(n);
  };

  const start = () => {
    const entered = Number.parseInt(seed, 10);
    const value = Number.isFinite(entered) ? Math.abs(entered) : randomSeed();
    audio.play("page");
    if (lands) {
      const [first, second] = resolvePlayers(shown);
      // «Новая партия» of the game keeps the heroes chosen here and draws the random ones anew.
      sessionController.startLandsGame({ players: [first, second], difficulty, goal, seed: value, cheats: import.meta.env.DEV }, chosenHeroes(shown));
      return;
    }
    const setup: GameSetup = {
      size,
      density,
      players: resolvePlayers(shown),
      difficulty,
      challenge,
      dayLimit: limited ? CHALLENGE_DAY_LIMITS[size] : null,
      seed: value,
      // Debug commands in dev builds only.
      cheats: import.meta.env.DEV,
    };
    sessionController.startNewGame(setup);
  };

  const back = () => {
    audio.play("close", 0.5);
    sessionController.returnToMenu();
  };

  return (
    <div className="screen setup-screen">
      <div className="setup-panel" role="dialog" aria-label={s.title}>
        <h2 className="setup-title">{s.title}</h2>
        <div className="setup-body">
          <section className="setup-col setup-players" aria-label={s.players}>
            <h3 className="setup-h">{s.players}</h3>
            {shown.map((row, i) => (
              <PlayerRow
                key={i}
                index={i}
                row={row}
                usedColors={shown.filter((_, j) => j !== i).map((r) => r.color)}
                onChange={(patch) => updateRow(i, patch)}
                onPickHero={() => setPicking(i)}
              />
            ))}
            <More />
          </section>
          <section className="setup-col setup-options">
            <Segmented
              label={t.lands.mode}
              options={[
                { value: "ordinary", label: t.lands.ordinary },
                { value: "lands", label: t.lands.trialMode(t.lands.name, t.lands.trial) },
              ]}
              value={mode}
              onChange={setMode}
              wrap
            />
            {lands ? (
              <>
                <p className="setup-hint" data-hint="mode">
                  {t.lands.modeHint}
                </p>
                <Segmented label={t.challenges.choose} options={LANDS_GOALS.map((id) => ({ value: id, label: t.lands.goals[id].name }))} value={goal} onChange={setGoal} wrap />
                <p className="setup-hint" data-hint="challenge">
                  {t.lands.goals[goal].description}
                </p>
              </>
            ) : (
              <>
            <Segmented label={t.challenges.choose} options={Object.keys(CHALLENGES).map((id) => ({ value: id, label: t.challenges.entries[id].name }))} value={challenge} onChange={setChallenge} wrap />
            <p className="setup-hint" data-hint="challenge">
              {t.challenges.entries[challenge].description}
              {CHALLENGES[challenge].kind === "hoard" ? ` ${t.challenges.goldHint(CHALLENGE_GOLD[size].toLocaleString(t.ui.locale))}` : null}
            </p>
            <Segmented
              label={t.challenges.limit}
              options={[
                { value: "none", label: t.challenges.noLimit },
                { value: "days", label: t.challenges.limitDays(CHALLENGE_DAY_LIMITS[size]) },
              ]}
              value={limited ? "days" : "none"}
              onChange={(v) => setLimited(v === "days")}
            />
            <p className="setup-hint" data-hint="limit">
              {limited ? t.challenges.limitHint(CHALLENGE_DAY_LIMITS[size]) : t.challenges.noLimitHint}
            </p>
            <Segmented label={s.mapSize} options={SIZES.map((v) => ({ value: v, label: `${v} · ${s.sizes[v]}` }))} value={size} onChange={setSize} />
            <DensityScale value={density} onChange={setDensity} />
            <p className="setup-hint" data-hint="density">
              {s.densityHint}
            </p>
            <Segmented label={s.playerCount} options={COUNTS.map((n) => ({ value: n, label: String(n) }))} value={count} onChange={changeCount} />
              </>
            )}
            <Segmented
              label={s.difficulty}
              options={DIFFICULTIES.map((d) => ({ value: d, label: capitalized(t.difficulty[d]) }))}
              value={difficulty}
              onChange={setDifficulty}
              wrap
            />
            <div className="setup-field">
              <label className="setup-h" htmlFor="setup-seed">
                {s.seed}
              </label>
              <div className="setup-seed">
                <input
                  id="setup-seed"
                  className="setup-input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={SEED_LIMIT - 1}
                  value={seed}
                  onChange={(e) => setSeed(e.target.value)}
                />
                <button className="btn setup-btn" onClick={() => setSeed(String(randomSeed()))}>
                  {s.randomSeed}
                </button>
              </div>
            </div>
            <More />
          </section>
          <More />
        </div>
        <div className="setup-actions">
          <button className="btn setup-btn" onClick={back}>
            {s.back}
          </button>
          <button className="btn setup-btn primary" onClick={start}>
            {s.start}
          </button>
        </div>
      </div>
      {picking !== null ? (
        <HeroPicker
          faction={shown[picking]?.faction ?? RANDOM}
          value={shown[picking]?.hero ?? RANDOM}
          taken={shown.filter((_, j) => j !== picking).map((r) => r.hero)}
          onPick={(hero) => {
            updateRow(picking, { hero });
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      ) : null}
    </div>
  );
}

function PlayerRow(props: { index: number; row: Row; usedColors: PlayerColor[]; onChange: (patch: Partial<Row>) => void; onPickHero: () => void }) {
  const { index, row, usedColors, onChange, onPickHero } = props;
  const s = t.setup;
  const hero = row.hero === RANDOM ? null : row.hero;
  // A tap on the colour gives the row the next colour no other row uses.
  const nextColor = () => {
    const from = PLAYER_COLOR_IDS.indexOf(row.color);
    for (let k = 1; k <= PLAYER_COLOR_IDS.length; k++) {
      const c = PLAYER_COLOR_IDS[(from + k) % PLAYER_COLOR_IDS.length];
      if (!usedColors.includes(c)) return c;
    }
    return row.color;
  };
  const factions = [...FACTION_IDS, RANDOM];
  return (
    <div className="setup-row" data-seat={index}>
      <div className="setup-seat">
        <span className="setup-seat-name">{s.seat(index + 1)}</span>
        <span className={`setup-role${index === 0 ? " human" : ""}`}>{index === 0 ? s.human : s.computer}</span>
      </div>
      <div className="setup-pick">
        <span className="setup-label">{s.color}</span>
        <button
          className="btn setup-color"
          aria-label={`${s.color}: ${t.playerColors[row.color]}`}
          onClick={() => {
            audio.play("click", 0.4);
            onChange({ color: nextColor() });
          }}
        >
          <span className="setup-chip" style={{ background: cssColor(PLAYER_COLORS[row.color]) }} />
          <span>{t.playerColors[row.color]}</span>
        </button>
      </div>
      <div className="setup-pick">
        <span className="setup-label">{s.hero}</span>
        <button className="btn setup-hero" onClick={onPickHero}>
          {hero ? <PaintedImage image={heroPic(hero)} size={32} /> : null}
          <span>{hero ? (HERO_DEF_NAMES[hero] ?? hero) : s.randomHero}</span>
        </button>
      </div>
      <div className="setup-pick setup-faction">
        <span className="setup-label">{s.faction}</span>
        <div className="segmented setup-segmented" role="radiogroup" aria-label={`${s.seat(index + 1)}: ${s.faction}`}>
          {factions.map((f) => (
            <button
              key={f}
              role="radio"
              aria-checked={row.faction === f}
              className={row.faction === f ? "on" : ""}
              onClick={() => onChange({ faction: f, hero: hero && HEROES[hero]?.faction === f ? hero : RANDOM })}
            >
              {f === RANDOM ? s.randomFaction : (t.factions[f] ?? f)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The starting-hero list of a row: the faction's heroes (portrait, class, specialty) and «Случайный». */
function HeroPicker(props: { faction: string; value: string; taken: string[]; onPick: (hero: string) => void; onClose: () => void }) {
  const { faction, value, taken, onPick, onClose } = props;
  const s = t.setup;
  const heroes = faction === RANDOM ? [] : heroesOf(faction);
  return (
    <div className="dialog-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dialog hero-picker" role="dialog" aria-label={s.pickHero}>
        <div className="dialog-title">
          <span>{s.pickHero}</span>
        </div>
        <ul className="hero-picker-list">
          <li>
            <button className={`hero-option${value === RANDOM ? " on" : ""}`} onClick={() => onPick(RANDOM)}>
              <span className="hero-option-text">
                <b>{s.randomHero}</b>
                <span>{s.randomHeroHint}</span>
              </span>
            </button>
          </li>
          {heroes.map((id) => {
            const def = HEROES[id];
            return (
              <li key={id}>
                <button className={`hero-option${value === id ? " on" : ""}`} disabled={taken.includes(id)} onClick={() => onPick(id)}>
                  <PaintedImage image={heroPic(id)} size={44} />
                  <span className="hero-option-text">
                    <b>{HERO_DEF_NAMES[id] ?? id}</b>
                    <span>
                      {s.heroClass}: {t.heroClasses[def.classId] ?? def.classId}
                    </span>
                    <span>
                      {s.specialty}: {specialtyText(def.specialty)}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
          <More as="li" />
        </ul>
        <div className="dialog-buttons">
          <button className="btn" onClick={onClose}>
            {s.close}
          </button>
        </div>
      </div>
    </div>
  );
}

/** The scale of how much is met on the map, from the least on the left; the chosen level is written beside the name of the scale. */
export function DensityScale({ value, onChange }: { value: MapDensity; onChange: (v: MapDensity) => void }) {
  const s = t.setup;
  return (
    <div className="setup-field" data-field="density">
      <span className="setup-h density-title">
        {s.density}
        <b data-density={value}>{s.densities[value]}</b>
      </span>
      <div className="density-scale" role="radiogroup" aria-label={s.density}>
        {MAP_DENSITIES.map((level) => (
          <label key={level} className={level === value ? "on" : ""}>
            <input type="radio" name="density" value={level} checked={level === value} onChange={() => onChange(level)} />
            {s.densities[level]}
          </label>
        ))}
      </div>
    </div>
  );
}

function Segmented<T extends string | number>(props: { label: string; options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; wrap?: boolean }) {
  return (
    <div className="setup-field">
      <span className="setup-h">{props.label}</span>
      <div className={`segmented setup-segmented${props.wrap ? " wrap" : ""}`} role="radiogroup" aria-label={props.label}>
        {props.options.map((o) => (
          <button key={o.value} role="radio" aria-checked={props.value === o.value} className={props.value === o.value ? "on" : ""} onClick={() => props.onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

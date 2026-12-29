import { useId, type ReactNode } from "react";
import { controller } from "../app/controller";
import { audio } from "../app/audio";
import { canFullscreen, isStandalone } from "../app/fullscreen";
import { canVibrate } from "../app/haptics";
import { showDialog } from "../app/feedback";
import { sessionController } from "../app/session/sessionController";
import { DEFAULT_SETTINGS, type Pace } from "../app/settings";
import { useUI } from "../app/store";
import { BATTLE_TACTICS, type BattleTactic } from "../game";
import { t } from "../i18n";
import { Icon } from "./Icon";
import { SavesDialog } from "./session/SavesDialog";
import { useFullscreen } from "./useFullscreen";
import { More } from "./More";

const PACES: Pace[] = ["slow", "normal", "fast"];

/** The options window; also mounts the saves window, which opens from the menu as well as from the game. */
export function SettingsDialog() {
  return (
    <>
      <OptionsWindow />
      <SavesDialog />
    </>
  );
}

function OptionsWindow() {
  const open = useUI((s) => s.settingsOpen);
  const page = useUI((s) => s.settingsPage);
  if (!open) return null;
  const set = controller.updateSettings.bind(controller);
  const system = page === "system";
  const title = { system: t.ui.settings.system, adventure: t.ui.settings.adventure, battle: t.ui.settings.battleOptions }[page];

  return (
    <div
      className="dialog-backdrop"
      onPointerDown={(e) =>
        e.target === e.currentTarget && controller.closeSettings()
      }
    >
      <div className="dialog settings" role="dialog" aria-label={title}>
        <div className="dialog-title">
          <Icon
            name={system ? "settings" : page}
            size={28}
            color="#e9c46a"
          />
          <span>{title}</span>
        </div>

        {system ? <SystemPage /> : page === "battle" ? <BattleSection /> : <AdventurePage />}

        <div className="dialog-buttons">
          <button className="btn" onClick={() => set({ ...DEFAULT_SETTINGS })}>
            {t.ui.settings.defaults}
          </button>
          <button
            className="btn primary"
            autoFocus
            onClick={() => controller.closeSettings()}
          >
            {t.common.close}
          </button>
        </div>
        <More />
      </div>
    </div>
  );
}

/** Sound and the game itself: saves, a new map, the way back to the main menu (the classic "system options" page). */
function SystemPage() {
  const s = useUI((st) => st.settings);
  const touch = useUI((st) => st.inputMode === "touch");
  const inGame = useUI((st) => st.screen === "game");
  // The adventure options are opened from the walked map only: elsewhere the battle's own stand here.
  const offMap = useUI((st) => st.screen !== "game" || st.battle !== null || !!st.game?.lands);
  const set = controller.updateSettings.bind(controller);
  return (
    <>
      <Section title={t.ui.settings.sound}>
        <Slider
          label={t.ui.settings.music}
          value={s.musicVolume}
          disabled={s.muted}
          onChange={(v) => set({ musicVolume: v })}
        />
        <Slider
          label={t.ui.settings.sfx}
          value={s.sfxVolume}
          disabled={s.muted}
          onChange={(v) => set({ sfxVolume: v })}
          onCommit={() => audio.play("coins")}
        />
        <Check
          label={t.ui.settings.muteAll}
          checked={s.muted}
          onChange={(v) => set({ muted: v })}
        />
        {canVibrate() ? (
          <Check
            label={t.ui.settings.haptics}
            checked={s.haptics}
            onChange={(v) => set({ haptics: v })}
          />
        ) : null}
      </Section>

      {offMap ? <BattleSection /> : null}

      <ScreenSection />

      {inGame ? <GameSection touch={touch} /> : null}
    </>
  );
}

/** Asks before leaving the game for the main menu: unsaved progress is lost. */
function confirmToMenu(): void {
  const m = t.menu;
  showDialog({
    title: m.confirmTitle,
    text: m.confirmText,
    icon: "settings",
    buttons: [
      { label: m.toMenu, primary: true, action: () => controller.returnToMenu() },
      { label: m.cancel },
    ],
  });
}

/** The game's own commands of the system page: none acts while an opponent's turn is played, and a battle can only be saved (held off when it is not the player's move, it says so). */
function GameSection({ touch }: { touch: boolean }) {
  const busy = useUI((st) => st.aiTurn !== null);
  const inBattle = useUI((st) => st.battle !== null);
  const lands = useUI((st) => !!st.game?.lands);
  const saveOff = sessionController.saveHold() === "opponentTurn";
  const act = (fn: () => void) => () => {
    controller.closeSettings();
    fn();
  };
  return (
    <>
      <Section title={t.ui.settings.game}>
        <div className="system-buttons">
          <div className="system-action">
            <button className="btn" disabled={saveOff} onClick={act(() => controller.save())}>
              {t.ui.settings.save}
            </button>
            {touch ? null : (
              <span className="hotkey">{t.ui.settings.saveHotkey}</span>
            )}
          </div>
          <div className="system-action">
            <button
              className="btn"
              disabled={busy || inBattle}
              onClick={act(() => controller.load())}
            >
              {t.ui.settings.load}
            </button>
            {touch ? null : (
              <span className="hotkey">{t.ui.settings.loadHotkey}</span>
            )}
          </div>
          <div className="system-action">
            <button
              className="btn"
              disabled={busy || inBattle}
              onClick={act(() => (lands ? sessionController.rematch() : controller.newGame()))}
            >
              {lands ? t.lands.noHeroes.newGame : t.ui.settings.newMap}
            </button>
          </div>
        </div>
        <button className="btn to-menu-btn" disabled={busy || inBattle} onClick={act(confirmToMenu)}>
          {t.menu.toMenu}
        </button>
      </Section>
    </>
  );
}

/** Fullscreen toggle, or on iPhone (no Fullscreen API) a hint to install the game to the home screen. */
function ScreenSection() {
  const fullscreen = useFullscreen();
  const touch = useUI((s) => s.inputMode === "touch");
  if (canFullscreen()) {
    return (
      <Section title={t.ui.settings.screen}>
        <button className="btn fullscreen-btn" onClick={() => controller.toggleFullscreen()}>
          {fullscreen ? t.ui.settings.fullscreenOff : t.ui.settings.fullscreenOn}
        </button>
      </Section>
    );
  }
  if (!touch || isStandalone()) return null;
  return (
    <Section title={t.ui.settings.screen}>
      <p className="muted install-hint">{t.ui.settings.installHint}</p>
    </Section>
  );
}

/** Map and battle preferences (the classic "adventure options" page). */
function AdventurePage() {
  const s = useUI((st) => st.settings);
  const set = controller.updateSettings.bind(controller);
  // The regions mode has no walked map: its grid and the pace of a walking hero say nothing.
  const lands = useUI((st) => !!st.game?.lands);
  return (
    <>
      {lands ? null : (
      <Section title={t.ui.settings.map}>
        <Check
          label={t.ui.settings.showGrid}
          hotkey="G"
          checked={s.showGrid}
          onChange={(v) => set({ showGrid: v })}
        />
        <Choice
          label={t.ui.settings.heroPace}
          value={s.heroPace}
          onChange={(v) => set({ heroPace: v })}
        />
      </Section>
      )}

      <BattleSection />
    </>
  );
}

/** The battle's preferences: how fast it is shown, and how the computer plays for the player. A change acts at once, also in a battle. */
function BattleSection() {
  const pace = useUI((st) => st.settings.battlePace);
  const tactic = useUI((st) => st.settings.battleTactic);
  const set = controller.updateSettings.bind(controller);
  return (
    <Section title={t.ui.settings.battle}>
      <Choice label={t.ui.settings.battlePace} value={pace} onChange={(v) => set({ battlePace: v })} />
      <TacticChoice value={tactic} onChange={(v) => set({ battleTactic: v })} />
    </Section>
  );
}

/** The tactics of auto-battle, each with what it does. */
function TacticChoice({ value, onChange }: { value: BattleTactic; onChange: (v: BattleTactic) => void }) {
  const id = useId();
  return (
    <div className="settings-tactics" role="radiogroup" aria-labelledby={id}>
      <span id={id}>{t.ui.settings.tactic}</span>
      {BATTLE_TACTICS.map((tactic) => (
        <button key={tactic} type="button" role="radio" aria-checked={value === tactic} data-tactic={tactic} className={value === tactic ? "on" : ""} onClick={() => onChange(tactic)}>
          <b>{t.ui.settings.tactics[tactic].name}</b>
          <span>{t.ui.settings.tactics[tactic].text}</span>
        </button>
      ))}
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="settings-section">
      <legend>{title}</legend>
      {children}
    </fieldset>
  );
}

function Slider(props: {
  label: string;
  value: number;
  disabled?: boolean;
  onChange: (v: number) => void;
  onCommit?: () => void;
}) {
  const id = useId();
  return (
    <div className="settings-row">
      <label htmlFor={id}>{props.label}</label>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={5}
        value={props.value}
        disabled={props.disabled}
        onChange={(e) => props.onChange(Number(e.target.value))}
        onPointerUp={props.onCommit}
        onKeyUp={props.onCommit}
      />
      <output htmlFor={id}>{props.value}%</output>
    </div>
  );
}

function Check({
  label,
  hotkey,
  checked,
  onChange,
}: {
  label: string;
  /** Keyboard shortcut, shown only to mouse-and-keyboard players. */
  hotkey?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const touch = useUI((s) => s.inputMode === "touch");
  return (
    <label className="settings-check">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
      {hotkey && !touch ? <span className="hotkey">({hotkey})</span> : null}
    </label>
  );
}

function Choice({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Pace;
  onChange: (v: Pace) => void;
}) {
  return (
    <div className="settings-row">
      <span>{label}</span>
      <div className="segmented" role="radiogroup" aria-label={label}>
        {PACES.map((p) => (
          <button
            key={p}
            role="radio"
            aria-checked={value === p}
            className={value === p ? "on" : ""}
            onClick={() => onChange(p)}
          >
            {t.ui.settings.pace[p]}
          </button>
        ))}
      </div>
    </div>
  );
}

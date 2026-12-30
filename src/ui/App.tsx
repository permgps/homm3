import { useEffect } from "react";
import { controller, useExchangeUI } from "../app/controller";
import { useBattleUI } from "../app/battle/battleUI";
import { closeNews, openCaptiveCard, useCaptivityNews } from "../app/captivity/news";
import { guardGhostClicks } from "../app/ghostClick";
import { useReturnNews } from "../app/errands/news";
import { lineTreeOpen } from "../app/lineTree";
import { partMoveOpen } from "../app/partMove";
import { useHeroUI } from "../app/hero/heroController";
import { useMagicUI } from "../app/magic/magicController";
import { useTown } from "../app/town/townController";
import { dialogKeyButton, useUI } from "../app/store";
import { t } from "../i18n";
import { PLAYER_COLORS, cssColor } from "../render/sprites";
import { GoalPanel } from "./challenge/GoalPanel";
import { BattleLogSheet, BattlePanel, RotateHint } from "./BattlePanel";
import { MapView } from "./MapView";
import { closeLandsNews, useLandsNews } from "../app/lands/news";
import { closeRegion, useLandsUI } from "../app/lands/ui";
import { LandsScreen } from "./lands/LandsScreen";
import { KingdomDialog } from "./KingdomDialog";
import { DialogView, StatusBar, Toasts } from "./Overlays";
import { shownScene } from "../app/bonds/news";
import { BondSceneWindow } from "./bonds/BondScene";
import { ResourceBar } from "./ResourceBar";
import { SettingsDialog } from "./SettingsDialog";
import { HeroScreen } from "./hero/HeroScreen";
import { LevelUpDialog } from "./hero/LevelUpDialog";
import { MapSpellBar } from "./magic/MapSpellBar";
import { SpellBook } from "./magic/SpellBook";
import { TownPortalDialog } from "./magic/TownPortalDialog";
import { DwellingRecruitDialog } from "./town/RecruitDialog";
import { TownScreen } from "./town/TownScreen";
import { ActionBar } from "./mobile/ActionBar";
import { Drawer } from "./mobile/Drawer";
import { MainMenu } from "./menu/MainMenu";
import { GameSummary } from "./session/GameSummary";
import { NewGameScreen } from "./session/NewGameScreen";
import { SidePanel } from "./SidePanel";
import { useLayoutWatcher } from "./useLayoutWatcher";
import { useWalkStop } from "./useWalkStop";

/**
 * Whether a key belongs to a window and must not reach the keys of the map, of a battle or of the screen below: the tree
 * of a line and the choice of a part lie over any screen, and the exchange screen has no other key than Escape. They
 * answer Escape themselves, before this is asked; a question over the exchange screen gets its Enter and Escape below.
 */
function keyIsTaken(e: KeyboardEvent): boolean {
  if (lineTreeOpen() || partMoveOpen()) return true;
  if (useExchangeUI.getState().pair === null) return false;
  return !(useUI.getState().dialog && (e.key === "Enter" || e.key === "Escape"));
}

/**
 * The app by screen: the main menu, the new-game setup, the game (map, panels, battle, the game's screens and
 * dialogs) and the end-of-game summary over the finished game. The settings window, the kingdom overview, the
 * toasts and the event dialogs are mounted on every screen.
 */
export function App() {
  const screen = useUI((s) => s.screen);
  const inBattle = useUI((s) => s.battle !== null);
  const layout = useUI((s) => s.layout);
  const inputMode = useUI((s) => s.inputMode);
  const inGame = screen === "game" || screen === "summary";
  // The summary lies over the finished game: the layout under it stays that of the regions.
  const landsGame = useUI((s) => !!s.game?.lands && (s.screen === "game" || s.screen === "summary"));
  useLayoutWatcher();
  useWalkStop();
  useEffect(() => guardGhostClicks(window), []);
  useEffect(() => {
    // On the document: after the windows and their buttons have had the key, before the listeners of the window object (the
    // hotkeys below, the arrows of the map).
    const shut = (e: KeyboardEvent) => {
      if (keyIsTaken(e)) e.stopPropagation();
    };
    document.addEventListener("keydown", shut);
    return () => document.removeEventListener("keydown", shut);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // The level-up dialog waits for a choice by tap or click: no hotkey acts while it is open.
      if (useHeroUI.getState().levelUpHeroId !== null) return;
      // The spell book and the town jump's list are modal: Esc closes the open card, then the window; no other hotkey acts.
      const magic = useMagicUI.getState();
      if (magic.book || magic.townList) {
        if (e.key === "Escape" && !useUI.getState().dialog) {
          if (magic.info) controller.magic.showInfo(null);
          else controller.magic.cancel();
        }
        return;
      }
      // Spell targeting: Esc leaves it (the «Отмена» button does the same).
      if (magic.targeting && e.key === "Escape" && !useUI.getState().dialog) {
        controller.magic.cancel();
        return;
      }
      // The hero screen is modal: Esc closes it, no other hotkey acts while it is open; a question over it answers the keys itself.
      if (useHeroUI.getState().heroScreenId !== null && !useUI.getState().dialog) {
        if (e.key === "Escape") controller.hero.closeHero();
        return;
      }
      if (useUI.getState().settingsOpen) {
        if (e.key === "Escape") controller.closeSettings();
        return;
      }
      // A confirmation over the overview answers the keys itself; a captive's card closes before the overview.
      if (useUI.getState().kingdomOpen && !useUI.getState().dialog) {
        if (useCaptivityNews.getState().card !== null) {
          if (e.key === "Escape") openCaptiveCard(null);
        } else if (e.key === "Escape" || e.key === "Enter") controller.closeKingdom();
        return;
      }
      // The news of the regions lies above the windows below: it is read first.
      if (useLandsNews.getState().open && !useUI.getState().dialog && !useUI.getState().battle) {
        if (e.key === "Escape" || e.key === "Enter") {
          closeLandsNews();
          e.preventDefault();
        }
        return;
      }
      // The captivity messages wait to be read: no other hotkey acts.
      if (useCaptivityNews.getState().open && !useUI.getState().dialog && !useUI.getState().battle) {
        if (e.key === "Escape" || e.key === "Enter") {
          closeNews();
          e.preventDefault();
        }
        return;
      }
      // The returns from errands wait to be read, behind the captivity messages.
      if (useReturnNews.getState().open && !useUI.getState().dialog && !useUI.getState().battle) {
        if (e.key === "Escape" || e.key === "Enter") {
          controller.closeReturns();
          e.preventDefault();
        }
        return;
      }
      // A scene of bonded heroes waits to be read, behind the windows above.
      if (shownScene() && !useUI.getState().dialog) {
        if (e.key === "Escape" || e.key === "Enter") {
          controller.readBondScene();
          e.preventDefault();
        }
        return;
      }
      if (useUI.getState().battleLogOpen && !useUI.getState().dialog) {
        if (e.key === "Escape" || e.key === "Enter") controller.setBattleLogOpen(false);
        return;
      }
      if (e.target instanceof HTMLInputElement) return;
      const dialog = useUI.getState().dialog;
      if (dialog) {
        if (e.key === "Escape" || e.key === "Enter") {
          controller.closeDialog(dialogKeyButton(dialog, e.key));
          e.preventDefault();
        }
        return;
      }
      // The dwelling's hire dialog is modal: Esc closes its card, then the dialog; no other hotkey acts while it is open.
      if (useTown.getState().dwellingId !== null) {
        if (e.key === "Escape") {
          if (useTown.getState().card) controller.town.closeCard();
          else controller.town.closeDwelling();
        }
        return;
      }
      // The town screen is modal: Esc closes its card, then its dialog, then the screen (the «Выйти» button does the same); no other hotkey acts while it is open.
      if (useTown.getState().townId !== null) {
        if (e.key === "Escape") {
          const town = useTown.getState();
          if (town.card) controller.town.closeCard();
          else if (town.dialog) controller.town.closeDialog();
          else controller.town.close();
        }
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape" && useUI.getState().drawerOpen) {
        controller.closeDrawer();
        return;
      }
      // Handing the banner over: Esc leaves it where it is (the button of that line does the same).
      if (e.key === "Escape" && useBattleUI.getState().passing) {
        controller.battleCommand("passBanner");
        return;
      }
      if (e.key === "Escape" && useLandsUI.getState().regionId !== null) {
        closeRegion();
        return;
      }
      // A strike aimed by a finger, then the chosen type: one step back for each press.
      if (e.key === "Escape" && useUI.getState().battle && !controller.battleModalOpen() && controller.battleStepBack()) return;
      if (e.key === "Escape") {
        controller.openSettings();
        return;
      }
      // Map and battle hotkeys act only in the game. Physical keys (e.code), so they work in any keyboard layout.
      if (useUI.getState().screen !== "game") return;
      // Not while an opponent's run is played; a save asked for then is answered with the reason.
      if (useUI.getState().aiTurn !== null) {
        if (e.code === "KeyS") controller.save();
        return;
      }
      if (useUI.getState().battle) {
        // A battle card, an exit confirmation or the «…» sheet is open: its own buttons answer.
        if (controller.battleModalOpen()) return;
        if (e.code === "KeyW") controller.battleCommand("wait");
        else if (e.code === "KeyD") controller.battleCommand("defend");
        else if (e.code === "KeyA") controller.battleCommand("auto");
        else if (e.code === "KeyC") controller.battleOpenBook();
        else if (e.code === "KeyR") controller.battleAskExit("retreat");
        else if (e.code === "KeyS") controller.save();
        else if (/^(Digit|Numpad)[1-9]$/.test(e.code)) controller.battleTypeKey(Number(e.code.slice(-1)));
        return;
      }
      // The regions mode has no walked map: its keys say nothing.
      if (useUI.getState().game?.lands && ["KeyH", "KeyM", "KeyZ", "KeyG", "Space"].includes(e.code)) return;
      switch (e.code) {
        case "KeyE":
          controller.requestEndTurn();
          break;
        case "KeyH":
          controller.nextHero();
          break;
        case "KeyM":
          void controller.moveSelected();
          break;
        case "KeyK":
          controller.openKingdom();
          break;
        case "KeyZ":
          controller.toggleSleep();
          break;
        case "KeyA":
          controller.openSettings("adventure");
          break;
        case "KeyO":
          controller.openSettings("system");
          break;
        case "KeyG":
          controller.toggleGrid();
          break;
        case "KeyS":
          controller.save();
          break;
        case "KeyL":
          controller.load();
          break;
        case "Space":
          controller.centerOnSelected();
          e.preventDefault();
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="app" data-lands={landsGame || undefined} data-layout={layout} data-input={inputMode} data-screen={screen} data-battle={inBattle || undefined}>
      {inGame ? <GameView /> : <div className="screen-toasts"><Toasts /></div>}
      {screen === "menu" ? <MainMenu /> : null}
      {screen === "setup" ? <NewGameScreen /> : null}
      {screen === "summary" ? <GameSummary /> : null}
      <SettingsDialog />
      <KingdomDialog />
      {/* Last: event dialogs and info cards stack above the option windows. */}
      <DialogView />
    </div>
  );
}

/** The game screen: the map with its panels, the battle panel, the drawers and the game's own screens. */
function GameView() {
  const inBattle = useUI((s) => s.battle !== null);
  const compact = useUI((s) => s.layout !== "desktop");
  const playing = useUI((s) => s.screen === "game");
  // The regions mode shows its own screen over the map, which stays mounted to play the battles.
  const lands = useUI((s) => !!s.game?.lands);
  const regions = lands && !inBattle;
  return (
    <>
      <main className="map-area">
        <MapView />
        {regions ? <LandsScreen /> : null}
        {/* The summary, drawn over the map, has a place of its own for them where they cover nothing. */}
        {playing ? <Toasts /> : null}
        {regions ? null : <StatusBar />}
        <RotateHint />
        <AiTurnIndicator />
        {inBattle || lands ? null : <GoalPanel />}
      </main>
      {inBattle ? <BattlePanel /> : lands ? null : compact ? <ActionBar /> : <SidePanel />}
      <ResourceBar />
      {compact && !inBattle && !lands ? <Drawer /> : null}
      <TownScreen />
      <DwellingRecruitDialog />
      <BattleLogSheet />
      <HeroScreen />
      <LevelUpDialog />
      <BondSceneWindow />
      <MapSpellBar />
      <SpellBook />
      <TownPortalDialog />
      <BattleLoading />
    </>
  );
}

/** «Готовим поле боя…» over the whole screen while the battle's pictures load (the first turn waits; input is held). */
function BattleLoading() {
  const loading = useUI((s) => s.battleLoading && s.battle !== null);
  if (!loading) return null;
  return (
    <div className="battle-loading" role="status" aria-live="polite">
      <span className="battle-loading-spinner" aria-hidden="true" />
      {t.battle.loading}
    </div>
  );
}

/** «Ход соперника…» over the map while a computer player's run is played (the interface is busy). */
function AiTurnIndicator() {
  const playerId = useUI((s) => s.aiTurn?.playerId ?? null);
  const color = useUI((s) => (playerId === null ? null : (s.game?.players.find((p) => p.id === playerId)?.color ?? null)));
  if (playerId === null) return null;
  return (
    <div className="ai-turn" role="status" aria-live="polite">
      <span className="ai-turn-dot" style={color ? { background: cssColor(PLAYER_COLORS[color]) } : undefined} />
      {t.summary.aiTurn(color ? t.playerColors[color] : "")}
    </div>
  );
}

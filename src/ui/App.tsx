import { useEffect } from "react";
import { controller } from "../app/controller";
import { useHeroUI } from "../app/hero/heroController";
import { useMagicUI } from "../app/magic/magicController";
import { useTown } from "../app/town/townController";
import { useUI } from "../app/store";
import { battleUI } from "../app/battle/battleUI";
import { BattleLogSheet, BattlePanel, RotateHint } from "./BattlePanel";
import { MapView } from "./MapView";
import { KingdomDialog } from "./KingdomDialog";
import { DialogView, StatusBar, Toasts } from "./Overlays";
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
import { SidePanel } from "./SidePanel";
import { useLayoutWatcher } from "./useLayoutWatcher";

export function App() {
  const inBattle = useUI((s) => s.battle !== null);
  const layout = useUI((s) => s.layout);
  const inputMode = useUI((s) => s.inputMode);
  const compact = layout !== "desktop";
  useLayoutWatcher();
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
      // The hero screen is modal: Esc closes it, no other hotkey acts while it is open.
      if (useHeroUI.getState().heroScreenId !== null) {
        if (e.key === "Escape") controller.hero.closeHero();
        return;
      }
      if (useUI.getState().settingsOpen) {
        if (e.key === "Escape") controller.closeSettings();
        return;
      }
      if (useUI.getState().kingdomOpen) {
        if (e.key === "Escape" || e.key === "Enter") controller.closeKingdom();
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
          const btn = e.key === "Enter" ? dialog.buttons.find((b) => b.primary) : dialog.buttons[dialog.buttons.length - 1];
          controller.closeDialog(btn);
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
      if (e.key === "Escape") {
        controller.openSettings();
        return;
      }
      // Physical keys (e.code), so hotkeys work in any keyboard layout.
      if (useUI.getState().battle) {
        // A battle card, an exit confirmation or the «…» sheet is open: its own buttons answer.
        if (battleUI.modalOpen()) return;
        if (e.code === "KeyW") controller.battleCommand("wait");
        else if (e.code === "KeyD") controller.battleCommand("defend");
        else if (e.code === "KeyA") controller.battleCommand("auto");
        else if (e.code === "KeyC") controller.battleOpenBook();
        else if (e.code === "KeyR") controller.battleAskExit("retreat");
        return;
      }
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
    <div className="app" data-layout={layout} data-input={inputMode} data-battle={inBattle || undefined}>
      <main className="map-area">
        <MapView />
        <Toasts />
        <StatusBar />
        <RotateHint />
      </main>
      {inBattle ? <BattlePanel /> : compact ? <ActionBar /> : <SidePanel />}
      <ResourceBar />
      {compact && !inBattle ? <Drawer /> : null}
      <TownScreen />
      <DwellingRecruitDialog />
      <SettingsDialog />
      <KingdomDialog />
      <BattleLogSheet />
      <HeroScreen />
      <LevelUpDialog />
      <MapSpellBar />
      <SpellBook />
      <TownPortalDialog />
      {/* Last: event dialogs and info cards stack above the option windows. */}
      <DialogView />
    </div>
  );
}

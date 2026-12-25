import { controller } from "../../app/controller";
import { sessionController } from "../../app/session/sessionController";
import { useUI } from "../../app/store";
import { t } from "../../i18n";
import { More } from "../More";

/**
 * The main menu the app opens on (docs/mechanics/session-screens.md, Our design 1): the game's title and one
 * column of buttons — «Продолжить» (only when an autosave exists), «Новая игра», «Загрузить», «Настройки».
 */
export function MainMenu() {
  const autosave = useUI((s) => s.autosaveAvailable);
  const m = t.menu;
  return (
    <div className="screen menu-screen">
      <div className="menu-panel">
        <header className="menu-title">
          <h1>{m.title}</h1>
          <p>{m.subtitle}</p>
        </header>
        <nav className="menu-buttons" aria-label={m.title}>
          {autosave ? (
            <button className="btn menu-btn primary" onClick={() => controller.continueGame()}>
              {m.continueGame}
            </button>
          ) : null}
          <button className={`btn menu-btn${autosave ? "" : " primary"}`} onClick={() => sessionController.showSetup()}>
            {m.newGame}
          </button>
          <button className="btn menu-btn" onClick={() => controller.openSaves("load")}>
            {m.load}
          </button>
          <button className="btn menu-btn" onClick={() => controller.openSettings("system")}>
            {m.settings}
          </button>
          <More />
        </nav>
      </div>
    </div>
  );
}

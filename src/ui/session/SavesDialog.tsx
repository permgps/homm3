// The saves window: five slots, the day-start autosave and the saves of the time before slots, in save or load
// mode (docs/mechanics/session-screens.md#our-design). Rendered by SettingsDialog, which is mounted on every
// screen, so it opens from the main menu and from the game. Rows and buttons are tap targets of 44 px.
import { useEffect, useRef, useState } from "react";
import { controller } from "../../app/controller";
import { showDialog } from "../../app/feedback";
import { swallowPresses } from "../../app/ghostClick";
import { sessionController, useSaves } from "../../app/session/sessionController";
import { shellSaves, type SaveSlotInfo } from "../../app/saves";
import { useUI } from "../../app/store";
import { calendar } from "../../game";
import { t } from "../../i18n";
import { keepFocusIn } from "../focus";
import { PaintedImage } from "../PaintedImage";
import { townPic } from "../pictures";
import { Icon } from "../Icon";
import { More } from "../More";

/** The name a row shows: «Слот 3», «Автосохранение» or «Старое сохранение». */
function rowName(slot: SaveSlotInfo["slot"]): string {
  if (slot === "auto") return t.saves.auto;
  if (slot.startsWith("legacy:")) return t.saves.legacy;
  return t.saves.slot(Number(slot.slice(-1)));
}

/** What closes the saves window by a press: a second press of a double click reaches neither the field nor the map. */
function closing(action: () => void): () => void {
  return () => {
    swallowPresses(window);
    action();
  };
}
const close = closing(() => controller.closeSaves());

function askConfirm(title: string, text: string, label: string, action: () => void): void {
  showDialog({
    title,
    text,
    icon: "settings",
    buttons: [{ label, primary: true, action: closing(action) }, { label: t.common.cancel }],
  });
}

function askSave(row: SaveSlotInfo): void {
  if (row.slot === "auto" || row.slot.startsWith("legacy:")) return;
  const slot = row.slot as Exclude<SaveSlotInfo["slot"], `legacy:${string}` | "auto">;
  const name = rowName(row.slot);
  if (row.status === "ok") askConfirm(t.saves.overwriteTitle, t.saves.overwriteText(name), t.saves.save, () => void sessionController.saveSlot(slot));
  else askConfirm(t.saves.saveHereTitle, t.saves.saveHereText(name), t.saves.save, () => void sessionController.saveSlot(slot));
}

function askLoad(row: SaveSlotInfo): void {
  if (row.status !== "ok") return;
  const go = () => void sessionController.loadSlot(row.slot);
  // Unsaved progress is at stake only when a game is on the screen.
  if (useUI.getState().screen === "game") askConfirm(t.saves.loadTitle, t.saves.loadText, t.saves.load, go);
  else closing(go)();
}

function askRemove(row: SaveSlotInfo): void {
  askConfirm(t.saves.removeTitle, t.saves.removeText(rowName(row.slot)), t.saves.remove, () => void sessionController.removeSlot(row.slot));
}

/** The slots whose game was saved in the middle of a battle: the list does not tell it, the saved game does. */
function useBattleSaves(rows: readonly SaveSlotInfo[], open: boolean): ReadonlySet<string> {
  const [slots, setSlots] = useState<ReadonlySet<string>>(new Set());
  useEffect(() => {
    if (!open) return;
    let current = true;
    const store = shellSaves();
    const inBattle = async ({ slot }: SaveSlotInfo) => ((await store.load(slot)).state.battle !== null ? [slot] : []);
    void Promise.all(rows.filter((r) => r.status === "ok").map((r) => inBattle(r).catch(() => []))).then((found) => {
      if (current) setSlots(new Set(found.flat()));
    });
    return () => {
      current = false;
    };
  }, [rows, open]);
  return slots;
}

function SaveRow({ row, mode, battle }: { row: SaveSlotInfo; mode: "save" | "load"; battle: boolean }) {
  const name = rowName(row.slot);
  const writable = mode === "save" && row.slot !== "auto" && row.status !== "incompatible" && !row.slot.startsWith("legacy:");
  const loadable = mode === "load" && row.status === "ok";
  const act = writable ? () => askSave(row) : loadable ? () => askLoad(row) : null;
  const body =
    row.status === "ok" ? (
      <>
        <b>{name}</b>
        <span className="sv-detail">
          {dateText(row)}
          {battle ? <b className="sv-battle">{` · ${t.saves.inBattle}`}</b> : null}
        </span>
        <span className="sv-detail">
          {/* The regions mode has no size of a map: its name stands in the place of it. */}
          {row.mode === "lands" ? t.lands.name : t.saves.mapSize(t.setup.sizes[row.size ?? "M"] ?? "")}
          {" · "}
          {t.factions[row.faction ?? ""] ?? row.faction}
        </span>
        <span className="sv-detail muted">{t.saves.savedAt(new Date(row.savedAt ?? 0).toLocaleString(t.ui.locale))}</span>
      </>
    ) : row.status === "incompatible" ? (
      <>
        <b>{name}</b>
        <span className="sv-detail sv-bad">{t.saves.incompatible}</span>
      </>
    ) : (
      <>
        <b>{name}</b>
        <span className="sv-detail muted">{t.saves.empty}</span>
      </>
    );
  const icon =
    row.status === "ok" ? (
      // 40 = the content box of `.slot.sv-icon` (54 px minus the slot's 7 px border on each side).
      <PaintedImage image={townPic(row.faction ?? "")} size={40} />
    ) : (
      <Icon name={row.status === "incompatible" ? "settings" : "kingdom"} size={28} color="#8a7a60" />
    );
  return (
    <div className="sv-row" data-slot={row.slot} data-status={row.status}>
      {act ? (
        <button type="button" className="sv-main" onClick={act} aria-label={t.saves.rowLabel(name, row.status === "empty" ? t.saves.empty : row.status === "ok" ? dateText(row) : t.saves.incompatible)}>
          <span className="slot sv-icon">{icon}</span>
          <span className="sv-body">{body}</span>
        </button>
      ) : (
        <div className="sv-main sv-static">
          <span className="slot sv-icon">{icon}</span>
          <span className="sv-body">{body}</span>
        </div>
      )}
      <div className="sv-actions">
        {writable ? (
          <button type="button" className="btn primary" onClick={() => askSave(row)}>
            {t.saves.save}
          </button>
        ) : null}
        {loadable ? (
          <button type="button" className="btn primary" onClick={() => askLoad(row)}>
            {t.saves.load}
          </button>
        ) : null}
        {row.status !== "empty" ? (
          <button type="button" className="btn" onClick={() => askRemove(row)}>
            {t.saves.remove}
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** The game date of a saved game: month, week and day of the week. */
function dateText(row: SaveSlotInfo): string {
  if (row.mode === "lands") return t.lands.turn(row.turn ?? 1);
  const c = calendar(row.day ?? 0);
  return t.ui.date(c.month, c.week, c.dayOfWeek);
}

export function SavesDialog() {
  const open = useSaves((s) => s.open);
  const mode = useSaves((s) => s.mode);
  const rows = useSaves((s) => s.rows);
  const battles = useBattleSaves(rows, open);

  const pressedOutside = useRef(false);

  // The window is modal: Esc closes it, no hotkey of the map or of a battle acts under it (a confirmation above it
  // answers its own keys), and Tab goes round the topmost window, so that no button underneath can be pressed.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Tab") {
        const top = [...document.querySelectorAll("[role=dialog]")].at(-1);
        if (top) keepFocusIn(top, e);
        e.stopImmediatePropagation();
        return;
      }
      if (useUI.getState().dialog) return;
      if (e.key === "Escape") controller.closeSaves();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);

  if (!open) return null;
  const title = mode === "save" ? t.saves.titleSave : t.saves.titleLoad;
  return (
    // Closed by the whole press, not by its beginning: the rest of a tap would go to whatever lies under the window.
    <div
      className="dialog-backdrop"
      onPointerDown={(e) => (pressedOutside.current = e.target === e.currentTarget)}
      onClick={(e) => pressedOutside.current && e.target === e.currentTarget && close()}
    >
      <div className="dialog saves" role="dialog" aria-label={title} data-mode={mode}>
        <div className="dialog-title">
          <Icon name="settings" size={28} color="#e9c46a" />
          <span>{title}</span>
        </div>
        <div className="sv-list">
          {rows.map((row) => (
            <SaveRow key={row.slot} row={row} mode={mode} battle={battles.has(row.slot)} />
          ))}
          <More />
        </div>
        <div className="dialog-buttons">
          <button type="button" className="btn primary" autoFocus onClick={close}>
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
}

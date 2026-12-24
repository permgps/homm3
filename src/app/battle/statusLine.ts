// The status line of a battle. Everything a battle writes there goes through `sayBattle`, whoever writes it (the
// session, a spell being aimed), so that a line about a hex or a stack names the zone of the outlined banner.
import type { Hex } from "../../game";
import { setStatus } from "../feedback";
import { withZone } from "./banner";
import { battleUI, useBattleUI } from "./battleUI";

function write(status: string, hex: Hex | null): void {
  const { outline } = useBattleUI.getState();
  setStatus(hex && outline ? withZone(status, outline.battle, outline.side, outline.hexes, hex) : status);
}

/** Writes the line; `hex`: the one it is about (null: none), whose zone it names when the outline is shown. */
export function sayBattle(status: string, hex: Hex | null): void {
  battleUI.setLine({ status, hex });
  // A line about no hex (a spell just chosen) names the zone of the one the pointer rests on.
  write(status, hex ?? useBattleUI.getState().pointer);
}

/** The pointer over a hex while a spell is aimed: the line stays, the zone is that of this hex (null: off the field). */
export function pointLine(hex: Hex | null): void {
  battleUI.setPointer(hex);
  const { line } = useBattleUI.getState();
  if (line) write(line.status, hex ?? line.hex);
}

// The row «Чем бить»: what the acting stack can strike with, each type with its sign, what is left and why it cannot be
// used now; and the two buttons of a strike aimed by a finger. The state is the aim's (src/app/battle/strikeAim.ts).
import { controller } from "../../app/controller";
import { useBattleUI } from "../../app/battle/battleUI";
import { ownNames } from "../../app/battle/forecast";
import { strikeRefusal } from "../../app/battle/unitInfo";
import type { StrikeOption, StrikeType } from "../../game";
import { t } from "../../i18n";
import { STRIKE_GLYPHS } from "../../render/sprites";

function Glyph({ type }: { type: StrikeType }) {
  return (
    <svg className="strike-glyph" viewBox="0 0 24 24" aria-hidden="true">
      <path d={STRIKE_GLYPHS[type]} />
    </svg>
  );
}

function TypeButton({ option, pressed, hotkey }: { option: StrikeOption; pressed: boolean; hotkey: number | null }) {
  const { type, refusal, left } = option;
  const words = t.battle.strikeTypes;
  return (
    <button
      className={`btn strike-type ${pressed ? "primary on" : ""}`}
      data-type={type}
      data-refusal={refusal ?? undefined}
      aria-pressed={type === "creatureCast" ? undefined : pressed}
      aria-disabled={refusal !== null}
      onClick={() => controller.battlePickType(type)}
    >
      <Glyph type={type} />
      <span className="strike-type-text">
        <span>
          {words.name[type]}
          {left !== null ? <b className="strike-left"> {left}</b> : null}
        </span>
        {refusal ? <span className="strike-reason">{strikeRefusal(type, refusal)}</span> : null}
      </span>
      {hotkey ? <kbd className="strike-key">{hotkey}</kbd> : null}
    </button>
  );
}

/** Shown on the player's turn when the stack has more than one type. `keys`: the number that presses the button stands on it. */
export function StrikeTypes({ keys = false }: { keys?: boolean }) {
  const aim = useBattleUI((s) => s.aim);
  if (!aim || aim.options.length < 2) return null;
  return (
    <div className="strike-types" role="group" aria-label={t.battle.strikeTypes.title}>
      <span className="strike-types-title">{t.battle.strikeTypes.title}</span>
      <div className="strike-types-row">
        {aim.options.map((option, i) => (
          <TypeButton key={option.type} option={option} pressed={option.type === aim.type} hotkey={keys ? i + 1 : null} />
        ))}
      </div>
    </div>
  );
}

/** A strike is aimed by a finger and waits for its confirmation. */
export const useTouchAim = () => useBattleUI((s) => s.aim !== null && s.aim.touch && s.aim.aimed);

/** «Ударить» («Выстрелить») and «Отмена». */
export function AimButtons() {
  const aimed = useTouchAim();
  const type = useBattleUI((s) => s.aim?.type ?? "melee");
  const own = useBattleUI((s) => (s.aim?.type === "lineBreath" && s.forecast ? ownNames(s.forecast) : ""));
  if (!aimed) return null;
  return (
    <div className="aim-buttons">
      <button className="btn primary aim-confirm" onClick={() => controller.battleAim("confirm")}>
        <Glyph type={type} />
        <span className="strike-type-text">
          <span>{t.battle.aim.act[type]}</span>
          {own ? <span className="strike-warns">{t.battle.breath.warnsOwn(own)}</span> : null}
        </span>
      </button>
      <button className="btn aim-cancel" onClick={() => controller.battleAim("cancel")}>
        {t.battle.aim.cancel}
      </button>
    </div>
  );
}

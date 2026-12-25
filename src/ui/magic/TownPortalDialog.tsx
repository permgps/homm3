// The town jump's town list: with a choice, the own towns with a free
// entrance as cards (name, straight distance) — tap one, then the go button;
// without a choice, one confirmation naming the town the rule picks.
import { controller } from "../../app/controller";
import { useMagicUI } from "../../app/magic/magicController";
import { useUI } from "../../app/store";
import type { TownObject } from "../../game";
import { t } from "../../i18n";
import { Picture } from "../PaintedImage";
import { townPic } from "../pictures";
import { More } from "../More";

export function TownPortalDialog() {
  const list = useMagicUI((s) => s.townList);
  const game = useUI((s) => s.game);
  if (!list || !game) return null;
  const p = t.magic.portal;
  const hero = game.heroes.find((h) => h.id === list.heroId);
  const towns = list.towns
    .map((id) => game.objects.find((o): o is TownObject => o.id === id && o.kind === "town"))
    .filter((o): o is TownObject => o !== undefined);
  const distance = (town: TownObject) => (hero ? Math.round(Math.hypot(town.x - hero.x, town.y - hero.y)) : 0);
  const name = t.spells.townPortal.name;
  return (
    <div className="dialog-backdrop tp-backdrop">
      <section className="dialog tp-dialog" role="dialog" aria-modal="true" aria-label={name}>
        <h2 className="dialog-title">{list.choose ? p.title : name}</h2>
        {list.choose ? <p className="muted tp-hint">{p.pick}</p> : <p className="dialog-text">{p.confirmOne(towns[0]?.name ?? "")}</p>}
        {list.choose ? (
          <div className="tp-list" role="listbox" aria-label={p.title}>
            {towns.map((town) => (
              <button
                key={town.id}
                type="button"
                role="option"
                aria-selected={list.picked === town.id}
                className={`slot tp-town ${list.picked === town.id ? "on" : ""}`}
                data-town={town.id}
                onClick={() => controller.magic.chooseTown(town.id)}
              >
                <Picture image={townPic(town.faction)} kind="icon" />
                <span className="tp-town-text">
                  <b>{town.name}</b>
                  <span className="muted">{p.distance(distance(town))}</span>
                </span>
              </button>
            ))}
            <More />
          </div>
        ) : null}
        <div className="dialog-buttons">
          <button type="button" className="btn primary tp-go" disabled={list.picked === null} onClick={() => void controller.magic.confirmTown()}>
            {p.go}
          </button>
          <button type="button" className="btn tp-cancel" onClick={() => controller.magic.cancel()}>
            {p.cancel}
          </button>
        </div>
      </section>
    </div>
  );
}

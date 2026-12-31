// The blacksmith: one card per machine the faction sells, bought for the
// town's visiting hero (or its garrison hero when none visits).
import { controller } from "../../app/controller";
import { warMachineCard } from "../../app/describe";
import { FACTIONS, WAR_MACHINES, garrisonHero, visitingHero, type GameState, type TownObject, type WarMachineId } from "../../game";
import { t } from "../../i18n";
import { Picture } from "../PaintedImage";
import { machinePic } from "../pictures";
import { useLongPress } from "../hero/useLongPress";
import { TownModal } from "./shared";

function MachineCard({ game, town, machine }: { game: GameState; town: TownObject; machine: WarMachineId }) {
  const s = t.town.smith;
  const hero = visitingHero(game, town) ?? garrisonHero(game, town);
  const price = WAR_MACHINES[machine].price;
  const text = t.warMachines[machine];
  const card = warMachineCard(machine);
  const press = useLongPress(() => controller.town.openCard(card), () => controller.town.openCard(card));
  let reason: string | null = null;
  if (!hero) reason = s.noHero;
  else if (hero.artifacts.equipped[machine] !== undefined) reason = s.has;
  else if (game.players[town.owner ?? 0].resources.gold < price) reason = s.gold;
  return (
    <div className="ts-machine" data-machine={machine}>
      <button type="button" className="slot ts-machine-card" aria-label={text.name} {...press}>
        <Picture image={machinePic(machine)} kind="icon" />
        <span className="ts-hero-text">
          <b>{text.name}</b>
          <span className="muted">{text.description}</span>
          <span>{s.price(price)}</span>
        </span>
      </button>
      <button type="button" className="btn primary ts-buy" disabled={reason !== null || !hero} onClick={() => hero && void controller.town.buyWarMachine(hero.id, machine)}>
        {s.buy}
      </button>
      {reason ? <span className="ts-reason" data-reason>{reason}</span> : null}
    </div>
  );
}

export function BlacksmithDialog({ game, town }: { game: GameState; town: TownObject }) {
  const s = t.town.smith;
  const machines = FACTIONS[town.faction]?.blacksmithMachines ?? [];
  const hero = visitingHero(game, town) ?? garrisonHero(game, town);
  return (
    <TownModal
      title={s.title}
      className="ts-smith-dialog"
      onClose={() => controller.town.closeDialog()}
    >
      {hero ? <p className="muted ts-line">{s.forHero(hero.name)}</p> : null}
      {machines.length === 0 ? <p className="muted">{s.none}</p> : null}
      <div className="ts-machines">
        {machines.map((m) => (
          <MachineCard key={m} game={game} town={town} machine={m} />
        ))}
      </div>
    </TownModal>
  );
}

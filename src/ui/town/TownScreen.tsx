// The town screen: a full-screen overlay over the map with the panorama, the
// town's header and income, the garrison rows and the quick buttons; the
// building screen and the service dialogs open over it. It reads the town
// from the game state on every render, so a build, a hire or a move shows at
// once; every action is a command through controller.town.
import { useEffect, useRef, useState } from "react";
import { controller } from "../../app/controller";
import { shownTownIncome } from "../../app/lands/shell";
import { useTown } from "../../app/town/townController";
import { useUI } from "../../app/store";
import { TownScene } from "../../render/TownScene";
import { TOWN_BUILDINGS, activeBuildings, shownBuildings, RESOURCE_IDS, type GameState, type TownObject } from "../../game";
import { buildingInline, t } from "../../i18n";
import { InfoCard } from "../hero/InfoCard";
import { BlacksmithDialog } from "./BlacksmithDialog";
import { BuildScreen } from "./BuildScreen";
import { BuildingCard } from "./BuildingCard";
import { GarrisonRows } from "./GarrisonRows";
import { MageGuildDialog } from "./MageGuildDialog";
import { MarketDialog } from "./MarketDialog";
import { RecruitDialog } from "./RecruitDialog";
import { StackUpgradeCard } from "./StackUpgradeCard";
import { TavernDialog } from "./TavernDialog";
import { TownModal } from "./shared";
import { More } from "../More";

/** The function a tap on a building opens, by its kind (never by its id). */
function openBuilding(building: string): void {
  const { state } = controller;
  const townId = useTown.getState().townId;
  const town = state.objects.find((o) => o.id === townId);
  if (town?.kind !== "town") return;
  const def = TOWN_BUILDINGS[town.faction]?.[building];
  if (!def) return;
  const town_ = controller.town;
  switch (def.kind) {
    case "hall":
      town_.openDialog("grid");
      break;
    case "dwelling":
      town_.openDialog("recruit", { tier: def.tier });
      break;
    case "marketplace":
      town_.openDialog("market");
      break;
    case "tavern":
      town_.openDialog("tavern");
      break;
    case "mageGuild":
      town_.openDialog("guild");
      break;
    case "blacksmith":
      town_.openDialog("blacksmith");
      break;
    case "fort":
    case "silo":
    case "growth":
    case "special":
      town_.openDialog("building", { building });
      break;
  }
}

/** The kinds of the town's active buildings. */
function activeKinds(game: GameState, town: TownObject): Set<string> {
  return new Set(activeBuildings(game, town.id).map((id) => TOWN_BUILDINGS[town.faction]?.[id]?.kind ?? ""));
}

function QuickButtons({ kinds }: { kinds: Set<string> }) {
  const s = t.town.screen;
  const items: { key: string; label: string; need: string | null; run: () => void }[] = [
    { key: "grid", label: s.grid, need: null, run: () => controller.town.openDialog("grid") },
    { key: "recruit", label: s.recruit, need: "dwelling", run: () => controller.town.openDialog("recruit") },
    { key: "market", label: s.market, need: "marketplace", run: () => controller.town.openDialog("market") },
    { key: "tavern", label: s.tavern, need: "tavern", run: () => controller.town.openDialog("tavern") },
    { key: "guild", label: s.guild, need: "mageGuild", run: () => controller.town.openDialog("guild") },
    { key: "blacksmith", label: s.blacksmith, need: "blacksmith", run: () => controller.town.openDialog("blacksmith") },
  ];
  return (
    <>
      {items.map((it) => {
        const off = it.need !== null && !kinds.has(it.need);
        return (
          <button key={it.key} type="button" className="btn ts-quick" data-quick={it.key} disabled={off} onClick={it.run}>
            <span>{it.label}</span>
            {off ? <small className="ts-quick-reason">{s.notBuilt}</small> : null}
          </button>
        );
      })}
      <button type="button" className="btn ts-quick ts-army-btn" data-quick="army" onClick={() => controller.town.openDialog("army")}>
        <span>{s.army}</span>
      </button>
    </>
  );
}

function TownScreenBody({ game, town }: { game: GameState; town: TownObject }) {
  const s = t.town.screen;
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<TownScene | null>(null);
  const seenBuilt = useRef(useTown.getState().justBuilt?.seq ?? 0);
  const dialog = useTown((st) => st.dialog);
  const arg = useTown((st) => st.arg);
  const card = useTown((st) => st.card);
  const rev = useTown((st) => st.rev);
  const justBuilt = useTown((st) => st.justBuilt);
  const [hovered, setHovered] = useState<string | null>(null);

  const shown = shownBuildings(game, town.id);
  const kinds = activeKinds(game, town);
  const income = shownTownIncome(game, town);
  // A region's town says its income in the words of the region's card.
  const line = game.lands ? t.lands.income : s.incomeLine;
  const incomeParts = RESOURCE_IDS.filter((r) => income[r] > 0).map((r) => (game.lands ? t.events.incomePart(income[r], r) : s.incomePart(income[r], t.resources[r])));

  useEffect(() => {
    const scene = new TownScene();
    sceneRef.current = scene;
    void scene.init(hostRef.current!, {
      onBuilding: openBuilding,
      onInfo: (building) => controller.town.openDialog("building", { building }),
      onHover: setHovered,
    });
    return () => {
      sceneRef.current = null;
      scene.destroy();
    };
  }, []);

  const shownKey = shown.join(",");
  useEffect(() => {
    let appeared: string | null = null;
    if (justBuilt && justBuilt.seq !== seenBuilt.current && justBuilt.townId === town.id) appeared = justBuilt.building;
    seenBuilt.current = justBuilt?.seq ?? seenBuilt.current;
    sceneRef.current?.setTown({ faction: town.faction, buildings: shown, appeared });
    // shown is derived from shownKey; rev bumps on every town event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [town.id, town.faction, shownKey, rev, justBuilt]);

  return (
    <div className="town-screen" role="dialog" aria-label={s.label(town.name)} data-town={town.id}>
      <header className="ts-head">
        <div className="ts-title">
          <h1 className="ts-name" data-town-name>
            {town.name}
          </h1>
          {game.lands?.phase === "campaign" ? <span className="ts-over">{t.lands.gatheringOver}</span> : null}
          <span className="muted ts-faction">{s.faction(t.factions[town.faction] ?? town.faction)}</span>
          <span className="ts-income" data-income>
            {incomeParts.length > 0 ? line(incomeParts.join(", ")) : game.lands ? t.lands.noIncome : s.noIncome}
          </span>
        </div>
        <button type="button" className="btn ts-exit" onClick={() => controller.town.close()}>
          {s.exit}
        </button>
      </header>
      <div className="ts-pano" ref={hostRef} role="img" aria-label={`${s.panorama}. ${s.panoramaHint}`} />
      <div className="ts-army">
        <GarrisonRows game={game} town={town} hint={hovered ? buildingInline(town.faction, hovered) : null} />
      </div>
      <nav className="ts-side" aria-label={s.label(town.name)}>
        <QuickButtons kinds={kinds} />
        <More />
      </nav>
      <More />
      {dialog === "grid" || (dialog === "building" && arg?.fromGrid) ? <BuildScreen game={game} town={town} covered={dialog === "building"} /> : null}
      {dialog === "building" && arg?.building ? <BuildingCard game={game} town={town} building={arg.building} /> : null}
      {dialog === "recruit" ? <RecruitDialog game={game} town={town} tier={arg?.tier} /> : null}
      {dialog === "market" ? <MarketDialog game={game} town={town} /> : null}
      {dialog === "tavern" ? <TavernDialog game={game} town={town} /> : null}
      {dialog === "guild" ? <MageGuildDialog town={town} /> : null}
      {dialog === "blacksmith" ? <BlacksmithDialog game={game} town={town} /> : null}
      {dialog === "stack" && arg?.ref && arg.slot !== undefined ? (
        <StackUpgradeCard game={game} armyRef={arg.ref} slot={arg.slot} onClose={() => controller.town.closeDialog()} withSplit />
      ) : null}
      {dialog === "army" ? (
        <TownModal title={s.army} className="ts-army-dialog" onClose={() => controller.town.closeDialog()} closeLabel={s.back}>
          <GarrisonRows game={game} town={town} />
        </TownModal>
      ) : null}
      {card ? <InfoCard card={card} onClose={() => controller.town.closeCard()} /> : null}
    </div>
  );
}

/** Mounted once; renders nothing while no town screen is open. */
export function TownScreen() {
  const townId = useTown((st) => st.townId);
  useUI((st) => st.version);
  const game = useUI((st) => st.game);
  const town = townId === null ? undefined : game?.objects.find((o) => o.id === townId);
  if (!game || town?.kind !== "town") return null;
  return <TownScreenBody key={town.id} game={game} town={town} />;
}

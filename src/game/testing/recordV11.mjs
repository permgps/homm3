#!/usr/bin/env node
// The samples of version 11 (saves/v11-*.json) as they were recorded: whole games of the state of 2026-12-27 played
// through `dispatch` and stopped at a moment worth keeping. The script is kept to show where the samples come from: it
// belongs to that state of the game, and the samples are never recorded again (an existing file is never overwritten).
// Its samples `lands` and `lands-battle` are games of the regions mode, which is gone: they show that such a save is refused.
//
//   node src/game/testing/recordV11.mjs            records the samples that are missing
//
// Both seats are led by the computer player, seat 0 as the human's; the day's gold and wood come from the debug command
// cheatGrantResources. Two things cannot come from play and are set by hand, each where it says so: a captive has no
// army under the rules of version 11, and the line about new stars is shown at once and never waits in a slot.
import { existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..", "..");
const fileOf = (name) => join(HERE, "saves", `v11-${name}.json`);

const server = await createServer({
  root: ROOT,
  configFile: false,
  appType: "custom",
  logLevel: "error",
  server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
});
const load = (path) => server.ssrLoadModule(path);
const game = await load("/src/game/index.ts");
const { CREATURES, SAVE_VERSION, chooseAction, createWorld, deserializeGame, dispatch, newGame, newLandsGame, nextAiCommand, pendingRank, serializeGame } = game;


const MONEY = { gold: 12_000, wood: 20, ore: 20, crystal: 10, gems: 10, sulfur: 10, mercury: 10 };
const isUpgraded = (s) => !!CREATURES[s.creature]?.upgraded;
const veteran = (s) => (s.exp ?? 0) >= 30;

function run(world, command) {
  const result = dispatch(world, command);
  if (!result.ok) throw new Error(`${JSON.stringify(command)} refused (${result.reason})`);
  return result.events;
}

/** Makes the waiting choices of seat 0's heroes: the first offer each time. */
function settle(world) {
  for (const hero of world.state.heroes) {
    if (!world.state.players[hero.owner].isHuman) continue;
    for (let rank = pendingRank(hero); rank || hero.levelUps.length > 0; rank = pendingRank(hero)) {
      if (rank) run(world, { type: "chooseRank", heroId: hero.id, rank: rank.titles[0] });
      else run(world, { type: "chooseLevelUpSkill", heroId: hero.id, choice: hero.levelUps[0].skills.length > 0 ? 0 : null });
    }
  }
}

/**
 * Plays a game up to `days`, asking `wanted(state, moment)` after every command ("map"), and after every action of a
 * battle that a side of seat 0 fights ("battle"); returns the text of the first state wanted, or null.
 */
function play(state, days, wanted, watch = {}) {
  const world = createWorld(state);
  let paid = -1;
  while (state.session.phase === "playing" && state.day < days) {
    const id = state.currentPlayer;
    if (paid !== state.day * 2 + id && !watch.unpaid) {
      paid = state.day * 2 + id;
      run(world, { type: "cheatGrantResources", resources: MONEY });
    }
    const wishes = state.players[id].isHuman ? (watch.wishes?.(state) ?? []) : [];
    if (wishes.some((wish) => dispatch(world, wish).ok)) {
      if (wanted(state, "map")) return serializeGame(state);
      continue;
    }
    let command = nextAiCommand(world, id) ?? { type: "endTurn" };
    if (state.players[id].isHuman && watch.openBattles) {
      if (command.type === "quickBattle") command = { ...command, type: "startBattle" };
      if (command.type === "attackRegion") command = { ...command, quick: false };
    }
    watch.before?.(state, command);
    const events = run(world, command);
    watch.after?.(state, events, command);
    while (state.battle) {
      if (wanted(state, "battle")) return serializeGame(state);
      const own = watch.action?.(state);
      run(world, { type: "battleAction", action: own ?? chooseAction(state, state.battle) });
    }
    if (state.session.phase !== "playing") return null;
    settle(world);
    if (wanted(state, "map")) return serializeGame(state);
  }
  return null;
}

const setup = (seed, faction = "order", size = "S") => ({
  size,
  players: [
    { color: "blue", faction, isHuman: true },
    { color: "red", faction: faction === "order" ? "forest" : "order", isHuman: false },
  ],
  difficulty: 1,
  seed,
  cheats: true,
});

const lands = (seed) => ({
  players: [
    { color: "blue", faction: "order", isHuman: true },
    { color: "red", faction: "forest", isHuman: false },
  ],
  difficulty: 1,
  goal: "lastRuler",
  seed,
  cheats: true,
});

function search(name, attempt, first = 1, seeds = 80) {
  for (let seed = first; seed <= seeds; seed++) {
    const text = attempt(seed);
    if (text) return { text, seed };
  }
  throw new Error(`no seed up to ${seeds} gives ${name}`);
}

const towns = (state) => state.objects.filter((o) => o.kind === "town");
const fighters = (state) => state.battle.units.filter((u) => u.count > 0 && u.machine === null);

/** What the upgraded dwelling of the seventh tier needs, itself included, the cheapest needs first. */
const TOWARD_SERPENTS = (() => {
  const tree = game.TOWN_BUILDINGS.forest;
  const out = [];
  const visit = (id) => {
    for (const need of tree[id].requires) if (!out.includes(need)) visit(need);
    out.push(id);
  };
  visit("upgradedDwelling7");
  return out;
})();

const RECORDS = {
  "new-game": () => ({ seed: 1, text: serializeGame(newGame({ ...setup(1), cheats: false })) }),

  // Without the daily gold: stacks of a rich player are thinned out by recruits before they have eighty points. Such a
  // stack is rare; the search begins at the seed that was found to have one.
  "late-game": () =>
    search(
      "late-game",
      (seed) =>
        play(
          newGame(setup(seed)),
          112,
          (state, moment) => {
            if (moment !== "map") return false;
            const upgraded = state.heroes.flatMap((h) => h.army).filter(isUpgraded);
            return (
              upgraded.some((s) => s.exp > 0 && s.exp < 30) &&
              upgraded.some((s) => s.exp > 80) &&
              towns(state).some((o) => o.built.filter((b) => b.startsWith("upgradedDwelling")).length >= 3) &&
              towns(state).some((o) => o.owner !== null && o.garrison.length > 0)
            );
          },
          { unpaid: true },
        ),
      65,
    ),

  "heroes-away": () => {
    const found = search("heroes-away", (seed) =>
      play(
        newGame(setup(seed)),
        112,
        (state, moment) =>
          moment === "map" &&
          state.captives.length > 0 &&
          state.absences.some((a) => a.hero.army.some(isUpgraded)) &&
          state.heroPool.some((e) => e.saved?.army.some(isUpgraded)),
        {
          openBattles: true,
          // Seat 0 sends a hero with upgraded stacks on an errand when it holds a captive.
          wishes: (state) => {
            if (state.absences.some((a) => a.owner === 0)) return [];
            const slot = state.players[0].errands.findIndex((e) => e !== null);
            const town = towns(state).find((o) => o.owner === 0 && state.heroes.some((h) => h.id === o.visitingHeroId && h.army.some(isUpgraded)));
            return slot >= 0 && town && state.captives.length > 0 ? [{ type: "sendOnErrand", heroId: town.visitingHeroId, townId: town.id, slot }] : [];
          },
          // It buys its way out of a battle of heroes when it may: its hero is then saved in the pool with its army.
          action: (state) => {
            const b = state.battle;
            const surrender = { type: "surrender" };
            return b.phase === "fight" && b.sides[0].heroId !== null && b.sides[1].heroId !== null && b.round >= 2 && game.isLegal(state, b, surrender) ? surrender : null;
          },
        },
      ),
    );
    // By hand: the rules of version 11 take a captive's army away, yet a save may hold one, and the migration must see it.
    const state = deserializeGame(found.text);
    const [captive] = state.captives;
    captive.hero.army = [
      { creature: "ironclad", count: 7, exp: 90 },
      { creature: "siegeCrossbowman", count: 3 },
    ];
    return { ...found, text: serializeGame(state) };
  },

  "unread-news": async () => {
    const captivity = await load("/src/app/captivity/news.ts");
    const returns = await load("/src/app/errands/news.ts");
    const bonds = await load("/src/app/bonds/news.ts");
    const unread = await load("/src/app/unread.ts");
    const { creatureName, t } = await load("/src/i18n/index.ts");
    let snapshot = null;
    const found = search("unread-news", (seed) => {
      unread.forgetUnread();
      let before = null;
      return play(
        newGame(setup(seed)),
        112,
        (state, moment) => {
          if (moment !== "map" || state.currentPlayer !== 0) return false;
          const full = captivity.useCaptivityNews.getState().lines.length > 0;
          // The human reads what waits at the start of its turn, unless this is the moment to keep.
          if (!full || !state.heroes.some((h) => h.owner === 0 && h.army.some(isUpgraded))) {
            unread.forgetUnread();
            return false;
          }
          const { lines, open } = captivity.useCaptivityNews.getState();
          // By hand: version 11 tells new stars in the result window only, so the line is put beside the others here.
          captivity.useCaptivityNews.setState({ lines: [...lines, t.veterans.ranked(`${creatureName("ironclad")} ★★`)], open });
          unread.revealUnread();
          snapshot = JSON.parse(JSON.stringify(unread.takeUnread(state)));
          return true;
        },
        {
          before: (state, command) => (before = captivity.beforeCommand(state, 0, command, state.currentPlayer !== 0)),
          after: (state, events, command) => {
            captivity.collectNews(state, events, before);
            returns.collectReturns(state, events, 0);
            bonds.collectBonds(state, events, command, 0);
          },
        },
      );
    });
    const state = deserializeGame(found.text);
    // The record of a slot as src/app/saves.ts writes it; the clock is a fixed moment.
    const meta = { version: SAVE_VERSION, day: state.day, size: state.session.size, faction: "order", savedAt: Date.UTC(2026, 11, 27) };
    return { ...found, text: JSON.stringify({ text: found.text, meta, unread: snapshot }) };
  },

  // Seat 0 is rich enough to build toward the upgraded dwelling of the seventh tier first and to hire there.
  "field-battle": () =>
    search("field-battle", (seed) =>
      play(
        newGame(setup(seed, "forest")),
        112,
        (state, moment) => {
          if (moment !== "battle" || state.battle.siege || state.battle.phase !== "fight" || state.battle.round < 2) return false;
          const units = fighters(state);
          return units.some((u) => u.creature === "ancientSerpent") && units.some(veteran) && new Set(units.map((u) => u.side)).size === 2 && units.length >= 6;
        },
        {
          openBattles: true,
          wishes: (state) =>
            towns(state)
              .filter((o) => o.owner === 0 && o.faction === "forest")
              .flatMap((o) => [
                ...["upgradedDwelling7", "dwelling7", ...TOWARD_SERPENTS].filter((id) => !o.built.includes(id)).map((building) => ({ type: "build", townId: o.id, building })),
                ...(o.visitingHeroId === null ? [] : [{ type: "recruit", townId: o.id, creature: "ancientSerpent", count: 1, to: "visiting" }]),
              ]),
        },
      ),
    ),

  siege: () =>
    search("siege", (seed) =>
      play(
        newGame(setup(seed)),
        112,
        (state, moment) => moment === "battle" && !!state.battle.siege && state.battle.phase === "fight" && state.battle.round >= 2 && fighters(state).some(isUpgraded) && fighters(state).length >= 6,
        { openBattles: true },
      ),
    ),

  lands: () =>
    search("lands", (seed) =>
      play(
        newLandsGame(lands(seed)),
        250,
        (state, moment) => moment === "map" && state.currentPlayer === 0 && state.lands.turn >= 5 && state.heroes.some((h) => h.army.some((s) => isUpgraded(s) && s.exp)),
      ),
    ),

  "lands-battle": () =>
    search("lands-battle", (seed) =>
      play(
        newLandsGame(lands(seed)),
        250,
        (state, moment) => moment === "battle" && state.battle.phase === "fight" && state.battle.round >= 2 && fighters(state).some((u) => isUpgraded(u) && u.exp) && fighters(state).length >= 5,
        { openBattles: true },
      ),
    ),
};

const only = process.argv.slice(2);
for (const [name, record] of Object.entries(RECORDS)) {
  if (existsSync(fileOf(name)) || (only.length > 0 && !only.includes(name))) continue;
  const { text, seed } = await record();
  writeFileSync(fileOf(name), text);
  console.log(`${name}: seed ${seed}, ${Math.round(text.length / 1024)} KB`);
}
await server.close();

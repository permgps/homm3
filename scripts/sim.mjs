#!/usr/bin/env node
// The balance bench (`npm run sim`): the computer player against itself, outside `npm test`.
//
//   npm run sim -- battles [--n 1200] [--seed 1] [--levels] [--heroes might]  battles without graphics, half in the field, half sieges
//   npm run sim -- armies  [--n 200]  [--seed 1]                             equal armies of one faction: melee stacks only against half shooters
//   npm run sim -- duels --a <creature>[:<path>] --b <…> [--n 200] [--seed 1] [--stacks 3]
//                                                                            stacks of equal value on an empty field; the path: ids by commas
//   npm run sim -- tactics [--n 700]  [--seed 1]                             the tactics of auto-battle on the same battles, each against the computer player
//   npm run sim -- games   [--n 160]  [--seed 1] [--days 112]                whole games of two computer players on size S
//   npm run sim -- lands   [--n 50]   [--seed 1]                             whole games of the regions mode, up to turn 40
//
//   --levels       both heroes at level 10 with the two titles the computer player picks, the stacks at
//                  the levels of their stage in turn (a base one 1, 5 and 10), the same on both sides (battles only)
//   --heroes might a marshal and a hunter lead the armies instead of the usual pair; compared with no baseline (battles only)
//   --stage <s>    armies of creatures of the stage 0 to 3, every way through the lines in turn; compared with no baseline (battles only)
//   --direction onslaught|fortitude  with --stage: armies of one faction, this direction against the other (battles only)
//   --stacks 3     three stacks a side, side by side, instead of one (duels only)
//   --jobs <k>     parallel processes (default: one per core); the report does not depend on it
//   --baseline     the figures of scripts/sim/baseline.json and the differences beside every figure (it has none of armies, duels, tactics and lands)
//   --json <file>  also writes the report as JSON
//
// Prints the report on stdout and the time it took (for lands also per game) on stderr, so one seed prints one stdout. The core
// (src/game/sim.ts) is loaded through Vite's ssrLoadModule; nothing is built and no port is opened.
import { fork } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const SELF = fileURLToPath(import.meta.url);
const ROOT = join(dirname(SELF), "..");
const BASELINE = join(ROOT, "scripts", "sim", "baseline.json");
const USAGE = "usage: npm run sim -- battles|armies|duels|tactics|games|lands [--n N] [--seed S] [--levels] [--heroes might] [--stage 0…3 [--direction onslaught|fortitude]] [--a A --b B [--stacks 3]] [--days D] [--jobs K] [--baseline] [--json FILE]";

/** The defaults of each mode, and how many battles or games one process takes at a time. */
const MODES = {
  battles: { n: 1200, chunk: 20 },
  armies: { n: 200, chunk: 10 },
  duels: { n: 200, chunk: 25 },
  tactics: { n: 700, chunk: 7 },
  games: { n: 160, chunk: 1 },
  lands: { n: 50, chunk: 1 },
};
/** The pairs of heroes `--heroes` can put at the head of the armies (BenchHeroes in src/game/sim.ts). */
const HEROES = ["might"];
/** The directions `--direction` can name (DIRECTIONS in src/game/content/stages.ts) and the last stage of `--stage`. */
const DIRECTIONS = ["onslaught", "fortitude"];
const LAST_STAGE = 3;
const DEFAULT_SEED = 1;
const DEFAULT_DAYS = 112;

function fail(message) {
  console.error(message);
  process.exit(1);
}

function parseArgs(argv) {
  const [mode, ...rest] = argv;
  if (!Object.hasOwn(MODES, mode ?? "")) fail(USAGE);
  const opts = { mode, n: MODES[mode].n, seed: DEFAULT_SEED, levels: false, heroes: undefined, stage: undefined, direction: undefined, a: undefined, b: undefined, stacks: 1, days: DEFAULT_DAYS, jobs: availableParallelism(), baseline: false, json: null };
  for (let i = 0; i < rest.length; i++) {
    const [name, inline] = rest[i].split(/=(.*)/s);
    const value = () => inline ?? rest[++i] ?? fail(`${name} needs a value\n${USAGE}`);
    const whole = (min) => {
      const text = value();
      if (!/^\d+$/.test(text) || Number(text) < min) fail(`${name} must be a whole number from ${min} on, not ${text}`);
      return Number(text);
    };
    if (name === "--n") opts.n = whole(1);
    else if (name === "--seed") opts.seed = whole(0);
    else if (name === "--jobs") opts.jobs = whole(1);
    else if (name === "--days" && mode === "games") opts.days = whole(1);
    else if (name === "--levels" && mode === "battles") opts.levels = true;
    else if (name === "--heroes" && mode === "battles") {
      const pair = value();
      if (!HEROES.includes(pair)) fail(`--heroes must be ${HEROES.join(" or ")}, not ${pair}\n${USAGE}`);
      opts.heroes = pair;
    } else if (name === "--stage" && mode === "battles") {
      opts.stage = whole(0);
      if (opts.stage > LAST_STAGE) fail(`--stage must be at most ${LAST_STAGE}, not ${opts.stage}\n${USAGE}`);
    } else if (name === "--direction" && mode === "battles") {
      opts.direction = value();
      if (!DIRECTIONS.includes(opts.direction)) fail(`--direction must be ${DIRECTIONS.join(" or ")}, not ${opts.direction}\n${USAGE}`);
    } else if ((name === "--a" || name === "--b") && mode === "duels") opts[name.slice(2)] = value();
    else if (name === "--stacks" && mode === "duels") {
      opts.stacks = whole(1);
      if (opts.stacks !== 1 && opts.stacks !== 3) fail(`--stacks must be 1 or 3, not ${opts.stacks}\n${USAGE}`);
    } else if (name === "--baseline" && (mode === "battles" || mode === "games")) opts.baseline = true;
    else if (name === "--json") opts.json = value();
    else fail(`unknown option for ${mode}: ${rest[i]}\n${USAGE}`);
  }
  if (mode === "duels" && (!opts.a || !opts.b)) fail(`duels needs --a and --b\n${USAGE}`);
  if (opts.direction && !opts.stage) fail(`--direction needs --stage from 1 on\n${USAGE}`);
  return opts;
}

/** The bench core, loaded from its TypeScript source by a Vite server that neither listens nor watches. */
async function loadCore() {
  const server = await createServer({
    root: ROOT,
    configFile: false,
    appType: "custom",
    logLevel: "error",
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  return { core: await server.ssrLoadModule("/src/game/sim.ts"), close: () => server.close() };
}

/** The report of the battles or games `from`…`to` − 1 of the run. */
function runPart(core, { mode, n, seed, levels, heroes, stage, direction, a, b, stacks, days }, from, to) {
  if (mode === "lands") return core.simLands({ n, seed, from, to });
  if (mode === "armies") return core.simArmies({ n, seed, from, to });
  if (mode === "tactics") return core.simTactics({ n, seed, from, to });
  if (mode === "duels") return core.simDuels({ n, seed, a, b, stacks, from, to });
  return mode === "battles" ? core.simBattles({ n, seed, levels, heroes, stage, direction, from, to }) : core.simGames({ n, seed, days, from, to });
}

/** A worker process: takes parts from its parent until the parent lets it go. */
async function work() {
  const { core } = await loadCore();
  process.on("disconnect", () => process.exit(0));
  process.on("message", ({ opts, from, to }) => process.send({ report: runPart(core, opts, from, to) }));
  process.send({ ready: true });
}

/** Splits the run into parts and hands them to `jobs` processes, the next part to whoever is free; the parts' reports. */
function runParallel(opts) {
  const { chunk } = MODES[opts.mode];
  const parts = [];
  for (let from = 0; from < opts.n; from += chunk) parts.push({ from, to: Math.min(opts.n, from + chunk) });
  return new Promise((done, failed) => {
    const reports = [];
    const workers = [];
    let next = 0;
    const stop = (error) => {
      for (const w of workers) w.kill();
      failed(error);
    };
    for (let k = 0; k < Math.min(opts.jobs, parts.length); k++) {
      const worker = fork(SELF, ["--worker"], { cwd: ROOT });
      workers.push(worker);
      worker.on("message", (message) => {
        if (message.report) reports.push(message.report);
        if (reports.length === parts.length) {
          for (const w of workers) if (w.connected) w.disconnect();
          done(reports);
        } else if (next < parts.length) worker.send({ opts, ...parts[next++] });
      });
      worker.on("error", stop);
      worker.on("exit", (code) => {
        if (reports.length < parts.length) stop(new Error(`a bench process ended with code ${code}`));
      });
    }
  });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const started = process.hrtime.bigint();
  const { core, close } = await loadCore();
  const reports = opts.jobs === 1 ? [runPart(core, opts, 0, opts.n)] : await runParallel(opts);
  const report = core.mergeReports(reports);
  const baseline = opts.baseline ? JSON.parse(readFileSync(BASELINE, "utf8"))[opts.mode].report : undefined;
  console.log(core.formatReport(report, baseline));
  // npm runs the script in the project folder and keeps the folder it was called from in INIT_CWD.
  if (opts.json !== null) writeFileSync(resolve(process.env.INIT_CWD ?? process.cwd(), opts.json), `${JSON.stringify(report, null, 2)}\n`);
  const seconds = Number(process.hrtime.bigint() - started) / 1e9;
  console.error(`time: ${seconds.toFixed(1)} s, processes: ${opts.jobs}`);
  // The wall time of the run over its games: with several processes a single game takes longer than that.
  if (opts.mode === "lands") console.error(`time per game: ${(seconds / opts.n).toFixed(2)} s`);
  await close();
}

if (process.argv[2] === "--worker") await work();
else await main().catch((error) => fail(error.stack ?? String(error)));

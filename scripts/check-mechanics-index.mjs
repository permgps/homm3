#!/usr/bin/env node
// Checks the mechanic brief index docs/mechanics/README.md against the list of
// T-items and checks the briefs of every row that is no longer `planned`.
//
//   node scripts/check-mechanics-index.mjs                 all rows
//   node scripts/check-mechanics-index.mjs --rows T-00,T-02 only the rows named
//   node scripts/check-mechanics-index.mjs --final         also fail rows still `planned`
//
// Exits 1 printing one line per problem, else 0 with the number of rows per state.
// Plain Node ESM, no dependencies.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DIR = join(ROOT, "docs", "mechanics");
const INDEX = join(DIR, "README.md");

/** Every T-item, in index order: stages 0–9, then the layer of heroes, veterans, battlefield and regions (T-110 on), then battle and growth (T-160 on; there is no T-178, T-179 and T-198). */
const T_IDS = [
  "T-00", "T-01", "T-02",
  "T-10", "T-11", "T-12", "T-13", "T-14", "T-15", "T-16",
  "T-20", "T-21", "T-22", "T-23", "T-24",
  "T-30", "T-31", "T-32", "T-33", "T-34", "T-35", "T-36", "T-37", "T-38",
  "T-40", "T-41", "T-42", "T-43",
  "T-50", "T-51", "T-52", "T-53", "T-54", "T-55",
  "T-60", "T-61", "T-62", "T-63", "T-64",
  "T-70", "T-71", "T-72", "T-73", "T-74",
  "T-80", "T-81", "T-82", "T-83", "T-84", "T-85",
  "T-90", "T-91", "T-92", "T-93", "T-94", "T-95", "T-96",
  "T-110", "T-111", "T-112", "T-113", "T-114", "T-115", "T-116", "T-117", "T-118",
  "T-120", "T-121", "T-122", "T-123", "T-124", "T-125", "T-126",
  "T-130", "T-131", "T-132", "T-133", "T-134", "T-135",
  "T-140", "T-141", "T-142", "T-143", "T-144", "T-145",
  "T-160", "T-161", "T-162", "T-163", "T-164",
  "T-165", "T-166", "T-167", "T-168", "T-169",
  "T-170", "T-171", "T-172", "T-173", "T-174",
  "T-175", "T-176", "T-177",
  "T-180", "T-181", "T-182", "T-183", "T-184", "T-185", "T-186", "T-187",
  "T-188", "T-189", "T-190",
  "T-191", "T-192", "T-193", "T-194", "T-195", "T-196", "T-197",
  "T-199",
];

const STATES = ["planned", "researched", "implemented", "not needed"];

/** The ten headings of a mechanic brief, in order. */
const BRIEF_HEADINGS = [
  "How the reference game does it",
  "Edge cases",
  "Reference edition vs later edition",
  "What we adopt",
  "What we change and why",
  "Formula",
  "config.ts keys",
  "Content tables",
  "Tests",
  "Sources",
];

/** The two headings of a layout study. */
const LAYOUT_HEADINGS = ["Reference layout (by function)", "Our design"];

/** Files that hold only a layout study (no mechanic headings). */
const LAYOUT_ONLY = ["hero-screen.md", "town-screen.md", "battle-interface.md", "session-screens.md", "kingdom-overview.md", "visual-study.md"];

const WIKI_LINK = "https://heroes.thelazy.net/";

function parseArgs(argv) {
  const opts = { rows: null, final: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--final") opts.final = true;
    else if (a === "--rows") opts.rows = (argv[++i] ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    else if (a.startsWith("--rows=")) opts.rows = a.slice("--rows=".length).split(",").map((s) => s.trim()).filter(Boolean);
    else {
      console.log(`unknown option: ${a}`);
      process.exit(1);
    }
  }
  return opts;
}

/** Table rows of the index whose first cell is a T-id. */
function readRows(text) {
  const rows = [];
  for (const line of text.split("\n")) {
    const m = /^\|\s*(T-\d{2,3})\s*\|/.exec(line);
    if (!m) continue;
    const cells = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
    const [id, topic, brief, state, note, sources, ui] = cells;
    rows.push({ id, topic, brief, state, note: note ?? "", sources: sources ?? "", ui: ui ?? "", cells: cells.length });
  }
  return rows;
}

/** File names a Brief cell names ("—" or empty means none). */
function briefFiles(cell) {
  const clean = cell.replace(/`/g, "").trim();
  if (clean === "" || clean === "—" || clean === "-") return [];
  return clean.split(",").map((s) => s.trim()).filter(Boolean);
}

/** The `## ` heading lines of a file, trailing spaces ignored. */
function levelTwoHeadings(text) {
  return new Set(text.split("\n").filter((l) => l.startsWith("## ")).map((l) => l.slice(3).replace(/\s+$/, "")));
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const problems = [];
  if (!existsSync(INDEX)) {
    console.log(`docs/mechanics/README.md: missing`);
    process.exit(1);
  }
  const rows = readRows(readFileSync(INDEX, "utf8"));

  // Table-wide checks: every T-id once, nothing else.
  const seen = new Map();
  for (const r of rows) seen.set(r.id, (seen.get(r.id) ?? 0) + 1);
  for (const id of T_IDS) if (!seen.has(id)) problems.push(`${id}: no row in the index`);
  for (const [id, n] of seen) {
    if (!T_IDS.includes(id)) problems.push(`${id}: row is not a known T-item`);
    if (n > 1) problems.push(`${id}: appears ${n} times`);
  }
  for (const r of rows) if (r.cells !== 7) problems.push(`${r.id}: ${r.cells} columns instead of 7`);

  if (opts.rows) for (const id of opts.rows) if (!T_IDS.includes(id)) problems.push(`${id}: --rows names an unknown T-item`);
  const checked = opts.rows ? rows.filter((r) => opts.rows.includes(r.id)) : rows;

  for (const r of checked) {
    if (!STATES.includes(r.state)) {
      problems.push(`${r.id}: state "${r.state}" is not one of ${STATES.join(", ")}`);
      continue;
    }
    if (r.state === "not needed" && r.note === "") problems.push(`${r.id}: "not needed" without a note`);
    if (opts.final && r.state === "planned") problems.push(`${r.id}: still planned`);
    if (r.state === "planned") continue;

    for (const file of briefFiles(r.brief)) {
      const path = join(DIR, file);
      if (!existsSync(path)) {
        problems.push(`${r.id}: docs/mechanics/${file} does not exist`);
        continue;
      }
      const text = readFileSync(path, "utf8");
      const headings = levelTwoHeadings(text);
      if (LAYOUT_ONLY.includes(file)) {
        for (const h of LAYOUT_HEADINGS) if (!headings.has(h)) problems.push(`${r.id}: docs/mechanics/${file} lacks "## ${h}"`);
      } else {
        for (const h of BRIEF_HEADINGS) if (!headings.has(h)) problems.push(`${r.id}: docs/mechanics/${file} lacks "## ${h}"`);
        if (!text.includes(WIKI_LINK)) problems.push(`${r.id}: docs/mechanics/${file} has no ${WIKI_LINK} link`);
        if (r.ui !== "") {
          for (const h of LAYOUT_HEADINGS) if (!headings.has(h)) problems.push(`${r.id}: docs/mechanics/${file} studies a screen but lacks "## ${h}"`);
        }
      }
    }
  }

  if (problems.length > 0) {
    for (const p of problems) console.log(p);
    process.exit(1);
  }
  const counts = STATES.map((s) => `${s}: ${checked.filter((r) => r.state === s).length}`);
  console.log(`docs/mechanics/README.md: ${checked.length} of ${rows.length} rows checked — ${counts.join(", ")}`);
}

main();

#!/usr/bin/env node
/*
 * Generates the Adventure level packs for Hide & Seek → ../levels/adventure.json
 *
 *   node prototype/puzzle/tools/gen-levels.js            # default master seed
 *   node prototype/puzzle/tools/gen-levels.js 2027       # another master seed → a different set
 *
 * Every level is checked twice: the exact solver must find exactly one solution, and the logic rater must
 * solve it without guessing. The world table below is the difficulty curve from docs/HIDE_AND_SEEK_GDD.md §5.
 *
 * Smooth ramp:
 *  - each plan group [technique, count] draws POOL× as many boards as it needs, sorts them by `steps` (how many
 *    deductions the logic solver needed) and keeps evenly spaced ones, so steps rise inside the group;
 *  - groups go up one technique level at a time, so a world never drops back to an easier level;
 *  - a new world (bigger grid) opens one technique level below where the last world ended;
 *  - `easy` groups keep the smallest-step boards instead (the very first levels of the game).
 */
const fs = require("fs");
const path = require("path");
const H = require("../js/engine.js");

// plan: [technique level, count, easy?]
const WORLDS = [
  { id: 1, name: "Sunny Meadow", n: 5, skin: "pom", reward: 20, plan: [[1, 4, true], [2, 4]] },
  { id: 2, name: "Cozy Room", n: 6, skin: "cat", reward: 30, plan: [[1, 3, true], [2, 5], [3, 4]] },
  { id: 3, name: "Sandy Beach", n: 7, skin: "corgi", reward: 40, plan: [[2, 4], [3, 11]] },
  { id: 4, name: "Maple Forest", n: 8, skin: "fox", reward: 50, plan: [[2, 3], [3, 10], [4, 7]] },
  { id: 5, name: "Snowy Peak", n: 9, skin: "husky", reward: 60, plan: [[3, 5], [4, 11], [5, 4]] },
  { id: 6, name: "Neon City", n: 10, skin: "raccoon", reward: 80, plan: [[3, 4], [4, 13], [5, 8]] },
];
const POOL = 4;

const master = Number(process.argv[2] || 1606);
const seen = new Set();
const out = { version: 1, generatedWith: { masterSeed: master }, worlds: [] };
let total = 0;

for (const w of WORLDS) {
  const levels = [];
  let k = 0;
  for (const [lvl, count, easy] of w.plan) {
    const pool = [];
    for (let c = 0; pool.length < count * POOL; c++) {
      const seed = H.hashStr(`${master}:${w.id}:${lvl}:${c}`);
      const g = H.generate(w.n, { seed, minLevel: lvl, maxLevel: lvl });
      if (!g || g.level !== lvl || seen.has(g.regions)) continue;
      const sols = H.solve(w.n, H.decodeRegions(g.regions), 2);
      if (sols.length !== 1 || sols[0].join() !== g.solution.join()) throw new Error("not unique: " + g.regions);
      seen.add(g.regions);
      pool.push(g);
    }
    pool.sort((a, b) => a.steps - b.steps || (a.regions < b.regions ? -1 : 1));
    const pick = easy ? pool.slice(0, count)
      : Array.from({ length: count }, (_, j) => pool[Math.round(((j + 0.5) / count) * pool.length - 0.5)]);
    for (const g of pick) {
      k++;
      levels.push({ id: `w${w.id}-${String(k).padStart(2, "0")}`, n: w.n, regions: g.regions,
        solution: g.solution, diff: g.level, steps: g.steps, techs: g.techs });
    }
  }
  total += levels.length;
  out.worlds.push({ id: w.id, name: w.name, n: w.n, skin: w.skin, reward: w.reward, levels });
  console.log(`world ${w.id} ${w.n}×${w.n}: ${levels.length} levels  ${levels.map((l) => `L${l.diff}/${l.steps}`).join(" ")}`);
}

// one level per line: small diffs, easy to eyeball
const file = path.join(__dirname, "..", "levels", "adventure.json");
fs.mkdirSync(path.dirname(file), { recursive: true });
const worlds = out.worlds.map((w) => {
  const { levels, ...head } = w;
  return `  ${JSON.stringify(head).slice(0, -1)}, "levels": [\n${levels.map((l) => "    " + JSON.stringify(l)).join(",\n")}\n  ]}`;
});
const body = `{"version": 1, "generatedWith": ${JSON.stringify(out.generatedWith)}, "worlds": [\n${worlds.join(",\n")}\n]}`;
JSON.parse(body);
fs.writeFileSync(file, body + "\n");
console.log(`${total} levels → ${path.relative(process.cwd(), file)}`);

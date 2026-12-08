#!/usr/bin/env node
/*
 * Generates the Adventure level packs for Hide & Seek → ../levels/adventure.json
 *
 *   node prototype/puzzle/tools/gen-levels.js            # default master seed
 *   node prototype/puzzle/tools/gen-levels.js 2027       # another master seed → a different set
 *
 * Every level is checked twice: the exact solver must find exactly one solution, and the logic rater must
 * solve it without guessing. The world table below is the difficulty curve from docs/HIDE_AND_SEEK_GDD.md §5.
 */
const fs = require("fs");
const path = require("path");
const H = require("../js/engine.js");

// [min technique level, max technique level, count]
const WORLDS = [
  { id: 1, name: "Sunny Meadow", n: 5, skin: "pom", reward: 20, plan: [[1, 1, 3], [2, 2, 5]] },
  { id: 2, name: "Cozy Room", n: 6, skin: "cat", reward: 30, plan: [[1, 2, 4], [2, 2, 4], [3, 3, 4]] },
  { id: 3, name: "Sandy Beach", n: 7, skin: "corgi", reward: 40, plan: [[2, 2, 5], [3, 3, 10]] },
  { id: 4, name: "Maple Forest", n: 8, skin: "fox", reward: 50, plan: [[2, 3, 5], [3, 3, 8], [4, 4, 7]] },
  { id: 5, name: "Snowy Peak", n: 9, skin: "husky", reward: 60, plan: [[3, 3, 6], [4, 4, 10], [5, 5, 4]] },
  { id: 6, name: "Neon City", n: 10, skin: "raccoon", reward: 80, plan: [[3, 4, 8], [4, 4, 10], [5, 5, 7]] },
];

const master = Number(process.argv[2] || 1606);
const seen = new Set();
const out = { version: 1, generatedWith: { masterSeed: master }, worlds: [] };
let total = 0;

for (const w of WORLDS) {
  const levels = [];
  let k = 0;
  for (const [lo, hi, count] of w.plan) {
    for (let c = 0; c < count; c++) {
      let lv = null;
      for (let bump = 0; !lv; bump++) {
        const seed = H.hashStr(`${master}:${w.id}:${k}:${bump}`);
        const g = H.generate(w.n, { seed, minLevel: lo, maxLevel: hi });
        if (!g || g.level < lo || g.level > hi || seen.has(g.regions)) continue;
        const sols = H.solve(w.n, H.decodeRegions(g.regions), 2);
        if (sols.length !== 1 || sols[0].join() !== g.solution.join()) throw new Error("not unique: " + g.regions);
        seen.add(g.regions);
        lv = g;
      }
      k++;
      levels.push({ id: `w${w.id}-${String(k).padStart(2, "0")}`, n: w.n, regions: lv.regions,
        solution: lv.solution, diff: lv.level, steps: lv.steps, techs: lv.techs });
    }
  }
  total += levels.length;
  out.worlds.push({ id: w.id, name: w.name, n: w.n, skin: w.skin, reward: w.reward, levels });
  const hist = levels.reduce((h, l) => ((h[l.diff] = (h[l.diff] || 0) + 1), h), {});
  console.log(`world ${w.id} ${w.n}×${w.n}: ${levels.length} levels, difficulty ${JSON.stringify(hist)}`);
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

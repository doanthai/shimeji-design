#!/usr/bin/env node
/* Checks the hand-made tutorial board in js/game.js (TUT_LEVEL): one solution, logic level 1, scripted order. */
const fs = require("fs"), path = require("path");
const H = require("../js/engine.js");
const src = fs.readFileSync(path.join(__dirname, "..", "js", "game.js"), "utf8");
const lv = JSON.parse(src.match(/const TUT_LEVEL = (\{.*?\});/)[1].replace(/(\w+):/g, '"$1":'));
const reg = H.decodeRegions(lv.regions);
const sols = H.solve(lv.n, reg, 10);
if (sols.length !== 1 || sols[0].join() !== lv.solution.join()) throw new Error("tutorial board is not unique: " + JSON.stringify(sols));
const r = H.rate(lv.n, reg);
if (!r.solved || r.level !== 1) throw new Error("tutorial board needs more than L1: " + JSON.stringify(r));
console.log("tutorial board OK:", JSON.stringify(sols[0]), JSON.stringify(r));

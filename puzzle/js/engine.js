/*
 * Hide & Seek puzzle engine (Star Battle, 1 per unit).
 *
 * Board: n×n cells, n colour regions. A solution places n Shimeji so that every row, every column and
 * every region has exactly one, and no two touch (also diagonally).
 *
 * This file runs both in the browser (window.HideSeek) and in Node (require), so the offline level
 * generator (tools/gen-levels.js) and the game share the same solver, rater and hint logic.
 * It is the reference for the Kotlin port (see docs/HIDE_AND_SEEK_GDD.md §8).
 *
 * Cell states: 0 = unknown, 1 = X (marked empty), 2 = Shimeji.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HideSeek = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const EMPTY = 0, X = 1, Q = 2;

  // ---------- random ----------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function shuffle(a, rand) {
    for (let i = a.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }

  // ---------- encoding ----------
  // regions are stored row by row as letters: "AABBC..." (A = region 0). n ≤ 12 (the palette has 12 colors).
  function encodeRegions(reg) { return Array.from(reg, (g) => String.fromCharCode(65 + g)).join(""); }
  function decodeRegions(s) { return Int8Array.from(s.replace(/\s+/g, ""), (ch) => ch.charCodeAt(0) - 65); }

  // ---------- exact solver ----------
  /**
   * Up to `limit` solutions, each an array: solution[row] = column.
   * Search branches on the open unit (row, column or region) with the fewest free cells, and backs off as soon as
   * one has none. Placing a Shimeji blocks its row, column, region and 8 neighbours (counted, so undo is exact).
   * Cells of a unit are tried in ascending index, units tie-break rows → columns → regions: the Kotlin port must match.
   */
  function solve(n, reg, limit) {
    limit = limit || 2;
    const N = n * n, U = 3 * n, units = [];
    for (let u = 0; u < U; u++) units.push([]);
    for (let i = 0; i < N; i++) { units[(i / n) | 0].push(i); units[n + (i % n)].push(i); units[2 * n + reg[i]].push(i); }
    const block = [];
    for (let i = 0; i < N; i++) {
      const r = (i / n) | 0, c = i % n, list = [];
      for (let j = 0; j < N; j++) {
        if (j === i) continue;
        const rr = (j / n) | 0, cc = j % n;
        if (rr === r || cc === c || reg[j] === reg[i] || (Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1)) list.push(j);
      }
      block.push(list);
    }
    const blocked = new Int16Array(N), done = new Uint8Array(U), at = new Int16Array(n), sols = [];
    (function rec(depth) {
      if (depth === n) { const s = new Array(n); for (let r = 0; r < n; r++) s[r] = at[r] % n; sols.push(s); return; }
      let best = -1, bestCount = N + 1;
      for (let u = 0; u < U; u++) {
        if (done[u]) continue;
        let k = 0; for (const i of units[u]) if (!blocked[i]) k++;
        if (k < bestCount) { bestCount = k; best = u; if (!k) return; }
      }
      for (const i of units[best]) {
        if (blocked[i]) continue;
        const r = (i / n) | 0, cu = n + (i % n), gu = 2 * n + reg[i];
        done[r] = done[cu] = done[gu] = 1; at[r] = i;
        for (const j of block[i]) blocked[j]++;
        rec(depth + 1);
        for (const j of block[i]) blocked[j]--;
        done[r] = done[cu] = done[gu] = 0;
        if (sols.length >= limit) return;
      }
    })(0);
    return sols;
  }

  // ---------- context ----------
  function makeCtx(n, reg) {
    const N = n * n;
    const units = [];
    const rows = [], cols = [], regs = [];
    for (let i = 0; i < n; i++) { rows.push([]); cols.push([]); regs.push([]); }
    for (let i = 0; i < N; i++) { rows[(i / n) | 0].push(i); cols[i % n].push(i); regs[reg[i]].push(i); }
    rows.forEach((cells, idx) => units.push({ kind: "row", idx, cells }));
    cols.forEach((cells, idx) => units.push({ kind: "col", idx, cells }));
    regs.forEach((cells, idx) => units.push({ kind: "region", idx, cells }));
    const nb = [], attack = [];
    for (let i = 0; i < N; i++) {
      const r = (i / n) | 0, c = i % n, list = [];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && rr < n && cc >= 0 && cc < n) list.push(rr * n + cc);
      }
      nb.push(list);
      const set = new Set(list.concat(rows[r], cols[c], regs[reg[i]]));
      set.delete(i);
      attack.push(Array.from(set));
    }
    return { n, N, reg, units, rows, cols, regs, nb, attack, lineOf: {
      row: (i) => (i / n) | 0, col: (i) => i % n, region: (i) => reg[i] } };
  }

  function unitInfo(st, u) {
    let q = 0; const free = [];
    for (const i of u.cells) { if (st[i] === Q) q++; else if (st[i] === EMPTY) free.push(i); }
    return { q, free };
  }

  // ---------- human-like deductions (used for rating and hints) ----------
  // Levels: 1 basic · 2 confinement · 3 blocking · 4 pigeonhole (k units in k lines) · 5 short trial.
  const TECH = {
    attack: 1, single: 1, confine: 2, block: 3, pigeon: 4, trial: 5,
  };

  const popcount = (m) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
  const maskCache = {};
  function masksByPop(n) {
    if (!maskCache[n]) {
      const all = []; for (let m = 1; m < (1 << n); m++) all.push(m);
      all.sort((a, b) => popcount(a) - popcount(b) || a - b);
      maskCache[n] = all;
    }
    return maskCache[n];
  }

  function stepAttackAndCheck(ctx, st) {
    for (let i = 0; i < ctx.N; i++) {
      if (st[i] !== Q) continue;
      const marks = [];
      for (const j of ctx.attack[i]) {
        if (st[j] === Q) return { contradiction: true, focus: [i, j] };
        if (st[j] === EMPTY) marks.push(j);
      }
      if (marks.length) return { tech: "attack", level: 1, place: [], mark: marks, focus: [i] };
    }
    for (const u of ctx.units) {
      const { q, free } = unitInfo(st, u);
      if (q > 1 || (q === 0 && free.length === 0)) return { contradiction: true, unit: u, focus: u.cells };
    }
    return null;
  }

  function stepSingle(ctx, st) {
    for (const u of ctx.units) {
      const { q, free } = unitInfo(st, u);
      if (q === 0 && free.length === 1) return { tech: "single", level: 1, place: [free[0]], mark: [], focus: u.cells, unit: u };
    }
    return null;
  }

  function stepConfine(ctx, st) {
    const { n, reg } = ctx;
    for (const u of ctx.units) {
      const { q, free } = unitInfo(st, u);
      if (q || !free.length) continue;
      // region → one row / col ; row/col → one region
      const targets = u.kind === "region" ? ["row", "col"] : ["region"];
      for (const t of targets) {
        const line = ctx.lineOf[t](free[0]);
        if (!free.every((i) => ctx.lineOf[t](i) === line)) continue;
        const lineCells = t === "row" ? ctx.rows[line] : t === "col" ? ctx.cols[line] : ctx.regs[line];
        const inU = new Set(u.cells);
        const mark = lineCells.filter((i) => st[i] === EMPTY && !inU.has(i));
        if (mark.length) return { tech: "confine", level: 2, place: [], mark, focus: free, unit: u, line: { kind: t, idx: line } };
      }
    }
    return null;
  }

  function stepBlock(ctx, st) {
    const inAttack = new Uint8Array(ctx.N);
    const open = ctx.units.map((u) => unitInfo(st, u)).map((info, k) => ({ u: ctx.units[k], ...info })).filter((x) => !x.q);
    for (let i = 0; i < ctx.N; i++) {
      if (st[i] !== EMPTY) continue;
      inAttack.fill(0);
      for (const j of ctx.attack[i]) inAttack[j] = 1;
      for (const o of open) {
        if (o.u.cells.includes(i)) continue;
        if (o.free.length && o.free.every((j) => inAttack[j])) {
          return { tech: "block", level: 3, place: [], mark: [i], focus: o.free, unit: o.u, cell: i };
        }
      }
    }
    return null;
  }

  function stepPigeon(ctx, st) {
    const { n, N } = ctx;
    const families = [["region", "row"], ["region", "col"], ["row", "region"], ["col", "region"]];
    const unitsOf = (kind) => ctx.units.filter((u) => u.kind === kind);
    for (const [gk, lk] of families) {
      const groupOf = ctx.lineOf[gk], lineOf = ctx.lineOf[lk];
      let freeLines = 0;
      for (const u of unitsOf(lk)) if (!unitInfo(st, u).q) freeLines |= 1 << u.idx;
      const groups = [];
      for (const u of unitsOf(gk)) {
        const { q, free } = unitInfo(st, u);
        if (q || !free.length) continue;
        let m = 0; for (const i of free) m |= 1 << lineOf(i);
        groups.push({ idx: u.idx, mask: m, free });
      }
      const freeCount = popcount(freeLines);
      for (const S of masksByPop(n)) {
        const k = popcount(S);
        if (k < 2) continue;
        if (k >= freeCount) break;
        if ((S & freeLines) !== S) continue;
        const inside = groups.filter((g) => (g.mask & S) === g.mask);
        if (inside.length !== k) continue;
        const keep = new Set(inside.map((g) => g.idx));
        const mark = [];
        for (let i = 0; i < N; i++) if (st[i] === EMPTY && (S >> lineOf(i)) & 1 && !keep.has(groupOf(i))) mark.push(i);
        if (mark.length) {
          const lines = []; for (let b = 0; b < n; b++) if ((S >> b) & 1) lines.push(b);
          return { tech: "pigeon", level: 4, place: [], mark, focus: [].concat(...inside.map((g) => g.free)), k, groupKind: gk, lineKind: lk, lines };
        }
      }
    }
    return null;
  }

  function propagate(ctx, st, maxLevel) {
    for (let guard = 0; guard < 400; guard++) {
      const s = findStep(ctx, st, maxLevel);
      if (!s) return "stuck";
      if (s.contradiction) return "contradiction";
      apply(st, s);
    }
    return "stuck";
  }

  function stepTrial(ctx, st) {
    for (let i = 0; i < ctx.N; i++) {
      if (st[i] !== EMPTY) continue;
      const s2 = Uint8Array.from(st); s2[i] = Q;
      if (propagate(ctx, s2, 2) === "contradiction") return { tech: "trial", level: 5, place: [], mark: [i], focus: [i], cell: i };
    }
    return null;
  }

  /** Next deduction from state `st`, using techniques up to `maxLevel`. null when stuck. */
  function findStep(ctx, st, maxLevel) {
    maxLevel = maxLevel || 5;
    return stepAttackAndCheck(ctx, st) || stepSingle(ctx, st)
      || (maxLevel >= 2 && stepConfine(ctx, st))
      || (maxLevel >= 3 && stepBlock(ctx, st))
      || (maxLevel >= 4 && stepPigeon(ctx, st))
      || (maxLevel >= 5 && stepTrial(ctx, st))
      || null;
  }

  function apply(st, s) {
    for (const i of s.place || []) st[i] = Q;
    for (const i of s.mark || []) st[i] = X;
  }

  function isSolved(ctx, st) {
    let q = 0; for (let i = 0; i < ctx.N; i++) if (st[i] === Q) q++;
    return q === ctx.n && !stepAttackAndCheck(ctx, st)?.contradiction;
  }

  /** Solve with logic only. Returns {solved, level, steps, techs}. */
  function rate(n, reg) {
    const ctx = makeCtx(n, reg), st = new Uint8Array(ctx.N), techs = {};
    let level = 0, steps = 0;
    for (let guard = 0; guard < 2000; guard++) {
      if (isSolved(ctx, st)) return { solved: true, level, steps, techs };
      const s = findStep(ctx, st, 5);
      if (!s || s.contradiction) return { solved: false, level, steps, techs };
      apply(st, s);
      steps++; level = Math.max(level, s.level); techs[s.tech] = (techs[s.tech] || 0) + 1;
    }
    return { solved: false, level, steps, techs };
  }

  // ---------- generator ----------
  function randomPlacement(n, rand) {
    const pos = new Array(n), used = new Uint8Array(n);
    return (function rec(r) {
      if (r === n) return true;
      for (const c of shuffle([...Array(n).keys()], rand)) {
        if (used[c] || (r > 0 && Math.abs(pos[r - 1] - c) <= 1)) continue;
        used[c] = 1; pos[r] = c;
        if (rec(r + 1)) return true;
        used[c] = 0;
      }
      return false;
    })(0) ? pos : null;
  }

  function orth(n, i) {
    const r = (i / n) | 0, c = i % n, out = [];
    if (r > 0) out.push(i - n); if (r < n - 1) out.push(i + n);
    if (c > 0) out.push(i - 1); if (c < n - 1) out.push(i + 1);
    return out;
  }

  /** Grow n contiguous regions from the solution cells. `skew` > 0 makes sizes more uneven. */
  function growRegions(n, pos, rand, skew, cap) {
    const N = n * n, reg = new Int8Array(N).fill(-1), size = new Array(n).fill(1);
    pos.forEach((c, r) => { reg[r * n + c] = r; });
    const weight = Array.from({ length: n }, () => 0.15 + Math.pow(rand(), 1 + skew) * 3);
    let left = N - n;
    while (left > 0) {
      const fronts = Array.from({ length: n }, () => []);
      for (let i = 0; i < N; i++) {
        if (reg[i] < 0) continue;
        for (const j of orth(n, i)) if (reg[j] < 0) fronts[reg[i]].push(j);
      }
      // a region at the size cap stops growing, unless nothing else can
      const can = (g) => fronts[g].length && (size[g] < cap || fronts.every((f, h) => !f.length || size[h] >= cap));
      let total = 0;
      for (let g = 0; g < n; g++) if (can(g)) total += weight[g];
      let pick = rand() * total, g = 0;
      for (; g < n; g++) { if (!can(g)) continue; pick -= weight[g]; if (pick <= 0) break; }
      if (g >= n) g = fronts.findIndex((f, h) => can(h));
      const f = fronts[g];
      reg[f[(rand() * f.length) | 0]] = g;
      size[g]++;
      left--;
    }
    return reg;
  }

  /** Cells of region g reachable from `from` without leaving g. */
  function component(n, reg, g, from) {
    const seen = new Set([from]), stack = [from];
    while (stack.length) { const i = stack.pop(); for (const j of orth(n, i)) if (reg[j] === g && !seen.has(j)) { seen.add(j); stack.push(j); } }
    return seen;
  }

  /**
   * Re-draw borders until the planted placement is the only solution. Each round takes a second solution and moves one
   * of its cells (not a planted one) to a neighbouring region B, which breaks that solution (B would hold two).
   * A cell deep inside its region A goes along with the shortest path from it to A's edge, and any piece of A cut off
   * from A's planted cell goes to B too, so every region stays connected and the planted answer stays valid.
   */
  function makeUnique(n, reg, pos, rand) {
    const sol = new Set(pos.map((c, r) => r * n + c));
    const seedOf = new Array(n);
    pos.forEach((c, r) => { seedOf[reg[r * n + c]] = r * n + c; });
    for (let it = 0; it < 300; it++) {
      const alt = solve(n, reg, 2).find((s) => s.some((c, r) => c !== pos[r]));
      if (!alt) return true;
      const cands = shuffle(alt.map((c, r) => r * n + c).filter((i) => !sol.has(i)), rand);
      let moved = false;
      for (const i of cands) {
        const A = reg[i];
        // breadth-first inside A (never through A's planted cell) to the nearest cell that touches another region
        const prev = new Map([[i, -1]]), queue = [i];
        let end = -1, B = -1;
        for (let h = 0; h < queue.length; h++) {
          const x = queue[h];
          const out = shuffle(orth(n, x).filter((j) => reg[j] !== A), rand);
          if (out.length) { end = x; B = reg[out[0]]; break; }
          for (const j of shuffle(orth(n, x), rand)) if (reg[j] === A && j !== seedOf[A] && !prev.has(j)) { prev.set(j, x); queue.push(j); }
        }
        if (end < 0) continue;
        for (let x = end; x >= 0; x = prev.get(x)) reg[x] = B;
        const keep = component(n, reg, A, seedOf[A]);
        for (let j = 0; j < reg.length; j++) if (reg[j] === A && !keep.has(j)) reg[j] = B;
        moved = true;
        break;
      }
      if (!moved) return false;
    }
    return false;
  }

  /** Relabel regions in random order (so region A is not always the row-0 one). */
  function relabel(n, reg, rand) {
    const map = shuffle([...Array(n).keys()], rand);
    return Int8Array.from(reg, (g) => map[g]);
  }

  /**
   * Generate one puzzle. opts: {seed, minLevel=1, maxLevel=5, attempts=400, maxRegion=30% of the board}.
   * Returns {n, regions, solution, level, steps, techs, seed} or the closest match found.
   */
  function generate(n, opts) {
    opts = opts || {};
    const seed = opts.seed >>> 0 || ((Math.random() * 2 ** 32) >>> 0);
    const minL = opts.minLevel || 1, maxL = opts.maxLevel || 5, rand = rng(seed);
    const cap = opts.maxRegion || Math.ceil(n * n * 0.3), maxBig = Math.ceil(n * n * 0.36);
    let best = null, bestDist = Infinity;
    for (let a = 0; a < (opts.attempts || 400); a++) {
      const pos = randomPlacement(n, rand);
      // harder targets → more even, blobby regions; easy → a few tiny regions
      const skew = minL >= 4 ? 0.2 : minL >= 3 ? 0.8 : 2;
      let reg = growRegions(n, pos, rand, skew, cap);
      if (!makeUnique(n, reg, pos, rand)) continue;
      // moving paths can fatten a region: a huge region makes a dull board
      const size = new Array(n).fill(0); for (const g of reg) size[g]++;
      if (Math.max(...size) > maxBig) continue;
      const r = rate(n, reg);
      if (!r.solved) continue;
      const dist = r.level < minL ? minL - r.level : r.level > maxL ? r.level - maxL : 0;
      if (dist < bestDist) {
        // re-derive the solution after relabelling (positions don't change)
        reg = relabel(n, reg, rand);
        best = { n, regions: encodeRegions(reg), solution: pos.slice(), level: r.level, steps: r.steps, techs: r.techs, seed };
        bestDist = dist;
        if (!dist) break;
      }
    }
    return best;
  }

  return {
    EMPTY, X, Q, TECH,
    rng, hashStr, shuffle, encodeRegions, decodeRegions,
    solve, makeCtx, findStep, apply, isSolved, rate, generate,
  };
});

/*
 * Region colors for Hide & Seek ("candy clay" palette, ui-ux-pro-max: Claymorphism, casual puzzle game,
 * avoid muted / low-energy colors).
 *
 * The board has no borders between regions, so color is what tells regions apart. `assign` picks, for each
 * level, the n colors and their order that make neighbouring regions as different as possible, measured in
 * CIELAB (ΔE) for normal vision and for simulated protanopia and deuteranopia. Patterns (see css) are the
 * extra non-color cue for players who need it.
 *
 * Works in the browser (window.HideSeekColors) and in Node (tools/check-colors.js).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HideSeekColors = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // name, tile color. Hues spread round the wheel, lightness alternates so neighbours differ in value too.
  const PALETTE = [
    ["Strawberry", "#FF6B7A"],
    ["Tangerine", "#FF9A3C"],
    ["Lemon", "#FFD93D"],
    ["Lime", "#9BDB4D"],
    ["Mint", "#4FD8B0"],
    ["Aqua", "#47C5F0"],
    ["Blueberry", "#4F7BFF"],
    ["Grape", "#B58CFF"],
    ["Bubblegum", "#FF8FD6"],
    ["Cocoa", "#B07A4F"],
    ["Cotton", "#FFD3E8"],
    ["Slate", "#7D8CA3"],
  ];

  // ---- color math ----
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  function hexToLin(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [lin((n >> 16) & 255), lin((n >> 8) & 255), lin(n & 255)];
  }
  function linToLab([r, g, b]) {
    let x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
    let y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    let z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
    const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    x = f(x); y = f(y); z = f(z);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  // Viénot, Brettel & Mollon (1999) dichromat simulation, linear RGB
  const SIM = {
    protan: [[0.11238, 0.88762, 0], [0.11238, 0.88762, 0], [0.00401, -0.00401, 1]],
    deutan: [[0.29275, 0.70725, 0], [0.29275, 0.70725, 0], [-0.02234, 0.02234, 1]],
  };
  const mul = (m, v) => m.map((row) => Math.max(0, Math.min(1, row[0] * v[0] + row[1] * v[1] + row[2] * v[2])));
  const LABS = PALETTE.map(([, hex]) => {
    const l = hexToLin(hex);
    return { normal: linToLab(l), protan: linToLab(mul(SIM.protan, l)), deutan: linToLab(mul(SIM.deutan, l)) };
  });
  const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  /** Worst-case difference of two palette colors over normal / protan / deutan vision. */
  const dist = (i, j) => Math.min(dE(LABS[i].normal, LABS[j].normal), dE(LABS[i].protan, LABS[j].protan), dE(LABS[i].deutan, LABS[j].deutan));
  const D = PALETTE.map((_, i) => PALETTE.map((__, j) => dist(i, j)));

  function adjacency(n, reg) {
    const pairs = new Set();
    for (let i = 0; i < n * n; i++) {
      const r = (i / n) | 0, c = i % n;
      const add = (j) => { const a = reg[i], b = reg[j]; if (a !== b) pairs.add(a < b ? a * 16 + b : b * 16 + a); };
      if (c < n - 1) add(i + 1);
      if (r < n - 1) add(i + n);
      // corner-touching regions also read as neighbours on a borderless board
      if (r < n - 1 && c < n - 1) add(i + n + 1);
      if (r < n - 1 && c > 0) add(i + n - 1);
    }
    return [...pairs].map((p) => [p >> 4, p & 15]);
  }

  /**
   * Choose a palette index for each region. Deterministic for a given `rand`.
   * Returns {colors: [{name, hex, idx}], minDE}.
   */
  function assign(n, reg, rand, tries) {
    const pairs = adjacency(n, reg);
    let best = null, bestScore = -1, bestSum = -1;
    const idx = PALETTE.map((_, i) => i);
    for (let t = 0; t < (tries || 600); t++) {
      for (let i = idx.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [idx[i], idx[j]] = [idx[j], idx[i]]; }
      let min = Infinity, sum = 0;
      for (const [a, b] of pairs) { const d = D[idx[a]][idx[b]]; if (d < min) min = d; sum += d; }
      if (min > bestScore || (min === bestScore && sum > bestSum)) { bestScore = min; bestSum = sum; best = idx.slice(0, n); }
    }
    return { colors: best.map((k) => ({ name: PALETTE[k][0], hex: PALETTE[k][1], idx: k })), minDE: bestScore };
  }

  return { PALETTE, D, adjacency, assign };
});

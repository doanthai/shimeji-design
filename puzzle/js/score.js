/*
 * Hide & Seek score (docs/HIDE_AND_SEEK_GDD.md §6.4). Shared by the game (window.HideSeekScore) and Node tools;
 * the Kotlin port (hideseek/.../score/Score.kt) must give the same numbers.
 *
 *   base   = 10 × n² × M[technique]          M = L1 1.0 · L2 1.25 · L3 1.6 · L4 2.0 · L5 2.6
 *   time   = base × 50% × max(0, 1 − t / (2 × par)),   par = 8 s × logic steps
 *   combo  = base × 4% for every Shimeji found while the combo is ≥ 3
 *   noAuto = base × 40% when Auto ✕ stayed off for the whole level
 *   − 15% base per fish lost, − 20% base per hint
 *   − marks: base × 25% × (cells you ✕ yourself that hold no Shimeji) / (n² − n)
 *   total  = max(10% base, sum)
 *
 * Percentile: scores fall into 50-point buckets; a board keeps how many players' best score is in each bucket.
 * "You beat X%" = players below you (straight count below your bucket, linear inside it) / other players.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HideSeekScore = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const MULT = { 1: 1.0, 2: 1.25, 3: 1.6, 4: 2.0, 5: 2.6 };
  const PAR_PER_STEP = 8, BUCKET = 50;

  const base = (n, diff) => Math.round(10 * n * n * (MULT[diff] || MULT[3]));

  /**
   * r: {n, diff, steps, time (s), mistakes, hints, comboFinds, autoOff (bool), marks (cells ✕-ed by hand, no Shimeji)}.
   * Returns {base, time, combo, noAuto, fish, hints, marks, total}; penalties are negative.
   */
  function score(r) {
    const b = base(r.n, r.diff), par = PAR_PER_STEP * Math.max(1, r.steps || 1);
    const parts = {
      base: b,
      time: Math.round(b * 0.5 * Math.max(0, 1 - (r.time || 0) / (2 * par))),
      combo: Math.round(b * 0.04 * (r.comboFinds || 0)),
      noAuto: r.autoOff ? Math.round(b * 0.4) : 0,
      fish: -Math.round(b * 0.15 * (r.mistakes || 0)),
      hints: -Math.round(b * 0.2 * (r.hints || 0)),
      marks: -Math.round(b * 0.25 * Math.min(1, (r.marks || 0) / Math.max(1, r.n * r.n - r.n))),
    };
    const sum = parts.base + parts.time + parts.combo + parts.noAuto + parts.fish + parts.hints + parts.marks;
    parts.total = Math.max(Math.round(b * 0.1), sum);
    return parts;
  }

  const bucketOf = (s) => Math.floor(s / BUCKET);

  /**
   * hist: {total, b: {bucket: count}}. `includesMe`: the histogram already counts this player's best (true on the
   * server). Returns 0..100 (whole %) or null when nobody else has played.
   */
  function percentile(hist, s, includesMe) {
    const others = hist.total - (includesMe ? 1 : 0);
    if (others <= 0) return null;
    const mine = bucketOf(s);
    let below = 0;
    for (const k of Object.keys(hist.b)) if (+k < mine) below += hist.b[k];
    const same = Math.max(0, (hist.b[mine] || 0) - (includesMe ? 1 : 0));
    below += same * ((s - mine * BUCKET) / BUCKET);
    return Math.max(0, Math.min(100, Math.floor((100 * below) / others)));
  }

  return { MULT, PAR_PER_STEP, BUCKET, base, score, bucketOf, percentile };
});

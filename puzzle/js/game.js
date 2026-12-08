/*
 * Hide & Seek prototype: hub → world map → game, Daily puzzle, hints, lives (Mooshi), rewards.
 * Spec: docs/HIDE_AND_SEEK_GDD.md. Puzzle logic: js/engine.js. Levels: levels/adventure.json (tools/gen-levels.js).
 * Progress lives in localStorage ("hideseek.v1"); in the app it maps to a Room table + SharedPreferences.
 */
(function () {
  "use strict";
  const H = window.HideSeek;
  const { EMPTY, X, Q } = H;
  const SND = window.HideSeekSound;
  // D major pentatonic steps in semitones: a drag of ✕ climbs the scale, cell by cell.
  const STEP = [0, 2, 4, 7, 9, 12, 14];
  let lastTick = 0;
  /** ✕ / erase tick, rate-limited so a fast drag stays soft; k = cells painted so far in this drag. */
  function tick(kind, k) {
    const now = performance.now(); if (now - lastTick < 32) return; lastTick = now;
    if (kind === "mark") buzz("mark");
    SND.play(kind, { rate: Math.pow(2, STEP[Math.min(k || 0, STEP.length - 1)] / 12) });
  }
  /** Haptic tap (phones only; navigator.vibrate is missing on desktop and iOS Safari). Off in Settings. */
  const HAPTIC = { mark: 6, found: 18, wrong: [30, 50, 30], win: [20, 60, 20, 60, 40] };
  function buzz(kind) { try { if (P.vibrate && navigator.vibrate) navigator.vibrate(HAPTIC[kind]); } catch (e) { /* not allowed */ } }
  /** The k-th Shimeji found rings one step higher (found1 … found10). */
  const foundSound = () => { buzz("found"); SND.play("found" + Math.max(1, Math.min(10, G.cells.reduce((a, c) => a + (c === Q ? 1 : 0), 0)))); };
  // Combo: the 3rd, 4th, 5th… right Shimeji in a row, each within COMBO_WINDOW of the last, no wrong guess or hint between.
  const COMBO_MIN = 3, COMBO_WINDOW = 10000;
  function scoreFind(right) {
    const now = performance.now();
    G.combo = right && G.combo && now - G.lastFind <= COMBO_WINDOW ? G.combo + 1 : right ? 1 : 0;
    G.lastFind = now; G.bestCombo = Math.max(G.bestCombo || 0, G.combo);
    if (right && G.combo >= COMBO_MIN) G.comboFinds = (G.comboFinds || 0) + 1; // each one is worth 4% of the base score
    const last = G.cells.reduce((a, c) => a + (c === Q ? 1 : 0), 0) === G.n; // the win jingle covers the last find
    if (right && G.combo >= COMBO_MIN && !last) {
      SND.play("combo" + Math.min(3, G.combo - COMBO_MIN + 1), { delay: 0.12 });
      comboPop(G.combo);
    }
    renderDev();
  }
  function comboPop(k) {
    const f = document.getElementById("found"); if (!f) return;
    f.querySelector(".combo-pop")?.remove();
    f.insertAdjacentHTML("beforeend", `<b class="combo-pop" aria-live="polite">Combo ×${k}!</b>`);
    setTimeout(() => f.querySelector(".combo-pop")?.remove(), 1200);
  }

  // ---------- assets & constants ----------
  const SPR = (skin, f) => `../assets/sprites/skins/${skin}/${f || "stand"}.webp`;
  const V2 = (name) => `../assets/v2/${name}.webp`;
  const FULL = ["mooshi", "cat", "corgi", "fold", "fox", "husky", "pom", "raccoon", "tabby"];
  const STAND_ONLY = ["ball", "bee", "berry", "bunny", "dino", "noel", "sailor", "tet", "wizard"];
  const ALL_SKINS = FULL.concat(STAND_ONLY);
  const NAMES = { mooshi: "Mooshi", cat: "Neko", corgi: "Corgi", fold: "Foldy", fox: "Kitsune", husky: "Husky", pom: "Pom", raccoon: "Rocky", tabby: "Tabby",
    ball: "Bouncy", bee: "Buzz", berry: "Berry", bunny: "Bun", dino: "Dino", noel: "Noel", sailor: "Sailor", tet: "Tet", wizard: "Wizzy" };
  /** One different Shimeji per color region, fixed per level. The level's star (world skin) is always one of them. */
  function regionSkins(n, star, rand) {
    const pool = H.shuffle(ALL_SKINS.filter((k) => k !== star), rand).slice(0, n - 1);
    pool.splice((rand() * n) | 0, 0, star);
    return pool;
  }
  const C = window.HideSeekColors, PALETTE = C.PALETTE;
  const S = window.HideSeekScore;
  // Comic pop themes: the [dark, light] pairs of the Home banners (css/v2.css .v2-bn.*), one per world
  const THEME = [["#12A475", "#7FEBC4"], ["#DE3F88", "#FF9CC8"], ["#EE8400", "#FFD25C"], ["#5865F2", "#A9B0FF"], ["#1C86E0", "#7FD8FF"], ["#6A1FB0", "#C79BFF"]];
  const DAILY_THEME = ["#8B3BE0", "#C79BFF"];
  const tv = (t) => `--c1:${t[0]};--c2:${t[1]}`;
  const BURST = '<span class="burst" aria-hidden="true"></span>';
  const DIFF = { 1: ["Easy", "d1"], 2: ["Easy", "d1"], 3: ["Medium", "d2"], 4: ["Hard", "d3"], 5: ["Expert", "d4"] };
  const TECH_NAME = { attack: "Clear around", single: "Last free cell", confine: "Locked in a line", block: "Would block", pigeon: "Group lock", trial: "What if…" };
  const TECH_LEVEL = { 1: "L1 basic", 2: "L2 confinement", 3: "L3 blocking", 4: "L4 group lock", 5: "L5 what-if" };
  // Daily: Monday easy → Sunday expert. [size, min technique, max technique]
  const DAILY_PLAN = { 1: [7, 2, 3], 2: [8, 2, 3], 3: [8, 3, 3], 4: [8, 3, 4], 5: [9, 3, 4], 6: [9, 4, 4], 0: [10, 4, 5] };
  const LIVES = 3, REVIVE_ENERGY = 30;
  // Infinity: level k is the same board for every player (seed "inf:k"), so it can be replayed and compared.
  // Grid grows by 1 every 8 levels up to 12×12 (level 57); inside each block of 8 the technique climbs through the
  // size's range. From level 65 on: sizes 9–12 take turns (4 levels each) at L4–5, every 5th level a breather at L3.
  const INF_THEME = ["#0F9D8A", "#7EE8D6"];
  const INF_TECH = { 5: [1, 2], 6: [1, 2], 7: [2, 3], 8: [2, 3], 9: [3, 4], 10: [3, 4], 11: [3, 5], 12: [3, 5] };
  function infPlan(k) {
    if (k <= 64) {
      const n = Math.min(12, 5 + Math.floor((k - 1) / 8)), [lo, hi] = INF_TECH[n], j = (k - 1) % 8;
      return { n, tech: lo + Math.floor((j * (hi - lo + 1)) / 8) };
    }
    return { n: 9 + Math.floor(((k - 65) % 16) / 4), tech: k % 5 === 0 ? 3 : k % 3 === 0 ? 5 : 4 };
  }
  // First-time tutorial: a hand-made 4×4 board (the generator starts at 5×5). Checked by tools/check-tutorial.js:
  // exactly one solution, [1,3,0,2], solved with L1 only, Shimeji found in the order 8 → 1 → 7 → 14.
  //   A A B B
  //   A A B B
  //   C D D B      C = the one-cell color
  //   D D D D
  const TUT_LEVEL = { id: "tutorial", n: 4, regions: "AABBAABBCDDBDDDD", solution: [1, 3, 0, 2], diff: 1, steps: 7, techs: { single: 4, attack: 3 } };
  const TUT_SKIN = "mooshi";
  /** Coach steps. target = the only cells that take input; want: "q" Shimeji there, "x" all ✕, "wrong" a wrong Shimeji. */
  const TUT_STEPS = [
    { title: "Find the hidden Shimeji", msg: () => "4 Shimeji are hiding on this board. Let's find them together!", next: true },
    { title: "1 per color", msg: (c) => `Each color hides exactly one Shimeji. ${c(2)} has only one cell, so its Shimeji must be there. Tap it once for ✕, then again for a Shimeji.`, hl: [8], target: [8], want: "q" },
    { title: "Clear around", msg: () => "Nothing else can hide in its row, its column, its color or the 8 cells touching it. Auto ✕ puts a dot on those cells for you.", hl: [0, 4, 5, 9, 10, 11, 12, 13], next: true },
    { title: "Try a wrong spot", msg: () => "What if a Shimeji hid in this glowing cell? Tap it twice and see.", hl: [5], target: [5], want: "wrong" },
    { title: "Shimeji can't touch", msg: () => "Not side by side, not corner to corner. A wrong Shimeji costs a life (not this time, this is practice) and leaves a red ✕.", hl: [5, 8], next: true },
    { title: "1 per row & column", msg: () => "Each column hides one Shimeji too. Column 2 has only one cell left with no dot or ✕. Find it!", hl: [1, 5, 9, 13], target: [1], want: "q" },
    { title: "Drag to mark", msg: () => "Drag across cells to ✕ many at once. Drag along the two glowing cells.", hl: [2, 3], target: [2, 3], want: "x", drag: true },
    { title: "Your turn", msg: () => "Two Shimeji left. Look for a row that has only one free cell.", free: true },
  ];

  const ICON = {
    back: '<path d="M15 18l-6-6 6-6"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    restart: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    bulb: '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.1 14c.2-1 .7-1.7 1.4-2.5A4.6 4.6 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.2 1.5 1.4 2.5"/>',
    auto: '<path d="M12 3l1.8 4.6L18 9.4l-4.2 1.8L12 16l-1.8-4.8L6 9.4l4.2-1.8z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/>',
    chev: '<path d="M9 18l6-6-6-6"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3.3.3 1.5 1.5 2.8 2.5 2.8z"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    sound: '<path d="M11 5L6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/>',
    note: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    vibe: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M3 8v8M21 8v8"/>',
    walk: '<circle cx="13" cy="4" r="2"/><path d="M9 21l2.5-6.5L14 17v4M7 12l3.5-3.5 3 2 3-1.5M11.5 14.5l1-5.5"/>',
  };
  const svg = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
  const STAR_D = "M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z";
  const star = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="${on ? "star-on" : "star-off"}" d="${STAR_D}"/></svg>`;
  const stars3 = (k) => star(k >= 1) + star(k >= 2) + star(k >= 3);
  // Lives are Mooshi, the app's mascot: standing while you still have it, dizzy and grey once lost.
  const LIFE = (cls) => `<img class="life ${cls}" src="${SPR("mooshi", cls ? "dizzy" : "stand")}" alt="">`;

  // ---------- progress ----------
  const KEY = "hideseek.v1";
  const DEF = () => ({ stars: {}, best: {}, energy: 120, hints: 3, skins: [], daily: {}, streak: { count: 0, last: null }, autoX: true, patterns: false, seenHowto: false, unlockAll: false,
    inf: { next: 1, stars: {} }, seenTutorial: false, scores: {},
    vibrate: true, walkers: !matchMedia("(prefers-reduced-motion: reduce)").matches });
  let P = load();
  function load() { try { return Object.assign(DEF(), JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { return DEF(); } }
  function save() { localStorage.setItem(KEY, JSON.stringify(P)); }

  // ---------- dom ----------
  const screen = document.getElementById("screen");
  const layer = document.getElementById("layer");
  const dev = document.getElementById("dev");
  let DATA = null, G = null, timer = null;
  const dailyCache = {};

  // ---------- puzzle building off the main thread ----------
  let genWorker = null, genSeq = 0;
  const genWaiting = {};
  try {
    genWorker = new Worker("js/gen-worker.js");
    genWorker.onmessage = (e) => { const cb = genWaiting[e.data.id]; delete genWaiting[e.data.id]; if (cb) cb.resolve(e.data.g); };
    genWorker.onerror = () => { // no worker (e.g. opened from file://): build on the main thread instead
      genWorker = null;
      for (const id of Object.keys(genWaiting)) { const cb = genWaiting[id]; delete genWaiting[id]; cb.resolve(H.generate(cb.n, cb.opts)); }
    };
  } catch (e) { genWorker = null; }
  function generateAsync(n, opts) {
    return new Promise((resolve) => {
      if (!genWorker) return setTimeout(() => resolve(H.generate(n, opts)), 0);
      const id = ++genSeq;
      genWaiting[id] = { resolve, n, opts };
      genWorker.postMessage({ id, n, opts });
    });
  }
  const infCache = {};
  /** Infinity level k (a promise, cached). Built in the worker; the next one is asked for while this one is played. */
  function infLevel(k) {
    if (!infCache[k]) {
      const p = infPlan(k);
      infCache[k] = generateAsync(p.n, { seed: H.hashStr("inf:" + k), minLevel: p.tech, maxLevel: p.tech }).then((g) =>
        ({ id: "inf-" + k, k, n: g.n, regions: g.regions, solution: g.solution, diff: g.level, steps: g.steps, techs: g.techs, seed: g.seed }));
    }
    return infCache[k];
  }
  const infSkin = (k) => FULL[H.hashStr("inf-skin:" + k) % FULL.length];

  function toast(msg) {
    const t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
    layer.appendChild(t); setTimeout(() => t.remove(), 1900);
  }
  const fmt = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
  function isoDate(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
  const today = () => isoDate(new Date());
  const shortDate = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const prettyDate = (iso) => new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  const worldDone = (w) => w.levels.every((l) => P.stars[l.id]);
  const worldUnlocked = (wi) => wi === 0 || P.unlockAll || worldDone(DATA.worlds[wi - 1]);
  const levelUnlocked = (w, li) => li === 0 || P.unlockAll || !!P.stars[w.levels[li - 1].id];
  const sum = (a) => a.reduce((x, y) => x + y, 0);

  function closeLayer() { layer.querySelectorAll(".scrim, .adfake").forEach((e) => e.remove()); if (G) G.paused = false; }
  function sheet(html, opts) {
    closeLayer();
    if (G) G.paused = true;
    const s = document.createElement("div");
    s.className = "scrim" + (opts && opts.center ? " center" : "");
    s.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
    if (!opts || !opts.locked) s.addEventListener("click", (e) => { if (e.target === s) closeLayer(); });
    layer.appendChild(s);
    return s;
  }
  function fakeAd(label, then) {
    if (G) G.paused = true;
    const ad = document.createElement("div"); ad.className = "adfake";
    let n = 3;
    const draw = () => { ad.innerHTML = `<div>Rewarded ad · ${n}s<small>${label}</small></div>`; };
    draw(); layer.appendChild(ad);
    const id = setInterval(() => { n--; if (n > 0) return draw(); clearInterval(id); ad.remove(); if (G) G.paused = false; then(); }, 700);
  }

  // ---------- routing ----------
  function go(hash) { if (location.hash === hash) route(); else location.hash = hash; }
  window.addEventListener("hashchange", route);
  function route() {
    closeLayer();
    const [name, arg] = location.hash.replace(/^#\/?/, "").split("/");
    if (name !== "play" && name !== "daily" && name !== "custom" && name !== "infinity" && name !== "tutorial") stopTimer();
    if (name === "world" && DATA.worlds[+arg - 1]) return renderWorld(+arg - 1);
    if (name === "play") {
      const found = findLevel(arg);
      if (found) return startLevel(found.wi, found.li);
    }
    if (name === "daily") return startDaily(/^\d{4}-\d\d-\d\d$/.test(arg || "") ? arg : today());
    if (name === "custom" && G && G.mode === "custom") return renderGame();
    if (name === "tutorial") return startTutorial(arg ? decodeURIComponent(arg) : "#hub");
    if (name === "infinity") return startInfinity(+arg > 0 && (+arg <= P.inf.next || P.unlockAll) ? +arg : P.inf.next);
    renderHub();
  }
  function findLevel(id) {
    for (let wi = 0; wi < DATA.worlds.length; wi++) {
      const li = DATA.worlds[wi].levels.findIndex((l) => l.id === id);
      if (li >= 0) return { wi, li };
    }
    return null;
  }

  // ---------- hub ----------
  function renderHub() {
    G = null; SND.music("hub");
    const d = today(), plan = DAILY_PLAN[new Date(d + "T12:00:00").getDay()];
    const done = P.daily[d];
    const skin = dailySkin(d);
    const total = sum(DATA.worlds.map((w) => w.levels.length));
    const cleared = Object.keys(P.stars).filter((k) => !k.startsWith("daily")).length;
    screen.parentElement.style.cssText = tv(DAILY_THEME);
    screen.innerHTML = `
      <div class="top">
        <button class="icon-btn" data-act="exit" aria-label="Back to Mooshi">${svg("back")}</button>
        <h1>Hide &amp; Seek<small>Find the hidden Shimeji</small></h1>
        <button class="icon-btn" data-act="settings" aria-label="Settings">${svg("gear")}</button>
        <span class="pill" title="Energy"><img src="${V2("ic_energy_bolt")}" alt="">${P.energy}</span>
      </div>
      <div class="scroll">
        <div class="modes">
          <section class="mode comic-card" data-act="daily" style="${tv(DAILY_THEME)}">
            <span class="halftone"></span>${BURST}
            <img class="peek" src="${SPR(skin)}" alt="">
            <div class="kicker">Daily · ${shortDate(d)}</div>
            <h2 class="ink">${done ? "Solved!" : "Today"}</h2>
            <p>${plan[0]}×${plan[0]} · ${DIFF[plan[2]][0]}<br>no lives to lose</p>
            <div class="row">
              <button class="btn btn-brand" data-act="daily">${done ? `${svg("check")} ${fmt(done.time)}` : "Play"}</button>
              <span class="streak" title="Daily streak">${svg("flame")}${streakNow()}</span>
            </div>
          </section>
          <section class="mode comic-card" data-act="infinity" style="${tv(INF_THEME)}">
            <span class="halftone"></span>${BURST}
            <img class="peek" src="${SPR(infSkin(P.inf.next))}" alt="">
            <div class="kicker">Infinity</div>
            <h2 class="ink">Level ${P.inf.next}</h2>
            <p>${infPlan(P.inf.next).n}×${infPlan(P.inf.next).n} · ${DIFF[infPlan(P.inf.next).tech][0]}<br>endless hideouts</p>
            <div class="row"><button class="btn btn-brand" data-act="infinity">${P.inf.next > 1 ? "Continue" : "Play"}</button></div>
          </section>
        </div>
        <div class="section-h"><h3>Adventure</h3><span>${cleared}/${total} levels</span></div>
        ${DATA.worlds.map((w, wi) => {
          const doneN = w.levels.filter((l) => P.stars[l.id]).length;
          const open = worldUnlocked(wi);
          const st = sum(w.levels.map((l) => P.stars[l.id] || 0));
          return `<button class="world comic-card${open ? "" : " locked"}" data-act="world" data-w="${wi}" style="${tv(THEME[wi])}">
            <span class="halftone"></span>
            <span class="art">${BURST}<img src="${SPR(w.skin)}" alt=""></span>
            <span class="meta"><b class="ink">${w.name}</b>
              <small>${open ? `${w.n}×${w.n} · ${doneN}/${w.levels.length} · ★ ${st}/${w.levels.length * 3}` : `Finish ${DATA.worlds[wi - 1].name} to open`}</small>
              <span class="bar"><i style="width:${(doneN / w.levels.length) * 100}%"></i></span></span>
            <span class="chev">${svg(open ? "chev" : "lock")}</span>
          </button>`;
        }).join("")}
        <button class="btn btn-soft how" data-act="howto">${svg("help")} How to play</button>
      </div>`;
    renderDev();
  }
  function streakNow() {
    const s = P.streak; if (!s.last) return 0;
    const y = new Date(); y.setDate(y.getDate() - 1);
    return s.last === today() || s.last === isoDate(y) ? s.count : 0;
  }
  const dailySkin = (d) => FULL[H.hashStr("skin:" + d) % FULL.length];

  // ---------- world map ----------
  function renderWorld(wi) {
    G = null; SND.music("hub");
    const w = DATA.worlds[wi];
    if (!worldUnlocked(wi)) { toast(`Finish ${DATA.worlds[wi - 1].name} first`); return go("#hub"); }
    const nextIdx = w.levels.findIndex((l) => !P.stars[l.id]);
    const adopted = P.skins.includes(w.skin);
    screen.parentElement.style.cssText = tv(THEME[wi]);
    screen.innerHTML = `
      <div class="top">
        <button class="icon-btn" data-act="hub" aria-label="Back">${svg("back")}</button>
        <h1>${w.name}<small>World ${w.id} · ${w.n}×${w.n} · ${w.levels.length} levels</small></h1>
        <span class="pill"><img src="${V2("ic_energy_bolt")}" alt="">${P.energy}</span>
      </div>
      <div class="scroll">
        <div class="adopt comic-card">
          <span class="halftone"></span>
          <span class="art">${BURST}<img class="${adopted ? "" : "hidden"}" src="${SPR(w.skin)}" alt=""></span>
          <div><b class="ink">${adopted ? `${NAMES[w.skin]} joined you!` : `Adopt ${NAMES[w.skin] || w.skin}`}</b>
          ${adopted ? "Find them on your screen in Mooshi." : `Clear all ${w.levels.length} levels to bring ${NAMES[w.skin]} home. +${w.reward} energy per first clear.`}</div>
        </div>
        <div class="levels">
          ${w.levels.map((l, li) => {
            const open = levelUnlocked(w, li), s = P.stars[l.id] || 0;
            const cls = !open ? "locked" : li === nextIdx ? "next" : "";
            return `<button class="lv ${cls}" data-act="level" data-w="${wi}" data-l="${li}" aria-label="Level ${li + 1}">
              ${open ? li + 1 : svg("lock")}${open && s ? `<span class="stars">${stars3(s)}</span>` : ""}</button>`;
          }).join("")}
        </div>
      </div>`;
    renderDev();
  }

  // ---------- game setup ----------
  function startLevel(wi, li) {
    const w = DATA.worlds[wi];
    if (!worldUnlocked(wi) || !levelUnlocked(w, li)) { toast("Locked"); return go("#world/" + (wi + 1)); }
    newGame({ mode: "adventure", level: w.levels[li], skin: w.skin, wi, li,
      title: `Level ${li + 1}`, sub: w.name });
  }
  function startDaily(d) {
    if (!dailyCache[d]) {
      screen.innerHTML = `<div class="loading"><div><img src="${SPR(dailySkin(d))}" alt=""><p>Hiding the Shimeji…</p></div></div>`;
      setTimeout(() => {
        const plan = DAILY_PLAN[new Date(d + "T12:00:00").getDay()];
        const g = H.generate(plan[0], { seed: H.hashStr("daily:" + d), minLevel: plan[1], maxLevel: plan[2] });
        dailyCache[d] = { id: "daily-" + d, n: g.n, regions: g.regions, solution: g.solution, diff: g.level, steps: g.steps, techs: g.techs, seed: g.seed };
        startDaily(d);
      }, 30);
      return;
    }
    newGame({ mode: "daily", level: dailyCache[d], skin: dailySkin(d), date: d, title: "Daily", sub: prettyDate(d) });
  }
  function startInfinity(k) {
    const hash = location.hash;
    let ready = false;
    infLevel(k).then((lv) => {
      ready = true;
      if (location.hash !== hash) return; // left while it was being built
      newGame({ mode: "infinity", level: lv, skin: infSkin(k), k, title: `Level ${k}`, sub: "Infinity" });
      infLevel(k + 1); // build the next one while this one is played
    });
    if (!ready) {
      G = null;
      screen.parentElement.style.cssText = tv(INF_THEME);
      screen.innerHTML = `<div class="loading"><div><img src="${SPR(infSkin(k))}" alt=""><p>Hiding the Shimeji…</p></div></div>`;
    }
  }
  /** The tutorial, then `after` (the screen the player was heading to). */
  function startTutorial(after) {
    newGame({ mode: "tutorial", level: TUT_LEVEL, skin: TUT_SKIN, title: "Tutorial", sub: "How to play", after, tut: 0 });
  }
  function endTutorial() {
    P.seenTutorial = true; P.seenHowto = true; save();
    const after = G && G.after;
    go(after && after !== "#tutorial" ? after : "#hub");
  }
  function newGame(cfg) {
    if (!P.seenTutorial && cfg.mode !== "tutorial") return go("#tutorial/" + encodeURIComponent(location.hash || "#hub"));
    const lv = cfg.level, n = lv.n, reg = H.decodeRegions(lv.regions);
    const rand = H.rng(H.hashStr(lv.id || lv.regions));
    const { colors } = C.assign(n, reg, rand); // neighbours get the most different colors (incl. color-blind sim)
    const skins = regionSkins(n, cfg.skin, H.rng(H.hashStr((lv.id || lv.regions) + ":skins"))); // skins[region]
    G = Object.assign({}, cfg, {
      n, reg, colors, skins, ctx: H.makeCtx(n, reg), foundSeen: new Set(),
      solSet: new Set(lv.solution.map((c, r) => r * n + c)),
      cells: new Uint8Array(n * n), bad: new Set(), lives: LIVES, mistakes: 0, hintsUsed: 0,
      undo: [], elapsed: 0, done: false, paused: false, hint: null, showSol: false, lastPop: -1, revived: 0,
      comboFinds: 0, autoEver: false, marked: new Set(), // score inputs (autoEver: Auto ✕ was on during one of your moves)
    });
    if (cfg.mode === "daily" && P.daily[cfg.date]) G.replay = true;
    renderGame();
    if (cfg.mode === "tutorial") { tutCoach(); updateBoard(); }
  }
  function stopTimer() { clearInterval(timer); timer = null; }
  function startTimer() {
    stopTimer();
    timer = setInterval(() => {
      if (!G || G.done || G.paused) return;
      G.elapsed++;
      const t = screen.querySelector(".timer"); if (t) t.textContent = fmt(G.elapsed);
    }, 1000);
  }

  // ---------- game screen ----------
  function renderGame() {
    const { n } = G;
    SND.music("game");
    const d = DIFF[G.level.diff] || DIFF[3];
    screen.parentElement.style.cssText = tv(G.mode === "adventure" ? THEME[G.wi] : G.mode === "daily" ? DAILY_THEME : G.mode === "infinity" ? INF_THEME : THEME[(G.level.seed || 0) % THEME.length]);
    screen.innerHTML = `
      <div class="top game-top">
        <button class="icon-btn" data-act="leave" aria-label="Back">${svg("back")}</button>
        <h1>${G.title}<small><span class="chip ${d[1]}">${d[0]}</span>${G.mode === "daily" ? G.sub + " · " : ""}${n}×${n} · <span class="timer" aria-label="Time">${fmt(G.elapsed)}</span></small></h1>
        <button class="icon-btn" data-act="howto" aria-label="How to play">${svg("help")}</button>
        ${G.mode === "daily" || G.relaxed ? `<span class="relaxed" title="No lives to lose">Relaxed</span>` : `<span class="lives" id="lives" aria-label="Lives left"></span>`}
      </div>
      <div class="status">
        <span class="found" id="found" role="list" aria-label="Shimeji to find"><b class="found-n" id="foundN" aria-live="polite">0/${n}</b>${G.skins.map((k, g) =>
          `<i role="listitem" data-g="${g}" style="--rc:${G.colors[g].hex}" title="${NAMES[k]} · ${G.colors[g].name}"><img src="${SPR(k)}" alt="${NAMES[k]}, ${G.colors[g].name}"></i>`).join("")}</span>
      </div>
      <div class="rules">
        <div class="rule" data-rule="line" role="img" aria-label="1 per row and column" title="1 per row &amp; column">${ruleArt("line")}</div>
        <div class="rule" data-rule="color" role="img" aria-label="1 per color" title="1 per color">${ruleArt("color")}</div>
        <div class="rule" data-rule="touch" role="img" aria-label="Shimeji can't touch" title="Shimeji can't touch">${ruleArt("touch")}</div>
      </div>
      <div class="board-wrap"><div class="board${P.patterns ? " patterns" : ""}" id="board">
        <div class="grid" style="grid-template-columns:repeat(${n},1fr);grid-template-rows:repeat(${n},1fr);--gap:${n >= 9 ? 2 : 3}px">
          ${Array.from({ length: n * n }, (_, i) => { const col = G.colors[G.reg[i]];
            return `<div class="cell" data-i="${i}" data-pat="${col.idx % 7}" style="background-color:${col.hex};--rc:${col.hex}" role="button" aria-label="Row ${((i / n) | 0) + 1}, column ${(i % n) + 1}, ${col.name}"></div>`; }).join("")}
        </div>
      </div></div>
      <div id="hintBox"></div>
      <div class="tools"${G.mode === "tutorial" ? ' hidden' : ""}>
        <button class="tool" data-act="restart"><span class="ic">${svg("restart")}</span>Restart</button>
        <button class="tool" data-act="hint" id="hintBtn"><span class="ic">${svg("bulb")}</span>Hint<span class="badge" id="hintBadge"></span></button>
        <button class="tool${P.autoX ? " on" : ""}" data-act="autox" id="autoBtn"><span class="ic">${svg("auto")}</span>Auto ✕</button>
        <button class="tool" data-act="settings"><span class="ic">${svg("gear")}</span>Settings</button>
      </div>
      <div class="yard" id="yard" aria-hidden="true"></div>`;
    yard.reset();
    bindBoard();
    renderLives();
    updateBoard();
    renderDev();
    startTimer();
  }

  /**
   * The 3 rule chips as tiny boards instead of words:
   *  line  — 4×4, one Shimeji; its row and column glow yellow and hold only ✕
   *  color — 3×3, two colors; one Shimeji, ✕ on the rest of its color
   *  touch — 3×3, Shimeji in the middle; the 8 cells around it are red with ✕
   */
  function ruleArt(kind) {
    const skin = G.skin, plain = "#E6DEF2";
    let n, cell;
    if (kind === "line") {
      n = 4; const q = 6; // row 1, column 2
      cell = (i) => { const on = ((i / 4) | 0) === 1 || i % 4 === 2; return [on ? "#FFD93D" : plain, i === q ? "q" : on ? "x" : ""]; };
    } else if (kind === "color") {
      n = 3; const pink = new Set([0, 1, 3, 6]), q = 3;
      cell = (i) => [pink.has(i) ? "#FF8FD6" : "#9BDB4D", i === q ? "q" : pink.has(i) ? "x" : ""];
    } else {
      n = 3;
      cell = (i) => (i === 4 ? [plain, "q"] : ["#FFB3BC", "x bad"]);
    }
    return `<span class="rart" style="--n:${n}">${Array.from({ length: n * n }, (_, i) => {
      const [bg, m] = cell(i);
      return `<i class="${m}" style="background:${bg}">${m === "q" ? `<img src="${SPR(skin)}" alt="">` : ""}</i>`;
    }).join("")}</span>`;
  }

  function derive() {
    const { ctx, cells } = G, auto = new Uint8Array(ctx.N), conflict = new Set();
    for (let i = 0; i < ctx.N; i++) {
      if (cells[i] !== Q) continue;
      for (const j of ctx.attack[i]) {
        if (cells[j] === Q) { conflict.add(i); conflict.add(j); }
        else if (cells[j] === EMPTY && (P.autoX || G.mode === "tutorial")) auto[j] = 1;
      }
    }
    return { auto, conflict };
  }

  function updateBoard() {
    const board = document.getElementById("board"); if (!board || !G) return;
    const { auto, conflict } = derive();
    G.conflict = conflict;
    const h = G.hint;
    const hl = new Set(h ? h.hl : []), gx = new Set(h ? h.mark || [] : []), gq = new Set(h ? h.place || [] : []);
    const cells = board.querySelectorAll(".cell");
    cells.forEach((el, i) => {
      const s = G.cells[i];
      let html = "";
      const sk = G.skins[G.reg[i]];
      if (s === Q) html = `<img class="shi${i === G.lastPop ? " pop" : ""}" src="${SPR(sk)}" alt="${NAMES[sk]}">`;
      else if (gq.has(i)) html = `<img class="shi ghost" src="${SPR(sk)}" alt="">`;
      else if (s === X) html = `<i class="x${G.bad.has(i) ? " bad" : ""}"></i>`;
      else if (gx.has(i)) html = `<i class="ghost-x"></i>`;
      else if (G.showSol && G.solSet.has(i)) html = `<img class="shi sol" src="${SPR(sk)}" alt="">`;
      else if (auto[i]) html = `<i class="dot"></i>`;
      if (el._h !== html) { el.innerHTML = html; el._h = html; }
      el.className = "cell" + (conflict.has(i) ? " conflict" : "") + (hl.has(i) ? " hl" : h && h.dim ? " dim" : "");
    });
    G.lastPop = -1;
    yard.sync();
    // found strip: a region's Shimeji shows once a Shimeji stands in that color
    const found = new Set();
    G.cells.forEach((s, i) => { if (s === Q) found.add(G.reg[i]); });
    document.querySelectorAll("#found i").forEach((el) => {
      const g = +el.dataset.g, on = found.has(g);
      el.classList.toggle("on", on);
      if (on && !G.foundSeen.has(g)) { el.classList.remove("got"); void el.offsetWidth; el.classList.add("got"); }
    });
    G.foundSeen = found;
    const fn = document.getElementById("foundN"); if (fn) { fn.textContent = `${found.size}/${G.n}`; fn.classList.toggle("all", found.size === G.n); }
    const b = document.getElementById("hintBadge");
    if (b) { b.textContent = P.hints > 0 ? P.hints : "AD"; b.className = "badge" + (P.hints > 0 ? "" : " ad"); }
    const a = document.getElementById("autoBtn"); if (a) a.classList.toggle("on", P.autoX);
    renderHintBox();
  }

  function renderLives(losing) {
    const el = document.getElementById("lives"); if (!el) return;
    el.innerHTML = Array.from({ length: LIVES }, (_, k) => LIFE(k >= G.lives ? (k === losing ? "losing" : "lost") : "")).join("");
  }

  // ---------- input: tap cycles empty → ✕ → Shimeji → empty; drag paints ✕ (or erases ✕) ----------
  function bindBoard() {
    const board = document.getElementById("board");
    let drag = null;
    const cellAt = (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const c = el && el.closest(".cell");
      return c && board.contains(c) ? +c.dataset.i : -1;
    };
    board.addEventListener("pointerdown", (e) => {
      if (G.done) return;
      const i = cellAt(e); if (i < 0) return;
      if (G.mode === "tutorial" && !tutAllows(i, false)) return;
      board.setPointerCapture(e.pointerId);
      drag = { start: i, from: G.cells[i], moved: false, mode: null, seen: new Set([i]), snap: G.cells.slice() };
    });
    board.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const i = cellAt(e); if (i < 0 || drag.seen.has(i)) return;
      if (G.mode === "tutorial") { const st = tutStep(); if (st && !st.free && !(st.drag && st.target.includes(i))) return; }
      if (!drag.moved) {
        drag.moved = true;
        drag.mode = drag.from === X ? "erase" : "mark";
        drag.k = 1;
        SND.play("pickup"); lastTick = performance.now(); // the start cell is covered by the pick-up sound
        paint(drag.start, drag.mode);
      }
      drag.seen.add(i); if (paint(i, drag.mode)) tick(drag.mode, drag.k++); updateBoard();
    });
    const end = () => {
      if (!drag) return;
      const d = drag; drag = null;
      if (!d.moved) return tap(d.start);
      if (String(d.snap) !== String(G.cells)) { G.undo.push(d.snap); changed(); }
    };
    board.addEventListener("pointerup", end);
    board.addEventListener("pointercancel", end);
  }
  /** Returns true when the cell changed (so the drag ticks only on real changes). */
  function paint(i, mode) {
    if (mode === "mark" && G.cells[i] === EMPTY) { G.cells[i] = X; G.marked.add(i); return true; }
    if (mode === "erase" && G.cells[i] === X && !G.bad.has(i)) { G.cells[i] = EMPTY; return true; }
    return false;
  }
  // Tap 1: ✕. Tap 2: search the cell, once. A Shimeji found stays (it can't be taken out and found again for another
  // combo), a wrong guess leaves a locked red ✕. Only plain ✕ go on and off (drag over them to clear).
  function tap(i) {
    const s = G.cells[i], snap = G.cells.slice();
    if (s === EMPTY) { G.cells[i] = X; G.marked.add(i); tick("mark"); }
    else if (s === X) {
      if (G.bad.has(i)) { SND.play("rule"); return toast("No Shimeji here, you already checked!"); }
      return placeShimeji(i, snap);
    } else return; // Q: already found
    G.undo.push(snap); changed();
  }
  function brokenRule(i) {
    const { ctx, cells, n } = G;
    for (const j of ctx.attack[i]) {
      if (cells[j] !== Q) continue;
      if (((i / n) | 0) === ((j / n) | 0) || i % n === j % n) return "line";
      if (G.reg[i] === G.reg[j]) return "color";
      return "touch";
    }
    return null;
  }
  function flashRule(rule) {
    const el = screen.querySelector(`.rule[data-rule="${rule}"]`); if (!el) return;
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
    setTimeout(() => el.classList.remove("flash"), 900);
  }
  function placeShimeji(i, snap) {
    const rule = brokenRule(i);
    if (G.mode === "tutorial" && !G.solSet.has(i)) {
      G.bad.add(i); G.cells[i] = X; G.mistakes++;
      SND.play("wrong");
      const el = document.querySelector(`.cell[data-i="${i}"]`);
      if (el) el.classList.add("wrong");
      if (rule) flashRule(rule);
      renderLives(G.lives - 1); setTimeout(() => renderLives(), 1400); // the Mooshi gets dizzy, then comes back: practice
      if (tutStep() && tutStep().want === "wrong") G.tut++;
      G.undo.push(snap);
      setTimeout(changed, 450);
      return;
    }
    if (!G.solSet.has(i)) {
      // a wrong guess becomes a locked red ✕ (Daily and relaxed boards: no life lost)
      const relaxed = G.mode === "daily" || G.relaxed;
      if (!relaxed) G.lives--;
      G.mistakes++; G.bad.add(i);
      SND.play("wrong"); buzz("wrong"); G.combo = 0;
      const el = document.querySelector(`.cell[data-i="${i}"]`);
      if (el) { el.classList.add("wrong"); }
      if (rule) flashRule(rule); else toast("No Shimeji hiding here!");
      if (!relaxed) renderLives(G.lives);
      setTimeout(updateBoard, 450);
      if (!relaxed && G.lives <= 0) setTimeout(showLose, 700);
      renderDev();
      return;
    }
    G.cells[i] = Q; G.lastPop = i;
    if (rule) { flashRule(rule); SND.play("rule"); } else foundSound();
    scoreFind(!rule && G.solSet.has(i));
    G.undo.push(snap); changed();
  }
  function changed() {
    G.hint = null;
    if (P.autoX) G.autoEver = true; // the +40% bonus needs Auto ✕ off for every move
    if (G.mode === "tutorial") tutCoach();
    updateBoard();
    checkWin();
  }

  // ---------- tutorial coach ----------
  const tutStep = () => (G && G.mode === "tutorial" ? TUT_STEPS[G.tut] : null);
  /** Moves past the current step once its goal is met, then shows the coach bubble for the step it lands on. */
  function tutCoach() {
    let st = tutStep();
    const met = (st) => (st.want === "q" && st.target.every((i) => G.cells[i] === Q)) || (st.want === "x" && st.target.every((i) => G.cells[i] === X));
    while (st && st.want && st.want !== "wrong" && met(st)) { G.tut++; st = tutStep(); SND.play("reward"); }
    if (!st) return;
    const color = (g) => `<b>${G.colors[g].name}</b>`;
    G.hint = { coach: true, title: st.title, msg: st.msg(color), hl: st.hl || [], dim: !st.free, next: st.next, step: G.tut };
  }
  /** Is a tap / drag on cell i allowed right now? Wrong cells pulse the target instead. */
  function tutAllows(i, drag) {
    const st = tutStep(); if (!st || st.free) return true;
    if (st.target && st.target.includes(i) && (!drag || st.drag)) return true;
    if (st.next) return false;
    const el = document.querySelector(`.cell[data-i="${(st.target || [])[0]}"]`);
    if (el) { el.classList.remove("nudge"); void el.offsetWidth; el.classList.add("nudge"); }
    return false;
  }
  function checkWin() {
    const q = G.cells.reduce((a, s) => a + (s === Q ? 1 : 0), 0);
    if (q === G.n && !G.conflict.size) win();
  }

  // ---------- yard: found Shimeji hop out of their cell, land on the ground (top edge of the toolbar) and stroll ----------
  // The Shimeji also stays in its cell, so the board still reads. Only right finds (solution cells) come out; taking a
  // Shimeji off the board sends its walker away. One rAF loop for all walkers, transforms only; it stops with no walkers.
  const yard = (() => {
    const W = 42, GRAVITY = 1800; // walker size (px), px/s²
    let walkers = new Map(), raf = 0, last = 0; // cell → walker
    const el = () => document.getElementById("yard");
    /** y of the ground inside the yard: the toolbar's top edge (screen bottom in the tutorial, which has no toolbar). */
    function groundY() {
      const y = el(), t = screen.querySelector(".tools:not([hidden])"), yr = y.getBoundingClientRect();
      return (t ? t.getBoundingClientRect().top + 6 : yr.bottom - 18) - yr.top;
    }
    function frame(w, f) {
      const src = SPR(w.skin, FULL.includes(w.skin) ? f : "stand");
      if (w.img.dataset.f !== src) { w.img.src = src; w.img.dataset.f = src; }
    }
    function spawn(i) {
      const y = el(), cell = document.querySelector(`.cell[data-i="${i}"]`); if (!y || !cell) return;
      const yr = y.getBoundingClientRect(), cr = cell.getBoundingClientRect();
      const node = document.createElement("div"); node.className = "walker";
      const img = document.createElement("img"); img.alt = ""; node.appendChild(img); y.appendChild(node);
      const vx = (Math.random() < 0.5 ? -1 : 1) * (50 + Math.random() * 90);
      const w = { i, skin: G.skins[G.reg[i]], node, img, phase: "air", bounced: false, t: 0, until: 0, bob: Math.random() * 6,
        x: cr.left - yr.left + cr.width / 2 - W / 2, y: cr.top - yr.top + cr.height - W, s: Math.min(1, cr.width / W),
        vx, vy: -520 - Math.random() * 140, dir: vx < 0 ? -1 : 1, speed: 26 + Math.random() * 22 };
      frame(w, "air");
      walkers.set(i, w); draw(w); start();
    }
    function draw(w) {
      const hop = w.phase === "party" ? Math.abs(Math.sin(w.bob)) * 14 : w.phase === "walk" && !FULL.includes(w.skin) ? Math.abs(Math.sin(w.bob)) * 4 : 0;
      w.node.style.transform = `translate(${w.x.toFixed(1)}px, ${(w.y - hop).toFixed(1)}px) scale(${(w.dir * w.s).toFixed(3)}, ${w.s.toFixed(3)})`;
    }
    function step(now) {
      raf = 0;
      const y = el(); if (!y || !walkers.size) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
      const ground = groundY() - W, maxX = y.clientWidth - W - 6;
      for (const w of walkers.values()) {
        w.t += dt;
        if (w.phase === "air") {
          w.vy += GRAVITY * dt; w.x += w.vx * dt; w.y += w.vy * dt; w.s = Math.min(1, w.s + dt * 2.5);
          if (w.x < 6 || w.x > maxX) { w.vx = -w.vx; w.dir = -w.dir; w.x = Math.max(6, Math.min(maxX, w.x)); }
          if (w.y >= ground && w.vy > 0) {
            w.y = ground;
            if (!w.bounced) { // one small bounce, with a squash
              w.bounced = true; w.vy = -w.vy * 0.28; w.vx *= 0.5;
              w.node.classList.add("land"); setTimeout(() => w.node.classList.remove("land"), 220);
            } else { w.phase = w.partyNext ? "party" : "walk"; w.s = 1; w.until = w.t + 1.5 + Math.random() * 3; }
          }
        } else if (w.phase === "walk") {
          w.y = ground; w.x += w.dir * w.speed * dt; w.bob += dt * 9;
          if (w.x < 6 || w.x > maxX) { w.dir = -w.dir; w.x = Math.max(6, Math.min(maxX, w.x)); }
          frame(w, Math.floor(w.t * 4) % 2 ? "w1" : "w2");
          if (w.t > w.until) { w.phase = "rest"; w.until = w.t + 0.8 + Math.random() * 2.2; frame(w, Math.random() < 0.35 ? "sit" : "stand"); }
        } else if (w.phase === "rest") {
          w.y = ground;
          if (w.t > w.until) { w.phase = "walk"; w.until = w.t + 1.5 + Math.random() * 3.5; if (Math.random() < 0.5) w.dir = -w.dir; }
        } else { // party (win)
          w.y = ground; w.bob += dt * 7; frame(w, "stand");
        }
        draw(w);
      }
      start();
    }
    function start() { if (!raf && walkers.size) { last = performance.now(); raf = requestAnimationFrame(step); } }
    function remove(i) {
      const w = walkers.get(i); if (!w) return;
      walkers.delete(i); w.node.classList.add("bye"); setTimeout(() => w.node.remove(), 300);
    }
    return {
      /** Match the walkers to the Shimeji standing on solution cells. */
      sync() {
        if (!G || !el()) return;
        if (!P.walkers) { for (const i of [...walkers.keys()]) remove(i); return; }
        for (const i of [...walkers.keys()]) if (G.cells[i] !== Q) remove(i);
        G.cells.forEach((c, i) => { if (c === Q && G.solSet.has(i) && !walkers.has(i)) spawn(i); });
      },
      reset() { cancelAnimationFrame(raf); raf = 0; walkers = new Map(); },
      party() { for (const w of walkers.values()) { w.bob = Math.random() * 3; if (w.phase === "air") w.partyNext = true; else w.phase = "party"; } },
    };
  })();

  // ---------- hints ----------
  function onHint(free) {
    if (G.done) return;
    if (G.hint && !free) { G.hint = null; return updateBoard(); }
    if (free) return showHint(true);
    if (P.hints <= 0) return fakeAd("Watch to get 1 hint", () => { P.hints++; save(); showHint(); });
    showHint();
  }
  function showHint(free) {
    const h = computeHint();
    if (!h) return toast("Nothing to hint: check your marks");
    if (!free) { P.hints--; G.hintsUsed++; save(); }
    G.hint = h; updateBoard(); renderDev();
    SND.play("hint");
  }
  function computeHint() {
    const { cells, solSet, ctx, n } = G;
    for (let i = 0; i < ctx.N; i++) if (cells[i] === Q && !solSet.has(i))
      return { title: "Wrong spot", msg: "This Shimeji is in the wrong spot. Take it out and look again.", hl: [i], remove: [i] };
    for (let i = 0; i < ctx.N; i++) if (cells[i] === X && solSet.has(i))
      return { title: "Look under this ✕", msg: "A Shimeji is hiding under this ✕. Clear it and think again.", hl: [i], clear: [i] };
    const { auto } = derive();
    const st = Uint8Array.from(cells, (s, i) => (s === Q ? Q : s === X || auto[i] ? X : EMPTY));
    const s = H.findStep(ctx, st, 5);
    if (!s || s.contradiction) return null;
    const color = (g) => `<b>${G.colors[g].name}</b>`;
    const unit = (u) => u.kind === "row" ? `row ${u.idx + 1}` : u.kind === "col" ? `column ${u.idx + 1}` : `the ${color(u.idx)} area`;
    const kindWord = (k) => (k === "col" ? "column" : k);
    let msg;
    switch (s.tech) {
      case "attack": msg = "Nothing else can hide in a Shimeji's row, column or color, or in the 8 cells touching it."; break;
      case "single": msg = `Only one free cell is left in ${unit(s.unit)}. A Shimeji must be hiding there.`; break;
      case "confine":
        msg = s.unit.kind === "region"
          ? `Every free cell of ${unit(s.unit)} is in ${kindWord(s.line.kind)} ${s.line.idx + 1}. Its Shimeji will use that ${kindWord(s.line.kind)}, so the rest of it is empty.`
          : `All free cells of ${unit(s.unit)} are ${color(s.line.idx)}. That Shimeji takes the ${color(s.line.idx)} area, so the rest of ${color(s.line.idx)} is empty.`;
        break;
      case "block": msg = `A Shimeji here would cover every free cell of ${unit(s.unit)}, leaving it nowhere to hide. So this cell is empty.`; break;
      case "pigeon": {
        const lines = s.lines.map((l) => (s.lineKind === "region" ? color(l) : l + 1)).join(", ");
        msg = s.groupKind === "region"
          ? `These ${s.k} colors fit only inside ${kindWord(s.lineKind)}s ${lines}. They fill those ${s.k} ${kindWord(s.lineKind)}s, so every other cell there is empty.`
          : `These ${s.k} ${kindWord(s.groupKind)}s can only use the colors ${lines}. So the rest of those colors is empty.`;
        break;
      }
      case "trial": msg = "If a Shimeji hid here, you'd soon run out of room somewhere else. So this cell is empty."; break;
    }
    const hl = s.tech === "block" ? [s.cell].concat(s.focus) : s.tech === "single" ? s.unit.cells : s.focus;
    return { title: TECH_NAME[s.tech], tech: s.tech, level: s.level, msg, hl, place: s.place, mark: s.mark, dim: true };
  }
  function renderHintBox() {
    const box = document.getElementById("hintBox"); if (!box) return;
    const h = G && G.hint;
    if (!h) { box.innerHTML = ""; return; }
    if (h.coach) {
      box.innerHTML = `<div class="hint coach" role="status"><img class="hint-face" src="${SPR(G.skin)}" alt=""><h4>${h.title}<small>${h.step + 1}/${TUT_STEPS.length}</small></h4><p>${h.msg}</p>
        <div class="row"><button class="btn btn-soft" data-act="tut-skip">Skip</button>${h.next ? `<button class="btn btn-brand" data-act="tut-next">Next</button>` : ""}</div></div>`;
      return;
    }
    box.innerHTML = `<div class="hint" role="status"><img class="hint-face" src="${SPR(G.skins[G.reg[(h.place && h.place[0]) ?? h.hl[0]]])}" alt=""><h4>${h.title}</h4><p>${h.msg}</p>
      <div class="row"><button class="btn btn-soft" data-act="hint-close">Got it</button><button class="btn btn-brand" data-act="hint-apply">Do it for me</button></div></div>`;
  }
  function applyHint() {
    const h = G.hint; if (!h) return;
    const snap = G.cells.slice();
    for (const i of h.remove || []) G.cells[i] = EMPTY;
    for (const i of h.clear || []) G.cells[i] = EMPTY;
    for (const i of h.mark || []) if (G.cells[i] === EMPTY) G.cells[i] = X;
    for (const i of h.place || []) { G.cells[i] = Q; G.lastPop = i; }
    if ((h.place || []).length) foundSound(); else if ((h.mark || []).length) tick("mark"); else tick("erase");
    G.combo = 0; // help breaks the streak
    G.undo.push(snap); changed();
  }

  // ---------- end states ----------
  function confetti() {
    const c = document.createElement("div"); c.className = "confetti";
    const cols = ["#8B34D6", "#FFB21E", "#22C7E8", "#FF5FA2", "#8FD16A"];
    c.innerHTML = Array.from({ length: 60 }, (_, k) => `<i style="left:${Math.random() * 100}%;background:${cols[k % 5]};animation-delay:${Math.random() * .5}s;transform:rotate(${Math.random() * 360}deg)"></i>`).join("");
    layer.appendChild(c); setTimeout(() => c.remove(), 2600);
  }
  function win() {
    G.done = true; G.hint = null; updateBoard();
    if (G.mode === "tutorial") {
      SND.play("win", { delay: 0.25 });
      document.getElementById("board").classList.add("win");
      confetti();
      P.seenTutorial = true; P.seenHowto = true; save();
      return setTimeout(() => sheet(`
        <div class="win-art">${BURST}<img src="${SPR(G.skin, "sit")}" alt=""></div>
        <h2 class="ink">You're ready!</h2>
        <p class="sub">1 per row and column, 1 per color, and Shimeji never touch. That's all there is to it.</p>
        <div class="actions"><button class="btn btn-brand block" data-act="tut-done">Let's play</button></div>`, { locked: true }), 1100);
    }
    SND.duck(0.15, 3.2); SND.play("win", { delay: 0.25 }); buzz("win");
    const board = document.getElementById("board");
    board.classList.add("win");
    yard.party();
    board.insertAdjacentHTML("beforeend", `<div class="pow" aria-hidden="true">${BURST}<span>FOUND 'EM!</span></div>`);
    confetti();
    const res = { time: G.elapsed, mistakes: G.mistakes, hints: G.hintsUsed };
    scoreWin(res);
    if (G.mode === "adventure") {
      const id = G.level.id, first = !P.stars[id];
      const k = G.mistakes + G.hintsUsed === 0 ? 3 : G.mistakes + G.hintsUsed <= 2 ? 2 : 1;
      res.stars = k; res.better = k > (P.stars[id] || 0);
      P.stars[id] = Math.max(P.stars[id] || 0, k);
      P.best[id] = Math.min(P.best[id] || 1e9, G.elapsed);
      const w = DATA.worlds[G.wi];
      if (first) { res.energy = w.reward; P.energy += w.reward; }
      if (worldDone(w) && !P.skins.includes(w.skin)) { P.skins.push(w.skin); res.skin = w.skin; }
    } else if (G.mode === "infinity") {
      const k = G.mistakes + G.hintsUsed === 0 ? 3 : G.mistakes + G.hintsUsed <= 2 ? 2 : 1;
      res.stars = k; P.inf.stars[G.k] = Math.max(P.inf.stars[G.k] || 0, k);
      if (P.inf.next === G.k) { P.inf.next = G.k + 1; res.energy = 5 * (G.n - 3); P.energy += res.energy; }
    } else if (G.mode === "daily" && !G.replay) {
      P.daily[G.date] = { time: G.elapsed };
      if (G.date === today()) {
        const y = new Date(); y.setDate(y.getDate() - 1);
        P.streak = { count: P.streak.last === isoDate(y) ? P.streak.count + 1 : P.streak.last === today() ? P.streak.count : 1, last: today() };
        res.energy = 25 + Math.min(P.streak.count, 7) * 5; P.energy += res.energy;
      }
    }
    save(); renderDev();
    setTimeout(() => showWin(res), 1300);
  }
  /** Board key for best scores and the percentile: one per Adventure level, Daily date and Infinity level. */
  function boardKey() {
    if (G.mode === "adventure") return "adv_" + G.level.id;
    if (G.mode === "daily") return "daily_" + G.date;
    if (G.mode === "infinity") return "inf_" + G.k;
    return null;
  }
  function scoreWin(res) {
    const lv = G.level;
    res.score = S.score({ n: G.n, diff: lv.diff, steps: lv.steps, time: G.elapsed, mistakes: G.mistakes, hints: G.hintsUsed,
      comboFinds: G.comboFinds, autoOff: !G.autoEver, marks: [...G.marked].filter((i) => !G.solSet.has(i)).length });
    const key = boardKey();
    if (!key) return;
    const prev = P.scores[key] || 0;
    res.best = Math.max(prev, res.score.total);
    res.newBest = res.score.total > prev && prev > 0;
    P.scores[key] = res.best;
    // Prototype only: made-up players. The app reads the real histogram from Firestore (GDD §6.4).
    res.beat = S.percentile(fakeHistogram(key, res.score.base), res.best, false);
  }
  /** 300 pretend players for a board, the same every time: best scores around 85% of the base (sd 35%). */
  function fakeHistogram(key, base) {
    const rand = H.rng(H.hashStr("players:" + key)), h = { total: 0, b: {} };
    for (let p = 0; p < 300; p++) {
      const g = Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand());
      const sc = Math.max(base * 0.1, Math.min(base * 2.2, base * (0.85 + 0.35 * g)));
      const k = S.bucketOf(sc); h.b[k] = (h.b[k] || 0) + 1; h.total++;
    }
    return h;
  }
  function scoreBlock(res) {
    const sc = res.score; if (!sc) return "";
    const rows = [["Base", sc.base, `${G.n}×${G.n} · ${TECH_LEVEL[G.level.diff]}`], ["Speed", sc.time], ["Combo", sc.combo], ["Auto ✕ off", sc.noAuto],
      ["Lives lost", sc.fish], ["Hints", sc.hints], ["Your ✕ marks", sc.marks]].filter(([, v], k) => k === 0 || v);
    return `<div class="score-card">
        <div class="score-top"><span>Score</span><b class="ink" data-count="${sc.total}">${sc.total}</b>${res.newBest ? `<em>New best!</em>` : res.best > sc.total ? `<small>Best ${res.best}</small>` : ""}</div>
        ${res.beat != null ? `<div class="beat">You beat <b>${res.beat}%</b> of players<small>demo numbers · the app asks the server</small></div>` : ""}
        <details><summary>How it adds up</summary><table>${rows.map(([k, v, note]) => `<tr><td>${k}${note ? `<small>${note}</small>` : ""}</td><td class="${v < 0 ? "neg" : ""}">${v > 0 && k !== "Base" ? "+" : ""}${v}</td></tr>`).join("")}</table></details>
      </div>`;
  }
  function showWin(res) {
    const others = G.skins.filter((k) => k !== G.skin);
    const parade = [others[0], G.skin, others[1]].map((s, k) => `<img src="${SPR(s, FULL.includes(s) ? (k === 1 ? "sit" : "w1") : "stand")}" alt="">`).join("");
    const hasNext = G.mode === "infinity" || (G.mode === "adventure" && (G.li + 1 < DATA.worlds[G.wi].levels.length || DATA.worlds[G.wi + 1]));
    sheet(`
      <div class="win-art">${BURST}${parade}</div>
      <h2 class="ink">You found all ${G.n}!</h2>
      <div class="found-all">${G.skins.map((k, g) => `<i style="--rc:${G.colors[g].hex}"><img src="${SPR(k)}" alt="${NAMES[k]}"></i>`).join("")}</div>
      <p class="sub">${G.mode === "daily" ? `Daily puzzle · ${prettyDate(G.date)}` : `${G.sub} · ${G.title}`}</p>
      ${res.stars ? `<div class="big-stars">${stars3(res.stars)}</div>` : ""}
      ${scoreBlock(res)}
      <div class="stats"><div><b>${fmt(res.time)}</b>Time</div><div><b>${res.mistakes}</b>Lives lost</div><div><b>${res.hints}</b>Hints</div></div>
      ${res.energy ? `<div class="reward"><img src="${V2("ic_energy_bolt")}" alt=""> +${res.energy} energy</div>` : ""}
      ${G.mode === "daily" && !G.replay && G.date === today() ? `<div class="reward">${svg("flame")} ${P.streak.count}-day streak</div>` : ""}
      ${res.skin ? `<div class="unlock"><img src="${SPR(res.skin)}" alt=""><div><b>${NAMES[res.skin]} joined you!</b>World cleared. ${NAMES[res.skin]} can now walk on your screen.</div></div>` : ""}
      <div class="actions">
        ${hasNext ? `<button class="btn btn-brand block" data-act="next">Next level</button>` : ""}
        <button class="btn btn-soft block" data-act="${G.mode === "adventure" ? "map" : "hub"}">${G.mode === "adventure" ? "World map" : "Done"}</button>
      </div>`, { locked: true });
    for (let k = 0; k < (res.stars || 0); k++) SND.play("star" + (k + 1), { delay: 0.35 + k * 0.28 });
    const num = layer.querySelector(".score-top b[data-count]");
    if (num && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const end = +num.dataset.count, t0 = performance.now();
      const step = (t) => { const k = Math.min(1, (t - t0) / 900); num.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    if (res.energy || res.skin) SND.play("reward", { delay: 0.45 + (res.stars || 0) * 0.28 });
  }
  function showLose() {
    const sk = G.skin;
    SND.duck(0.2, 2.5); SND.play("lose");
    sheet(`
      <div class="lose-art">${BURST}<img src="${SPR(sk, FULL.includes(sk) ? "dizzy" : "stand")}" alt=""></div>
      <h2 class="ink">Out of lives!</h2>
      <p class="sub">The Shimeji are hungry. Feed them and keep looking. Your marks stay on the board.</p>
      <div class="actions">
        <button class="btn btn-brand block" data-act="revive-ad">Watch ad · +3 lives</button>
        <button class="btn btn-soft block" data-act="revive-energy" ${P.energy < REVIVE_ENERGY ? "disabled" : ""}><img src="${V2("ic_energy_bolt")}" alt="" style="width:20px"> ${REVIVE_ENERGY} energy · +3 lives</button>
        <button class="btn block" data-act="restart">Restart level</button>
      </div>`, { locked: true });
  }
  function revive() { closeLayer(); G.lives = LIVES; G.revived++; renderLives(); renderDev(); }

  function miniBoard(colors, items) {
    return `<div class="mini" style="grid-template-columns:repeat(4,1fr)">${colors.map((c, i) => {
      const it = items[i];
      return `<i class="${it ? it[1] || "" : ""}" data-pat="${c % 7}" style="background-color:${PALETTE[c][1]};--rc:${PALETTE[c][1]}">${it ? (it[0] === "q" ? `<img src="${SPR(ALL_SKINS[(c * 5) % ALL_SKINS.length])}" alt="">` : `<span class="x"></span>`) : ""}</i>`;
    }).join("")}</div>`;
  }
  function showHowto() {
    const R1 = miniBoard([5, 5, 2, 2, 5, 5, 2, 2, 3, 3, 4, 4, 3, 3, 4, 4], { 1: ["q", "bad"], 3: ["q", "bad"] });
    const R2 = miniBoard([0, 4, 4, 4, 0, 4, 4, 4, 0, 0, 0, 4, 4, 4, 4, 4], { 0: ["q", "bad"], 10: ["q", "bad"] });
    const R3 = miniBoard([1, 1, 3, 3, 1, 1, 3, 3, 3, 3, 6, 6, 3, 3, 6, 6], { 5: ["q", "bad"], 10: ["q", "bad"] });
    const R4 = miniBoard([7, 7, 7, 2, 7, 7, 2, 2, 4, 4, 4, 2, 4, 4, 2, 2], { 0: ["x"], 1: ["x"], 2: ["x"], 3: ["q", "ok"], 6: ["x"], 7: ["x"] });
    sheet(`
      <h2 class="ink">How to play</h2>
      <p class="sub">${G ? G.n : "Every"} Shimeji are hiding on the board. Find them all!</p>
      <div class="rule-card">${R1}<div><b>1 per row &amp; column</b><span>Each row and each column hides exactly one Shimeji.</span></div></div>
      <div class="rule-card">${R2}<div><b>1 per color</b><span>Each color area hides exactly one Shimeji too.</span></div></div>
      <div class="rule-card">${R3}<div><b>Shimeji can't touch</b><span>Not side by side, and not corner to corner.</span></div></div>
      <div class="rule-card">${R4}<div><b>Tap to search</b><span>Tap once: ✕ (empty). Tap again: Shimeji. Drag to ✕ many cells. A wrong Shimeji costs a life.</span></div></div>
      <p class="score-note"><b>Score:</b> bigger and harder boards are worth more. Be quick, keep your lives, skip hints. Playing with Auto ✕ off from the start gives +40%, and every ✕ you place yourself costs a little.</p>
      <button class="assist" data-act="patterns" role="switch" aria-checked="${P.patterns}">
        <span class="mini sw${P.patterns ? " patterns" : ""}" style="grid-template-columns:repeat(3,1fr)">${[0, 3, 6].map((c) => `<i data-pat="${c % 7}" style="background-color:${PALETTE[c][1]}"></i>`).join("")}</span>
        <span><b>Color patterns</b><small>Adds a pattern to each color, for color-blind players</small></span>
        <span class="toggle${P.patterns ? " on" : ""}"></span>
      </button>
      <div class="actions"><button class="btn btn-brand block" data-act="close">Let's find them</button>
        ${G && G.mode === "tutorial" ? "" : `<button class="btn btn-soft block" data-act="tutorial">Play the tutorial again</button>`}</div>`);
    SND.play("sheet");
  }
  function showSettings() {
    sheet(`
      <h2 class="ink">Settings</h2>
      ${soundToggle("music", "note", "Music", "Calm music while you play")}
      ${soundToggle("sfx", "sound", "Sound effects", "Taps, found chimes, win jingle")}
      ${switchRow("set-vibrate", "vibe", "Vibration", navigator.vibrate ? "A light buzz when you mark, find or miss" : "A light buzz on phones (not on this device)", P.vibrate)}
      ${switchRow("set-walkers", "walk", "Shimeji walk out", "Found Shimeji hop out and stroll above the buttons", P.walkers)}
      <div class="actions"><button class="btn btn-brand block" data-act="close">Done</button></div>`);
    SND.play("sheet");
  }
  function switchRow(act, icon, title, sub, on) {
    return `<button class="assist" data-act="${act}" role="switch" aria-checked="${on}">
        <span class="snd-ic">${svg(icon)}</span>
        <span><b>${title}</b><small>${sub}</small></span>
        <span class="toggle${on ? " on" : ""}"></span>
      </button>`;
  }
  function flipSwitch(b, on) { b.setAttribute("aria-checked", on); b.querySelector(".toggle").classList.toggle("on", on); }
  function soundToggle(key, icon, title, sub) {
    const on = SND.settings[key];
    return `<button class="assist" data-act="snd-${key}" role="switch" aria-checked="${on}">
        <span class="snd-ic">${svg(icon)}</span>
        <span><b>${title}</b><small>${sub}</small></span>
        <span class="toggle${on ? " on" : ""}"></span>
      </button>`;
  }

  // ---------- actions ----------
  const UI_TAP = new Set(["exit", "hub", "daily", "infinity", "tutorial", "tut-next", "tut-skip", "tut-done", "settings", "set-vibrate", "set-walkers", "world", "level", "close", "leave", "map", "next", "autox", "patterns", "snd-sfx", "snd-music", "hint-close"]);
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const a = b.dataset.act;
    if (UI_TAP.has(a)) SND.play("tap");
    switch (a) {
      case "exit": return toast("Back to Mooshi Home");
      case "hub": return go("#hub");
      case "daily": return go("#daily/" + today());
      case "infinity": return go("#infinity");
      case "tutorial": return go("#tutorial/" + encodeURIComponent(G ? location.hash : "#hub"));
      case "tut-next": G.tut++; tutCoach(); return updateBoard();
      case "tut-skip": case "tut-done": return endTutorial();
      case "world": return worldUnlocked(+b.dataset.w) ? go("#world/" + (+b.dataset.w + 1)) : toast(`Finish ${DATA.worlds[+b.dataset.w - 1].name} first`);
      case "level": {
        const w = DATA.worlds[+b.dataset.w];
        return levelUnlocked(w, +b.dataset.l) ? go("#play/" + w.levels[+b.dataset.l].id) : toast("Clear the previous level first");
      }
      case "howto": return showHowto();
      case "settings": return showSettings();
      case "set-vibrate": P.vibrate = !P.vibrate; save(); flipSwitch(b, P.vibrate); return buzz("found");
      case "set-walkers": P.walkers = !P.walkers; save(); flipSwitch(b, P.walkers); return yard.sync();
      case "close": return closeLayer();
      case "leave": return G && G.mode === "tutorial" ? endTutorial() : go(G && G.mode === "adventure" ? "#world/" + (G.wi + 1) : "#hub");
      case "map": return go("#world/" + (G.wi + 1));
      case "next": {
        if (G.mode === "infinity") return go("#infinity/" + (G.k + 1));
        const w = DATA.worlds[G.wi];
        if (G.li + 1 < w.levels.length) return go("#play/" + w.levels[G.li + 1].id);
        return go("#world/" + (G.wi + 2));
      }
      case "restart":
        SND.play("undo", { rate: 0.8 });
        closeLayer();
        Object.assign(G, { cells: new Uint8Array(G.n * G.n), bad: new Set(), lives: LIVES, mistakes: 0, hintsUsed: 0, undo: [], elapsed: 0, done: false, hint: null, combo: 0, bestCombo: 0,
          comboFinds: 0, autoEver: false, marked: new Set() });
        return renderGame();
      case "hint": return onHint();
      case "hint-close": G.hint = null; return updateBoard();
      case "hint-apply": return applyHint();
      case "autox":
        P.autoX = !P.autoX; save();
        if (G && !G.done && G.mode !== "tutorial") {
          if (P.autoX && !G.autoEver) toast("Auto ✕ on: no +40% bonus once you make a move");
          else if (!P.autoX && !G.autoEver) toast("Auto ✕ off: +40% score bonus if it stays off");
          else if (!P.autoX) toast("Auto ✕ off (the bonus needs it off from your first move)");
        }
        return updateBoard();
      case "patterns": {
        P.patterns = !P.patterns; save();
        document.getElementById("board")?.classList.toggle("patterns", P.patterns);
        b.setAttribute("aria-checked", P.patterns);
        b.querySelector(".toggle").classList.toggle("on", P.patterns);
        b.querySelector(".sw").classList.toggle("patterns", P.patterns);
        return;
      }
      case "snd-sfx": case "snd-music": {
        const key = a.slice(4), on = !SND.settings[key];
        key === "sfx" ? SND.setSfx(on) : SND.setMusic(on);
        b.setAttribute("aria-checked", on); b.querySelector(".toggle").classList.toggle("on", on);
        if (on && key === "sfx") SND.play("tap");
        return renderDev();
      }
      case "revive-ad": return fakeAd("Watch to get 3 lives", revive);
      case "revive-energy": P.energy -= REVIVE_ENERGY; save(); return revive();
    }
  });

  // ---------- designer panel ----------
  function renderDev() {
    if (!dev || getComputedStyle(dev).display === "none") return;
    const lv = G && G.level;
    const techs = lv && lv.techs ? Object.entries(lv.techs).map(([k, v]) => `<span class="tech">${TECH_NAME[k]} ×${v}</span>`).join("") : "";
    dev.innerHTML = `
      <h2>Hide &amp; Seek · designer panel</h2>
      <p>Prototype for <code>docs/HIDE_AND_SEEK_GDD.md</code>. Not part of the app UI.</p>
      ${lv ? `<h3>This puzzle</h3>
      <table>
        <tr><td>Id</td><td><code>${lv.id}</code></td></tr>
        <tr><td>Size</td><td>${lv.n}×${lv.n}</td></tr>
        <tr><td>Difficulty</td><td>${DIFF[lv.diff][0]} · ${TECH_LEVEL[lv.diff]}</td></tr>
        <tr><td>Logic steps</td><td>${lv.steps}</td></tr>
        <tr><td>Mode</td><td>${G.mode}${G.relaxed ? " (relaxed)" : ""}</td></tr>
        <tr><td>Lives / mistakes</td><td>${G.mode === "daily" || G.relaxed ? "—" : G.lives} / ${G.mistakes}${G.revived ? ` · revived ${G.revived}×` : ""}</td></tr>
        <tr><td>Hints used</td><td>${G.hintsUsed}</td></tr>
        <tr><td>Combo / best</td><td>${G.combo || 0} / ${G.bestCombo || 0}</td></tr>
        <tr><td>Score inputs</td><td>combo finds ${G.comboFinds || 0} · Auto ✕ ${G.autoEver ? "used" : "off"} · your ✕ ${G.marked ? [...G.marked].filter((i) => !G.solSet.has(i)).length : 0}/${G.n * G.n - G.n}</td></tr>
      </table>
      <div style="margin-top:6px">${techs}</div>
      <div class="row" style="margin-top:8px">
        <button data-dev="sol">${G.showSol ? "Hide" : "Show"} solution</button>
        <button data-dev="hint">Free hint</button>
        <button data-dev="step">Solve 1 step</button>
        <button data-dev="auto">Auto-solve</button>
      </div>
      <div class="row"><button data-dev="copy">Copy level JSON</button></div>` : ""}
      <h3>Generate a puzzle</h3>
      <div class="row">
        <select id="genN">${[5, 6, 7, 8, 9, 10, 11, 12].map((n) => `<option ${n === 8 ? "selected" : ""}>${n}</option>`).join("")}</select>
        <select id="genL">${[1, 2, 3, 4, 5].map((l) => `<option value="${l}" ${l === 3 ? "selected" : ""}>${TECH_LEVEL[l]}</option>`).join("")}</select>
      </div>
      <div class="row">
        <select id="genM"><option value="adventure">With lives</option><option value="relaxed">Relaxed</option></select>
        <button data-dev="gen">Generate &amp; play</button>
      </div>
      <h3>Infinity</h3>
      <div class="row"><input type="number" id="infK" min="1" value="${G && G.mode === "infinity" ? G.k : P.inf.next}" style="width:80px"><button data-dev="inf">Play level</button><button data-dev="infplan">Show plan</button></div>
      <p>Next level: ${P.inf.next}. Same board for every player (seed <code>inf:k</code>), built in a Web Worker; the next level is built while you play.</p>
      <div id="infPlanOut"></div>
      <h3>Daily puzzle</h3>
      <div class="row"><input type="date" id="dailyD" value="${today()}"><button data-dev="daily">Play date</button></div>
      <p>Mon 7×7 easy → Sun 10×10 expert. Seeded by date, so every player gets the same board.</p>
      <h3>Sound</h3>
      <div class="row"><label class="vol">SFX <input type="range" id="sfxVol" min="0" max="1" step="0.05" value="${SND.settings.sfxVol}"></label>
        <label class="vol">Music <input type="range" id="musicVol" min="0" max="1" step="0.05" value="${SND.settings.musicVol}"></label></div>
      <div class="row">${["hub", "game"].map((m) => `<button data-dev="m-${m}">♪ ${m}</button>`).join("")}<button data-dev="m-off">♪ off</button></div>
      <div class="row sndboard">${["tap", "pickup", "mark", "erase", "found1", "found5", "found10", "combo1", "combo2", "combo3", "wrong", "rule", "hint", "undo", "sheet", "reward", "star3", "win", "lose"].map((k) => `<button data-dev="s-${k}">${k}</button>`).join("")}</div>
      <p>All audio is synthesized by <code>tools/make-audio.js</code> (no samples, no licenses). Tap anything once to unlock sound.</p>
      <h3>Progress</h3>
      <div class="row">
        <button data-dev="unlock">${P.unlockAll ? "Lock" : "Unlock"} all levels</button>
        <button data-dev="hints">+3 hints</button>
        <button data-dev="energy">+100 energy</button>
        <button data-dev="reset">Reset progress</button>
        <button data-dev="tut">Tutorial: ${P.seenTutorial ? "seen" : "not seen"}</button>
      </div>
      <h3>Difficulty = hardest technique needed</h3>
      <table>${Object.entries(TECH_LEVEL).map(([k, v]) => `<tr><td>${v}</td><td>${{
        1: "Last free cell in a row/column/color; clear around a Shimeji",
        2: "A color sits in one row/column (or a row in one color)",
        3: "A cell that would leave a row/column/color with no room",
        4: "k colors squeezed into k rows/columns",
        5: "Try a cell, follow L1–L2, hit a dead end",
      }[k]}</td></tr>`).join("")}</table>`;
  }
  dev.addEventListener("click", (e) => {
    const b = e.target.closest("[data-dev]"); if (!b) return;
    const a = b.dataset.dev;
    if (a.startsWith("s-")) return SND.play(a.slice(2));
    if (a.startsWith("m-")) return SND.music(a === "m-off" ? null : a.slice(2));
    if (a === "sol") { G.showSol = !G.showSol; updateBoard(); renderDev(); }
    if (a === "hint") onHint(true);
    if (a === "step") { const h = computeHint(); if (h) { G.hint = h; applyHint(); } }
    if (a === "auto") {
      const run = () => { if (!G || G.done) return; const h = computeHint(); if (!h) return; G.hint = h; applyHint(); setTimeout(run, 160); };
      run();
    }
    if (a === "copy") navigator.clipboard && navigator.clipboard.writeText(JSON.stringify(G.level)).then(() => toast("Level JSON copied"));
    if (a === "gen") {
      const n = +document.getElementById("genN").value, l = +document.getElementById("genL").value;
      const relaxed = document.getElementById("genM").value === "relaxed";
      const t0 = performance.now();
      const g = H.generate(n, { minLevel: l, maxLevel: l });
      const ms = Math.round(performance.now() - t0);
      newGame({ mode: "custom", relaxed, level: { id: "gen-" + g.seed, n, regions: g.regions, solution: g.solution, diff: g.level, steps: g.steps, techs: g.techs, seed: g.seed },
        skin: FULL[g.seed % FULL.length], title: "Custom", sub: `seed ${g.seed}` });
      if (location.hash !== "#custom") history.replaceState(null, "", "#custom");
      toast(`Generated in ${ms} ms${g.level !== l ? ` (closest: ${TECH_LEVEL[g.level]})` : ""}`);
    }
    if (a === "daily") go("#daily/" + document.getElementById("dailyD").value);
    if (a === "inf") { P.unlockAll || (P.inf.next = Math.max(P.inf.next, +document.getElementById("infK").value)); save(); go("#infinity/" + document.getElementById("infK").value); }
    if (a === "infplan") {
      const rows = [];
      for (let k = 1; k <= 90; k++) { const p = infPlan(k); rows.push(`${k}: ${p.n}×${p.n} L${p.tech}`); }
      document.getElementById("infPlanOut").innerHTML = `<p style="columns:3;font-size:11px">${rows.join("<br>")}</p>`;
    }
    if (a === "unlock") { P.unlockAll = !P.unlockAll; save(); route(); }
    if (a === "hints") { P.hints += 3; save(); G ? updateBoard() : null; toast("+3 hints"); }
    if (a === "energy") { P.energy += 100; save(); if (!G) route(); toast("+100 energy"); }
    if (a === "tut") { P.seenTutorial = !P.seenTutorial; save(); renderDev(); }
    if (a === "reset") { localStorage.removeItem(KEY); P = load(); go("#hub"); }
  });

  dev.addEventListener("input", (e) => {
    if (e.target.id === "sfxVol") SND.setSfxVol(e.target.value);
    if (e.target.id === "musicVol") SND.setMusicVol(e.target.value);
  });

  // ---------- boot ----------
  fetch("levels/adventure.json").then((r) => r.json()).then((d) => { DATA = d; route(); })
    .catch(() => { screen.innerHTML = `<div class="loading"><p>Open through a web server:<br><code>python3 -m http.server 5318 --directory prototype</code></p></div>`; });
})();

/*
 * Hide & Seek prototype: hub → world map → game, Daily puzzle, hints, lives (fish), rewards.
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
    SND.play(kind, { rate: Math.pow(2, STEP[Math.min(k || 0, STEP.length - 1)] / 12) });
  }
  /** The k-th Shimeji found rings one step higher (found1 … found10). */
  const foundSound = () => SND.play("found" + Math.max(1, Math.min(10, G.cells.reduce((a, c) => a + (c === Q ? 1 : 0), 0))));
  // Combo: the 3rd, 4th, 5th… right Shimeji in a row, each within COMBO_WINDOW of the last, no wrong guess or hint between.
  const COMBO_MIN = 3, COMBO_WINDOW = 10000;
  function scoreFind(right) {
    const now = performance.now();
    G.combo = right && G.combo && now - G.lastFind <= COMBO_WINDOW ? G.combo + 1 : right ? 1 : 0;
    G.lastFind = now; G.bestCombo = Math.max(G.bestCombo || 0, G.combo);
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
  };
  const svg = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;
  const STAR_D = "M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z";
  const star = (on) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="${on ? "star-on" : "star-off"}" d="${STAR_D}"/></svg>`;
  const stars3 = (k) => star(k >= 1) + star(k >= 2) + star(k >= 3);
  const FISH = '<svg viewBox="0 0 32 24" aria-hidden="true"><path d="M3 12c4-7 13-9 19-4l6-5v18l-6-5c-6 5-15 3-19-4z" fill="#FF9B3D" stroke="#1E1433" stroke-width="2" stroke-linejoin="round"/><path d="M14 8c1.5 2 1.5 6 0 8" fill="none" stroke="#1E1433" stroke-width="1.6" stroke-linecap="round"/><circle cx="8.5" cy="10.5" r="1.7" fill="#1E1433"/><circle cx="7" cy="8" r="1.2" fill="#fff" opacity=".8"/></svg>';

  // ---------- progress ----------
  const KEY = "hideseek.v1";
  const DEF = () => ({ stars: {}, best: {}, energy: 120, hints: 3, skins: [], daily: {}, streak: { count: 0, last: null }, autoX: true, patterns: false, seenHowto: false, unlockAll: false });
  let P = load();
  function load() { try { return Object.assign(DEF(), JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { return DEF(); } }
  function save() { localStorage.setItem(KEY, JSON.stringify(P)); }

  // ---------- dom ----------
  const screen = document.getElementById("screen");
  const layer = document.getElementById("layer");
  const dev = document.getElementById("dev");
  let DATA = null, G = null, timer = null;
  const dailyCache = {};

  function toast(msg) {
    const t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
    layer.appendChild(t); setTimeout(() => t.remove(), 1900);
  }
  const fmt = (sec) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
  function isoDate(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
  const today = () => isoDate(new Date());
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
    if (name !== "play" && name !== "daily" && name !== "custom") stopTimer();
    if (name === "world" && DATA.worlds[+arg - 1]) return renderWorld(+arg - 1);
    if (name === "play") {
      const found = findLevel(arg);
      if (found) return startLevel(found.wi, found.li);
    }
    if (name === "daily") return startDaily(/^\d{4}-\d\d-\d\d$/.test(arg || "") ? arg : today());
    if (name === "custom" && G && G.mode === "custom") return renderGame();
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
        <span class="pill" title="Energy"><img src="${V2("ic_energy_bolt")}" alt="">${P.energy}</span>
      </div>
      <div class="scroll">
        <section class="daily comic-card">
          <span class="halftone"></span>${BURST}
          <img class="peek" src="${SPR(skin)}" alt="">
          <div class="kicker">Daily puzzle · ${prettyDate(d)}</div>
          <h2 class="ink">${done ? "Solved!" : "Today's hideout"}</h2>
          <p>${plan[0]}×${plan[0]} · ${DIFF[plan[2]][0]} · no fish lost, take your time</p>
          <div class="row">
            <button class="btn btn-brand" data-act="daily">${done ? `${svg("check")} ${fmt(done.time)}` : "Play"}</button>
            <span class="streak">${svg("flame")} ${streakNow()} day${streakNow() === 1 ? "" : "s"}</span>
          </div>
        </section>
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
    if (!P.seenHowto) { P.seenHowto = true; save(); setTimeout(showHowto, 300); }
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
  function newGame(cfg) {
    const lv = cfg.level, n = lv.n, reg = H.decodeRegions(lv.regions);
    const rand = H.rng(H.hashStr(lv.id || lv.regions));
    const { colors } = C.assign(n, reg, rand); // neighbours get the most different colors (incl. color-blind sim)
    const skins = regionSkins(n, cfg.skin, H.rng(H.hashStr((lv.id || lv.regions) + ":skins"))); // skins[region]
    G = Object.assign({}, cfg, {
      n, reg, colors, skins, ctx: H.makeCtx(n, reg), foundSeen: new Set(),
      solSet: new Set(lv.solution.map((c, r) => r * n + c)),
      cells: new Uint8Array(n * n), bad: new Set(), lives: LIVES, mistakes: 0, hintsUsed: 0,
      undo: [], elapsed: 0, done: false, paused: false, hint: null, showSol: false, lastPop: -1, revived: 0,
    });
    if (cfg.mode === "daily" && P.daily[cfg.date]) G.replay = true;
    renderGame();
    if (cfg.mode === "adventure" && cfg.wi === 0 && cfg.li === 0 && !P.stars[lv.id]) setTimeout(showHowto, 250);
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
    screen.parentElement.style.cssText = tv(G.mode === "adventure" ? THEME[G.wi] : G.mode === "daily" ? DAILY_THEME : THEME[(G.level.seed || 0) % THEME.length]);
    screen.innerHTML = `
      <div class="top game-top">
        <button class="icon-btn" data-act="leave" aria-label="Back">${svg("back")}</button>
        <h1>${G.title}<small><span class="chip ${d[1]}">${d[0]}</span>${G.mode === "daily" ? G.sub + " · " : ""}${n}×${n} · <span class="timer" aria-label="Time">${fmt(G.elapsed)}</span></small></h1>
        <button class="icon-btn" data-act="howto" aria-label="How to play">${svg("help")}</button>
        ${G.mode === "daily" || G.relaxed ? `<span class="relaxed" title="No fish lost">Relaxed</span>` : `<span class="lives" id="lives" aria-label="Fish left"></span>`}
      </div>
      <div class="status">
        <span class="found" id="found" role="list" aria-label="Shimeji to find"><b class="found-n" id="foundN" aria-live="polite">0/${n}</b>${G.skins.map((k, g) =>
          `<i role="listitem" data-g="${g}" style="--rc:${G.colors[g].hex}" title="${NAMES[k]} · ${G.colors[g].name}"><img src="${SPR(k)}" alt="${NAMES[k]}, ${G.colors[g].name}"></i>`).join("")}</span>
      </div>
      <div class="rules">
        <div class="rule" data-rule="line">1 per row &amp; column</div>
        <div class="rule" data-rule="color">1 per color</div>
        <div class="rule" data-rule="touch">Shimeji can't touch</div>
      </div>
      <div class="board-wrap"><div class="board${P.patterns ? " patterns" : ""}" id="board">
        <div class="grid" style="grid-template-columns:repeat(${n},1fr);grid-template-rows:repeat(${n},1fr);--gap:${n >= 9 ? 2 : 3}px">
          ${Array.from({ length: n * n }, (_, i) => { const col = G.colors[G.reg[i]];
            return `<div class="cell" data-i="${i}" data-pat="${col.idx % 7}" style="background-color:${col.hex};--rc:${col.hex}" role="button" aria-label="Row ${((i / n) | 0) + 1}, column ${(i % n) + 1}, ${col.name}"></div>`; }).join("")}
        </div>
      </div></div>
      <div id="hintBox"></div>
      <div class="tools">
        <button class="tool" data-act="undo"><span class="ic">${svg("undo")}</span>Undo</button>
        <button class="tool" data-act="restart"><span class="ic">${svg("restart")}</span>Restart</button>
        <button class="tool" data-act="hint" id="hintBtn"><span class="ic">${svg("bulb")}</span>Hint<span class="badge" id="hintBadge"></span></button>
        <button class="tool${P.autoX ? " on" : ""}" data-act="autox" id="autoBtn"><span class="ic">${svg("auto")}</span>Auto ✕</button>
      </div>`;
    bindBoard();
    renderLives();
    updateBoard();
    renderDev();
    startTimer();
  }

  function derive() {
    const { ctx, cells } = G, auto = new Uint8Array(ctx.N), conflict = new Set();
    for (let i = 0; i < ctx.N; i++) {
      if (cells[i] !== Q) continue;
      for (const j of ctx.attack[i]) {
        if (cells[j] === Q) { conflict.add(i); conflict.add(j); }
        else if (cells[j] === EMPTY && P.autoX) auto[j] = 1;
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
    el.innerHTML = Array.from({ length: LIVES }, (_, k) => FISH.replace("<svg", `<svg class="${k >= G.lives ? (k === losing ? "losing" : "lost") : ""}"`)).join("");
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
      board.setPointerCapture(e.pointerId);
      drag = { start: i, from: G.cells[i], moved: false, mode: null, seen: new Set([i]), snap: G.cells.slice() };
    });
    board.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const i = cellAt(e); if (i < 0 || drag.seen.has(i)) return;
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
    if (mode === "mark" && G.cells[i] === EMPTY) { G.cells[i] = X; return true; }
    if (mode === "erase" && G.cells[i] === X && !G.bad.has(i)) { G.cells[i] = EMPTY; return true; }
    return false;
  }
  function tap(i) {
    const s = G.cells[i], snap = G.cells.slice();
    if (s === EMPTY) { G.cells[i] = X; tick("mark"); }
    else if (s === X) {
      if (G.bad.has(i)) { SND.play("rule"); return toast("No Shimeji here, you already checked!"); }
      return placeShimeji(i, snap);
    } else { G.cells[i] = EMPTY; tick("erase"); }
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
    if (G.mode !== "daily" && !G.relaxed && !G.solSet.has(i)) {
      G.lives--; G.mistakes++; G.bad.add(i);
      SND.play("wrong"); G.combo = 0;
      const el = document.querySelector(`.cell[data-i="${i}"]`);
      if (el) { el.classList.add("wrong"); }
      if (rule) flashRule(rule); else toast("No Shimeji hiding here!");
      renderLives(G.lives);
      setTimeout(updateBoard, 450);
      if (G.lives <= 0) setTimeout(showLose, 700);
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
    updateBoard();
    checkWin();
  }
  function checkWin() {
    const q = G.cells.reduce((a, s) => a + (s === Q ? 1 : 0), 0);
    if (q === G.n && !G.conflict.size) win();
  }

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
    SND.duck(0.15, 3.2); SND.play("win", { delay: 0.25 });
    const board = document.getElementById("board");
    board.classList.add("win");
    board.insertAdjacentHTML("beforeend", `<div class="pow" aria-hidden="true">${BURST}<span>FOUND 'EM!</span></div>`);
    confetti();
    const res = { time: G.elapsed, mistakes: G.mistakes, hints: G.hintsUsed };
    if (G.mode === "adventure") {
      const id = G.level.id, first = !P.stars[id];
      const k = G.mistakes + G.hintsUsed === 0 ? 3 : G.mistakes + G.hintsUsed <= 2 ? 2 : 1;
      res.stars = k; res.better = k > (P.stars[id] || 0);
      P.stars[id] = Math.max(P.stars[id] || 0, k);
      P.best[id] = Math.min(P.best[id] || 1e9, G.elapsed);
      const w = DATA.worlds[G.wi];
      if (first) { res.energy = w.reward; P.energy += w.reward; }
      if (worldDone(w) && !P.skins.includes(w.skin)) { P.skins.push(w.skin); res.skin = w.skin; }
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
  function showWin(res) {
    const others = G.skins.filter((k) => k !== G.skin);
    const parade = [others[0], G.skin, others[1]].map((s, k) => `<img src="${SPR(s, FULL.includes(s) ? (k === 1 ? "sit" : "w1") : "stand")}" alt="">`).join("");
    const hasNext = G.mode === "adventure" && (G.li + 1 < DATA.worlds[G.wi].levels.length || DATA.worlds[G.wi + 1]);
    sheet(`
      <div class="win-art">${BURST}${parade}</div>
      <h2 class="ink">You found all ${G.n}!</h2>
      <div class="found-all">${G.skins.map((k, g) => `<i style="--rc:${G.colors[g].hex}"><img src="${SPR(k)}" alt="${NAMES[k]}"></i>`).join("")}</div>
      <p class="sub">${G.mode === "daily" ? `Daily puzzle · ${prettyDate(G.date)}` : `${G.sub} · ${G.title}`}</p>
      ${res.stars ? `<div class="big-stars">${stars3(res.stars)}</div>` : ""}
      <div class="stats"><div><b>${fmt(res.time)}</b>Time</div><div><b>${res.mistakes}</b>Fish lost</div><div><b>${res.hints}</b>Hints</div></div>
      ${res.energy ? `<div class="reward"><img src="${V2("ic_energy_bolt")}" alt=""> +${res.energy} energy</div>` : ""}
      ${G.mode === "daily" && !G.replay && G.date === today() ? `<div class="reward">${svg("flame")} ${P.streak.count}-day streak</div>` : ""}
      ${res.skin ? `<div class="unlock"><img src="${SPR(res.skin)}" alt=""><div><b>${NAMES[res.skin]} joined you!</b>World cleared. ${NAMES[res.skin]} can now walk on your screen.</div></div>` : ""}
      <div class="actions">
        ${hasNext ? `<button class="btn btn-brand block" data-act="next">Next level</button>` : ""}
        <button class="btn btn-soft block" data-act="${G.mode === "adventure" ? "map" : "hub"}">${G.mode === "adventure" ? "World map" : "Done"}</button>
      </div>`, { locked: true });
    for (let k = 0; k < (res.stars || 0); k++) SND.play("star" + (k + 1), { delay: 0.35 + k * 0.28 });
    if (res.energy || res.skin) SND.play("reward", { delay: 0.45 + (res.stars || 0) * 0.28 });
  }
  function showLose() {
    const sk = G.skin;
    SND.duck(0.2, 2.5); SND.play("lose");
    sheet(`
      <div class="lose-art">${BURST}<img src="${SPR(sk, FULL.includes(sk) ? "dizzy" : "stand")}" alt=""></div>
      <h2 class="ink">Out of fish!</h2>
      <p class="sub">The Shimeji are hungry. Feed them and keep looking. Your marks stay on the board.</p>
      <div class="actions">
        <button class="btn btn-brand block" data-act="revive-ad">Watch ad · +3 fish</button>
        <button class="btn btn-soft block" data-act="revive-energy" ${P.energy < REVIVE_ENERGY ? "disabled" : ""}><img src="${V2("ic_energy_bolt")}" alt="" style="width:20px"> ${REVIVE_ENERGY} energy · +3 fish</button>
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
      <div class="rule-card">${R4}<div><b>Tap to search</b><span>Tap once: ✕ (empty). Tap again: Shimeji. Drag to ✕ many cells. A wrong Shimeji costs a fish.</span></div></div>
      <button class="assist" data-act="patterns" role="switch" aria-checked="${P.patterns}">
        <span class="mini sw${P.patterns ? " patterns" : ""}" style="grid-template-columns:repeat(3,1fr)">${[0, 3, 6].map((c) => `<i data-pat="${c % 7}" style="background-color:${PALETTE[c][1]}"></i>`).join("")}</span>
        <span><b>Color patterns</b><small>Adds a pattern to each color, for color-blind players</small></span>
        <span class="toggle${P.patterns ? " on" : ""}"></span>
      </button>
      ${soundToggle("sfx", "sound", "Sound effects", "Taps, found chimes, win jingle")}
      ${soundToggle("music", "note", "Music", "Calm space music while you play")}
      <div class="actions"><button class="btn btn-brand block" data-act="close">Let's find them</button></div>`);
    SND.play("sheet");
  }
  function soundToggle(key, icon, title, sub) {
    const on = SND.settings[key];
    return `<button class="assist" data-act="snd-${key}" role="switch" aria-checked="${on}">
        <span class="snd-ic">${svg(icon)}</span>
        <span><b>${title}</b><small>${sub}</small></span>
        <span class="toggle${on ? " on" : ""}"></span>
      </button>`;
  }

  // ---------- actions ----------
  const UI_TAP = new Set(["exit", "hub", "daily", "world", "level", "close", "leave", "map", "next", "autox", "patterns", "snd-sfx", "snd-music", "hint-close"]);
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const a = b.dataset.act;
    if (UI_TAP.has(a)) SND.play("tap");
    switch (a) {
      case "exit": return toast("Back to Mooshi Home");
      case "hub": return go("#hub");
      case "daily": return go("#daily/" + today());
      case "world": return worldUnlocked(+b.dataset.w) ? go("#world/" + (+b.dataset.w + 1)) : toast(`Finish ${DATA.worlds[+b.dataset.w - 1].name} first`);
      case "level": {
        const w = DATA.worlds[+b.dataset.w];
        return levelUnlocked(w, +b.dataset.l) ? go("#play/" + w.levels[+b.dataset.l].id) : toast("Clear the previous level first");
      }
      case "howto": return showHowto();
      case "close": return closeLayer();
      case "leave": return go(G && G.mode === "adventure" ? "#world/" + (G.wi + 1) : "#hub");
      case "map": return go("#world/" + (G.wi + 1));
      case "next": {
        const w = DATA.worlds[G.wi];
        if (G.li + 1 < w.levels.length) return go("#play/" + w.levels[G.li + 1].id);
        return go("#world/" + (G.wi + 2));
      }
      case "undo":
        if (!G.undo.length || G.done) return;
        SND.play("undo");
        G.cells = G.undo.pop(); return changed();
      case "restart":
        SND.play("undo", { rate: 0.8 });
        closeLayer();
        Object.assign(G, { cells: new Uint8Array(G.n * G.n), bad: new Set(), lives: LIVES, mistakes: 0, hintsUsed: 0, undo: [], elapsed: 0, done: false, hint: null, combo: 0, bestCombo: 0 });
        return renderGame();
      case "hint": return onHint();
      case "hint-close": G.hint = null; return updateBoard();
      case "hint-apply": return applyHint();
      case "autox": P.autoX = !P.autoX; save(); return updateBoard();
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
      case "revive-ad": return fakeAd("Watch to get 3 fish", revive);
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
        <tr><td>Fish / mistakes</td><td>${G.mode === "daily" || G.relaxed ? "—" : G.lives} / ${G.mistakes}${G.revived ? ` · revived ${G.revived}×` : ""}</td></tr>
        <tr><td>Hints used</td><td>${G.hintsUsed}</td></tr>
        <tr><td>Combo / best</td><td>${G.combo || 0} / ${G.bestCombo || 0}</td></tr>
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
        <select id="genN">${[5, 6, 7, 8, 9, 10, 11].map((n) => `<option ${n === 8 ? "selected" : ""}>${n}</option>`).join("")}</select>
        <select id="genL">${[1, 2, 3, 4, 5].map((l) => `<option value="${l}" ${l === 3 ? "selected" : ""}>${TECH_LEVEL[l]}</option>`).join("")}</select>
      </div>
      <div class="row">
        <select id="genM"><option value="adventure">With fish (lives)</option><option value="relaxed">Relaxed</option></select>
        <button data-dev="gen">Generate &amp; play</button>
      </div>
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
    if (a === "unlock") { P.unlockAll = !P.unlockAll; save(); route(); }
    if (a === "hints") { P.hints += 3; save(); G ? updateBoard() : null; toast("+3 hints"); }
    if (a === "energy") { P.energy += 100; save(); if (!G) route(); toast("+100 energy"); }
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

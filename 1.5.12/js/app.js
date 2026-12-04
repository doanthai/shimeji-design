/*
 * Prototype runtime: screen registry, navigation stack, overlays, shared state, shell panels.
 *
 * Add a screen:   App.add({ id, group, title, kind, source, notes, render(params), mount?(root, params), actions? })
 *   kind    "screen" (default) | "sheet" (bottom sheet) | "dialog"
 *   source  Android files the screen reproduces (shown in the spec panel)
 *   path    stack to build when the screen is opened from the map, e.g. ["home", "detail"]
 *   host    for sheets/dialogs: the screen drawn underneath when opened from the map
 *   states  [{ label, apply(S) }] or [label, params] quick toggles shown in the spec panel
 *   chrome  "dark" when the status bar sits on a dark background
 *   solid   Theme.Main.Solid window (surface_sunken) instead of Theme.Main's bg_screen
 *   edge    "pad" | "full": the screen draws under the status bar (see renderScreen)
 *   bare    sheet/dialog without the generic chrome: render() returns the whole layout (sheetBg = container colour)
 *   enter   enter(params): reset per-visit state when the screen is pushed (like a new Activity)
 */
(function () {
  const D = window.DATA;
  const list = [];
  const byId = {};

  // app.html sets window.MOOSHI_HTML5 = true: standalone web app, no shell panels, no ads, free unlocks
  const H5 = !!window.MOOSHI_HTML5;
  const initialState = () => ({
    premium: false,
    ads: !H5,
    shimejiOn: false,         // "Turn On Mooshi" — needs the overlay permission first
    overlayGranted: false,
    lang: "en-US",
    favorites: new Set([1, 10, 19]),
    downloaded: new Set([1, 2, 4, 10, 11, 19, 20, 28]),
    unlocked: new Set(),
    onScreen: [1, 10],
    slots: 3,                 // unlocked slots on "Your Shimeji Collection" (9 max)
    created: [],              // custom characters from the editor
    dailyClaimed: 2,          // days claimed in the 7-day cycle
    dailyToday: 3,
    emoji: { enabled: false, a11y: false, design: "e0", size: 50, level: 78, height: 50, left: 10, right: 10, bg: "#FFFFFF", favorites: new Set(["e2"]), troll: false, trollLevel: 1, notch: false, stickers: false, hidden: new Set(["YouTube"]) },
    homeQuery: "",
    // MainActivity: Home tabs (chips, search mode, Collection page)
    home: { chip: "trending", query: "", searchMode: false, emojiCat: "all", collPage: "shimeji", batteryEmoji: true, prevTab: "shimeji" },
    // EggStore (EggConfig defaults: energyInitial 0, required 100). progress = points per tier
    egg: { energy: 0, tier: "COMMON", progress: { COMMON: 0, RARE: 0, EPIC: 0 }, unlocked: [] },
    streak: { day: 1, claimed: false },   // StreakCheckInStore.current() (gift badge = day)
  });

  const App = {
    S: initialState(),
    h5: H5,
    list, byId,
    stack: [],
    overlay: null,

    add(def) {
      def.kind = def.kind || "screen";
      // states may be written as [label, params]: re-open the screen / overlay with those params
      if (def.states) def.states = def.states.map((st) => Array.isArray(st) ? {
        label: st[0],
        apply: () => def.kind === "screen" ? App.go(def.id, { ...(def.demo || {}), ...st[1] }, { replace: App.cur() && App.cur().id === def.id }) : App.open(def.id, { ...(def.demo || {}), ...st[1] }),
      } : st);
      list.push(def);
      byId[def.id] = def;
    },

    char(id) { return D.CHARACTERS.find((c) => c.id === +id) || App.S.created.find((c) => c.id === +id); },
    cur() { return App.stack[App.stack.length - 1]; },

    go(id, params = {}, opts = {}) {
      const def = byId[id];
      if (!def) return App.toast("Missing screen: " + id);
      if (def.kind !== "screen") return App.open(id, params);
      App.overlay = null;
      if (opts.reset) App.stack = [];
      if (opts.replace) App.stack.pop();
      App.stack.push({ id, params });
      if (def.enter) def.enter(params);
      App.render();
    },
    /** Pop the stack back to the last `id` (or push it if it isn't there). */
    popTo(id) {
      const i = App.stack.map((s) => s.id).lastIndexOf(id);
      if (i < 0) return App.go(id);
      App.overlay = null;
      App.stack = App.stack.slice(0, i + 1);
      App.render();
    },
    back() {
      if (App.overlay) return App.close();
      const d = byId[App.cur().id];
      if (d.onBack && d.onBack()) return;
      if (App.stack.length > 1) { App.stack.pop(); App.render(); }
      else App.open("dlg-exit");
    },
    open(id, params = {}) {
      const def = byId[id];
      if (!def) return App.toast("Missing overlay: " + id);
      if (def.kind === "screen") return App.go(id, params);
      App.overlay = { id, params };
      App.renderOverlay();
      App.syncHash();
      App.renderSpec();
    },
    close() {
      App.overlay = null;
      App.renderOverlay();
      App.syncHash();
      App.renderSpec();
    },
    /** Re-render the current screen (and overlay), keeping scroll positions. */
    refresh() {
      const keep = [...document.querySelectorAll("#viewport .scroll, #viewport .hscroll, #viewport .vscroll, #viewport .hscroll2")].map((el) => [el.scrollTop, el.scrollLeft]);
      App.renderScreen();
      document.querySelectorAll("#viewport .scroll, #viewport .hscroll, #viewport .vscroll, #viewport .hscroll2").forEach((el, i) => {
        if (keep[i]) { el.scrollTop = keep[i][0]; el.scrollLeft = keep[i][1]; }
      });
      if (App.overlay) App.renderOverlay(true);
      App.renderStatus();
    },
    toast(msg) {
      const phone = document.getElementById("phone");
      phone.querySelectorAll(".toast").forEach((t) => t.remove());
      const t = document.createElement("div");
      t.className = "toast";
      t.textContent = msg;
      phone.appendChild(t);
      setTimeout(() => t.remove(), 1900);
    },
    reset() {
      App.S = initialState();
      Walker.sync();
    },

    /* ---------------- rendering ---------------- */
    render() {
      App.renderScreen();
      App.renderOverlay();
      App.renderStatus();
      App.syncHash();
      App.renderMap();
      App.renderSpec();
      Walker.sync();
    },
    renderScreen() {
      const cur = App.cur();
      const def = byId[cur.id];
      const vp = document.getElementById("viewport");
      vp.innerHTML = `<div class="scr scr-${def.id}">${def.render(cur.params || {})}</div>`;
      const ph = document.getElementById("phone");
      ph.classList.toggle("dark-chrome", def.chrome === "dark");
      // 1.5.12 window: Theme.Main draws bg_screen behind a transparent status bar; Theme.Main.Solid (Splash, IAP) is flat.
      // edge "pad" = drawBackgroundUnderSystemBars (root bg under the bar, content padded); "full" = content under the bar too.
      ph.classList.toggle("solid", !!def.solid);
      ph.classList.toggle("edge", !!def.edge);
      vp.firstElementChild.classList.toggle("edge-pad", def.edge === "pad");
      document.getElementById("phone").classList.toggle("noads", !App.S.ads || App.S.premium);
      if (def.mount) def.mount(vp.firstElementChild, cur.params || {});
    },
    renderOverlay(keepAnim) {
      const host = document.getElementById("overlay");
      if (!App.overlay) { host.innerHTML = ""; return; }
      const def = byId[App.overlay.id];
      const body = def.render(App.overlay.params || {});
      const cls = def.kind === "dialog" ? "layer dlg" : "layer";
      // bare: the layout draws its own background (1:1 translations); sheetBg = the BottomSheet container colour
      const wrap = def.bare
        ? (def.kind === "dialog" ? `<div class="dialog bare">${body}</div>` : `<div class="sheet bare" style="background:${def.sheetBg || "transparent"}">${body}</div>`)
        : (def.kind === "dialog" ? `<div class="dialog">${body}</div>` : `<div class="sheet"><div class="handle"></div>${body}</div>`);
      host.innerHTML = `<div class="${cls}"><div class="scrim" data-close></div>${wrap}</div>`;
      if (keepAnim) host.querySelectorAll(".sheet,.dialog,.scrim").forEach((el) => (el.style.animation = "none"));
      if (def.mount) def.mount(host.firstElementChild, App.overlay.params || {});
    },
    renderStatus() {
      const S = App.S;
      const e = S.emoji;
      const design = D.EMOJI_DESIGNS.find((d) => d.id === e.design);
      const level = e.troll ? e.trollLevel : e.level;
      document.getElementById("sb-right").innerHTML = e.enabled && design
        ? `<span class="sb-emoji">${design.emoji}</span><span style="display:inline-flex;align-items:center;gap:3px"><span style="width:26px;height:11px;border-radius:4px;background:${e.bg};border:1px solid rgba(0,0,0,.15);position:relative;overflow:hidden"><i style="position:absolute;inset:0;width:${level}%;background:${design.color}"></i></span>${level}%</span>`
        : `<span>▲</span><span>📶</span><span class="sb-bat"><i></i></span>`;
    },

    /* ---------------- events ---------------- */
    handleClick(ev) {
      const el = ev.target.closest("[data-go],[data-open],[data-back],[data-close],[data-act],[data-toast]");
      if (!el || !document.getElementById("phone").contains(el)) return;
      // fields (range, text) fire their action on "input"; everything else on "click"
      const isField = /^(INPUT|TEXTAREA)$/.test(el.tagName);
      if (el.hasAttribute("data-act") && (ev.type === "input") === isField) {
        const name = el.dataset.act;
        const inOverlay = el.closest("#overlay");
        const def = inOverlay && App.overlay ? byId[App.overlay.id] : byId[App.cur().id];
        const fn = (def.actions && def.actions[name]) || Shared[name];
        if (fn) { ev.stopPropagation(); fn(el, ev); return; }
        App.toast("No action: " + name);
        return;
      }
      if (ev.type !== "click") return;
      const params = el.dataset.p ? JSON.parse(el.dataset.p) : {};
      if (el.hasAttribute("data-go")) { ev.stopPropagation(); App.go(el.dataset.go, params, { replace: el.hasAttribute("data-replace"), reset: el.hasAttribute("data-reset") }); }
      else if (el.hasAttribute("data-open")) { ev.stopPropagation(); App.open(el.dataset.open, params); }
      else if (el.hasAttribute("data-back")) { ev.stopPropagation(); App.back(); }
      else if (el.hasAttribute("data-close")) { ev.stopPropagation(); App.close(); }
      else if (el.hasAttribute("data-toast")) { App.toast(el.dataset.toast); }
    },

    /* ---------------- hash ---------------- */
    syncHash() {
      const cur = App.cur();
      if (!cur) return;
      const h = "#/" + cur.id + (App.overlay ? "/" + App.overlay.id : "");
      if (location.hash !== h) history.replaceState(null, "", h);
    },
    openFromMap(id) {
      const def = byId[id];
      if (def.kind === "screen") {
        App.overlay = null;
        App.stack = (def.path || [id]).map((x) => ({ id: x, params: x === id ? def.demo || {} : {} }));
        if (def.enter) def.enter(def.demo || {});
        App.render();
      } else {
        const hostId = def.host || "home";
        const hostDef = byId[hostId];
        App.stack = (hostDef.path || [hostId]).map((x) => ({ id: x, params: hostDef.demo || {} }));
        App.overlay = null;
        App.render();
        App.open(id, def.demo || {});
      }
    },

    /* ---------------- shell panels ---------------- */
    renderMap() {
      if (!document.getElementById("map-list")) return;
      const q = (document.getElementById("map-search").value || "").toLowerCase();
      const active = App.overlay ? App.overlay.id : App.cur().id;
      const groups = {};
      list.forEach((d) => {
        if (q && !(d.title + " " + d.id + " " + (d.source || []).join(" ")).toLowerCase().includes(q)) return;
        (groups[d.group] = groups[d.group] || []).push(d);
      });
      const kindLabel = { sheet: "sheet", dialog: "dialog" };
      document.getElementById("map-list").innerHTML = Object.entries(groups).map(([g, items]) => `
        <div class="map-group">${UI.esc(g)}</div>
        ${items.map((d) => `<button class="map-item ${d.id === active ? "active" : ""}" data-map="${d.id}">
          ${UI.esc(d.title)}${kindLabel[d.kind] ? `<span class="kind">${kindLabel[d.kind]}</span>` : ""}</button>`).join("")}
      `).join("");
      document.getElementById("map-count").textContent = `${list.filter((d) => d.kind === "screen").length} screens · ${list.filter((d) => d.kind !== "screen").length} sheets & dialogs`;
    },
    renderSpec() {
      if (!document.getElementById("spec")) return;
      const id = App.overlay ? App.overlay.id : App.cur().id;
      const def = byId[id];
      const scope = App.overlay ? document.getElementById("overlay") : document.getElementById("viewport");
      const targets = new Set();
      scope.querySelectorAll("[data-go],[data-open]").forEach((el) => targets.add(el.dataset.go || el.dataset.open));
      (def.links || []).forEach((t) => targets.add(t));
      targets.delete(id);
      const trail = App.stack.map((s) => byId[s.id].title).join(" › ") + (App.overlay ? " › " + def.title : "");
      document.getElementById("crumbs").textContent = trail;
      document.getElementById("spec").innerHTML = `
        <h2>${UI.esc(def.title)}</h2>
        <span class="kindtag">${def.kind}${def.group ? " · " + UI.esc(def.group) : ""}</span>
        ${def.notes ? `<p>${def.notes}</p>` : ""}
        <h3>Android source</h3>
        ${(def.source || []).map((s) => `<code>${UI.esc(s)}</code>`).join("<br>") || "<p class='muted'>—</p>"}
        ${def.states ? `<h3>States</h3><div class="states">${def.states.map((s, i) => `<button class="chipbtn" data-state="${i}">${UI.esc(s.label)}</button>`).join("")}</div>` : ""}
        ${targets.size ? `<h3>Leads to</h3><div class="states">${[...targets].filter((t) => byId[t]).map((t) => `<button class="chipbtn" data-map="${t}">${UI.esc(byId[t].title)}</button>`).join("")}</div>` : ""}
        <h3>Prototype file</h3><code>prototype/js/screens/${def.file || "?"}</code>
      `;
      document.querySelectorAll("#spec [data-state]").forEach((b) => b.onclick = () => {
        def.states[+b.dataset.state].apply(App.S, App);
        App.refresh();
        App.renderSpec();
      });
    },
    syncToggles() {
      document.querySelectorAll("[data-toggle]").forEach((b) => b.classList.toggle("on", !!App.S[b.dataset.toggle]));
    },
  };

  /* Actions shared by many screens (character tiles, favorites, seekbars…) */
  const Shared = {
    // layout_native_home_collapse chevron → collapsed row
    natCollapse() { App.S.natCollapsed = true; App.refresh(); },
    // SeekBar: progress fill follows the thumb (screens store the value themselves)
    sb(el) { el.style.setProperty("--p", (el.value / el.max) * 100 + "%"); },
    toggleFav(el) {
      const id = +el.dataset.id;
      const f = App.S.favorites;
      f.has(id) ? f.delete(id) : f.add(id);
      App.refresh();
    },
    tapChar(el) {
      const c = App.char(el.dataset.id);
      const st = UI.charStatus(c);
      if (st === "downloaded") App.go("detail", { id: c.id });
      else if (st === "premium") App.open("sheet-premium", { id: c.id });
      else App.open("sheet-download", { id: c.id });
    },
    seek(el) {
      el.style.setProperty("--p", el.value + "%");
      const out = el.dataset.key && document.querySelector(`[data-out="${el.dataset.key}"]`);
      if (out && el.dataset.key === "time") out.textContent = Math.max(1, Math.round(el.value / 10)) + " minute" + (Math.round(el.value / 10) > 1 ? "s" : "");
    },
    toggleShimeji() {
      App.S.shimejiOn = !App.S.shimejiOn;
      if (App.S.shimejiOn && !App.S.overlayGranted) { App.S.shimejiOn = false; App.open("sheet-overlay"); return; }
      App.syncToggles();
      App.refresh();
      Walker.sync();
    },
  };
  App.Shared = Shared;

  /* ---------------- walking pet overlay ---------------- */
  const Walker = {
    el: null, x: 40, dir: 1, frame: 0, timer: null,
    sync() {
      const cur = App.cur();
      const def = cur && byId[cur.id];
      const show = App.S.shimejiOn && App.S.onScreen.length && def && !def.firstRun;
      if (!Walker.el) {
        Walker.el = document.createElement("div");
        Walker.el.className = "walker";
        Walker.el.innerHTML = "<img alt=''>";
        document.getElementById("phone").appendChild(Walker.el);
      }
      Walker.el.style.display = show ? "" : "none";
      clearInterval(Walker.timer);
      if (!show) return;
      const c = App.char(App.S.onScreen[0]) || D.CHARACTERS[0];
      const imgEl = Walker.el.querySelector("img");
      Walker.timer = setInterval(() => {
        Walker.frame++;
        const phase = Walker.frame % 120;
        if (phase < 90) {
          Walker.x += Walker.dir * 2.2;
          if (Walker.x > 300) Walker.dir = -1;
          if (Walker.x < 4) Walker.dir = 1;
          imgEl.src = c.frames.walk[Math.floor(Walker.frame / 4) % c.frames.walk.length];
        } else imgEl.src = c.frames.sit;
        Walker.el.style.left = Walker.x + "px";
        imgEl.style.transform = Walker.dir > 0 ? "scaleX(-1)" : "";
      }, 70);
    },
  };
  App.Walker = Walker;

  /* ---------------- boot ---------------- */
  function boot() {
    const phone = document.getElementById("phone");
    ["click", "input"].forEach((t) => phone.addEventListener(t, App.handleClick, true));
    const $ = (id) => document.getElementById(id);
    const openMap = (e) => { const b = e.target.closest("[data-map]"); if (b) App.openFromMap(b.dataset.map); };
    if ($("map-list")) $("map-list").addEventListener("click", openMap);
    if ($("spec")) $("spec").addEventListener("click", openMap);
    if ($("map-search")) $("map-search").addEventListener("input", App.renderMap);
    document.querySelectorAll("[data-toggle]").forEach((b) => b.onclick = () => {
      const k = b.dataset.toggle;
      App.S[k] = !App.S[k];
      if (k === "shimejiOn" && App.S.shimejiOn) App.S.overlayGranted = true;
      App.syncToggles();
      App.refresh();
      Walker.sync();
    });
    if ($("btn-back")) $("btn-back").onclick = () => App.back();
    if ($("btn-flow")) $("btn-flow").onclick = () => { App.reset(); App.syncToggles(); App.go("splash", {}, { reset: true }); };
    if ($("btn-home")) $("btn-home").onclick = () => App.go("home", {}, { reset: true });
    $("btn-clock").textContent = new Date().toTimeString().slice(0, 5);

    const fit = H5 ? () => {
      // Standalone web app: a phone-sized (360 dp) canvas scaled to the window. Narrow screens fill it edge to edge.
      const mobile = innerWidth <= 600;
      const z = mobile ? innerWidth / 360 : Math.min(1.25, (innerHeight - 32) / 780);
      phone.style.zoom = z;
      phone.style.height = (mobile ? innerHeight / z : 780) + "px";
      document.body.classList.toggle("h5-mobile", mobile);
    } : () => {
      // scale the device to fit the window height
      const st = document.querySelector(".stage");
      const avail = st.clientHeight - 110;
      const z = Math.min(1, Math.max(0.55, avail / 804));
      document.querySelector(".device").style.zoom = z;
    };
    window.addEventListener("resize", fit);
    fit();
    // Android back: browser back pops the app stack in the web app
    if (H5) {
      history.pushState({ h5: 1 }, "");
      window.addEventListener("popstate", () => { App.back(); history.pushState({ h5: 1 }, ""); });
    }

    const [, sid, oid] = (location.hash || "").split("/");
    if (sid && byId[sid]) {
      App.openFromMap(sid);
      if (oid && byId[oid]) App.open(oid);
    } else App.go("splash", {}, { reset: true });
    App.syncToggles();
  }
  window.App = App;
  document.addEventListener("DOMContentLoaded", boot);
})();

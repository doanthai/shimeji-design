/*
 * Emoji Battery — Jetpack Compose feature (emoji/*). Its own nav graph:
 * main → customize → editor / notch / stickers / troll / not_allowed / background / emoji_more / battery_more, permission.
 * Colours come from ui/theme/Color.kt (Poke*), radius 16dp cards, 52dp pill buttons.
 */
(function () {
  const { esc, p, sd, icon, adNative, sw, nat, c, se } = UI;
  const D = window.DATA;
  const F = "emoji.js";
  const E = () => App.S.emoji;
  const design = (id) => D.EMOJI_DESIGNS.find((d) => d.id === id) || D.EMOJI_DESIGNS[0];
  const locked = (d) => d.premium && !App.S.premium && !(E().unlocked || []).includes(d.id);

  // Material Icons (Rounded family in the app; filled paths here) used by the Compose screens
  const MI = {
    search: "M15.5 14h-.79l-.28-.27A6.471 6.471 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z",
    close: "M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z",
    tune: "M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z",
    back: "M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z",
    block: "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zM4 12c0-4.42 3.58-8 8-8 1.85 0 3.55.63 4.9 1.69L5.69 16.9A7.902 7.902 0 0 1 4 12zm8 8c-1.85 0-3.55-.63-4.9-1.69L18.31 7.1A7.902 7.902 0 0 1 20 12c0 4.42-3.58 8-8 8z",
    smile: "M11.99 2C6.47 2 2 6.47 2 12s4.47 10 9.99 10S22 17.53 22 12 17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm1-10.06L14.06 11l1.06-1.06L16.18 11l1.06-1.06-2.12-2.12zm-4.12 0L9.94 11 11 9.94 8.88 7.82 6.76 9.94 7.82 11zM12 17.5c2.33 0 4.31-1.46 5.11-3.5H6.89c.8 2.04 2.78 3.5 5.11 3.5z",
    emotions: "M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM8.5 8c.83 0 1.5.67 1.5 1.5S9.33 11 8.5 11 7 10.33 7 9.5 7.67 8 8.5 8zM12 18c-2.28 0-4.22-1.66-5-4h10c-.78 2.34-2.72 4-5 4zm3.5-7c-.83 0-1.5-.67-1.5-1.5S14.67 8 15.5 8s1.5.67 1.5 1.5-.67 1.5-1.5 1.5z",
  };
  const mi = (n, size, color) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" style="display:block;flex-shrink:0" aria-hidden="true"><path d="${MI[n]}" fill="${color}"/></svg>`;
  // CutieTopBar: padding 20/8 dp, 48 dp back (ArrowBack, padding 12), bold _16ssp title, actions spaced 12 dp
  const topBar = (title, right = "", backAttr = "data-back") => `
    <div class="ll-h cv" style="padding:8px 20px;flex-shrink:0">
      <span ${backAttr} style="width:48px;height:48px;padding:12px;box-sizing:border-box;border-radius:50%;cursor:pointer">${mi("back", 24, "var(--poke-text)")}</span>
      <span class="k-b line1 w1" style="font-size:${sd(16)};color:var(--poke-text)">${esc(title)}</span>
      <span class="ll-h cv" style="gap:12px">${right}</span>
    </div>`;
  // CutieCircleIcon: 48 dp circle, surfaceVariant (or primary @18% when active), 22 dp icon
  const circle = (inner, act, active) => `
    <span data-act="${act}" style="width:48px;height:48px;border-radius:50%;display:grid;place-items:center;flex-shrink:0;cursor:pointer;background:${active ? "rgba(139,52,214,.18)" : "var(--poke-surface-alt)"}">${inner}</span>`;
  const circleIcon = (n, act, active) => circle(mi(n, 22, active ? "var(--brand-primary)" : "var(--poke-text-secondary)"), act, active);
  // M3 Switch (PokeSwitch): 52×32 track; checked = primary + 24 dp white thumb, unchecked = divider track + 16 dp thumb
  const m3switch = (on, act) => `
    <span data-act="${act}" role="switch" aria-checked="${on}" style="position:relative;flex-shrink:0;width:52px;height:32px;box-sizing:border-box;border-radius:16px;border:2px solid ${on ? "var(--brand-primary)" : "var(--poke-divider)"};background:${on ? "var(--brand-primary)" : "var(--poke-divider)"};cursor:pointer">
      <i style="position:absolute;top:50%;left:${on ? 22 : 6}px;width:${on ? 24 : 16}px;height:${on ? 24 : 16}px;margin-top:-${on ? 12 : 8}px;border-radius:50%;background:#FFFFFF;transition:all .15s"></i>
    </span>`;
  // CutieCard: Surface radius 16, shadowElevation 2 dp, padding 16
  const card = (inner, attrs = "", style = "") => `<div class="cc" ${attrs} style="border-radius:16px;background:#FFFFFF;box-shadow:0 1px 3px rgba(0,0,0,.12),0 1px 2px rgba(0,0,0,.08);padding:16px;box-sizing:border-box;${attrs.includes("data-") ? "cursor:pointer;" : ""}${style}">${inner}</div>`;
  const titleMedium = (t) => `<div class="k-b" style="font-size:17px;line-height:22px;color:var(--poke-text)">${t}</div>`;
  const bodySmall = (t) => `<div class="k-r" style="font-size:12px;line-height:16px;color:var(--poke-text-secondary)">${t}</div>`;
  // EnableBanner: card with title / On · Tap to turn on, optional Tune circle (active), M3 switch
  const enableBanner = (withTune) => card(`
    <div class="ll-h cv">
      <div class="w1">${titleMedium("Emoji Battery")}${bodySmall(E().enabled ? "On" : "Tap to turn on")}</div>
      ${withTune ? `${circle(mi("tune", 22, "var(--brand-primary)"), "openCustomize", true)}<span style="width:8px"></span>` : ""}
      ${m3switch(E().enabled, "ebToggle")}
    </div>`);
  const batteryPreview = (d, level, bg = "#FFFFFF", big = false) => `
    <span class="eb-bat ${big ? "big" : ""}"><span class="eb-emoji">${d.emoji}</span><span class="eb-bar" style="background:${bg}"><i style="width:${level}%;background:${d.color}"></i></span><b>${level}%</b></span>`;
  const slider = (label, key, min = 0, max = 100, fmt = (v) => v) => `
    <div style="margin-top:10px"><div class="row" style="justify-content:space-between;font-size:13px"><span class="semi">${label}</span><span class="muted" data-out="${key}">${fmt(E()[key])}</span></div>
      <input type="range" class="seek on-sunken" min="${min}" max="${max}" value="${E()[key]}" style="--p:${(E()[key] - min) / (max - min) * 100}%" data-act="ebSlide" data-key="${key}"></div>`;

  // Shared actions for every Emoji screen
  const common = {
    openCustomize() { App.go("emoji-customize"); },
    ebToggle() {
      const e = E();
      if (!e.enabled && !(App.S.overlayGranted && e.a11y)) return App.go("emoji-permission");
      e.enabled = !e.enabled; App.refresh();
    },
    ebSlide(el) {
      const k = el.dataset.key; const v = +el.value;
      E()[k] = v;
      el.style.setProperty("--p", (v - +el.min) / (+el.max - +el.min) * 100 + "%");
      const o = document.querySelector(`[data-out="${k}"]`); if (o) o.textContent = v;
      App.renderStatus();
      document.querySelectorAll(".eb-live").forEach((n) => (n.outerHTML = livePreview()));
    },
    ebApply() { E().enabled = App.S.overlayGranted && E().a11y ? true : E().enabled; App.popTo("emoji-home"); App.toast("Applied"); },
  };
  const livePreview = () => {
    const e = E(); const d = design(e.design);
    return `<div class="eb-live"><span>9:41</span><span class="fill"></span>${batteryPreview(d, e.troll ? e.trollLevel : e.level, e.bg)}</div>`;
  };

  // DesignCell (MainScreen.kt): radius_card 12, surface / brand_soft when selected, 1 dp hairline, padding 4sdp;
  // square surfaceVariant image box with ShimejiFavoriteHeart; ShimejiSelectCta (24sdp, Select filled / Unlock outlined)
  const cell = (d, i) => {
    const e = E();
    const lock = locked(d);
    const sel = e.design === d.id && e.enabled;
    return `
      <div class="ll-v" data-act="pick" data-id="${d.id}" style="gap:${sd(4)};padding:${sd(4)};border-radius:12px;background:${sel ? "var(--brand-soft)" : "var(--surface)"};box-shadow:inset 0 0 0 1px var(--stroke-hairline);cursor:pointer;min-width:0">
        <div style="position:relative;aspect-ratio:1;border-radius:12px;background:var(--poke-surface-alt);display:grid;place-items:center;overflow:hidden">
          <span style="padding:${sd(8)};transform:scale(.78)" title="design image (remote catalog)">${batteryPreview(d, 70 - (i * 7) % 50)}</span>
          <span data-act="fav" data-id="${d.id}" style="position:absolute;top:0;right:0;width:48px;height:48px;display:flex;justify-content:flex-end;cursor:pointer">
            <span style="margin:${sd(4)};width:${sd(18)};height:${sd(18)};padding:${sd(4)};box-sizing:border-box;border-radius:50%;background:var(--surface)">${icon(e.favorites.has(d.id) ? "ic_heart_filled" : "ic_heart_outline", "100%")}</span>
          </span>
        </div>
        <span class="ll-h cv k-b" style="height:${sd(24)};justify-content:center;gap:${sd(4)};padding:0 ${sd(4)};border-radius:${sd(21)};font-size:${sd(7)};${lock ? "background:var(--surface);color:var(--brand-primary);box-shadow:inset 0 0 0 1px var(--brand-primary)" : "background:var(--brand-primary);color:var(--surface)"}">
          ${lock ? icon("ic_lock", sd(8), "", "var(--brand-primary)") : ""}${lock ? "Unlock" : "Select"}
        </span>
      </div>`;
  };

  /* ---------- Emoji Battery home ---------- */
  let cat = "all"; let searching = false; let q = ""; let favOnly = false;
  App.add({
    id: "emoji-home", group: "Emoji Battery", title: "Emoji Battery", file: F, path: ["home", "emoji-home"],
    source: ["emoji/EmojiBatteryActivity.kt", "emoji/EmojiBatteryNav.kt", "emoji/main/MainScreen.kt (MainScreen / HomeTab / DesignCell)", "emoji/components/CutieUi.kt", "emoji/editor/LayerPicker.kt (CatalogCategoryRow, ShimejiSelectCta)", "emoji/ads/EmojiNativeAd.kt (mixNativeAdRows)", "ui/theme (anime, Kodchasan)"],
    notes: "Compose screen. Top bar with search and favourites filter. Enable card (switch + Customize), category chips, then a 3-column grid of emoji+battery designs with native ad rows. Selecting a free design applies it and opens the Status Bar editor (after an interstitial); a premium one opens the Unlock sheet. Turning the switch on without the overlay + accessibility permissions opens the Permission screen.",
    links: ["emoji-customize", "emoji-editor", "emoji-permission", "sheet-premium"],
    render: () => {
      const e = E();
      let items = D.EMOJI_DESIGNS.filter((d) => cat === "all" || d.cat === cat);
      if (favOnly) items = D.EMOJI_DESIGNS.filter((d) => e.favorites.has(d.id));
      if (searching && q) items = items.filter((d) => (d.name + d.cat).toLowerCase().includes(q.toLowerCase()));
      // mixNativeAdRows: 3 per row, a full-width native (layout_native_home) at grid row 1, 6, 11…
      const rows = [];
      for (let i = 0, r = 0; i < items.length; r++) {
        if (App.S.ads && !App.S.premium && r >= 1 && (r - 1) % 5 === 0) { rows.push(`<div class="nat-slot" style="grid-column:1/-1">${nat("home")}</div>`); continue; }
        items.slice(i, i + 3).forEach((d, k) => rows.push(cell(d, i + k)));
        i += 3;
      }
      const span = (x) => `<div style="grid-column:1/-1">${x}</div>`;
      return `
      <div class="eb and">
        ${topBar("Emoji Battery", `${circleIcon("search", "search", searching)}${circle(icon(favOnly ? "ic_heart_filled" : "ic_heart_outline", 22), "favs", favOnly)}`)}
        <div class="scroll" style="flex:1;min-height:0">
          <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding:20px 20px 24px">
            ${span(enableBanner(true))}
            ${searching ? span(`
              <label class="ll-h cv" style="height:56px;padding:0 12px;border-radius:999px;box-shadow:inset 0 0 0 1px var(--poke-divider);gap:12px">
                ${mi("search", 24, "var(--poke-text-secondary)")}
                <input id="eb-q" class="k-m w1" placeholder="Search designs…" value="${esc(q)}" data-act="q" style="border:0;outline:0;background:none;font:inherit;font-weight:500;font-size:15px;color:var(--poke-text)">
                <span data-act="search" style="cursor:pointer">${mi("close", 24, "var(--poke-text-secondary)")}</span>
              </label>`) : ""}
            ${span(`<div class="hscroll ll-h" style="gap:${sd(8)}">${D.EMOJI_CATS.map((c) => {
              const on = !favOnly && c.id === cat;
              return `<span class="k-sb ${on ? "" : ""}" data-act="cat" data-id="${c.id}" style="flex-shrink:0;min-height:${sd(32)};box-sizing:border-box;display:grid;place-items:center;padding:${sd(8)} ${sd(12)};border-radius:16px;font-size:${sd(12)};cursor:pointer;${on ? "background:var(--brand-primary);color:var(--surface)" : "background:var(--surface);color:var(--text-secondary);box-shadow:inset 0 0 0 1px var(--stroke-hairline)"}">${c.title}</span>`;
            }).join("")}</div>`)}
            ${rows.join("")}
            ${items.length ? "" : span(`<div class="k-r" style="padding-top:48px;text-align:center;font-size:15px;color:var(--poke-text-secondary)">${favOnly ? "No favorites yet — tap the heart on a design" : `No results for "${esc(q)}"`}</div>`)}
          </div>
        </div>
      </div>`;
    },
    actions: {
      ...common,
      search() { searching = !searching; q = ""; App.refresh(); },
      q(el) { q = el.value; const pos = el.selectionStart; App.refresh(); const n = document.getElementById("eb-q"); n.focus(); n.setSelectionRange(pos, pos); },
      favs() { favOnly = !favOnly; App.refresh(); },
      cat(el) { cat = el.dataset.id; favOnly = false; App.refresh(); },
      fav(el) { const f = E().favorites; const id = el.dataset.id; f.has(id) ? f.delete(id) : f.add(id); App.refresh(); },
      pick(el) {
        const d = design(el.dataset.id);
        if (locked(d)) return App.open("sheet-premium", { emoji: d.id });
        E().design = d.id;
        App.go("emoji-editor");
      },
    },
  });

  /* ---------- Customize ---------- */
  App.add({
    id: "emoji-customize", group: "Emoji Battery", title: "Customize", file: F, path: ["home", "emoji-home", "emoji-customize"],
    source: ["emoji/main/MainScreen.kt (CustomizeScreen / CustomizeTab / EnableBanner)", "emoji/components/CutieUi.kt", "emoji/ads/EmojiNativeAd.kt (FixedEmojiHomeNativeAd → layout_native_home)"],
    notes: "Hub for the overlay tools: Status Bar Custom (editor), Notch, Stickers, Battery troll and Hidden apps.",
    links: ["emoji-editor", "emoji-notch", "emoji-stickers", "emoji-troll", "emoji-hidden"],
    render: () => `
      <div class="eb and">
        ${topBar("Customize")}
        <div class="scroll ll-v" style="flex:1;min-height:0;padding:20px;gap:16px;box-sizing:border-box">
          ${enableBanner(false)}
          <div class="nat-slot">${nat("home")}</div>
          <div class="ll-h" style="gap:16px">
            ${card(`
              ${titleMedium("Status Bar Custom")}${bodySmall("Change how your battery looks")}
              <div class="w1" style="display:grid;place-items:center">${mi("smile", 96, "var(--brand-primary)")}</div>
              <span class="k-b" style="height:52px;border-radius:999px;background:var(--brand-primary);display:grid;place-items:center;padding:0 28px;font-size:16px;color:#FFFFFF">Customize now</span>`,
              `data-go="emoji-editor"`, "flex:.55;height:240px;display:flex;flex-direction:column")}
            <div class="ll-v" style="flex:.45;gap:16px;min-width:0">
              ${card(titleMedium("Notch") + bodySmall("Add a notch view to the status bar"), `data-go="emoji-notch"`, "height:112px;overflow:hidden")}
              ${card(titleMedium("Status bar stickers") + bodySmall("Add fun animated stickers"), `data-go="emoji-stickers"`, "height:112px;overflow:hidden")}
            </div>
          </div>
          <div class="ll-h cv" data-go="emoji-troll" style="flex-shrink:0;height:140px;box-sizing:border-box;padding:20px;border-radius:24px;background:var(--brand-primary);cursor:pointer">
            <div class="w1">
              <div class="k-b" style="font-size:22px;line-height:28px;font-weight:800;color:#FFFFFF">Battery troll</div>
              <div class="k-m" style="font-size:15px;line-height:21px;color:#FFFFFF">Fake your battery level</div>
              <span class="k-b" style="display:inline-block;margin-top:12px;padding:8px 20px;border-radius:999px;background:#FFFFFF;font-size:15px;color:var(--brand-primary)">Troll mode</span>
            </div>
            ${mi("emotions", 72, "#FFFFFF")}
          </div>
          ${card(`<div class="ll-h cv"><div class="w1">${titleMedium("Hidden apps")}${bodySmall("Hide the battery bar in selected apps")}</div>${mi("block", 24, "var(--poke-text-secondary)")}</div>`, `data-go="emoji-hidden"`, "flex-shrink:0")}
        </div>
      </div>`,
    actions: common,
  });

  /* ---------- Status bar editor (1.5.12): emoji/editor/StatusBarEditorScreen.kt ---------- */
  // Everything is Figma px × (width / 393). Hue stops for the Color slider (hueStops + status_hue_*).
  const HUES = ["home_nav_active", "status_hue_1", "status_hue_2", "status_hue_3", "status_hue_4", "status_hue_5", "status_hue_6", "status_hue_7", "home_nav_active"];
  const HUE_HEX = () => HUES.map((n) => getComputedStyle(document.documentElement).getPropertyValue(`--c-${n}`).trim() || "#F53B4D");
  const hueAt = (t) => {
    const hex = HUE_HEX(); const stops = [0, 0.13, 0.25, 0.38, 0.5, 0.63, 0.75, 0.88, 1];
    let i = 0; while (i < stops.length - 1 && stops[i + 1] < t) i++;
    const a = stops[i], b = stops[Math.min(i + 1, 8)], f = b === a ? 0 : (t - a) / (b - a);
    const rgb = (h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
    const [x, y] = [rgb(hex[i]), rgb(hex[Math.min(i + 1, 8)])];
    return `rgb(${x.map((v, k) => Math.round(v + (y[k] - v) * f)).join(",")})`;
  };
  const ed = () => { const e = E(); if (e.sizeDp == null) { e.sizeDp = 24; e.pct = 64; e.hue = 0; } return e; };
  const X = (n) => `calc(${n} * var(--s))`;
  // SliderLine: 86px label (Montserrat SemiBold 12, home_text_title) + a 16px Canvas: track = half the height,
  // thumb radius = 0.82 × r with a 0.25 × r stroke. A transparent range input on top takes the drag.
  const line = (label, key, t, { track, fill, thumb, ring }) => `
    <div class="ll-h cv" style="height:${X(16)}">
      <span class="f-msb nfp line1" style="width:${X(86)};flex-shrink:0;font-size:${X(12)};color:${c("home_text_title")}">${label}</span>
      <span class="sl-line w1" data-key="${key}" style="position:relative;height:100%;--t:${t}">
        <i style="position:absolute;left:0;right:0;top:25%;height:50%;border-radius:${X(4)};background:${track}"></i>
        ${fill ? `<i class="sl-fill" style="position:absolute;left:0;top:25%;height:50%;border-radius:${X(4)};background:${fill};width:max(${X(8)}, calc(${X(8)} + (100% - ${X(16)}) * var(--t)))"></i>` : ""}
        <i class="sl-thumb" style="position:absolute;top:50%;left:calc(${X(8)} + (100% - ${X(16)}) * var(--t));width:${X(13.12)};height:${X(13.12)};margin:${X(-6.56)} 0 0 ${X(-6.56)};box-sizing:border-box;border-radius:50%;background:${thumb};border:${X(2)} solid ${ring}"></i>
        <input type="range" min="0" max="1000" value="${Math.round(t * 1000)}" data-act="edSlide" data-key="${key}" style="position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer">
      </span>
    </div>`;
  const preview = () => {
    const e = ed(); const d = design(e.design);
    const now = new Date();
    return `<div id="sb-live" class="ll-h cv" style="position:absolute;top:calc(var(--statusbar-h) + ${X(8)});left:${X(19)};right:${X(17)};height:${X(55)};padding:0 ${X(14)};border-radius:${X(15)};background:#FFFFFF;box-sizing:border-box;gap:6px" title="OverlayBatteryView">
      <span class="k-b" style="font-size:13px;color:${hueAt(e.hue)}">${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}</span><span class="w1"></span>
      <span style="font-size:11px;color:${hueAt(e.hue)}">▂▄▆█ ᯤ</span>
      <span class="eb-bat"><span class="eb-emoji" style="font-size:${e.sizeDp}px;line-height:1">${d.emoji}</span><span class="eb-bar"><i style="width:${e.pct}%;background:${d.color}"></i></span><b style="color:${hueAt(e.hue)}">${e.pct}%</b></span>
    </div>`;
  };
  App.add({
    id: "emoji-editor", group: "Emoji Battery", title: "Status Bar Custom", file: F, path: ["home", "emoji-editor"], edge: "full", demo: { id: "e0" },
    source: ["emoji/editor/StatusBarEditorScreen.kt", "emoji/EmojiBatteryNav.kt (startDesignId → editor)", "overlay/OverlayBatteryView.kt", "emoji/ads/EmojiNativeAd.kt (EmojiEditorNativeAd)"],
    notes: "1.5.12 editor: tapping a design on the Home Emoji tab opens EmojiBatteryActivity straight on this route (startDesignId). Full screen under a 72 % black scrim (status_sheet_scrim). The live status-bar strip (OverlayBatteryView: clock, signal, battery) sits under the status bar, 55 px high, radius 15. A white sheet (top radius 32) holds the battery glyph well, a divider and three sliders: Size (emoji 12–40 dp), Percentage (preview only) and Color (hue track; the thumb takes the picked colour), then “Apply now”. A 48 px close square floats 15 px above the sheet. Apply commits the draft: with overlay + accessibility granted it shows the INTER_SAVE interstitial and returns, otherwise it opens the permission screen. Below the sheet, a native (layout_native_home_collapse) for non-premium users.",
    links: ["emoji-permission", "home-emoji"],
    render: () => {
      const e = ed();
      const ads = App.S.ads && !App.S.premium;
      return `
      <div class="and ll-v" style="position:relative;flex:1;min-height:0;--s:calc(100cqw / 393);container-type:inline-size;background:${c("status_sheet_scrim")}">
        ${preview()}
        <div class="ll-v" style="position:absolute;left:0;right:0;bottom:0">
          <span class="tap" data-act="edClose" style="align-self:flex-end;margin:0 ${X(24)} ${X(15)} 0;width:${X(48)};height:${X(48)};box-sizing:border-box;border-radius:${X(16)};background:#FFFFFF;border:${X(4)} solid ${c("home_nav_stroke")};display:grid;place-items:center">
            <svg viewBox="0 0 12 12" style="width:${X(12)};height:${X(12)}"><path d="M0 0L12 12M12 0L0 12" stroke="#000" stroke-width="2" stroke-linecap="round"/></svg>
          </span>
          <div class="vscroll" style="max-height:calc(100cqh - var(--statusbar-h));border-radius:${X(32)} ${X(32)} 0 0;background:#FFFFFF;padding:0 ${X(24)};box-sizing:border-box">
            <div style="height:${X(20)}"></div>
            <span style="display:grid;place-items:center;width:${X(52)};height:${X(52)};box-sizing:border-box;border-radius:${X(16)};background:${c("status_icon_well")};border:${X(1)} solid ${c("status_icon_stroke")}">
              <svg viewBox="0 0 35 15.3" style="width:${X(35)};height:${X(15.3)}"><defs><linearGradient id="bg-g"><stop offset="0" stop-color="#FF2828"/><stop offset="1" stop-color="#7F5CFF"/></linearGradient></defs>
                <rect width="31.15" height="15.3" rx="3.37" fill="url(#bg-g)"/><rect x="32.2" y="4.28" width="2.8" height="6.73" rx="1.84" fill="url(#bg-g)"/></svg>
            </span>
            <div style="height:${X(14)}"></div>
            <div style="height:${X(1)};background:${c("status_divider")}"></div>
            <div style="height:${X(24)}"></div>
            ${line(se("quick_size_label"), "sizeDp", (e.sizeDp - 12) / 28, { track: c("status_percent_track"), fill: c("status_percent_fill"), thumb: "#FFFFFF", ring: c("status_percent_fill") })}
            <div style="height:${X(16)}"></div>
            ${line(se("editor_percentage"), "pct", e.pct / 100, { track: c("status_percent_track"), fill: c("status_percent_fill"), thumb: "#FFFFFF", ring: c("status_percent_fill") })}
            <div style="height:${X(16)}"></div>
            ${line(se("editor_color"), "hue", e.hue, { track: `linear-gradient(90deg, ${HUES.map((n) => c(n)).join(",")})`, thumb: hueAt(e.hue), ring: "#FFFFFF" })}
            <div style="height:${X(19)}"></div>
            <span class="f-mb nfp tap" data-act="edApply" style="display:grid;place-items:center;height:${X(52)};box-sizing:border-box;border-radius:${X(16)};background:${c("home_nav_active")};border:${X(2)} solid ${c("home_glass")};font-size:${X(15)};color:#FFFFFF">${se("apply_now")}</span>
          </div>
          ${ads ? `<div class="nat-slot" style="flex-shrink:0;min-height:70px;background:#FFFFFF">${nat("home_collapse")}</div>` : ""}
        </div>
      </div>`;
    },
    enter: (pp) => { if (pp.id) E().design = pp.id; },
    actions: {
      edSlide(el) {
        const e = ed(); const t = +el.value / 1000; const k = el.dataset.key;
        if (k === "sizeDp") e.sizeDp = Math.round(12 + t * 28);
        else if (k === "pct") e.pct = Math.round(t * 100);
        else e.hue = t;
        el.parentElement.style.setProperty("--t", t);
        if (k === "hue") el.parentElement.querySelector(".sl-thumb").style.background = hueAt(t);
        const live = document.getElementById("sb-live"); if (live) live.outerHTML = preview();
      },
      edClose() { App.back(); },
      edApply() {
        const S = App.S;
        if (S.overlayGranted && E().a11y) { E().enabled = true; App.toast("Interstitial (INTER_SAVE) → applied"); App.back(); }
        else App.go("emoji-permission");
      },
    },
  });

  /* ---------- Layer picker "View more" ---------- */
  App.add({
    id: "emoji-more", group: "Emoji Battery", title: "Emoji / Battery – View more", file: F, path: ["home", "emoji-home", "emoji-editor", "emoji-more"], demo: { kind: "Emoji" },
    source: ["emoji/editor/LayerPicker.kt (LayerPickerMoreScreen)"],
    notes: "Full 3-column grid for one layer kind, with catalog category chips.",
    render: (pp) => `
      <div class="eb">
        ${topBar(pp.kind || "Emoji")}
        <div class="hscroll" style="gap:8px;padding:4px 20px 12px">${D.EMOJI_CATS.map((c, i) => `<button class="chip ${i === 0 ? "on" : ""}">${c.title}</button>`).join("")}</div>
        <div class="scroll" style="padding:0 20px 20px"><div class="grid3" style="gap:12px">
          ${D.EMOJI_DESIGNS.map((d) => `<div class="eb-asset" style="width:auto" data-act="pick" data-id="${d.id}">
            <div class="eb-asset-img" style="height:auto;aspect-ratio:1">${(pp.kind || "Emoji") === "Emoji" ? `<span style="font-size:36px">${d.emoji}</span>` : `<span class="eb-bar" style="width:60px;height:22px"><i style="width:70%;background:${d.color}"></i></span>`}</div>
            <div class="char-st ${locked(d) ? "" : "sel"}">${locked(d) ? "Unlock" : "Select"}</div></div>`).join("")}
        </div></div>
      </div>`,
    actions: {
      pick(el) { const d = design(el.dataset.id); if (locked(d)) return App.open("sheet-premium", { emoji: d.id }); E().design = d.id; App.back(); },
    },
  });

  /* ---------- Background image ---------- */
  App.add({
    id: "emoji-background", group: "Emoji Battery", title: "Background image", file: F, path: ["home", "emoji-home", "emoji-editor", "emoji-background"],
    source: ["emoji/editor/BackgroundImageScreen.kt"],
    notes: "Background themes for the battery bar. Premium themes carry a crown and route to the Paywall.",
    render: () => `
      <div class="eb">
        ${topBar("Background image")}
        <div class="scroll" style="padding:4px 20px 20px"><div class="grid2" style="gap:12px">
          ${["#FBCFE8,#C4B5FD", "#BAE6FD,#A7F3D0", "#FDE68A,#FCA5A5", "#DDD6FE,#F5D0FE", "#1E1B4B,#7C3AED", "#FFE4E6,#FFFFFF", "#CCFBF1,#E0F2FE", "#FEF3C7,#FDE68A"].map((g, i) => `
            <div class="eb-card" style="padding:8px" ${i % 3 === 2 && !App.S.premium ? `data-go="iap"` : `data-act="bgimg"`}>
              <div style="aspect-ratio:2/1;border-radius:10px;background:linear-gradient(135deg,${g});position:relative">${i % 3 === 2 && !App.S.premium ? icon("ic_premium_crown", 20, "crown") : ""}</div>
              <button class="eb-btn sm" style="margin-top:8px;width:100%">Select</button>
            </div>`).join("")}
        </div></div>
      </div>`,
    actions: { bgimg() { App.back(); App.toast("Background applied"); } },
  });

  /* ---------- Notch / Stickers / Troll / Hidden apps ---------- */
  const scaffold = (title, body) => `
    <div class="eb">${topBar(title)}<div class="scroll" style="padding:4px 20px 16px">${body}</div>
      <div style="padding:8px 20px 12px"><button class="eb-btn block" data-act="ebApply">Apply</button></div></div>`;
  App.add({
    id: "emoji-notch", group: "Emoji Battery", title: "Notch", file: F, path: ["home", "emoji-home", "emoji-customize", "emoji-notch"],
    source: ["emoji/editor/OtherEditors.kt (NotchEditorScreen)"],
    notes: "Adds a decorative view around the camera cut-out: style (Teardrop / Island), size and X/Y position, reset.",
    render: () => scaffold("Notch", `
      <div class="eb-livephone"><span class="notch ${E().notchStyle || "island"}" style="width:${40 + E().height}px"></span></div>
      <div class="eb-card row" style="padding:14px;margin-top:12px"><div class="fill"><div class="bold">Notch overlay</div><div class="muted" style="font-size:12px">Add a creative view around the camera cutout</div></div>${sw(E().notch, "notchOn", "light")}</div>
      <div class="eb-card" style="padding:14px;margin-top:12px"><div class="bold">Notch style</div>
        <div class="row" style="gap:10px;margin-top:8px">${[["teardrop", "Teardrop"], ["island", "Island"]].map(([k, t]) => `<button class="eb-opt ${(E().notchStyle || "island") === k ? "on" : ""}" data-act="style" data-k="${k}"><span class="notch ${k}"></span>${t}</button>`).join("")}</div>
        ${slider("Height", "height")}${slider("Width", "size")}${slider("Horizontal (X)", "left")}${slider("Vertical (Y)", "right")}
        <button class="eb-btn outline" style="margin-top:10px" data-toast="Position reset">Reset position</button></div>`),
    actions: { ...common, notchOn() { E().notch = !E().notch; App.refresh(); }, style(el) { E().notchStyle = el.dataset.k; App.refresh(); } },
  });
  App.add({
    id: "emoji-stickers", group: "Emoji Battery", title: "Status bar stickers", file: F, path: ["home", "emoji-home", "emoji-customize", "emoji-stickers"],
    source: ["emoji/editor/OtherEditors.kt (StickersEditorScreen)"],
    notes: "Animated stickers drawn on the status bar.",
    render: () => scaffold("Status bar stickers", `
      <div class="eb-card row" style="padding:14px"><div class="fill"><div class="bold">Animated stickers</div><div class="muted" style="font-size:12px">Add fun stickers to your status bar</div></div>${sw(E().stickers, "stk", "light")}</div>
      <div class="grid3" style="gap:12px;margin-top:12px">${["🐾", "✨", "🌸", "🎀", "⭐", "🫧", "🍀", "🌙", "💖"].map((s, i) => `<div class="eb-card center" style="aspect-ratio:1;font-size:34px;${i === 1 ? "outline:2px solid var(--brand-primary)" : ""}">${s}</div>`).join("")}</div>`),
    actions: { ...common, stk() { E().stickers = !E().stickers; App.refresh(); } },
  });
  App.add({
    id: "emoji-troll", group: "Emoji Battery", title: "Battery troll", file: F, path: ["home", "emoji-home", "emoji-customize", "emoji-troll"],
    source: ["emoji/editor/OtherEditors.kt (TrollEditorScreen)"],
    notes: "Shows a fake percentage in the overlay (does not touch the real battery). The status bar of this prototype follows it.",
    render: () => scaffold("Battery troll", `
      ${livePreview()}
      <div class="eb-card row" style="padding:14px;margin-top:12px"><div class="fill"><div class="bold">Fake battery level</div><div class="muted" style="font-size:12px">Show a fake percentage in your overlay (does not change the real battery)</div></div>${sw(E().troll, "troll", "light")}</div>
      <div class="eb-card" style="padding:14px;margin-top:12px">${slider("Fake level", "trollLevel", 0, 100, (v) => v + "%")}</div>`),
    actions: { ...common, troll() { E().troll = !E().troll; App.refresh(); } },
  });
  App.add({
    id: "emoji-hidden", group: "Emoji Battery", title: "Hidden apps", file: F, path: ["home", "emoji-home", "emoji-customize", "emoji-hidden"],
    source: ["emoji/editor/NotAllowedAppScreen.kt"],
    notes: "Installed apps list; the overlay hides while a selected app is in the foreground.",
    render: () => `
      <div class="eb">${topBar("Hidden apps")}
        <div class="scroll" style="padding:4px 20px 16px">
          <div style="font-size:12.5px;color:var(--poke-text-secondary);margin-bottom:10px">The overlay is hidden while these apps are open.</div>
          <div class="eb-card">${D.HIDDEN_APPS.map((a, i) => `
            <div class="row" style="padding:12px 14px;gap:12px;${i ? "border-top:1px solid var(--poke-divider)" : ""}">
              <span class="center" style="width:36px;height:36px;border-radius:10px;background:hsl(${i * 45},70%,88%);font-weight:700">${a[0]}</span>
              <span class="fill semi">${a}</span>${sw(E().hidden.has(a), "hide", "light").replace("data-act", `data-app="${a}" data-act`)}
            </div>`).join("")}</div>
        </div></div>`,
    actions: { hide(el) { const h = E().hidden; const a = el.dataset.app; h.has(a) ? h.delete(a) : h.add(a); App.refresh(); } },
  });

  /* ---------- Permission ---------- */
  let agreed = false;
  App.add({
    id: "emoji-permission", group: "Emoji Battery", title: "Turn on Emoji Battery (permissions)", file: F, path: ["home", "emoji-home", "emoji-permission"],
    source: ["emoji/permission/PermissionScreen.kt", "emoji/permission/A11yConsentDialog.kt", "overlay/EmojiBatteryAccessibilityService.kt"],
    notes: "Two steps: Display over other apps, then the accessibility service (behind a prominent-disclosure consent dialog, required by Play policy). OEM hint for Xiaomi/Oppo/Vivo. Continue unlocks when both are granted and the terms box is ticked; the screen closes itself once everything is on.",
    links: ["dlg-a11y"],
    render: () => {
      const ov = App.S.overlayGranted; const a11 = E().a11y;
      const step = (n, title, body, done, act) => `
        <div class="eb-card" style="padding:14px;margin-top:12px">
          <div class="row" style="gap:10px"><span class="eb-step ${done ? "done" : ""}">${done ? "✓" : n}</span><span class="bold fill">${title}</span>
            ${done ? `<span class="eb-granted">Granted</span>` : `<button class="eb-btn sm" data-act="${act}">Grant</button>`}</div>
          <div style="font-size:12.5px;color:var(--poke-text-secondary);margin-top:6px">${body}</div>
        </div>`;
      return `
      <div class="eb">
        <div class="eb-top"><span class="fill"></span><button class="icbtn" data-back>${icon("ic_close_x", 20)}</button></div>
        <div class="scroll" style="padding:0 20px 16px">
          <div class="bold" style="font-size:22px">Turn on Emoji Battery</div>
          <div style="font-size:13px;color:var(--poke-text-secondary);margin-top:6px">The emoji battery bar is drawn over the status bar, so two permissions are required. After you grant them, return here — this screen closes by itself.</div>
          ${step(1, "Display over other apps", "Allows drawing the battery bar on screen. If you already granted this for the pet, this step is done.", ov, "grantOverlay")}
          ${step(2, "Turn on accessibility “Mooshi Battery Overlay”", "Used to align the battery bar with the status bar. The service does NOT read screen content, messages, or passwords.", a11, "grantA11y")}
          <div class="eb-hint">On Xiaomi/Redmi/POCO (MIUI/HyperOS) and some Oppo/Vivo phones: also enable Autostart and set battery to Unrestricted so the bar updates in real time.</div>
          <label class="row" style="gap:8px;margin-top:14px;font-size:13px"><input type="checkbox" ${agreed ? "checked" : ""} data-act="agree" style="accent-color:var(--brand-primary);width:18px;height:18px">I have read and agree to the terms of use</label>
        </div>
        <div style="padding:8px 20px 12px"><button class="eb-btn block" ${ov && a11 && agreed ? "" : "disabled"} data-act="cont">Continue</button></div>
      </div>`;
    },
    actions: {
      grantOverlay() { App.S.overlayGranted = true; App.toast("System settings → Display over other apps"); App.refresh(); },
      grantA11y() { App.open("dlg-a11y"); },
      agree(el) { agreed = el.checked; App.refresh(); },
      cont() { E().enabled = true; App.back(); App.toast("Emoji Battery is on"); },
    },
  });

  /* ---------- A11y consent dialog ---------- */
  App.add({
    id: "dlg-a11y", group: "Emoji Battery", title: "Accessibility consent", kind: "dialog", file: F, host: "emoji-permission",
    source: ["emoji/permission/A11yConsentDialog.kt"],
    notes: "Prominent disclosure before sending the user to Accessibility settings.",
    render: () => `
      <div class="bold" style="font-size:18px">Use Accessibility Service</div>
      <div style="font-size:13px;color:var(--text-secondary);margin:10px 0 16px;line-height:1.5">Mooshi uses the Accessibility Service API ONLY to position and display your custom emoji battery overlay on the status bar.<br><br>It does NOT read, collect or share screen content, messages, passwords or personal data.</div>
      <div class="row" style="gap:10px"><button class="btn sec fill" data-close>Don't allow</button><button class="btn fill" data-act="allow">Allow</button></div>`,
    actions: { allow() { App.S.emoji.a11y = true; App.close(); App.refresh(); App.toast("Accessibility → Mooshi Battery Overlay"); } },
  });
})();

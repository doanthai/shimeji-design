/*
 * First-run funnel (1.5.12): Splash → Language → Apply language → Favorite styles → Lucky Wheel (beforeOnboarding)
 * → Paywall → Home (OnBoardingActivity is still in the code but nothing starts it). Each render() is a 1:1 translation of the activity layout named in `source`.
 * Figma-era screens (Splash, Onboarding, Paywall) are percentage canvases: UI.canvas / UI.at / UI.fz (see ui.js),
 * sized like the activities' applyCanvasScale (Figma px × canvas width / Figma width).
 */
(function () {
  const { esc, p, sd, icon, nat, loading, s, se, c, canvas, at, box, u, fz } = UI;
  const D = window.DATA;
  const F = "firstrun.js";
  let timer = null;
  const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms); };
  const flagSrc = (f) => (f.startsWith("img:") ? `assets/img/${f.slice(4)}` : `assets/icons/${f}.svg`);
  const adsOn = () => App.S.ads && !App.S.premium;

  /* ---------- Splash: activity_splash.xml ---------- */
  // bg_splash_dot (white oval) tinted with backgroundTint
  const spark = (w, hb, vb, col) => `<i style="${at({ w, r: [1, 1], hb, vb })}border-radius:50%;background:${c(col)}"></i>`;
  App.add({
    id: "splash", group: "First run", title: "Splash", file: F, firstRun: true, solid: true, edge: "full",
    source: ["layout/activity_splash.xml", "ui/component/splash/SplashActivity.kt", "raw/loading_shimeji.json", "drawable-nodpi/bg_splash_sky.png", "drawable-nodpi/img_splash_wordmark.png"],
    notes: "Pinned under the status bar (pinUnderStatusBar). bg_splash_sky fills the screen (centerCrop); splash_canvas is a 393:852 Figma canvas above the banner: rounded app icon (radius_splash_logo 20dp), three sparkle dots, the wordmark, the tagline, “Getting your Shimeji ready…” and the loading_shimeji Lottie (55 % wide). Texts scale with the canvas (placeSplash: 13 / 12 px × width / 393). 1.5.12 no longer shows a native ad here (frAds gone); the bottom slot is the banner. First launch → Language; returning users → Paywall (non-premium) or Home.",
    states: [
      { label: "Returning user → Home", apply: () => App.go("home", {}, { reset: true }) },
    ],
    render: () => `
      <div class="and ll-v" style="position:relative;flex:1;min-height:0;background:${c("surface")}">
        <img src="assets/img/bg_splash_sky.webp" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
        ${canvas(393, 852, `
          <img src="assets/img/ic_app.webp" alt="" style="${at({ w: 0.2545, r: [100, 98], vb: 0.374 })}object-fit:cover;border-radius:20px">
          ${spark(0.0305, 0.336, 0.375, "splash_spark_gold")}
          ${spark(0.0204, 0.652, 0.395, "splash_spark_ice")}
          ${spark(0.0153, 0.682, 0.356, "splash_spark_blush")}
          <div class="ll-v cv" style="position:absolute;left:0;right:0;top:46.6%">
            <img src="assets/img/img_splash_wordmark.webp" alt="" style="width:35.37%;aspect-ratio:139/40;object-fit:contain">
            <div class="f-msb nfp" style="width:90%;margin-top:${u(11)};text-align:center;${fz(13)}color:${c("splash_tagline")}">${se("splash_tagline")}</div>
          </div>
          <div class="ll-v cv" style="position:absolute;left:0;right:0;top:78%">
            <div class="f-msb nfp" style="width:90%;text-align:center;${fz(12)}color:${c("splash_tagline")}">${se("splash_getting_ready")}</div>
            ${loading(`width:55%;aspect-ratio:924/329;margin-top:${u(10)}`)}
          </div>`, { vb: 0, base: 393 })}
        ${adsOn() ? `<div class="nat-slot" style="position:relative">${UI.adBanner()}</div>` : ""}
      </div>`,
    mount: () => later(() => { if (App.cur().id === "splash") App.go("language", {}, { reset: true }); }, 3200),
  });

  /* ---------- Language: activity_language.xml + item_language.xml (LanguageAdapter) ---------- */
  // LanguageActivity state: level 1 list → Done on a language with variants opens level 2.
  const L = { level: 1, parent: null, sel: null, doneLoading: false, fromSetting: false };
  let doneTimer = null;
  const langRows = () => (L.level === 1 ? D.LANGUAGES : L.parent.variants.map(([name, flag]) => ({ name, flag, iso: L.parent.iso })));
  function resetLanguage(fromSetting) {
    Object.assign(L, { level: 1, parent: null, sel: null, doneLoading: false, fromSetting });
    if (fromSetting) {
      // preselectSavedLanguage(): the saved iso is checked
      const iso = (App.S.lang || "en").split("-")[0];
      const i = D.LANGUAGES.findIndex((l) => l.iso === iso);
      L.sel = i >= 0 ? i : null;
    }
  }

  function languageRender() {
    const rows = langRows();
    const showHand = L.level === 1 && L.sel === null && !L.fromSetting;
    return `
    <div class="and ll-v" style="flex:1;min-height:0">
      <div class="ll-h cv" style="margin-top:${sd(12)}">
        ${L.level === 2 ? `<span data-act="langBack" style="box-sizing:border-box;width:${sd(32)};height:${sd(32)};margin-left:${sd(8)};padding:${sd(6)};cursor:pointer">${icon("ic_back", "100%")}</span>` : ""}
        <span class="k-b w1 line1" style="margin-left:${sd(16)};font-size:24px;color:var(--text-primary)">Select language</span>
        ${L.sel !== null ? `
          <span data-act="langDone" style="position:relative;width:35px;height:35px;margin:0 14px;display:grid;place-items:center;cursor:pointer">
            ${L.doneLoading ? `<i class="pb-small" style="width:24px;height:24px"></i>` : icon("bg_done_language", 35)}
          </span>` : ""}
      </div>
      ${L.fromSetting ? "" : `<div class="nat-slot" style="margin:${sd(8)} ${sd(16)} 0">${nat("language_small")}</div>`}
      <div class="ll-v" style="flex:1;min-height:0">
        <div class="scroll" style="flex:1;min-height:0;position:relative;padding-top:2px;padding-bottom:${sd(12)}">
          ${rows.map((l, i) => `
            <div class="d-bg_language_item ll-h cv" data-act="langPick" data-i="${i}" style="box-sizing:border-box;height:${sd(40)};margin:${sd(8)} ${sd(16)} 0;padding:0 ${sd(16)};cursor:pointer">
              <div class="ll-h" style="width:100%;align-items:flex-start">
                <img src="${flagSrc(l.flag)}" alt="" style="width:${sd(20)};height:${sd(20)};border-radius:50%;object-fit:cover">
                <span class="k-b w1" style="margin-left:${sd(16)};font-size:${sd(13)};color:var(--text-primary)">${esc(l.name)}</span>
                ${icon(L.sel === i ? "ic_check_circle_checked" : "ic_check_circle", sd(16))}
              </div>
            </div>`).join("")}
          ${showHand ? `<span class="lottie-hand" style="width:${sd(40)};height:${sd(40)};font-size:${sd(40)};right:${sd(16)};top:${sd(12)}"></span>` : ""}
        </div>
        ${L.fromSetting ? "" : `<div class="nat-slot">${nat("language")}</div>`}
      </div>
    </div>`;
  }

  const languageActions = {
    langPick(el) {
      // onLanguageRowSelected(): check the row, hide the hand, show Done with a 1 s spinner
      L.sel = +el.dataset.i;
      L.doneLoading = true;
      clearTimeout(doneTimer);
      doneTimer = setTimeout(() => { L.doneLoading = false; if (/language/.test(App.cur().id)) App.refresh(); }, 1000);
      App.refresh();
    },
    langDone() {
      // confirmLanguage()
      if (L.doneLoading) return;
      if (L.sel === null) { App.toast("Click Select Language"); return; }
      if (L.level === 1 && D.LANGUAGES[L.sel].variants) {
        L.parent = D.LANGUAGES[L.sel];
        L.level = 2; L.sel = null;
        App.refresh();
        return;
      }
      const row = langRows()[L.sel];
      App.S.lang = row.iso;
      if (L.fromSetting) { App.go("home", {}, { reset: true }); return; }
      App.go("apply-language", { name: row.name, flag: row.flag }, { reset: true });
    },
    langBack() {
      // handleLanguageBack(): level 2 → level 1 with the parent still checked
      L.level = 1;
      L.sel = D.LANGUAGES.indexOf(L.parent);
      App.refresh();
    },
  };

  const langNotes = "Level 1: ten languages in source order (English first); the hand_click Lottie sits at the list's top-right (alignParentTop, 12sdp / 16sdp margins). Tapping a row checks it and shows the Done button (bg_done_language) after a 1 s spinner. Done on English / Portuguese / Spanish / Arabic / Russian opens level 2 with their variants and a back arrow. Small native (layout_native_language_small) under the title, large native (layout_native_language) at the bottom.";
  App.add({
    id: "language", group: "First run", title: "Select language", file: F, firstRun: true,
    source: ["layout/activity_language.xml", "layout/item_language.xml", "ui/component/language/LanguageActivity.kt", "ui/component/language/LanguageAdapter.kt", "layout/layout_native_language.xml", "layout/layout_native_language_small.xml"],
    notes: langNotes,
    links: ["apply-language", "dlg-exit"],
    states: [
      { label: "Nothing selected", apply: () => resetLanguage(false) },
      { label: "Row picked", apply: () => { resetLanguage(false); L.sel = 2; } },
      { label: "Level 2 (English variants)", apply: () => { resetLanguage(false); L.level = 2; L.parent = D.LANGUAGES.find((l) => l.iso === "en"); } },
    ],
    enter: () => resetLanguage(false),
    render: languageRender,
    actions: languageActions,
  });

  App.add({
    id: "language-settings", group: "Home", title: "Language (from Settings)", file: F, path: ["home", "language-settings"],
    source: ["layout/activity_language.xml", "layout/item_language.xml", "ui/component/language/LanguageActivity.kt"],
    notes: "LanguageActivity with isFromSetting: the saved language is pre-checked, no hand, no native ads. Done applies the language and returns to Main (1.5.12 shows no INTER_LANGUAGE here); back at level 1 also returns to Main.",
    enter: () => resetLanguage(true),
    render: languageRender,
    actions: languageActions,
  });
  /* ---------- Apply language: activity_apply_language.xml ---------- */
  // raw/loading_apply_language: five 18 px dots pulsing 100→200 % / 100→30 % opacity, staggered by 2 frames (24 fps),
  // 280×160 composition shown centerCrop in a 104×28 dp view.
  const dots = () => `
    <span class="lt-dots" style="width:104px;height:28px">
      ${[[0.34, 0.45, 0.78], [0.54, 0.81, 0.89], [0.47, 0.31, 0.62], [0.81, 0.55, 0.82], [0.87, 0.42, 0.56]]
        .map(([r, g, b], i) => `<i style="background:rgb(${r * 255 | 0},${g * 255 | 0},${b * 255 | 0});animation-delay:${(i * 2 / 24).toFixed(3)}s"></i>`).join("")}
    </span>`;
  App.add({
    id: "apply-language", group: "First run", title: "Applying language", file: F, firstRun: true,
    source: ["layout/activity_apply_language.xml", "ui/component/language/ApplyLanguageActivity.kt", "raw/loading_apply_language.json"],
    notes: "The chosen language (flag, name, ic_radio_selected) under the 28sp title, then the loading_apply_language dots and “Applying language” centred in the space below. 1.5.12 hides fr_ads (no native here) and only preloads the Favorite native. Opens Favorite styles after 3 s.",
    links: ["favorite"],
    render: (pp) => {
      const name = pp.name || "English", flag = pp.flag || "ic_english";
      return `
      <div class="and ll-v" style="position:relative;flex:1;min-height:0">
        <div class="k-b" style="margin:24px 0 0 16px;font-size:28px;color:var(--text-primary)">${se("select_language")}</div>
        <div class="ll-h" style="margin:16px 16px 0;padding-bottom:16px">
          <img src="${flagSrc(flag)}" alt="" style="width:24px;height:24px">
          <span class="k-b w1" style="margin-left:12px;font-size:16px;color:var(--text-primary)">${esc(name)}</span>
          <i class="d-ic_radio_selected" style="width:24px;height:24px"></i>
        </div>
        <div class="ll-v cv" style="flex:1;min-height:0;justify-content:center">
          ${dots()}
          <span class="k-b" style="font-size:14px;color:var(--text-primary)">${se("applying_language")}</span>
        </div>
      </div>`;
    },
    mount: () => later(() => { if (App.cur().id === "apply-language") App.go("favorite", {}, { reset: true }); }, 3000),
  });

  /* ---------- Favorite styles: activity_favorite_character.xml + item_favorite_category.xml ---------- */
  const favSel = new Set();
  App.add({
    id: "favorite", group: "First run", title: "Favorite styles", file: F, firstRun: true,
    source: ["layout/activity_favorite_character.xml", "layout/item_favorite_category.xml", "ui/component/favorite/FavoriteCharacterActivity.kt", "ui/component/favorite/FavoriteCategoryAdapter.kt", "layout/layout_native_language_2.xml"],
    notes: "3-column grid of six styles in a NestedScrollView. A tap toggles bg_category_item ↔ bg_category_item_selected, shows ic_favorite_check and turns the label home_nav_active; the animation_click Lottie sits on the first tile until something is picked. “Next” (home_nav_active, invisible until the first pick) opens the Lucky Wheel with beforeOnboarding = true (1.5.12), which then leads to Onboarding. Native layout_native_language_2 is pinned to the bottom.",
    links: ["lucky"],
    render: () => `
      <div class="and ll-v" style="flex:1;min-height:0">
        <div class="scroll" style="flex:1;min-height:0">
          <div class="ll-v" style="padding-bottom:${sd(12)}">
            <div style="display:grid;grid-template-columns:repeat(3,1fr);margin-top:${sd(24)};padding:0 24px">
              ${D.FAVORITE_CATS.map((ct, i) => {
                const on = favSel.has(ct.id);
                return `
                <div style="position:relative;cursor:pointer" data-act="pick" data-id="${ct.id}">
                  <div class="${on ? "d-bg_category_item_selected" : "d-bg_category_item"}" style="margin:8px;aspect-ratio:1;padding:4px;box-sizing:border-box">
                    <div style="position:relative;width:100%;height:100%;border-radius:16px;overflow:hidden">
                      <img src="${ct.img}" alt="" style="width:100%;height:100%;object-fit:cover;display:block">
                      <i style="position:absolute;inset:0;border-radius:16px;box-shadow:inset 0 0 0 4px #FFFFFF"></i>
                    </div>
                  </div>
                  ${on ? `<span style="position:absolute;top:8px;right:8px">${icon("ic_favorite_check", 20)}</span>` : ""}
                  <div class="k-sb" style="margin-top:8px;text-align:center;font-size:${sd(14)};color:${on ? c("home_nav_active") : "var(--text-secondary)"}">${esc(s("favorite_" + ct.id))}</div>
                  ${i === 0 && favSel.size === 0 ? `<span class="lottie-hand" style="width:${sd(75)};height:${sd(75)};font-size:${sd(50)};left:50%;top:50%;margin:calc(-37.5 * var(--sdp)) 0 0 calc(-37.5 * var(--sdp))"></span>` : ""}
                </div>`;
              }).join("")}
            </div>
            <div class="k-b" style="margin-top:${sd(8)};padding:0 24px;text-align:center;font-size:24px;color:var(--text-primary)">${se("favorite_choose_title")}</div>
            <div class="k-sb" style="padding:0 24px;text-align:center;font-size:${sd(12)};color:var(--text-secondary)">${se("favorite_choose_subtitle")}</div>
            <span class="k-b" ${favSel.size ? `data-act="next"` : ""} style="align-self:center;padding:${sd(8)};font-size:16px;color:${c("home_nav_active")};cursor:pointer;${favSel.size ? "" : "visibility:hidden"}">${se("favorite_next")}</span>
          </div>
        </div>
        <div class="nat-slot">${nat("language_2")}</div>
      </div>`,
    actions: {
      pick(el) { const id = el.dataset.id; favSel.has(id) ? favSel.delete(id) : favSel.add(id); App.refresh(); },
      next() { App.go("lucky", { beforeOnboarding: true }, { reset: true }); },
    },
  });

  /* ---------- Onboarding: activity_onboarding.xml + item_on_boarding.xml (OnBoardingAdapter) ---------- */
  // OnBoardingActivity.getData(): 3 pages; page 1 (FULL_PAGE) is the full-screen native, skipped when it can't load.
  const OB = [
    { img: "img_onb_hero_1", title: "onb_title_photo", body: "onb_body_photo" },
    { full: true },
    { img: "img_onb_hero_2", title: "onb_title_create", body: "onb_body_create" },
  ];
  let ob = 0;
  const obLeave = () => { ob = 0; App.S.premium ? App.go("home", {}, { reset: true }) : App.go("iap", { funnel: true }, { reset: true }); };
  const obNext = () => {
    let n = ob + 1;
    if (n === 1 && !adsOn()) n = 2; // skipFullNativeIfCurrent(): no network / premium / failed → next page
    if (n >= OB.length) return obLeave();
    ob = n; App.refresh();
  };
  App.add({
    id: "onboarding", group: "First run", title: "Onboarding (not reached in 1.5.12)", file: F, firstRun: true, edge: "full",
    source: ["layout/activity_onboarding.xml", "layout/item_on_boarding.xml", "ui/component/onboarding/OnBoardingActivity.kt", "ui/component/onboarding/adapter/OnBoardingAdapter.kt", "layout/layout_native_language_2.xml", "layout/layout_native_full_closable.xml"],
    notes: "Not reached in 1.5.12: Routes.startOnBoardingActivity has no caller, so the Lucky Wheel (beforeOnboarding) goes straight to the Paywall. Kept for reference. Pinned under the status bar. ViewPager2 with swiping disabled, 3 pages. Content pages are a 393:852 canvas: the hero (img_onb_hero_*, fitXY, 393:471), the Montserrat title / body (24 / 14 px × width / 393), then “Next” on page 1 or the red “Start” pill (home_nav_active, 2 px home_glass stroke, radius 16 × scale) on page 3. The footer native (layout_native_language_2) loads on page 1 only; on page 3 fr_ads is invisible. Page 2 is a full-screen native (layout_native_full_closable) whose close button appears once it loads; it is skipped without ads. The last page opens the Paywall (or Home for premium users).",
    links: ["iap"],
    states: [
      { label: "Page 1", apply: () => { ob = 0; } },
      { label: "Page 2 (full native)", apply: () => { ob = 1; } },
      { label: "Page 3", apply: () => { ob = 2; } },
    ],
    enter: () => { ob = 0; },
    render: () => {
      const pg = OB[ob];
      if (pg.full) return `
        <div class="and" style="position:relative;flex:1;min-height:0;background:${c("surface")}">
          ${nat("full_closable")}
          <span class="admob-close-wrap" data-act="next" style="top:0;right:0;width:56px;height:56px;padding:16px"><i class="admob-close"></i></span>
          <span class="k-r" data-act="skip" style="position:absolute;left:0;top:0;opacity:.1;font-size:${sd(5)};color:${c("surface")};cursor:pointer">${se("text_skip")}</span>
        </div>`;
      const first = ob === 0;
      return `
      <div class="and ll-v" style="position:relative;flex:1;min-height:0;background:${c("surface")}">
        ${canvas(393, 852, `
          <img src="assets/img/${pg.img}.webp" alt="" style="position:absolute;top:0;left:0;width:100%;aspect-ratio:393/471;object-fit:fill">
          <div class="f-mb nfp" style="position:absolute;left:4.33%;right:5.09%;top:44.95%">
            <div style="${fz(24)}color:${c("detail_card_name")}">${se(pg.title)}</div>
            <div class="f-msb" style="margin-top:${u(8)};${fz(14)}color:${c("onb_body")}">${se(pg.body)}</div>
          </div>
          ${first ? `<span class="f-msb nfp" data-act="next" style="position:absolute;left:4.33%;top:57.04%;min-width:48px;min-height:48px;${fz(14)}color:${c("home_nav_active")};cursor:pointer">${se("next")}</span>`
            : `<span class="f-msb nfp" data-act="next" style="${at({ w: 0.6641, r: [261, 53.28], top: `calc(64.32% - 0.6641 * 100cqw * 53.28 / 261)` })}display:grid;place-items:center;box-sizing:border-box;border-radius:${u(16)};background:${c("home_nav_active")};border:max(1px, ${u(2)}) solid ${c("home_glass")};${fz(18)}color:#FFFFFF;cursor:pointer">${se("onb_start")}</span>`}
          <div style="position:absolute;left:0;right:0;top:64.32%;bottom:0;background:${c("surface")};overflow:hidden">
            ${first && adsOn() ? `<div class="nat-slot">${nat("language_2")}</div>` : ""}
          </div>`, { vb: 0, base: 393 })}
        <span class="k-r" data-act="skip" style="position:absolute;left:0;top:0;opacity:.1;font-size:${sd(5)};color:${c("surface")};cursor:pointer">${se("text_skip")}</span>
      </div>`;
    },
    actions: {
      next: obNext,
      skip: obLeave,
    },
  });

  /* ---------- Paywall: activity_iap.xml (IAPActivity) ---------- */
  // Prices are Play Billing values; the layout's tools text (VND) stands in.
  const PLAN = {
    WEEKLY: { name: "weekly", price: "29.000đ", cadence: "iap_weekly_cadence", credits: "iap_credits_weekly", period: "iap_period_week" },
    YEARLY: { name: "yearly", price: "99.000đ", cadence: "iap_yearly_cadence", credits: "iap_credits_yearly", period: "iap_period_year" },
    LIFETIME: { name: "lifetime", price: "139.000đ", cadence: "iap_lifetime_cadence", credits: "iap_credits_lifetime" },
  };
  let plan = "YEARLY";            // IAPActivity.currentPackage
  let closeShown = false;
  // paintRadio(): selected = home_nav_active oval + white dot (45.45 %); else surface oval, 2 px × scale iap_radio_stroke
  const radio = (on, w, top) => box(`${at({ w, r: [1, 1], top })}border-radius:50%;${on ? `background:${c("home_nav_active")}` : `background:${c("surface")};border:max(1px, ${u(2)}) solid ${c("iap_radio_stroke")}`}`,
    on ? `<i style="${at({ w: 0.4545, r: [1, 1] })}border-radius:50%;background:${c("surface")}"></i>` : "");
  // planWeekly / planLifetime (108:170) and planYearly (128:210): card art + texts on Guidelines
  function planCard(key, w, r, hb, vb, g, extra = "") {
    const x = PLAN[key], big = key === "YEARLY";
    const t = (top, html) => `<div style="position:absolute;left:0;right:0;top:${top}%;text-align:center">${html}</div>`;
    return box(`${at({ w, r, hb, vb })}cursor:pointer`, `
      <img src="assets/img/img_iap_card_${x.name}.webp" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:fill">
      ${extra}
      ${t(g[0], `<span class="f-msb nfp line1" style="display:block;${fz(18)}color:${c("home_text_title")}">${se(x.name)}</span>`)}
      ${t(g[1], `<span class="f-baloo nfp line1" style="display:block;font-weight:700;${fz(20)}color:${c("home_text_title")}">${x.price}</span>`)}
      ${t(g[2], `<span class="f-msb nfp line1" style="display:block;${fz(14)}color:${c("home_text_muted")}">${se(x.cadence)}</span>`)}
      ${t(g[3], `<span class="ll-h cv" style="justify-content:center"><img src="assets/img/img_home_coin.webp" alt="" style="width:${big ? 16 : 14}px;height:${big ? 16 : 14}px"><span class="f-msb nfp line1" style="margin-left:3px;${fz(big ? 12 : 11)}color:${c("home_text_title")}">${se(x.credits)}</span></span>`)}
      ${radio(plan === key, big ? 0.1719 : 0.2037, g[4] + "%")}`, `data-act="plan" data-id="${key}"`);
  }
  const ctaText = () => {
    const x = PLAN[plan];
    return plan === "LIFETIME" ? s("iap_continue_once", x.price) : s("iap_continue_price", x.price, s(x.period));
  };
  // bg_iap_emphasis tick (radius 2 × scale), rotated ±24°
  const mark = (hb, vb, rot) => `<i style="${at({ w: 0.0218, r: [9, 4], hb, vb })}transform:rotate(${rot}deg);border-radius:${u(2)};background:${c("iap_emphasis")}"></i>`;
  const hero = (img, w, hb, vb) => `<img src="assets/img/${img}.webp" alt="" style="${at({ w, r: [1, 1], hb, vb })}object-fit:fill">`;
  const check = (hb) => `<img src="assets/icons/ic_iap_check.svg" alt="" style="${at({ w: 0.0452, r: [1, 1], hb })}">`;
  const benefit = (hb, key) => `<span class="f-msb nfp line1" style="${at({ w: 0.25, hb, top: "50%" })}transform:translateY(-50%);${fz(12)}color:${c("home_text_title")}">${se(key)}</span>`;

  App.add({
    id: "iap", group: "First run", title: "Paywall (Premium)", file: F, solid: true, edge: "full",
    source: ["layout/activity_iap.xml", "shimeji/iap/IAPActivity.kt", "drawable/bg_iap_*.xml", "drawable-nodpi/img_iap_*.png"],
    notes: "Edge to edge on iap_screen. One 412:917 Figma canvas (centred): img_iap_bg, the logo, the “Meet your whole crew!” art with four emphasis ticks, four Shimeji heads, the white benefit strip (All Shimejis · Ad-free · Full access), three plan cards (Weekly · Yearly “Recommended” · Lifetime, each with credits) and the red Continue pill with a chevron. Yearly is preselected; the CTA reads “Continue · price / period” (iap_continue_price / iap_continue_once). Texts auto-size to Figma px × width / 412. From the funnel the close button (ic_iap_close) appears after 2 s and leads to Home; otherwise it is visible at once and goes back. The LocalLoopVideoView is gone in 1.5.12.",
    links: ["home"],
    states: [
      { label: "Weekly", apply: () => { plan = "WEEKLY"; } },
      { label: "Yearly (default)", apply: () => { plan = "YEARLY"; } },
      { label: "Lifetime", apply: () => { plan = "LIFETIME"; } },
    ],
    enter: () => { closeShown = false; plan = "YEARLY"; },
    render: (pp) => `
      <div class="and ll-v" style="position:relative;flex:1;min-height:0;background:${c("iap_screen")}">
        ${canvas(412, 917, `
          <img src="assets/img/img_iap_bg.webp" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:fill">
          <img src="assets/img/ic_logo.webp" alt="" style="${at({ w: 0.4879, r: [201, 67], hb: 0.4976, vb: 0.04 })}object-fit:fill">
          <img src="assets/img/img_iap_hero.webp" alt="" style="${at({ w: 0.8835, r: [364, 65], hb: 0.5, vb: 0.1185 })}object-fit:fill">
          ${mark(0.0571, 0.1314, -24)}${mark(0.0769, 0.1435, -24)}${mark(0.9429, 0.1314, 24)}${mark(0.9231, 0.1435, 24)}
          ${hero("img_iap_hero_bunny", 0.3051, 0, 0.2647)}
          ${hero("img_iap_hero_cream", 0.3170, 0.3593, 0.2276)}
          ${hero("img_iap_hero_green", 0.2839, 0.9601, 0.2237)}
          ${hero("img_iap_hero_blue", 0.3031, 0.8085, 0.2749)}
          ${box(`${at({ w: 0.9126, r: [376, 46], hb: 0.5, vb: 0.4237 })}background:${c("surface")};border-radius:${u(11)}`, `
            ${check(0.0836)}${benefit(0.1879, "iap_benefit_all_shimejis")}
            ${check(0.4123)}${benefit(0.6064, "iap_benefit_ad_free")}
            ${check(0.7214)}${benefit(1, "iap_benefit_full_access")}`)}
          ${planCard("WEEKLY", 0.2621, [108, 170], 0.0724, 0.6439, [27.06, 41.18, 55.88, 66.47, 80])}
          ${planCard("YEARLY", 0.3107, [128, 210], 0.5, 0.6563, [37.62, 49.05, 59.52, 68.57, 80.95],
            `<span class="f-msb nfp line1" style="${at({ w: 0.8125, r: [104, 28], top: "20.48%" })}display:grid;place-items:center;border-radius:${u(14)};background:${c("iap_badge")};${fz(11)}color:${c("surface")}">${se("iap_recommended")}</span>`)}
          <img src="assets/img/img_iap_yearly_paws.webp" alt="" style="${at({ w: 0.1699, r: [70, 57], hb: 0.5, vb: 0.514 })}object-fit:fill;pointer-events:none">
          ${planCard("LIFETIME", 0.2621, [108, 170], 0.9276, 0.6439, [27.06, 41.18, 55.88, 66.47, 80])}
          ${box(`${at({ w: 0.9126, r: [376, 64], hb: 0.5, vb: 0.8195 })}box-sizing:border-box;border-radius:${u(32)};background:${c("home_nav_active")};border:max(1px, ${u(4)}) solid ${c("home_glass")};cursor:pointer`, `
            <span class="f-msb nfp line1" style="${at({ w: 0.7979, hb: 0.4474, top: "50%" })}transform:translateY(-50%);text-align:center;${fz(16)}color:${c("surface")}">${esc(ctaText())}</span>
            <img src="assets/icons/ic_iap_chevron.svg" alt="" style="${at({ w: 0.0426, r: [1, 1], hb: 0.9611 })}">`, `data-act="buy"`)}
          <span class="f-msb nfp" data-act="restore" style="position:absolute;left:50%;top:84.84%;transform:translateX(-50%);white-space:nowrap;${fz(14)}color:${c("home_text_muted")};cursor:pointer">${se("iap_restore")}</span>
          <div class="ll-h f-msb nfp" style="position:absolute;left:50%;top:95.2%;transform:translateX(-50%);white-space:pre;${fz(12)}color:${c("home_text_title")}">
            <span data-toast="Opens Terms of Service" style="cursor:pointer">${se("iap_terms")}</span><span>${se("iap_dot_separator")}</span><span data-toast="Opens Privacy Policy" style="cursor:pointer">${se("iap_privacy")}</span>
          </div>
          ${!pp.funnel || closeShown ? `<span ${pp.funnel ? `data-go="home" data-reset` : "data-back"} style="${at({ w: 0.1165, r: [1, 1], hb: 0.9808, vb: 0.0023 })}box-sizing:border-box;padding:${u(15)};cursor:pointer"><img src="assets/icons/ic_iap_close.svg" alt="" style="width:100%;height:100%;object-fit:contain"></span>` : ""}
        `, { vb: 0.5, base: 412 })}
      </div>`,
    mount: (root, pp) => {
      if (pp.funnel && !closeShown) setTimeout(() => { closeShown = true; if (App.cur().id === "iap") App.refresh(); }, 2000);
    },
    actions: {
      plan(el) { plan = el.dataset.id; App.refresh(); },
      restore() { App.toast("verifyPurchased(true)"); },
      buy() {
        App.S.premium = true; App.syncToggles();
        App.toast(s("purchase_success"));
        setTimeout(() => App.go("home", {}, { reset: true }), 700);
      },
    },
  });
})();

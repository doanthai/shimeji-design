/*
 * First-run funnel: Splash → Language → Apply language → Favorite styles → Onboarding → Paywall → Home.
 * Each render() is a 1:1 translation of the activity layout named in `source` (sizes: UI.sd(n) = _Nsdp/_Nssp,
 * plain px = dp/sp). Runtime styling (visibility, drawables swapped in code) follows the Activity/Adapter.
 */
(function () {
  const { esc, p, sd, icon, nat, loading } = UI;
  const D = window.DATA;
  const F = "firstrun.js";
  let timer = null;
  const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms); };
  const flagSrc = (f) => (f.startsWith("img:") ? `assets/img/${f.slice(4)}` : `assets/icons/${f}.svg`);

  /* ---------- Splash: activity_splash.xml ---------- */
  let splashAd = false;
  App.add({
    id: "splash", group: "First run", title: "Splash", file: F, firstRun: true,
    source: ["layout/activity_splash.xml", "ui/component/splash/SplashActivity.kt", "ui/widget/ShimejiLoadingView.kt", "assets/loading/loading.json", "layout/layout_native_splash.xml"],
    notes: "LocalLoopVideoView fills the screen; ShimejiLoadingView (150sdp tall, the LOADING Lottie) sits above \"Ads are about to be shown...\". frAds (layout_native_splash) and the banner are gone unless remote config shows them. First launch → Language; returning users → Paywall (non-premium) or Home.",
    states: [
      { label: "No ad (default)", apply: () => { splashAd = false; } },
      { label: "Native splash ad", apply: () => { splashAd = true; } },
      { label: "Returning user → Home", apply: () => App.go("home", {}, { reset: true }) },
    ],
    render: () => `
      <div class="and" style="position:relative;flex:1;min-height:0;background:var(--surface-sunken)">
        <video src="assets/img/splash_2.mp4" autoplay muted loop playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:var(--surface-sunken)"></video>
        <div class="ll-v" style="position:absolute;left:0;right:0;bottom:0">
          ${loading(`width:100%;height:${sd(150)}`)}
          ${App.S.ads && !App.S.premium ? `<div class="k-sb" style="margin-bottom:8px;text-align:center;font-size:16px;color:#000">Ads are about to be shown...</div>` : `<div style="height:27px"></div>`}
          ${splashAd ? `<div class="nat-slot">${nat("splash")}</div>` : ""}
        </div>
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
        <div class="scroll" style="flex:1;min-height:0;position:relative;padding-top:2px">
          ${rows.map((l, i) => `
            <div class="d-bg_language_item ll-h cv" data-act="langPick" data-i="${i}" style="box-sizing:border-box;height:${sd(40)};margin:${sd(8)} ${sd(16)} 0;padding:0 ${sd(16)};cursor:pointer">
              <div class="ll-h" style="width:100%;align-items:flex-start">
                <img src="${flagSrc(l.flag)}" alt="" style="width:${sd(20)};height:${sd(20)};border-radius:50%;object-fit:cover">
                <span class="k-b w1" style="margin-left:${sd(16)};font-size:${sd(13)};color:var(--text-primary)">${esc(l.name)}</span>
                ${icon(L.sel === i ? "ic_check_circle_checked" : "ic_check_circle", sd(16))}
              </div>
            </div>`).join("")}
          ${showHand ? `<span class="lottie-hand" style="width:${sd(40)};height:${sd(40)};font-size:${sd(40)};right:${sd(16)};top:calc(2px + ${sd(104)})"></span>` : ""}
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
      if (L.fromSetting) { App.go("home", {}, { reset: true }); if (App.S.ads && !App.S.premium) App.toast("Interstitial ad (INTER_LANGUAGE), then Main"); return; }
      App.go("apply-language", { name: row.name, flag: row.flag }, { reset: true });
    },
    langBack() {
      // handleLanguageBack(): level 2 → level 1 with the parent still checked
      L.level = 1;
      L.sel = D.LANGUAGES.indexOf(L.parent);
      App.refresh();
    },
  };

  const langNotes = "Level 1: ten languages; the device language is moved to row 2 and the hand_click Lottie points at it. Tapping a row checks it and shows the Done button (bg_done_language) after a 1 s spinner. Done on English / Portuguese / Spanish / Arabic / Russian opens level 2 with their variants and a back arrow. Small native (layout_native_language_small) under the title, large native (layout_native_language) at the bottom.";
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
    id: "language-settings", group: "Home", title: "Language (from Settings)", file: F, path: ["home", "settings", "language-settings"],
    source: ["layout/activity_language.xml", "layout/item_language.xml", "ui/component/language/LanguageActivity.kt"],
    notes: "LanguageActivity with isFromSetting: the saved language is pre-checked, no hand, no native ads. Done applies the language and returns to Main after an interstitial; back at level 1 also returns to Main.",
    enter: () => resetLanguage(true),
    render: languageRender,
    actions: languageActions,
  });
  /* ---------- Apply language: activity_apply_language.xml ---------- */
  App.add({
    id: "apply-language", group: "First run", title: "Applying language", file: F, firstRun: true,
    source: ["layout/activity_apply_language.xml", "ui/component/language/ApplyLanguageActivity.kt", "layout/layout_native_language.xml"],
    notes: "Shows the chosen language with ic_radio_selected and the LOADING animation, loads the apply-language native (layout_native_language), then opens Favorite styles after 3 s.",
    links: ["favorite"],
    render: (pp) => {
      const name = pp.name || "English", flag = pp.flag || "ic_english";
      return `
      <div class="and" style="position:relative;flex:1;min-height:0;background:var(--surface)">
        <div class="k-b" style="margin:24px 0 0 16px;font-size:28px;color:var(--text-primary)">Select language</div>
        <div class="ll-h" style="margin:16px 16px 0;padding-bottom:16px">
          <img src="${flagSrc(flag)}" alt="" style="width:24px;height:24px">
          <span class="k-b w1" style="margin-left:12px;font-size:16px;color:var(--text-primary)">${esc(name)}</span>
          <i class="d-ic_radio_selected" style="width:24px;height:24px"></i>
        </div>
        <div class="ll-v cv" style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%)">
          ${loading("width:160px")}
          <span class="k-b" style="font-size:14px;color:var(--text-primary)">Applying language</span>
        </div>
        <div class="nat-slot" style="position:absolute;left:0;right:0;bottom:0">${nat("language")}</div>
      </div>`;
    },
    mount: () => later(() => { if (App.cur().id === "apply-language") App.go("favorite", {}, { reset: true }); }, 3000),
  });

  /* ---------- Favorite styles: activity_favorite_character.xml + item_favorite_category.xml ---------- */
  const favSel = new Set();
  App.add({
    id: "favorite", group: "First run", title: "Favorite styles", file: F, firstRun: true,
    source: ["layout/activity_favorite_character.xml", "layout/item_favorite_category.xml", "ui/component/favorite/FavoriteCharacterActivity.kt", "ui/component/favorite/FavoriteCategoryAdapter.kt", "layout/layout_native_language_2.xml"],
    notes: "3-column grid of six styles. A tap toggles bg_category_item ↔ bg_category_item_selected and the check badge; the animation_click Lottie sits on the first tile until something is picked. \"Next\" (invisible until the first pick) opens Onboarding. Native layout_native_language_2 fills the space below, anchored to the bottom.",
    links: ["onboarding"],
    render: () => `
      <div class="and ll-v" style="flex:1;min-height:0;background:var(--surface-sunken)">
        <div style="display:grid;grid-template-columns:repeat(3,1fr);margin-top:${sd(24)};padding:0 24px">
          ${D.FAVORITE_CATS.map((c, i) => {
            const on = favSel.has(c.id);
            return `
            <div style="position:relative;cursor:pointer" data-act="pick" data-id="${c.id}">
              <div class="${on ? "d-bg_category_item_selected" : "d-bg_category_item"}" style="margin:8px;aspect-ratio:1;padding:4px;box-sizing:border-box">
                <div style="position:relative;width:100%;height:100%;border-radius:12px;overflow:hidden">
                  <img src="${c.img}" alt="" style="width:100%;height:100%;object-fit:cover;display:block">
                  <i style="position:absolute;inset:0;border-radius:12px;box-shadow:inset 0 0 0 4px #FFFFFF"></i>
                </div>
              </div>
              ${on ? `<span style="position:absolute;top:8px;right:8px">${icon("ic_check_badge", 20)}</span>` : ""}
              <div class="k-sb" style="margin-top:8px;text-align:center;font-size:${sd(14)};color:var(--text-secondary)">${esc(c.title)}</div>
              ${i === 0 && favSel.size === 0 ? `<span class="lottie-hand" style="width:${sd(75)};height:${sd(75)};font-size:${sd(50)};left:50%;top:50%;margin:calc(-37.5 * var(--sdp)) 0 0 calc(-37.5 * var(--sdp))"></span>` : ""}
            </div>`;
          }).join("")}
        </div>
        <div class="k-b" style="margin-top:${sd(8)};padding:0 24px;text-align:center;font-size:24px;color:var(--text-primary)">Choose Shimejis that you like the most</div>
        <div class="k-sb" style="padding:0 24px;text-align:center;font-size:${sd(12)};color:var(--text-secondary)">Choose the styles you love and we will suggest the most suitable to you</div>
        <span class="k-b" ${favSel.size ? `data-act="next"` : ""} style="align-self:center;padding:${sd(8)};font-size:16px;color:var(--brand-primary);cursor:pointer;${favSel.size ? "" : "visibility:hidden"}">Next</span>
        <div class="ll-v" style="flex:1;min-height:0;overflow:hidden;justify-content:flex-end">
          <div class="nat-slot">${nat("language_2")}</div>
        </div>
      </div>`,
    actions: {
      pick(el) { const id = el.dataset.id; favSel.has(id) ? favSel.delete(id) : favSel.add(id); App.refresh(); },
      next() { ob = 0; App.go("onboarding", {}, { reset: true }); },
    },
  });

  /* ---------- Onboarding: activity_onboarding.xml + item_on_boarding.xml ---------- */
  let ob = 0;
  const adsOn = () => App.S.ads && !App.S.premium;
  const obNext = () => {
    let n = ob + 1;
    while (n < D.ONBOARDING.length && D.ONBOARDING[n].ad && !adsOn()) n++; // skipFullNativeIfCurrent()
    if (n >= D.ONBOARDING.length) { ob = 0; App.go("iap", { funnel: true }, { reset: true }); return; }
    ob = n; App.refresh();
  };
  const obPrev = () => {
    let n = ob - 1;
    while (n > 0 && D.ONBOARDING[n].ad && !adsOn()) n--;
    if (n >= 0) { ob = n; App.refresh(); }
  };
  App.add({
    id: "onboarding", group: "First run", title: "Onboarding", file: F, firstRun: true,
    source: ["layout/activity_onboarding.xml", "layout/item_on_boarding.xml", "ui/component/onboarding/OnBoardingActivity.kt", "layout/layout_native_full_closable.xml", "layout/layout_native_language_2.xml", "drawable/bg_onboarding_illustration_fade.xml"],
    notes: "ViewPager2 of 5 pages: 3 illustrated pages with full-screen native ads (layout_native_full_closable) at pages 2 and 4; ad pages are skipped when no ad loads. Dots (ic_view_select / ic_view_un_select) and the Next → Get Started text hide on ad pages; the ad page's close button moves on. The bottom native (layout_native_language_2) shows on content pages only. Swipe or tap Next. Ends on the Paywall, then Home.",
    links: ["iap"],
    states: D.ONBOARDING.map((pg, i) => ({ label: pg.ad ? `Page ${i + 1} (full native ad)` : `Page ${i + 1}`, apply: () => { ob = i; } })),
    render: () => {
      const pg = D.ONBOARDING[ob];
      const last = ob === D.ONBOARDING.length - 1;
      const dot = [0, 2, 4].indexOf(ob);
      return `
      <div class="and ll-v" style="flex:1;min-height:0;background:#FFFFFF">
        <div style="position:relative;flex:1;min-height:0">
          <div class="ob-pager" style="position:absolute;inset:0;padding-bottom:${sd(32)};box-sizing:border-box">
            <div style="position:relative;height:100%;background:var(--surface-sunken);overflow:hidden">
              ${pg.ad ? `
                ${nat("full_closable")}
                <span class="admob-close-wrap" data-act="next" style="top:0;right:0;width:56px;height:56px;padding:16px"><i class="admob-close"></i></span>` : `
                <img src="${pg.img}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center bottom">
                <div class="d-bg_onboarding_illustration_fade" style="position:absolute;left:0;right:0;bottom:0;height:160px"></div>
                <div style="position:absolute;left:0;right:0;bottom:0">
                  <div class="k-b lines3" style="padding:${sd(6)} ${sd(16)} 0;text-align:center;font-size:${sd(14)};color:#000">${esc(pg.title)}</div>
                  <div class="k-sb lines3" style="padding:${sd(4)} ${sd(16)} ${sd(8)};text-align:center;font-size:${sd(12)};color:var(--text-secondary)">${esc(pg.text)}</div>
                </div>`}
            </div>
          </div>
          ${pg.ad ? "" : `
            <div class="ll-h cv" style="position:absolute;left:0;bottom:0;margin:0 ${sd(4)};padding:${sd(8)} 0">
              ${[0, 1, 2].map((i) => `<img src="assets/icons/${i === dot ? "ic_view_select" : "ic_view_un_select"}.svg" alt="" style="height:8px;${i === 1 ? `margin:0 ${sd(5)}` : ""}">`).join("")}
            </div>
            <span class="k-b" data-act="next" style="position:absolute;right:0;bottom:0;margin:${sd(2)};padding:${sd(4)} ${sd(8)};font-size:${sd(10)};color:var(--brand-primary);cursor:pointer">${last ? "Get Started" : "Next"}</span>`}
        </div>
        ${pg.ad ? "" : `<div class="nat-slot">${nat("language_2")}</div>`}
        <span class="k-r" data-act="skip" style="position:absolute;left:0;top:0;opacity:.1;font-size:${sd(5)};color:var(--surface);cursor:pointer">Skip</span>
      </div>`;
    },
    mount: (root) => {
      // ViewPager2 swipe
      const pager = root.querySelector(".ob-pager");
      let x0 = null;
      pager.addEventListener("pointerdown", (e) => { x0 = e.clientX; });
      pager.addEventListener("pointerup", (e) => {
        if (x0 === null) return;
        const dx = e.clientX - x0; x0 = null;
        if (dx < -40) obNext(); else if (dx > 40) obPrev();
      });
    },
    actions: {
      next: obNext,
      skip() { ob = 0; App.go("iap", { funnel: true }, { reset: true }); },
    },
  });

  /* ---------- Paywall: activity_iap.xml + item_iap_plan.xml ---------- */
  let plan = "weekly";            // IAPActivity.currentPackage default
  let priceState = "ready";       // ready | loading | error
  let trialDays = null;           // a free-trial offer on the selected subscription
  let closeShown = false;
  const fmt = (n) => "₫" + Math.round(n).toLocaleString("en-US");
  const savings = () => {
    const y = D.PLANS.find((x) => x.id === "yearly").micros, w = D.PLANS.find((x) => x.id === "weekly").micros;
    return Math.round((1 - y / (w * 52)) * 100);
  };
  function planNote(x) {
    if (trialDays && x.id !== "lifetime") return { text: `${trialDays} days free`, color: "var(--brand-primary)", cls: "k-b" };
    if (x.id === "weekly") return { text: "Cancel any time", color: "var(--text-secondary)", cls: "k-m" };
    if (x.id === "yearly") return { text: `Just ${fmt(x.micros / 52)}/week`, color: "var(--text-secondary)", cls: "k-m" };
    return { text: "Pay once, keep forever", color: "var(--text-secondary)", cls: "k-m" };
  }
  function planRow(x, first) {
    const on = x.id === plan, ld = priceState === "loading", sub = x.id !== "lifetime";
    const note = planNote(x);
    const badge = !ld && x.id === "yearly" && !trialDays ? `Best value · Save ${savings()}%` : "";
    return `
      <div style="position:relative;padding-top:${sd(7)};${first ? "" : `margin-top:${sd(3)}`}" data-act="plan" data-id="${x.id}">
        <div class="${on ? "d-bg_iap_plan_selected" : "d-bg_iap_plan"} ll-h cv" style="box-sizing:border-box;min-height:${sd(48)};padding:${sd(8)} ${sd(12)};cursor:pointer">
          <i class="${on ? "d-bg_iap_radio_on" : "d-bg_iap_radio_off"}" style="width:${sd(15)};height:${sd(15)};flex-shrink:0"></i>
          <div class="ll-v w1" style="margin-left:${sd(10)}">
            <span class="k-b" style="font-size:${sd(13)};color:var(--text-primary)">${x.name}</span>
            ${ld && sub ? `<i class="d-bg_iap_skeleton" style="width:${sd(70)};height:${sd(8)};margin-top:${sd(4)}"></i>`
              : `<span class="${note.cls}" style="margin-top:${sd(2)};font-size:${sd(10)};color:${note.color}">${note.text}</span>`}
          </div>
          <div class="ll-v" style="margin-left:${sd(8)};align-items:flex-end">
            ${ld ? `<i class="d-bg_iap_skeleton" style="width:${sd(56)};height:${sd(11)}"></i><i class="d-bg_iap_skeleton" style="width:${sd(30)};height:${sd(8)};margin-top:${sd(4)}"></i>` : `
              <span class="k-b" style="font-size:${sd(14)};color:var(--brand-primary)">${x.label}</span>
              <span class="k-sb" style="margin-top:${sd(2)};font-size:${sd(9)};color:var(--text-secondary)">${x.period}</span>`}
          </div>
        </div>
        ${badge ? `<span class="d-bg_iap_badge k-b" style="position:absolute;top:0;left:50%;transform:translateX(-50%);padding:${sd(2)} ${sd(7)};font-size:${sd(8)};color:#FFFFFF;white-space:nowrap;box-shadow:0 1px 1px rgba(0,0,0,.12)">${badge}</span>` : ""}
      </div>`;
  }
  function cta() {
    const x = D.PLANS.find((y) => y.id === plan);
    if (priceState !== "ready") return { ready: false, label: priceState === "loading" ? "Loading prices…" : "Continue", terms: "" };
    if (trialDays && x.id !== "lifetime") return {
      ready: true, label: `Start ${trialDays}-day free trial`,
      terms: `Free for ${trialDays} days, then ${x.label}${x.period} until you cancel. Cancel in Google Play before the trial ends and you won't be charged.`,
    };
    if (x.id === "weekly") return { ready: true, label: `Subscribe for ${x.label}/week`, terms: `Renews every week at ${x.label} until you cancel. Cancel anytime in Google Play.` };
    if (x.id === "yearly") return { ready: true, label: `Subscribe for ${x.label}/year`, terms: `Renews every year at ${x.label} until you cancel. Cancel anytime in Google Play.` };
    return { ready: true, label: `Buy once for ${x.label}`, terms: "One-time payment. No subscription, nothing renews." };
  }

  App.add({
    id: "iap", group: "First run", title: "Paywall (Premium)", file: F,
    source: ["layout/activity_iap.xml", "layout/item_iap_plan.xml", "shimeji/iap/IAPActivity.kt", "drawable/bg_iap_*.xml", "values/styles.xml (IapBenefit)"],
    notes: "Square LocalLoopVideoView (remote IAP video, not bundled — sprites stand in) behind a pale-pink sheet that covers 61% of the screen. Three Play Billing plans (Weekly preselected); Yearly gets the savings badge. The CTA and the terms line follow the selected plan; while prices load the plans show skeletons and the CTA is disabled (cta_disable). From the funnel the close button appears after 2 s and leads to Home.",
    links: ["home"],
    states: [
      { label: "Prices loaded", apply: () => { priceState = "ready"; trialDays = null; } },
      { label: "Loading prices", apply: () => { priceState = "loading"; } },
      { label: "Price load error", apply: () => { priceState = "error"; } },
      { label: "Free-trial offer (3 days)", apply: () => { priceState = "ready"; trialDays = 3; } },
    ],
    render: (pp) => {
      const c = cta();
      return `
      <div class="and" style="position:relative;flex:1;min-height:0;background:var(--surface-sunken)">
        <div style="position:absolute;top:0;left:0;width:100%;aspect-ratio:1;overflow:hidden">
          <div class="iap-stage">
            ${["mooshi", "corgi", "fox", "pom", "tabby"].map((s, i) => `<img src="assets/sprites/skins/${s}/stand.webp" style="--i:${i}" alt="">`).join("")}
          </div>
          <span class="iap-video-tag">LocalLoopVideoView · remote IAP video</span>
        </div>
        <div class="d-bg_iap_sheet" style="position:absolute;left:0;right:0;bottom:0;height:61%"></div>
        <div class="d-bg_iap_hero_fade" style="position:absolute;left:0;right:0;bottom:61%;height:${sd(40)}"></div>
        <div class="ll-v" style="position:absolute;inset:0">
          <div style="flex:0 0 calc(39% - ${sd(40)})"></div>
          <div class="scroll" style="flex:1;min-height:0">
            <div class="ll-v" style="padding:${sd(14)} ${sd(16)} ${sd(8)}">
              <span class="k-b" style="text-align:center;font-size:${sd(20)};color:var(--text-primary)">Go Premium</span>
              <span class="k-m" style="margin-top:${sd(4)};text-align:center;font-size:${sd(11)};color:var(--text-secondary)">Every Shimeji, no ads</span>
              <div class="ll-v" style="margin-top:${sd(8)};padding:0 ${sd(8)};align-items:flex-start">
                ${["Remove All Ads", "Unlock All Characters", "Get Full Access"].map((t, i) => `
                  <span class="ll-h cv k-sb" style="${i ? `margin-top:${sd(4)};` : ""}font-size:${sd(12)};color:var(--text-primary)">${icon("ic_iap_check", 22)}<span style="margin-left:${sd(8)}">${t}</span></span>`).join("")}
              </div>
              ${priceState === "error" ? `
                <div class="d-bg_iap_error ll-v cv" style="margin-top:${sd(12)};padding:${sd(14)} ${sd(16)}">
                  <span class="k-m" style="text-align:center;font-size:${sd(11)};color:var(--text-primary)">Couldn't load prices. Check your connection and try again.</span>
                  <span class="d-bg_iap_retry k-sb" data-act="retry" style="display:grid;place-items:center;margin-top:${sd(10)};min-height:${sd(30)};padding:0 ${sd(16)};font-size:${sd(11)};color:var(--brand-primary);cursor:pointer">Try again</span>
                </div>` : `
                <div class="ll-v" style="margin-top:${sd(2)}">${D.PLANS.map((x, i) => planRow(x, i === 0)).join("")}</div>`}
            </div>
          </div>
          <div class="ll-v" style="padding:0 ${sd(16)} ${sd(12)}">
            <div class="${c.ready ? "d-cta_gradient_blue" : "d-cta_disable"}" ${c.ready ? `data-act="buy"` : ""} style="position:relative;height:${sd(44)};overflow:hidden;cursor:${c.ready ? "pointer" : "default"}">
              <span class="k-b line1" style="display:grid;place-items:center;height:100%;padding:0 ${sd(16)};font-size:${sd(14)};color:${c.ready ? "#FFFFFF" : "var(--brand-primary)"}">${esc(c.label)}</span>
              ${c.ready ? `<i class="d-bg_button_shine" style="position:absolute;top:0;left:0;width:${sd(56)};height:100%;animation:shine-sweep 2.6s ease-in-out infinite"></i>` : ""}
            </div>
            <span class="k-r" style="margin-top:${sd(8)};min-height:calc(2 * (${sd(10)} * 1.3 + 1px));text-align:center;font-size:${sd(10)};line-height:calc(${sd(10)} * 1.3 + 1px);color:var(--text-secondary)">${esc(c.terms)}</span>
            <div class="ll-h" style="align-self:center;margin-top:${sd(4)}">
              <span class="k-r" data-toast="Opens Terms of Service" style="display:grid;place-items:center;min-height:${sd(24)};padding:0 ${sd(6)};font-size:${sd(10)};color:var(--text-secondary);cursor:pointer">Terms of Service</span>
              <span class="k-r" data-toast="Opens Privacy Policy" style="display:grid;place-items:center;min-height:${sd(24)};margin-left:${sd(8)};padding:0 ${sd(6)};font-size:${sd(10)};color:var(--text-secondary);cursor:pointer">Privacy Policy</span>
            </div>
          </div>
        </div>
        ${!pp.funnel || closeShown ? `<span class="admob-close-wrap" ${pp.funnel ? `data-go="home" data-reset` : "data-back"} style="top:0;right:0;width:56px;height:56px;padding:16px"><i class="admob-close"></i></span>` : ""}
      </div>`;
    },
    enter: () => { closeShown = false; },
    mount: (root, pp) => {
      if (pp.funnel && !closeShown) setTimeout(() => { closeShown = true; if (App.cur().id === "iap") App.refresh(); }, 2000);
    },
    actions: {
      plan(el) { plan = el.dataset.id; App.refresh(); },
      retry() { priceState = "loading"; App.refresh(); setTimeout(() => { priceState = "ready"; if (App.cur().id === "iap") App.refresh(); }, 1200); },
      buy() {
        App.S.premium = true; App.syncToggles();
        App.toast("Purchase Success");
        setTimeout(() => App.go("home", {}, { reset: true }), 700);
      },
    },
  });
})();

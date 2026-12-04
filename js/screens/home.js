/* Home (catalog), category detail, settings */
(function () {
  const { esc, p, sd, icon, img, charTile, adNative, adBanner, seekRow, sw, nat } = UI;
  const D = window.DATA;
  const F = "home.js";
  const tabTitle = (id) => (D.TABS.find((t) => t.id === id) || {}).title || id;
  const inTab = (tab) => {
    const S = App.S;
    const all = D.CHARACTERS.concat(S.created);
    if (tab === "all") return all;
    if (tab === "trending") return D.CHARACTERS.filter((c) => c.id % 3 === 0);
    if (tab === "created") return S.created;
    if (tab === "downloaded") return all.filter((c) => S.downloaded.has(c.id));
    if (tab === "not_downloaded") return all.filter((c) => !S.downloaded.has(c.id));
    return all.filter((c) => c.cat === tab);
  };

  /* activity_main_2.xml. `opt` lets the next version (js/screens/v2.js) add to the 1.6.0 layout without changing it:
     headerRight (before Premium; the title then tightens so four icons fit), gift (overlay id), create (screen id, or false to drop the button), slimSearch (a thinner full-width search), banner(emojiInner) (replaces the Emoji Battery card), afterEmoji (html under it). */
  const homeView = (opt = {}) => {
      const S = App.S;
      const q = S.homeQuery.trim().toLowerCase();
      // MainViewModel.homeSections(): with a query, only matching mascots; the best match is pinned first.
      let sections = D.HOME_SECTIONS.map((tab) => ({ tab, items: inTab(tab).slice(0, 8) }));
      if (q) {
        sections = sections.map((x) => ({ tab: x.tab, items: inTab(x.tab).filter((c) => c.name.toLowerCase().includes(q)) })).filter((x) => x.items.length);
      }
      // CategoryAdapter.submit(): a native row before every 5th row (rows 0, 5, 10…) for non-premium users online
      const rows = [];
      sections.forEach((x) => {
        if (S.ads && !S.premium && rows.length % 5 === 0) rows.push(null);
        rows.push(x);
      });
      // the Emoji Battery entry card's content; `opt.banner(inner)` may put it in another frame (v2: a carousel slide)
      const emojiInner = `
          ${icon("ic_battery_bolt", sd(26), "", "#FFFFFF")}
          <div class="ll-v w1" style="margin-left:${sd(12)}">
            <span class="k-b" style="font-size:${sd(14)};color:#FFFFFF">Emoji Battery</span>
            <span class="k-r" style="margin-top:${sd(2)};font-size:${sd(10)};color:#FFFFFF">Customize your status-bar battery</span>
          </div>
          ${icon("ic_arrow_right", sd(18), "", "#FFFFFF")}`;
      return `
      <div class="and ll-v" style="flex:1;min-height:0;background:var(--surface-sunken)">
        <div class="ll-h cv">
          <span data-go="settings" style="width:56px;height:56px;padding:16px;box-sizing:border-box;align-self:flex-start;cursor:pointer">${icon("ic_menu", "100%")}</span>
          <span class="k-b w1 line1" style="display:flex;align-items:center;min-height:56px;padding-left:${sd(opt.headerRight ? 4 : 14)};font-size:${sd(opt.headerRight ? 14 : 16)};color:#000">Ah! Shimeji</span>
          ${opt.headerRight || ""}
          ${S.premium ? "" : `<img src="assets/img/ic_premium.webp" data-go="iap" alt="Premium" style="width:10%;aspect-ratio:1;margin-right:${sd(8)};cursor:pointer">`}
          <img src="assets/img/ic_gift.png" data-open="${opt.gift || "sheet-daily"}" alt="Gift" style="width:10%;aspect-ratio:1;margin-right:${sd(8)};cursor:pointer">
          <img src="assets/img/ic_cart.webp" data-go="collection" alt="Collection" style="width:10%;aspect-ratio:1;margin-right:${sd(14)};cursor:pointer">
        </div>
        <div class="ll-h" style="align-items:flex-start">
          <div class="d-bg_search ll-h cv w1" style="${opt.slimSearch ? `min-height:40px;margin:${sd(8)} ${sd(14)} 0;padding:0 ${sd(8)}` : `margin:${sd(10)} ${sd(4)} 0 ${sd(14)};padding:${sd(4)} ${sd(8)}`}">
            <div class="ll-h cv w1" style="padding:${opt.slimSearch ? `${sd(4)} ${sd(6)}` : sd(8)}">
              <input id="home-q" class="k-b w1" placeholder="Search Shimeji" value="${esc(S.homeQuery)}" data-act="search"
                style="min-width:0;border:0;outline:0;background:transparent;text-align:center;font:inherit;font-weight:700;font-size:${sd(12)};color:var(--brand-primary)">
              <img src="assets/icons/ic_search.svg" alt="" style="width:${opt.slimSearch ? 20 : 24}px;height:${opt.slimSearch ? 20 : 24}px;margin-left:${sd(4)}">
            </div>
            ${S.homeQuery ? `<span class="admob-close-wrap" data-act="clear" style="position:relative;width:24px;height:24px;margin:8px;flex-shrink:0"><i class="admob-close"></i></span>` : ""}
          </div>
          ${opt.create === false ? "" : `<div class="d-cta_gradient_blue ll-h cv k-b" data-go="${opt.create || "editor"}" style="margin:${sd(10)} ${sd(14)} 0 ${sd(4)};padding:${sd(8)};font-size:${sd(12)};color:#FFFFFF;cursor:pointer">
            ${icon("ic_add", 32, "", "#FFFFFF")}<span>Create</span>
          </div>`}
        </div>
        ${opt.banner ? opt.banner(emojiInner) : `<div class="ll-h cv" data-go="emoji-home" style="margin:${sd(8)} ${sd(14)} 0;padding:${sd(10)} ${sd(14)};border-radius:${sd(16)};background:var(--brand-primary);box-shadow:0 ${sd(1)} ${sd(2)} rgba(0,0,0,.2);cursor:pointer">${emojiInner}</div>`}
        ${opt.afterEmoji || ""}
        <div class="scroll" style="flex:1;min-height:0;margin:${sd(10)} 0 ${sd(4)}">
          ${rows.map((x) => x === null ? `
            <div class="nat-slot" style="padding:${sd(8)} ${sd(12)}">${nat("home")}</div>` : `
            <div class="ll-v" style="padding:${sd(6)} 0 ${sd(2)}">
              <div class="ll-h cv" style="padding:0 ${sd(12)}">
                <span class="k-b w1 line1" style="font-size:${sd(14)};color:var(--text-primary)">${esc(tabTitle(x.tab))}</span>
                <span class="k-sb ll-h cv" data-go="category" data-p='${p({ tab: x.tab })}' style="padding:${sd(4)} 0 ${sd(4)} ${sd(8)};font-size:${sd(12)};color:var(--brand-primary);cursor:pointer">View More<span style="margin-left:${sd(2)}">${icon("ic_chevron_right", 16, "", "var(--brand-primary)")}</span></span>
              </div>
              <div class="hscroll" style="padding:${sd(2)} ${sd(8)} 0;gap:0">
                ${x.items.map((c) => `<div style="flex:0 0 120px">${charTile(c)}</div>`).join("")}
              </div>
            </div>`).join("")}
        </div>
        ${adBanner()}
      </div>`;
    
  };

  /* ---------- Home ---------- */
  App.add({
    id: "home", group: "Home", title: "Home", file: F,
    source: ["layout/activity_main_2.xml", "shimeji/main/MainActivity.kt", "layout/item_category_section.xml", "layout/list_element.xml", "layout/item_category_native_ad.xml", "shimeji/main/CategoryAdapter.kt"],
    notes: "Catalog home. Header: menu (→ Settings), Premium (→ Paywall, hidden for premium users), daily gift, cart (→ Your Shimeji Collection). Search + Create, the Emoji Battery entry card, then one horizontal row per tab from tabs_config.json with a native ad after every 2 rows. Tapping a tile: not downloaded → Download sheet; premium → Unlock sheet; downloaded → Character Details. Back at root → exit dialog.",
    links: ["settings", "iap", "sheet-daily", "collection", "editor", "emoji-home", "category", "sheet-download", "detail", "dlg-exit"],
    states: [
      { label: "Search: \"fox\"", apply: (S) => { S.homeQuery = "kitsune"; } },
      { label: "Clear search", apply: (S) => { S.homeQuery = ""; } },
    ],
    render: () => homeView(),
    actions: {
      search(el) {
        App.S.homeQuery = el.value;
        const pos = el.selectionStart;
        App.refresh();
        const n = document.getElementById("home-q");
        n.focus(); n.setSelectionRange(pos, pos);
      },
      clear() { App.S.homeQuery = ""; App.refresh(); },
    },
  });
  App.homeView = homeView;

  /* ---------- Category detail ---------- */
  App.add({
    id: "category", group: "Home", title: "Category (View More)", file: F, path: ["home", "category"], demo: { tab: "anime" },
    source: ["layout/activity_category_detail.xml", "layout/item_category_chip.xml", "shimeji/main/CategoryDetailActivity.kt", "shimeji/main/CategoryDetailAdapter.kt"],
    notes: "Full grid for one tab. Chips switch tab in place (All, Trending, … Created, Not Downloaded, Downloaded). Count pill shows the number of shimeji in the current filter. Native ad rows are mixed into the grid.",
    links: ["sheet-download", "detail", "sheet-premium"],
    render: (pp) => {
      const S = App.S;
      const tab = pp.tab || "all";
      const items = inTab(tab);
      // CategoryDetailAdapter.submit(): 3 per grid row; a full-width native row at grid rows 1, 6, 11…
      const cells = [];
      let i = 0, row = 0, slot = 0;
      const ads = S.ads && !S.premium;
      while (i < items.length) {
        if (ads && row >= 1 && (row - 1) % 5 === 0) {
          cells.push(`<div class="nat-slot" style="grid-column:1/-1;padding:${sd(8)} ${sd(12)}">${nat("home")}</div>`); slot++;
        } else {
          for (let k = 0; k < 3 && i < items.length; k++) cells.push(charTile(items[i++]));
        }
        row++;
      }
      return `
      <div class="and ll-v" style="flex:1;min-height:0;background:var(--surface-sunken)">
        <div class="ll-h cv" style="padding:${sd(8)}">
          <span data-back style="width:${sd(48)};height:${sd(48)};padding:${sd(12)};box-sizing:border-box;cursor:pointer">${icon("ic_back", "100%")}</span>
          <span class="k-b w1 line1" style="margin-right:${sd(8)};font-size:${sd(16)};color:var(--text-primary)">Shimejis</span>
          <span class="d-bg_shimeji_count ll-h cv" style="margin-right:${sd(8)};min-height:${sd(32)};padding:${sd(8)} ${sd(12)};box-sizing:border-box">
            ${icon("ic_pet_cat", sd(16))}
            <span class="k-b" style="margin-left:${sd(4)};font-size:${sd(12)};color:var(--brand-primary)">${items.length}</span>
          </span>
        </div>
        <div class="hscroll" style="flex-shrink:0;padding:0 ${sd(16)} ${sd(8)}">
          ${D.TABS.map((t) => `
            <span class="${t.id === tab ? "d-bg_category_chip_selected" : "d-bg_category_chip_unselected"} k-sb" data-go="category" data-replace data-p='${p({ tab: t.id })}'
              style="flex-shrink:0;display:grid;place-items:center;margin-right:${sd(8)};min-height:${sd(32)};padding:${sd(8)} ${sd(12)};box-sizing:border-box;white-space:nowrap;font-size:${sd(12)};color:${t.id === tab ? "var(--surface)" : "var(--text-secondary)"};cursor:pointer">${esc(t.title)}</span>`).join("")}
        </div>
        <div class="scroll" style="flex:1;min-height:0">
          <div style="display:grid;grid-template-columns:repeat(3,1fr);padding:0 ${sd(8)} ${sd(8)}">${cells.join("")}</div>
        </div>
        ${adBanner()}
      </div>`;
    },
  });

  /* ---------- Settings ---------- */
  /* fragment_settings.xml. `opt.beforeGeneral` lets the next version (js/screens/v2.js) add a card above "General". */
  const settingsView = (opt = {}) => {
      const S = App.S;
      const st = S.settings || (S.settings = { speed: 1, size: 5, time: 4, floor: 100 });
      const group = (key, ic, label, max, extra = "") => `
        <div class="d-bg_group_setting" style="padding:${sd(4)};${key !== "speed" ? `margin-top:${sd(8)}` : ""}">
          <div class="ll-h cv">
            <span class="k-sb ll-h cv" style="padding:0 ${sd(8)};font-size:${sd(14)};color:#000">${icon(ic, ic === "ic_time_change" ? [19, 22] : 24)}<span style="margin-left:${sd(4)}">${label}</span></span>
            <span class="w1"></span>${extra}
          </div>
          <input type="range" class="sb" min="0" max="${max}" value="${st[key]}" style="--p:${(st[key] / max) * 100}%" data-act="sb" data-key="${key}">
        </div>`;
      const minutes = st.time + 1;
      const row = (ic, label, attr, color = "#000", minH = false) => `
        <div class="ll-h cv" ${attr} style="${minH ? "min-height:48px;" : ""}padding:8px;box-sizing:border-box;cursor:pointer">
          <span style="width:40px;height:40px;padding:8px;box-sizing:border-box">${icon(ic, "100%")}</span>
          <span class="k-sb w1" style="margin-left:4px;padding:8px;font-size:${sd(12)};color:${color}">${label}</span>
        </div>`;
      return `
      <div class="and ll-v" style="flex:1;min-height:0;background:var(--surface-sunken)">
        <div class="scroll" style="flex:1;min-height:0">
          <div class="d-bg_setting" style="margin:${sd(8)};padding:${sd(4)}">
            <div class="ll-h" style="align-items:flex-start">
              <span data-back style="width:56px;height:56px;padding:16px;box-sizing:border-box;cursor:pointer">${icon("ic_back", "100%")}</span>
              <span class="k-b" style="display:flex;align-items:center;min-height:56px;padding:${sd(4)} ${sd(8)};box-sizing:border-box;font-size:${sd(16)};color:#000">Customize Mooshi</span>
            </div>
            ${group("speed", "ic_speed", "Speed", 41)}
            ${group("size", "ic_size", "Mooshi Size", 16)}
            ${group("time", "ic_time_change", "Time changes", 59, `<span class="k-r" data-out="time" style="padding:0 ${sd(8)};font-size:${sd(12)};color:#000">${minutes}.0 minute${minutes > 1 ? "s" : ""}</span>`)}
            ${group("floor", "ic_size_2", "Floor height offset", 200)}
            <div class="d-bg_group_setting ll-h cv" style="margin:${sd(8)} 0;padding:8px">
              <span style="width:40px;height:40px;padding:8px;box-sizing:border-box">${icon("ic_notification", "100%")}</span>
              <span class="k-sb w1" style="margin-left:4px;padding:8px;font-size:${sd(12)};color:#000">Notification</span>
              <span style="width:56px;display:grid;place-items:center;padding:${sd(8)};box-sizing:border-box"><i class="asw ${S.notif !== false ? "on" : ""}" data-act="notif"></i></span>
            </div>
          </div>
          ${opt.beforeGeneral || ""}
          <div class="d-bg_setting ll-v" style="margin:${sd(12)}">
            <span class="k-b" style="padding:${sd(4)} ${sd(8)};font-size:${sd(16)};color:#000">General</span>
            ${row("ic_discord", "Discord", `data-toast="Opens the Mooshi Discord invite"`, "var(--text-primary)", true)}
            ${row("ic_ticket", "Enter code", `data-open="sheet-redeem"`, "var(--text-primary)", true)}
            ${row("ic_setting_language", "Language", `data-go="language-settings"`)}
            ${row("ic_setting_feedback", "Feedback & Support", `data-toast="Opens email feedback"`)}
            ${row("ic_setting_privacy", "Privacy Policy", `data-toast="Opens Privacy Policy"`)}
            ${row("ic_setting_share_app", "Share App", `data-toast="Opens Android share sheet"`)}
            ${row("ic_setting_rate", "Rate App", `data-open="dlg-rate"`)}
          </div>
        </div>
        ${adBanner()}
      </div>`;
    };
  const settingsActions = {
      notif() { App.S.notif = App.S.notif === false; App.refresh(); },
      sb(el) {
        const st = App.S.settings;
        st[el.dataset.key] = +el.value;
        el.style.setProperty("--p", (el.value / el.max) * 100 + "%");
        if (el.dataset.key === "time") {
          const m = +el.value + 1;
          document.querySelector('[data-out="time"]').textContent = `${m}.0 minute${m > 1 ? "s" : ""}`;
        }
      },
  };

  App.add({
    id: "settings", group: "Home", title: "Settings", file: F, path: ["home", "settings"],
    source: ["layout/fragment_settings.xml", "shimeji/settings/SettingsFragment.kt", "core/SettingManager.kt"],
    notes: "Opened from the Home menu icon (a fragment over Home). \"Customize Mooshi\" tunes the overlay: speed, size, how often the random Mooshi changes, floor offset and the notification toggle. \"General\": Discord, redeem code, language, feedback, privacy, share, rate.",
    links: ["sheet-redeem", "language-settings", "dlg-rate"],
    render: () => settingsView(),
    actions: settingsActions,
  });
  App.settingsView = settingsView;
  App.settingsActions = settingsActions;
})();

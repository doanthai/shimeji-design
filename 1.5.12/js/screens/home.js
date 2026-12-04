/*
 * Home (1.5.12): shimeji/main/MainActivity.kt + layout/activity_main_2.xml.
 * One activity with a bottom nav of four tabs. The prototype gives each tab its own map entry
 * (home, home-emoji, home-collection, settings); switching tabs replaces the stack top, like the
 * activity's showShimejiTab / showEmojiTab / showCollectionTab / navigateToSettings.
 */
(function () {
  const { esc, p, sd, icon, nat, adBanner, s, se, c } = UI;
  const D = window.DATA;
  const F = "home.js";
  const adsOn = () => App.S.ads && !App.S.premium;
  const H = () => App.S.home;
  const img = (f) => `assets/img/${f}.webp`;
  const TAB_ID = { shimeji: "home", emoji: "home-emoji", collection: "home-collection", setting: "settings" };
  const tabTitle = (id) => (D.TABS.find((t) => t.id === id) || {}).title || id;

  // EggStore: progress points of a tier out of EggConfig.requiredProgress (100)
  const eggPct = (tier) => Math.max(0, Math.min(100, Math.round((App.S.egg.progress[tier] || 0) * 100 / 100)));

  /* ---------- header: layout_header ---------- */
  const header = () => {
    const S = App.S;
    return `
    <div class="ll-h cv" style="flex-shrink:0;padding:${sd(4)} ${sd(15)} ${sd(2)}">
      <img src="${img("ic_logo")}" alt="" style="height:${sd(41)};width:auto;object-fit:contain;object-position:left">
      <span class="w1"></span>
      <span style="position:relative;width:${sd(32)};height:${sd(31)};margin-right:${sd(7)};flex-shrink:0">
        <img class="d-bg_home_gift_btn tap" src="${img("ic_gift")}" data-open="dlg-streak" alt="Gift" style="width:100%;height:100%;padding:${sd(3)};box-sizing:border-box;object-fit:contain">
        <span class="d-bg_home_badge_dot f-baloo nfp" style="position:absolute;right:-3px;bottom:-2px;width:${sd(13)};height:${sd(13)};display:grid;place-items:center;font-weight:700;font-size:${sd(9)};color:${c("surface")}">${S.streak.day}</span>
      </span>
      <span style="position:relative;width:${sd(34)};height:${sd(31)};margin-right:${sd(7)};flex-shrink:0">
        <span class="d-bg_home_credit_ring tap" data-go="buy-credits" style="position:absolute;inset:0;display:grid;place-items:center">
          <img src="${img("img_home_coin")}" alt="" style="width:${sd(23)};height:${sd(22)};object-fit:contain">
        </span>
        <span class="d-bg_home_energy_badge f-mb nfp" style="position:absolute;right:-4px;bottom:-2px;height:${sd(13)};min-width:${sd(20)};padding:0 ${sd(4)};box-sizing:border-box;display:grid;place-items:center;font-size:${sd(9)};color:${c("surface")}">${S.egg.energy}</span>
      </span>
      <img class="tap" src="${img("img_home_premium")}" data-go="iap" alt="Premium" style="width:${sd(32)};height:${sd(31)};object-fit:contain;flex-shrink:0">
    </div>`;
  };

  /* ---------- bottom nav: layout_bottom_nav (selectNavTab) ---------- */
  const NAV = [
    ["shimeji", "ic_nav_shimeji", "nav_shimeji", [19, 17]],
    ["emoji", "ic_nav_emoji", "nav_emoji", [18, 18]],
    ["collection", "ic_nav_collection", "nav_collection", [18, 18]],
    ["setting", "ic_nav_setting", "text_setting", [18, 18]],
  ];
  const bottomNav = (sel) => `
    <div class="d-bg_home_bottom_nav ll-h" style="position:absolute;z-index:3;left:50%;transform:translateX(-50%);bottom:${sd(19)};width:92.88%;aspect-ratio:365/76;padding:${sd(12)} ${sd(27)} ${sd(3)};box-sizing:border-box">
      ${NAV.map(([id, ic, label, sz]) => {
        const col = c(id === sel ? "home_nav_active" : "home_text_muted");
        const ico = ic === "ic_nav_shimeji"
          ? `<i style="width:${sd(sz[0])};height:${sd(sz[1])};-webkit-mask:url(${img(ic)}) center/contain no-repeat;mask:url(${img(ic)}) center/contain no-repeat;background:${col}"></i>`
          : icon(ic, [sd(sz[0]), sd(sz[1])], "", col);
        return `
        <div class="ll-v tap" data-act="nav" data-tab="${id}" style="flex:1;align-items:center;height:100%">
          ${ico}
          <span class="f-msb nfp line1" style="margin-top:${sd(3)};font-size:${sd(9)};color:${col}">${se(label)}</span>
          <span class="w1"></span>
          <i class="d-bg_home_nav_indicator" style="width:${sd(27)};height:4px;visibility:${id === sel ? "visible" : "hidden"}"></i>
        </div>`;
      }).join("")}
    </div>`;

  // item_home_chip (HomeChipAdapter)
  const chip = (label, on, act, key) => `
    <span class="${on ? "d-bg_home_chip_selected" : "d-bg_home_chip"} f-msb nfp tap" data-act="${act}" data-key="${esc(key)}"
      style="flex-shrink:0;height:${sd(33)};min-width:${sd(44)};margin-right:4px;padding:0 ${sd(13)};box-sizing:border-box;display:grid;place-items:center;white-space:nowrap;font-size:${sd(11)};color:${c(on ? "surface" : "home_text_title")}">${esc(label)}</span>`;

  // ivBadge drawable: HomeMascotViewHolder / HomeEmojiAdapter
  const badgeSrc = (premiumItem, owned) => !premiumItem ? "assets/icons/ic_free.svg"
    : !App.S.premium && !owned ? img("ic_video") : img("ic_heart");

  /* ---------- Shimeji tab ---------- */
  const homeChips = () => D.HOME_SECTIONS.filter((t) => D.CHARACTERS.some((m) => m.cat === t));
  const gridItems = () => {
    const q = H().query.trim().toLowerCase();
    const all = D.CHARACTERS.concat(App.S.created);
    // MainViewModel.homeGrid: a query searches every tag category (flattened, distinct); else the selected chip
    if (q) return homeChips().flatMap((t) => all.filter((m) => m.cat === t && m.name.toLowerCase().includes(q)));
    return all.filter((m) => m.cat === H().chip);
  };
  // item_home_mascot.xml
  const mascotCell = (m) => {
    const owned = App.S.downloaded.has(m.id);
    return `
    <div style="padding:2px" class="tap" data-act="mascot" data-id="${m.id}">
      <div class="d-bg_home_cell ll-v" style="position:relative;padding:${sd(7)} 0">
        <img src="${m.thumb}" alt="" style="width:80%;aspect-ratio:92/96;margin:0 auto;object-fit:contain">
        <span class="f-msb nfp line1" style="margin:2px ${sd(10)} 0;text-align:center;font-size:${sd(11)};color:${c("home_text_name")}">${esc(m.name)}</span>
        <img src="${badgeSrc(m.premium, owned)}" alt="" style="position:absolute;top:${sd(7)};right:${sd(m.premium ? 7 : 10)};height:${sd(22)};width:auto">
      </div>
    </div>`;
  };
  // CategoryDetailAdapter.submit(): 3 per grid row; a full-width native row at grid rows 1, 6, 11…
  const gridHtml = (items) => {
    const cells = [];
    let i = 0, row = 0;
    while (i < items.length) {
      if (adsOn() && row >= 1 && (row - 1) % 5 === 0) cells.push(`<div class="nat-slot" style="grid-column:1/-1;padding:${sd(8)} ${sd(12)}">${nat("home")}</div>`);
      else for (let k = 0; k < 3 && i < items.length; k++) cells.push(mascotCell(items[i++]));
      row++;
    }
    return cells.join("");
  };
  const sparkle = (size, col, pos) => `<span class="nfp" style="position:absolute;${pos};font-family:sans-serif;font-size:${sd(size)};color:${c(col)}">${s("home_create_sparkle")}</span>`;

  const shimejiTab = () => {
    const h = H();
    const search = h.searchMode || !!h.query;
    return `
    <div class="vscroll ll-v" style="position:absolute;inset:0">
      <div class="ll-v" style="flex-shrink:0;padding:${sd(7)} ${sd(16)} ${sd(13)}">
        ${search ? "" : `
        <div class="ll-h">
          <div class="d-bg_home_card_egg tap" data-act="eggCard" style="position:relative;flex:1;aspect-ratio:172/169;margin-right:${sd(8)};container-type:size">
            <div class="ll-h cv" style="position:absolute;top:${sd(9)};left:${sd(12)};right:${sd(11)}">
              <span class="f-baloo nfp line1 w1" style="margin-right:${sd(4)};font-weight:700;font-size:${sd(13)};color:${c("home_text_title")}">${se("home_egg_hatch")}</span>
              <span class="d-bg_home_chevron" style="width:${sd(18)};height:${sd(18)};display:grid;place-items:center;flex-shrink:0">${icon("ic_home_chevron", "100%")}</span>
            </div>
            <img src="${img("img_home_egg_art")}" alt="" style="position:absolute;top:18.9%;bottom:16%;left:${sd(9)};right:${sd(9)};width:calc(100% - ${sd(18)});height:65.1%;object-fit:contain">
            <span class="d-progress_home_egg" style="position:absolute;top:87%;left:19.2%;width:47.1%;height:${sd(7)};overflow:hidden"><i style="display:block;height:100%;width:${eggPct(App.S.egg.tier)}%;background:${c("home_progress_fill")};border-radius:4px"></i></span>
            <span class="f-mb nfp" style="position:absolute;top:87%;left:70.9%;height:${sd(7)};display:flex;align-items:center;font-size:${sd(11)};color:${c("home_progress_text")}">${s("percent_fmt", eggPct(App.S.egg.tier))}</span>
          </div>
          <div class="d-bg_home_card_spin tap" data-go="lucky" style="position:relative;flex:1;aspect-ratio:172/169">
            <div class="ll-h cv" style="position:absolute;top:${sd(9)};left:${sd(12)};right:${sd(11)}">
              <span class="f-baloo nfp line1 w1" style="margin-right:${sd(4)};font-weight:700;font-size:${sd(13)};color:${c("home_text_title")}">${se("home_lucky_spin")}</span>
              <span class="d-bg_home_chevron" style="width:${sd(18)};height:${sd(18)};display:grid;place-items:center;flex-shrink:0">${icon("ic_home_chevron", "100%")}</span>
            </div>
            <img src="${img("img_home_lucky_wheel")}" alt="" style="position:absolute;top:21.9%;left:17.45%;width:65.1%;aspect-ratio:1">
            <span class="d-bg_home_ticket_pill ll-h cv" style="position:absolute;top:79.9%;left:50%;transform:translateX(-50%);height:${sd(18)};min-width:${sd(40)};padding:0 ${sd(6)};box-sizing:border-box;justify-content:center">
              <img src="${img("ic_home_ticket")}" alt="" style="width:${sd(16)};height:${sd(14)};object-fit:contain">
              <span class="f-baloo nfp" style="margin-left:${sd(4)};font-weight:700;font-size:${sd(11)};color:${c("surface")}">${s("home_spin_tickets")}</span>
            </span>
          </div>
        </div>
        <div class="d-bg_home_create tap" data-go="ai-create" style="position:relative;height:${sd(52)};margin-top:${sd(6)};overflow:hidden;display:flex;align-items:center">
          <img src="${img("img_home_create_art")}" alt="" style="position:absolute;left:${sd(8)};top:-7px;width:${sd(114)};height:${sd(60)};object-fit:contain;transform:rotate(-4.8deg)">
          <div style="position:absolute;top:0;bottom:0;left:calc(${sd(8)} + ${sd(114)} + ${sd(4)});right:calc(${sd(12)} + ${sd(15)} + ${sd(2)});display:grid;place-items:center">
            <span class="f-baloo nfp line1" style="max-width:100%;font-weight:700;font-size:${sd(11)};color:${c("surface")}">${se("home_create_yours")}</span>
          </div>
          ${sparkle(9, "home_sparkle", `left:calc(${sd(126)} - ${sd(2)});top:calc(50% - ${sd(14)});transform:translateX(-100%)`)}
          ${sparkle(13, "home_sparkle", `right:calc(${sd(29)});top:-4px`)}
          ${sparkle(9, "surface", `right:calc(${sd(29)});bottom:${sd(2)}`)}
          <span style="position:absolute;right:${sd(12)};top:50%;transform:translateY(-50%);width:${sd(15)};height:${sd(15)}">${icon("ic_home_cta_chevron", "100%")}</span>
        </div>`}
        <div class="d-bg_home_search ll-h cv" style="height:${sd(43)};margin-top:${search ? 0 : sd(16)};padding:0 ${sd(14)} 0 ${sd(18)};box-sizing:border-box">
          <input id="home-q" class="f-msb w1" placeholder="${esc(s("search_shimeji"))}" value="${esc(h.query)}" data-act="search" onfocus="App.homeFocus && App.homeFocus()"
            style="min-width:0;height:100%;border:0;outline:0;background:transparent;font-size:${sd(14)};color:${c("home_text_title")}">
          ${h.query ? `<img class="tap" src="${img("ic_home_search_clear")}" data-act="clear" alt="Clear" style="width:${sd(24)};height:${sd(24)};margin-left:${sd(8)};padding:${sd(4)};box-sizing:border-box">`
            : `<span style="margin-left:${sd(4)}">${icon("ic_search", 24, "", c("home_icon_muted"))}</span>`}
        </div>
      </div>
      <div class="d-bg_home_panel hscroll2" style="position:sticky;top:0;z-index:2;flex-shrink:0;display:flex;padding:${sd(18)} ${sd(14)} ${sd(12)} ${sd(16)}">
        ${homeChips().map((t) => chip(tabTitle(t), t === h.chip, "chip", t)).join("")}
      </div>
      <div class="d-bg_home_grid" style="flex:1 0 auto;padding:0 ${sd(14)} ${sd(80)}">
        <div style="display:grid;grid-template-columns:repeat(3,1fr)">${gridHtml(gridItems())}</div>
      </div>
    </div>`;
  };

  /* ---------- Emoji tab: layout_emoji_tab + item_home_emoji ---------- */
  const emojiThumb = (d, pct) => `
    <span style="position:absolute;left:${(100 - pct) / 2}%;width:${pct}%;top:0;bottom:0;margin:auto 0;aspect-ratio:1;display:grid;place-items:center;container-type:inline-size">
      <span style="font-size:55cqw;line-height:1">${d.emoji}</span>
      <i style="position:absolute;left:18%;right:18%;bottom:6%;height:9%;border-radius:99px;background:${d.color};opacity:.85"></i>
    </span>`;
  const emojiTab = () => {
    const h = H();
    const list = D.EMOJI_DESIGNS.filter((d) => h.emojiCat === "all" || d.cat === h.emojiCat);
    return `
    <div class="ll-v" style="position:absolute;inset:${sd(14)} 0 0 0">
      <div class="d-bg_home_panel hscroll2" style="flex-shrink:0;display:flex;padding:${sd(17)} ${sd(14)} ${sd(9)} ${sd(16)}">
        ${D.EMOJI_CATS.map((x) => chip(x.id === "all" ? s("all") : x.title, x.id === h.emojiCat, "emojiCat", x.id)).join("")}
      </div>
      <div class="d-bg_home_grid vscroll" style="flex:1;min-height:0;padding:${sd(6)} ${sd(14)} ${sd(80)}">
        <div style="display:grid;grid-template-columns:repeat(3,1fr)">
          ${list.map((d) => `
            <div class="tap" data-act="emoji" data-id="${d.id}" style="padding-top:6px">
              <div class="d-bg_home_emoji_cell" style="position:relative;margin:0 4.5px ${sd(8)};aspect-ratio:113/112">
                ${emojiThumb(d, 82)}
                <img src="${badgeSrc(d.premium, App.S.unlocked.has(d.id))}" alt="" style="position:absolute;top:${sd(6)};right:${sd(5)};height:${sd(18)};width:auto">
              </div>
            </div>`).join("")}
        </div>
      </div>
    </div>`;
  };

  /* ---------- Collection tab: layout_collection_tab (HomeCollectionTab) ---------- */
  const slotStates = () => {
    const S = App.S;
    return Array.from({ length: 9 }, (_, i) => i >= S.slots ? { st: "locked" } : S.onScreen[i] != null ? { st: "filled", m: App.char(S.onScreen[i]) } : { st: "empty" });
  };
  const slot = (x, i) => `
    <div class="tap" data-act="slot" data-i="${i}" style="position:relative;flex-shrink:0;width:${sd(51)};height:${sd(51)};margin-right:${sd(8)}">
      <span class="d-bg_home_slot_${x.st}" style="position:absolute;inset:0;box-sizing:border-box"></span>
      ${x.st === "filled" ? `
        <img src="${x.m.thumb}" alt="" style="position:absolute;inset:0;margin:auto;width:${sd(38)};height:${sd(38)};object-fit:contain">
        <span class="tap" data-act="slotRemove" data-i="${i}" style="position:absolute;right:0;bottom:0;width:${sd(18)};height:${sd(18)}">${icon("ic_home_slot_remove", "100%")}</span>` : `
        <span style="position:absolute;inset:0;margin:auto;width:${sd(18)};height:${sd(18)}">${icon("ic_home_plus", "100%", "", c(x.st === "locked" ? "home_slot_plus_locked" : "home_red"))}</span>`}
      ${x.st === "locked" ? `<img src="${img("ic_heart")}" alt="" style="position:absolute;top:0;right:0;width:${sd(22)};height:${sd(22)};object-fit:contain">` : ""}
    </div>`;
  const toggle = (on, onCol, act) => `
    <span class="tap" data-act="${act}" style="position:relative;display:inline-block;width:48px;height:30px;border-radius:16px;background:${c(on ? onCol : "home_slot_dash")}">
      <i style="position:absolute;top:3px;${on ? "right" : "left"}:3px;width:24px;height:24px;border-radius:50%;background:${c("surface")}"></i>
    </span>`;
  const typeChip = (label, on, page, first) => `
    <span class="${on ? "d-bg_collection_chip_on" : "d-bg_home_chip"} f-msb nfp tap" data-act="collPage" data-key="${page}"
      style="height:${sd(33)};${first ? "" : "margin-left:4px;"}padding:0 ${sd(12)};box-sizing:border-box;display:grid;place-items:center;white-space:nowrap;font-size:${sd(11)};color:${c(on ? "surface" : "home_text_title")}">${label}</span>`;
  const EGGS = [["COMMON", "common"], ["RARE", "rare"], ["EPIC", "epic"]];
  const collectionTab = () => {
    const S = App.S, h = H();
    const page = h.collPage;
    const owned = D.CHARACTERS.concat(S.created).filter((m) => S.downloaded.has(m.id));
    let grid = "";
    if (page === "shimeji") {
      grid = owned.map((m) => {
        const on = S.onScreen.includes(m.id);
        return `
        <div class="tap" data-act="collMascot" data-id="${m.id}" style="padding:2px">
          <div class="${on ? "d-bg_home_collection_selected" : "d-bg_home_emoji_cell"}" style="position:relative;aspect-ratio:113/112">
            <img src="${m.thumb}" alt="" style="position:absolute;left:17.65%;width:64.7%;top:0;bottom:0;margin:auto 0;aspect-ratio:1;object-fit:contain">
            ${on ? `<span style="position:absolute;top:0;right:0;width:${sd(26)};height:${sd(26)};transform:translate(8px,-8px)">${icon("ic_home_check_badge", "100%")}</span>` : ""}
          </div>
        </div>`;
      }).join("");
    } else if (page === "egg") {
      grid = EGGS.map(([tier, key]) => {
        const locked = !S.egg.unlocked.includes(tier);
        const pct = locked ? 0 : eggPct(tier);
        return `
        <div class="${locked ? "d-bg_collection_egg_locked" : "d-bg_collection_egg_" + key} ${locked ? "" : "tap"}" ${locked ? "" : `data-go="egg" data-p='${p({ tier })}'`} style="position:relative;margin:0 4.5px ${sd(8)};aspect-ratio:113/112;container-type:size">
          <img src="${img("img_collection_egg_" + key)}" alt="" style="position:absolute;width:54.9%;aspect-ratio:62/66;left:calc(0.51 * (100% - 54.9%));top:calc(0.348 * (100cqh - 54.9cqw * 66 / 62));object-fit:contain;opacity:${locked ? 0.35 : 1}">
          ${locked ? `<span style="position:absolute;inset:0;margin:auto;width:${sd(24)};height:${sd(24)}">${icon("ic_lock", "100%", "", c("surface"))}</span>` : `
          <span class="d-bg_collection_progress_track" style="position:absolute;width:46%;aspect-ratio:52/8;left:calc(0.279 * 54%);top:calc(0.856 * (100cqh - 46cqw * 8 / 52));overflow:hidden">
            <i class="d-bg_collection_progress_fill" style="display:block;height:100%;width:${pct}%"></i>
          </span>
          <span class="f-msb nfp" style="position:absolute;left:calc(0.279 * 54% + 46% + 2px);top:calc(0.856 * (100cqh - 46cqw * 8 / 52) + 46cqw * 4 / 52);transform:translateY(-50%);font-size:${sd(11)};color:${c("home_progress_text")}">${s("percent_fmt", pct)}</span>`}
        </div>`;
      }).join("");
    } else {
      // Battery page: batteryShowsEmoji ? emoji designs : battery designs (HomeCollectionBatteryAdapter, thumbnail only)
      const list = D.EMOJI_DESIGNS.filter((d, i) => h.batteryEmoji ? i % 2 === 0 : i % 2 === 1);
      grid = list.map((d) => `
        <div class="tap" data-act="emoji" data-id="${d.id}" style="padding-top:6px">
          <div class="d-bg_home_emoji_cell" style="position:relative;margin:0 4.5px ${sd(8)};aspect-ratio:113/112">${emojiThumb(d, 82)}</div>
        </div>`).join("");
    }
    return `
    <div class="ll-v" style="position:absolute;inset:0">
      ${page === "shimeji" ? `
      <div class="d-bg_home_on_screen_card" style="position:relative;flex-shrink:0;margin:${sd(21)} ${sd(16)} 0">
        <div class="ll-h cv" style="position:absolute;top:2px;left:${sd(16)};right:${sd(20)};height:48px">
          <span class="f-msb nfp line1 w1" style="margin-right:${sd(8)};font-size:${sd(15)};color:${c("home_text_heading")}">${se("shimeji_on_screen")}</span>
          <span style="width:48px;height:48px;display:grid;place-items:center">${toggle(S.shimejiOn, "home_red", "onScreenToggle")}</span>
        </div>
        <div class="hscroll2" style="display:flex;margin-top:${sd(55)};padding:0 ${sd(8)} ${sd(24)} ${sd(16)}">
          ${slotStates().map(slot).join("")}
        </div>
      </div>
      <div class="d-bg_home_fusion tap" data-go="fusion" style="position:relative;flex-shrink:0;height:${sd(55)};margin:${sd(6)} ${sd(14)} 0;overflow:hidden;display:flex;align-items:center">
        <img src="${img("img_home_fusion_art")}" alt="" style="width:${sd(47)};height:${sd(46)};margin-left:${sd(5)};object-fit:contain">
        <span style="position:relative;flex:1;min-width:0;margin:0 ${sd(4)} 0 ${sd(12)}">
          <span class="f-baloo nfp line1" style="display:inline-block;max-width:100%;font-weight:700;font-size:${sd(13)};color:${c("surface")};position:relative">${se("collection_shimeji_fusion")}
            ${sparkle(9, "home_sparkle", `left:${sd(6)};bottom:calc(100% + ${sd(-2)})`)}
            ${sparkle(8, "surface", `left:-4px;top:calc(100% + ${sd(2)})`)}
            ${sparkle(8, "home_sparkle", `right:-8px;bottom:calc(100% + ${sd(2)})`)}
          </span>
        </span>
        <span class="f-baloo nfp" style="margin-right:${sd(10)};font-weight:700;font-size:${sd(29)};color:${c("surface")}">${s("collection_fusion_chevron")}</span>
      </div>` : page === "battery" ? `
      <div class="d-bg_collection_battery_bar ll-h cv" style="flex-shrink:0;margin:${sd(8)} ${sd(14)} 0;min-height:62px;padding:${sd(12)} ${sd(14)};box-sizing:border-box">
        <span class="f-msb nfp line1 w1" style="margin-right:${sd(8)};font-size:${sd(15)};color:${c("home_text_heading")}">${se("collection_battery_emoji")}</span>
        ${toggle(S.emoji.enabled, "home_nav_active", "batteryToggle")}
      </div>` : ""}
      <div class="d-bg_home_collection_panel ll-v" style="flex:1;min-height:0;margin-top:${sd(8)}">
        ${page === "battery" ? `
        <div class="ll-h" style="flex-shrink:0;margin:${sd(16)} 0 0 ${sd(14)}">
          <span class="${h.batteryEmoji ? "d-bg_collection_chip_on" : "d-bg_home_chip"} f-msb nfp tap" data-act="batteryFilter" data-key="emoji" style="height:${sd(33)};padding:0 ${sd(12)};box-sizing:border-box;display:grid;place-items:center;font-size:${sd(11)};color:${c(h.batteryEmoji ? "surface" : "home_text_title")}">${se("nav_emoji")}</span>
          <span class="${!h.batteryEmoji ? "d-bg_collection_chip_on" : "d-bg_home_chip"} f-msb nfp tap" data-act="batteryFilter" data-key="battery" style="height:${sd(33)};margin-left:4px;padding:0 ${sd(12)};box-sizing:border-box;display:grid;place-items:center;font-size:${sd(11)};color:${c(!h.batteryEmoji ? "surface" : "home_text_title")}">${se("collection_battery")}</span>
        </div>` : `
        <span class="f-msb nfp" style="flex-shrink:0;margin:${sd(20)} 0 0 ${sd(16)};font-size:${sd(15)};color:${c("home_text_heading")}">${se("nav_collection")}</span>`}
        <div class="vscroll" style="flex:1;min-height:0;margin-top:${sd(6)};padding:${sd(4)} ${sd(10)} ${sd(80)}">
          <div style="display:grid;grid-template-columns:repeat(3,1fr)">${grid}</div>
        </div>
      </div>
      <span class="d-bg_home_bottom_nav tap" data-act="nav" data-tab="shimeji" style="position:absolute;z-index:3;left:${sd(14)};bottom:calc(${sd(14)} + (24px + ${sd(33)} - 48px) / 2);width:48px;height:48px;box-sizing:border-box;display:grid;place-items:center">${icon("ic_home_back", [sd(22), sd(22)])}</span>
      <div class="d-bg_home_bottom_nav ll-h" style="position:absolute;z-index:3;right:${sd(14)};bottom:${sd(14)};padding:12px">
        ${typeChip(se("nav_shimeji"), page === "shimeji", "shimeji", true)}
        ${typeChip(se("collection_battery"), page === "battery", "battery")}
        ${typeChip(se("home_egg"), page === "egg", "egg")}
      </div>
    </div>`;
  };

  /* ---------- Settings: fragment_settings.xml in container_fragment (bg_screen) ---------- */
  const settingsFragment = () => {
    const S = App.S;
    const st = S.settings || (S.settings = { speed: 5, size: 1, time: 1, floor: 100 });
    const group = (key, ic, label, max, extra = "") => `
      <div class="d-bg_group_setting" style="padding:${sd(4)};${key !== "speed" ? `margin-top:${sd(8)}` : ""}">
        <div class="ll-h cv">
          <span class="k-sb ll-h cv" style="padding:0 ${sd(8)};font-size:${sd(14)};color:#000">${icon(ic, ic === "ic_time_change" ? [19, 22] : 24)}<span style="margin-left:${sd(4)}">${label}</span></span>
          <span class="w1"></span>${extra}
        </div>
        <input type="range" class="sb" min="0" max="${max}" value="${st[key]}" style="--p:${(st[key] / max) * 100}%" data-act="sb" data-key="${key}">
      </div>`;
    const minutes = st.time + 1;
    const row = (ic, label, attr) => `
      <div class="ll-h cv tap" ${attr} style="padding:8px;box-sizing:border-box">
        <span style="width:40px;height:40px;padding:8px;box-sizing:border-box">${icon(ic, "100%")}</span>
        <span class="k-sb w1" style="margin-left:4px;padding:8px;font-size:${sd(12)};color:#000">${label}</span>
      </div>`;
    return `
    <div class="d-bg_screen vscroll" style="position:absolute;inset:0;padding-bottom:${sd(80)}">
      <div class="d-bg_setting" style="margin:${sd(8)};padding:${sd(4)}">
        <span class="k-b" style="display:flex;align-items:center;min-height:56px;padding:${sd(4)} ${sd(8)};box-sizing:border-box;font-size:${sd(16)};color:#000">${se("customize_mooshi")}</span>
        ${group("speed", "ic_speed", se("animation_speed"), 41)}
        ${group("size", "ic_size", se("shimeji_size"), 16)}
        ${group("time", "ic_time_change", se("shimeji_time"), 59, `<span class="k-r" data-out="time" style="padding:0 ${sd(8)};font-size:${sd(12)};color:#000">${minutes}.0 minute${minutes > 1 ? "s" : ""}</span>`)}
        ${group("floor", "ic_size_2", se("shimeji_floor_offset"), 200)}
        <div class="d-bg_group_setting ll-h cv" style="margin:${sd(8)} 0;padding:8px">
          <span style="width:40px;height:40px;padding:8px;box-sizing:border-box">${icon("ic_notification", "100%")}</span>
          <span class="k-sb w1" style="margin-left:4px;padding:8px;font-size:${sd(12)};color:#000">${se("text_notification_sound")}</span>
          <span style="width:56px;display:grid;place-items:center;padding:${sd(8)};box-sizing:border-box"><i class="asw ${S.notif !== false ? "on" : ""}" data-act="notif"></i></span>
        </div>
      </div>
      <div class="d-bg_setting ll-v" style="margin:${sd(12)}">
        <span class="k-b" style="padding:${sd(4)} ${sd(8)};font-size:${sd(16)};color:#000">${se("general")}</span>
        ${row("ic_setting_language", se("language"), `data-go="language-settings"`)}
        ${row("ic_setting_feedback", se("feedback_support"), `data-toast="Opens email feedback"`)}
        ${row("ic_setting_privacy", se("text_privacy_policy"), `data-toast="Opens Privacy Policy"`)}
        ${row("ic_setting_share_app", se("text_share_app"), `data-toast="Opens Android share sheet"`)}
        ${row("ic_setting_rate", se("text_rate_app"), `data-open="dlg-rate"`)}
      </div>
    </div>`;
  };

  /* ---------- the activity ---------- */
  const view = (tab) => {
    const h = H();
    const searching = tab === "shimeji" && (h.searchMode || !!h.query);
    const body = tab === "shimeji" ? shimejiTab() : tab === "emoji" ? emojiTab() : tab === "collection" ? collectionTab() : settingsFragment();
    return `
    <div class="and ll-v" style="position:relative;flex:1;min-height:0;background:url(${img("bg_home")}) center/100% 100% no-repeat">
      ${tab === "setting" || searching ? "" : header()}
      <div style="position:relative;flex:1;min-height:0">
        ${body}
        ${tab === "collection" ? "" : bottomNav(tab)}
      </div>
      ${adBanner()}
    </div>`;
  };

  const goTab = (tab) => {
    const h = H();
    if (tab !== "shimeji") { h.searchMode = false; h.query = ""; }
    if (tab === "setting" && App.cur().id !== "settings") h.prevTab = { "home": "shimeji", "home-emoji": "emoji", "home-collection": "collection" }[App.cur().id] || "shimeji";
    App.go(TAB_ID[tab], {}, { replace: true });
  };
  App.homeFocus = () => {
    const h = H();
    if (h.searchMode) return;
    h.searchMode = true;
    App.refresh();
    const n = document.getElementById("home-q");
    if (n) n.focus();
  };

  const actions = {
    nav(el) {
      const tab = el.dataset.tab;
      // navEmoji / navCollection show INTER_HOME_B first; navSetting is ignored while Settings is open
      if (tab === "setting" && App.cur().id === "settings") return;
      goTab(tab);
    },
    chip(el) { H().chip = el.dataset.key; App.refresh(); },
    emojiCat(el) { H().emojiCat = el.dataset.key; App.refresh(); },
    search(el) {
      H().query = el.value;
      const pos = el.selectionStart;
      App.refresh();
      const n = document.getElementById("home-q");
      n.focus(); n.setSelectionRange(pos, pos);
    },
    clear() { H().query = ""; App.refresh(); },
    eggCard() { H().collPage = "egg"; goTab("collection"); },
    // MainActivity.handleMascotClick: owned → Details (after inter); else MascotDownloadGate (download / unlock sheet)
    mascot(el) {
      const m = App.char(el.dataset.id);
      if (App.S.downloaded.has(m.id)) {
        if (H().searchMode || H().query) { H().searchMode = false; H().query = ""; }
        return App.go("detail", { id: m.id });
      }
      App.open(m.premium && !App.S.premium && !App.S.unlocked.has(m.id) ? "sheet-premium" : "sheet-download", { id: m.id });
    },
    // handleEmojiClick: usable → EmojiBatteryActivity editor (INTER_SELECT); locked → premium-unlock sheet
    emoji(el) {
      const d = D.EMOJI_DESIGNS.find((x) => x.id === el.dataset.id);
      if (!d.premium || App.S.premium || App.S.unlocked.has(d.id)) return App.go("emoji-editor", { id: d.id });
      App.open("sheet-premium", { emoji: d.id });
    },
    collPage(el) { H().collPage = el.dataset.key; App.refresh(); },
    batteryFilter(el) { H().batteryEmoji = el.dataset.key === "emoji"; App.refresh(); },
    batteryToggle() { App.S.emoji.enabled = !App.S.emoji.enabled; App.refresh(); },
    // handleToggleClick: running → stop; no overlay permission → permission dialog; no slot filled → toast
    onScreenToggle() {
      const S = App.S;
      if (S.shimejiOn) { S.shimejiOn = false; return App.refresh(); }
      if (!S.overlayGranted) return App.open("sheet-overlay");
      if (!S.onScreen.length) return App.toast(s("at_last_one"));
      S.shimejiOn = true; App.refresh();
    },
    // handleSlotClick: locked → unlock a slot (premium adds it; otherwise SlotUnlockBottomSheet); empty → scroll; filled → QuickSize
    slot(el) {
      const i = +el.dataset.i, x = slotStates()[i];
      if (x.st === "locked") { if (App.S.premium) { App.S.slots++; return App.refresh(); } return App.open("sheet-slot"); }
      if (x.st === "empty") { const g = document.querySelector("#viewport .vscroll"); if (g) g.scrollTo({ top: 0, behavior: "smooth" }); return; }
      App.open("dlg-quick-size", { id: x.m.id });
    },
    slotRemove(el, ev) { ev.stopPropagation(); App.S.onScreen.splice(+el.dataset.i, 1); App.refresh(); },
    // handleMascotClick (collection): on screen → remove; otherwise apply to the next free slot (SlotUnlockGate)
    collMascot(el) {
      const S = App.S, id = +el.dataset.id, i = S.onScreen.indexOf(id);
      if (i >= 0) { S.onScreen.splice(i, 1); return App.refresh(); }
      if (S.onScreen.length >= S.slots) return App.open("sheet-slot", { id });
      S.onScreen.push(id); App.refresh();
    },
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

  const common = { group: "Home", file: F, actions };
  const SRC = ["layout/activity_main_2.xml", "shimeji/main/MainActivity.kt"];

  App.add({
    ...common, id: "home", title: "Home · Shimeji tab",
    source: SRC.concat(["layout/item_home_mascot.xml", "layout/item_home_chip.xml", "layout/item_category_native_ad.xml", "layout/layout_native_home.xml", "shimeji/main/HomeMascotViewHolder.kt", "shimeji/main/CategoryDetailAdapter.kt", "shimeji/main/MainViewModel.kt"]),
    notes: "Header: logo, daily-streak gift (badge = streak day) → Daily Streak dialog, credit ring (badge = energy) → Buy Credits, Premium → Paywall. The app-bar block scrolls away (Mystery Egg card → Collection/Egg, Lucky Spin card → Lucky Wheel, “Create yours Shimeji” → AI Create, search); the chip row (tag categories, first selected) stays pinned over a 3-column grid with a native row at grid rows 1, 6, 11… Focusing search hides the header, cards and Create button (setHomeSearchMode); a query lists matches from every category. Tiles: owned → Details; otherwise Download / Unlock sheet. Badge: ic_free (free), ic_video (premium item, not owned, not VIP) or ic_heart. Back: search → exit search; else exit/survey dialog.",
    links: ["dlg-streak", "buy-credits", "iap", "home-collection", "lucky", "ai-create", "detail", "sheet-download", "sheet-premium", "home-emoji", "settings"],
    states: [
      { label: "Search mode (focused)", apply: () => { H().searchMode = true; H().query = ""; App.refresh(); } },
      { label: "Search: \"neko\"", apply: () => { H().searchMode = true; H().query = "neko"; App.refresh(); } },
      { label: "Egg 68 %, 30 energy", apply: (S) => { S.egg.progress.COMMON = 68; S.egg.energy = 30; App.refresh(); } },
    ],
    onBack() {
      const h = H();
      if (h.searchMode || h.query) { h.searchMode = false; h.query = ""; App.refresh(); return true; }
      return false;
    },
    render: () => view("shimeji"),
  });

  App.add({
    ...common, id: "home-emoji", title: "Home · Emoji tab", path: ["home-emoji"],
    source: SRC.concat(["layout/item_home_emoji.xml", "layout/item_home_chip.xml", "shimeji/main/HomeEmojiAdapter.kt", "shimeji/main/HomeChipAdapter.kt"]),
    notes: "Emoji Battery catalog inside Home (layout_emoji_tab, 14sdp under the header): a category chip panel (All first) and a 3-column grid of designs. Usable → Emoji Battery editor (after INTER_SELECT); locked premium → premium-unlock sheet. Back → Shimeji tab.",
    links: ["emoji-editor", "sheet-premium"],
    onBack() { goTab("shimeji"); return true; },
    render: () => view("emoji"),
  });

  App.add({
    ...common, id: "home-collection", title: "Home · Collection tab", path: ["home-collection"],
    source: SRC.concat(["shimeji/main/HomeCollectionTab.kt", "layout/item_home_slot.xml", "layout/item_home_collection.xml", "layout/item_collection_egg.xml", "layout/item_collection_battery.xml", "shimeji/main/HomeSlotAdapter.kt", "shimeji/main/HomeCollectionEggAdapter.kt"]),
    notes: "The bottom nav is hidden; the panel has its own back button and a Shimeji / Battery / Egg switch. Shimeji page: “Mooshi on screen” card (overlay toggle + 9 slots: filled → Quick size, empty, locked → slot-unlock sheet), Shimeji Fusion banner, owned shimeji (tap toggles on screen). Battery page: Battery emoji toggle + Emoji / Battery filter. Egg page: Common / Rare / Epic eggs (locked until claimed from the daily streak) → Mystery Egg.",
    links: ["fusion", "egg", "dlg-quick-size", "sheet-slot", "sheet-overlay", "emoji-editor"],
    states: [
      { label: "Shimeji page", apply: () => { H().collPage = "shimeji"; App.refresh(); } },
      { label: "Battery page", apply: () => { H().collPage = "battery"; App.refresh(); } },
      { label: "Egg page", apply: () => { H().collPage = "egg"; App.refresh(); } },
      { label: "All eggs unlocked", apply: (S) => { S.egg.unlocked = ["COMMON", "RARE", "EPIC"]; H().collPage = "egg"; App.refresh(); } },
    ],
    onBack() { goTab("shimeji"); return true; },
    render: () => view("collection"),
  });

  App.add({
    ...common, id: "settings", title: "Home · Setting", path: ["settings"],
    source: SRC.concat(["layout/fragment_settings.xml", "shimeji/settings/SettingsFragment.kt", "core/SettingManager.kt"]),
    notes: "SettingsFragment in container_fragment (bg_screen, covers the header), with the bottom nav still on top and Setting selected. “Customize Mooshi” (speed, size, change time, floor offset, notification) and “General” (language, feedback, privacy, share, rate). No back arrow in 1.5.12; system back returns to the tab it was opened from.",
    links: ["language-settings", "dlg-rate"],
    onBack() { goTab(H().prevTab || "shimeji"); return true; },
    render: () => view("setting"),
  });
})();

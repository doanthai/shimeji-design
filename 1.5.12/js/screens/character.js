/* Character details + Your Shimeji Collection */
(function () {
  const { esc, p, sd, sb, icon, charTile, adNative, adBanner, seekRow, sw, nat } = UI;
  const D = window.DATA;
  const F = "character.js";

  /* ---------- Character details: activity_mascot_details.xml (1.5.12) + detail/MascotDetailFragment.kt ---------- */
  const { s, se, c: col, canvas, at, u, fz } = UI;
  // paint(): GradientDrawable with Figma-scaled radius + stroke
  const paint = (r, fill, stroke, w) => `border-radius:${u(r)};background:${fill};${stroke ? `box-shadow:inset 0 0 0 ${u(w)} ${stroke};` : ""}`;
  App.add({
    id: "detail", group: "Character", title: "Character Details", file: F, path: ["home", "detail"], demo: { id: 1 }, edge: "full",
    source: ["layout/activity_mascot_details.xml", "shimeji/detail/MascotDetailFragment.kt (MascotDetailActivity)", "shimeji/SlotUnlockGate.kt"],
    notes: "Sky drawn under the status bar (pinSkyUnderStatusBar). A 393:852 Figma canvas scrolls above a layout_native_home native: back plate, “Shimeji Details”, the name and category, a white card (radius 32) with the character and its name, “Show on screen” (sparkles icon) and “Save to Collection” (inbox icon). Show on screen: overlay permission first (dialog), then the service starts and Home opens on the Collection tab. Save to Collection: SlotUnlockGate (slot sheet when full), put first in the slots without turning the overlay on, toast, then the Collection tab. Edit / Remove are gone in 1.5.12.",
    links: ["home-collection", "sheet-slot", "sheet-overlay"],
    render: (pp) => {
      const m = App.char(pp.id) || D.CHARACTERS[0];
      const ads = App.S.ads && !App.S.premium;
      return `
      <div class="and ll-v" style="position:relative;flex:1;min-height:0;background:${col("detail_sky_top")}">
        <img src="assets/img/bg_detail_sky.webp" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
        <div class="vscroll" style="position:relative;flex:1;min-height:0;container-type:inline-size">
          <div style="position:relative;width:100%;aspect-ratio:393/852;container-type:size;--u:calc(100cqw / 393)">
            <img class="tap" src="assets/icons/ic_detail_back.svg" data-back alt="Back" style="${at({ w: 0.1165, r: [45.8, 44.7], hb: 0.0468, vb: 0.0377 })}${paint(14, col("detail_back_fill"), col("detail_stroke"), 1)}padding:${u(12.5)};box-sizing:border-box">
            <span class="f-msb nfp line1" style="position:absolute;left:17.73%;right:5.09%;top:calc(0.0377 * (100cqh - 11.65cqw * 44.7 / 45.8));height:calc(11.65cqw * 44.7 / 45.8);display:flex;align-items:center;${fz(18)}color:${col("home_text_title")}">${se("detail_title")}</span>
            <span class="f-mb nfp line1" style="position:absolute;left:5.09%;right:5.09%;top:12.68%;${fz(24)}color:${col("egg_title")}">${esc(m.name)}</span>
            <span class="f-msb nfp lines2" style="position:absolute;left:5.09%;right:5.09%;top:16.43%;${fz(13)}color:${col("detail_subtitle")}">${esc((D.TABS.find((t) => t.id === m.cat) || {}).title || m.cat)}</span>
            <div style="${at({ w: 0.9466, r: [372, 319], hb: 0.5238, vb: 0.3396 })}${paint(32, "#FFFFFF")}box-shadow:0 2px 4px rgba(0,0,0,.18);container-type:size">
              <img src="${m.thumb}" alt="" style="position:absolute;width:33.06%;aspect-ratio:123/182;left:calc(0.49 * 66.94%);top:calc(0.2336 * (100cqh - 33.06cqw * 182 / 123));object-fit:contain">
              <span class="f-mb nfp line1" style="position:absolute;left:0;right:0;top:70.53%;text-align:center;${fz(24)}color:${col("detail_card_name")}">${esc(m.name)}</span>
            </div>
            <span class="f-mb nfp tap ll-h cv" data-act="apply" style="${at({ w: 0.9186, r: [361, 56], vb: 0.6671 })}${paint(16, col("home_nav_active"), col("home_glass"), 2)}justify-content:center;${fz(16)}color:#FFFFFF">
              <img src="assets/icons/ic_detail_sparkles.svg" alt="" style="width:${u(16.8)};height:${u(16.8)};margin-right:${u(8)}">${se("detail_show_on_screen")}</span>
            <span class="f-mb nfp tap ll-h cv" data-act="save" style="${at({ w: 0.5471, r: [215, 44], vb: 0.745 })}${paint(16, col("detail_secondary"), col("detail_stroke"), 1)}justify-content:center;${fz(13)}color:${col("egg_title")}">
              <img src="assets/icons/ic_detail_inbox.svg" alt="" style="width:${u(14)};height:${u(14)};margin-right:${u(6)}">${se("detail_save_to_collection")}</span>
          </div>
        </div>
        ${ads ? `<div class="nat-slot" style="position:relative;flex-shrink:0;background:${col("ad_surface")}">${nat("home")}</div>` : ""}
      </div>`;
    },
    actions: {
      apply() {
        const S = App.S, id = +App.cur().params.id;
        if (!S.overlayGranted) return App.open("sheet-overlay");
        if (!S.onScreen.includes(id)) { if (S.onScreen.length >= S.slots) return App.open("sheet-slot", { id }); S.onScreen.push(id); }
        S.shimejiOn = true;
        App.go("home-collection", {}, { reset: true });
      },
      save() {
        const S = App.S, id = +App.cur().params.id;
        if (!S.onScreen.includes(id) && S.onScreen.length >= S.slots) return App.open("sheet-slot", { id });
        S.onScreen = [id].concat(S.onScreen.filter((x) => x !== id)).slice(0, S.slots);
        App.toast(s("detail_saved_to_collection"));
        App.S.home.collPage = "shimeji";
        App.go("home-collection", {}, { reset: true });
      },
    },
  });
  /* ---------- Your Shimeji Collection ---------- */
  let tab = "onscreen";
  let collectionActions;
  /* activity_your_shimeji.xml. `opt` lets the next version (js/screens/v2.js) extend the 1.6.0 layout:
     afterSwitch (html under Turn On Mooshi), tabs ([key, title] added to the switcher) + tabBody ({ key: () => html }),
     slotTap (overlay opened by a filled slot), home (screen for "+ Add more"). */
  const collectionView = (opt = {}) => {
      const S = App.S;
      const ads = S.ads && !S.premium;
      let body = "";
      const ext = opt.tabBody || {};
      if (!["onscreen", "unlocked", "favorite"].includes(tab) && !ext[tab]) tab = "onscreen";
      if (ext[tab]) body = ext[tab]();
      else if (tab === "onscreen") {
        // constraint_grid: 9 ImageViews, width 30% of the grid, 1:1, margin 8dp; image3/6/9 are centred between
        // the middle column and the parent end (ConstraintLayout), so they sit 1.6 px further right.
        const W = 360 - 2 * 4.8, w = 0.3 * W;
        const xs = [8, w + 24, (2 * w + 32 + W - w - 16) / 2 + 8];
        body = `<div style="position:relative;height:${3 * w + 48}px">${Array.from({ length: 9 }, (_, i) => {
          const x = xs[i % 3], y = 8 + Math.floor(i / 3) * (w + 16);
          const box = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${w}px;box-sizing:border-box`;
          // updateGridUI(): Locked → lock, Empty → ic_add (40 dp padding, centerInside); Filled → thumbnail (8 dp, centerCrop) + ic_remove
          if (i >= S.slots) return `<div class="d-rounded_background_dialog_3" data-open="sheet-slot" style="${box};padding:40px;cursor:pointer"><img src="assets/icons/lock.svg" alt="" style="width:100%;height:100%;object-fit:contain"></div>`;
          const c = App.char(S.onScreen[i]);
          if (!c) return `<div class="d-rounded_background_dialog_3" data-act="toUnlocked" style="${box};padding:40px;cursor:pointer"><img src="assets/icons/ic_add.svg" alt="" style="width:100%;height:100%;object-fit:contain"></div>`;
          return `<div class="d-rounded_background_dialog_3" ${opt.slotTap ? `data-open="${opt.slotTap}" data-p='${p({ id: c.id })}'` : ""} style="${box};padding:8px;overflow:hidden;${opt.slotTap ? "cursor:pointer" : ""}"><img src="${c.thumb}" alt="" style="width:100%;height:100%;object-fit:cover"></div>
            <img src="assets/icons/ic_remove.svg" alt="Remove" data-act="takeOff" data-id="${c.id}" style="position:absolute;left:${x}px;top:${y}px;width:24px;height:24px;cursor:pointer">`;
        }).join("")}</div>`;
      } else {
        const all = D.CHARACTERS.concat(S.created);
        const items = tab === "unlocked" ? all.filter((c) => S.downloaded.has(c.id)) : all.filter((c) => S.favorites.has(c.id));
        // item_your_shimeji.xml in rvShimejiGrid (3 columns, paddingH 12sdp, marginTop 16sdp)
        body = items.length ? `<div style="display:grid;grid-template-columns:repeat(3,1fr);margin-top:${sd(16)};padding:0 ${sd(12)} ${sd(16)}">${items.map((c) => `
          <div style="padding:${sd(4)}" data-act="toggleOn" data-id="${c.id}">
            <div class="d-rounded_background_dialog_3" style="position:relative;aspect-ratio:1;cursor:pointer">
              <img src="${c.thumb}" alt="" style="position:absolute;inset:${sd(16)};width:calc(100% - ${sd(32)});height:calc(100% - ${sd(32)});object-fit:contain">
              <span class="d-bg_favorite_circle" data-act="toggleFav" data-id="${c.id}" style="position:absolute;top:0;right:0;margin:${sd(4)};width:${sd(18)};height:${sd(18)};padding:${sd(4)};box-sizing:border-box;box-shadow:0 1px 3px rgba(0,0,0,.25)">
                <img src="assets/icons/${S.favorites.has(c.id) ? "ic_heart_filled" : "ic_heart_outline"}.svg" alt="" style="width:100%;height:100%">
              </span>
            </div>
          </div>`).join("")}</div>`
          : tab === "favorite" ? `<div class="k-m" style="display:grid;place-items:center;height:100%;font-size:${sd(12)};color:#000">No favorites yet</div>` : "";
      }
      const tabBtn = (k, t) => `<span class="${tab === k ? "d-bg_tab_item_selected k-b" : "k-m"} w1" data-act="tab" data-k="${k}" style="display:grid;place-items:center;font-size:${sd(10)};color:#000;cursor:pointer">${t}</span>`;
      const div = `<i style="width:1px;margin:${sd(4)} 0;background:rgba(0,0,0,.2)"></i>`;
      return `
      <div class="and ll-v" style="position:relative;flex:1;min-height:0">
        <div class="ll-h cv" style="position:relative;justify-content:center;padding:${sd(12)} ${sd(16)}">
          <span data-back style="position:absolute;left:${sd(16)};width:${sd(24)};height:${sd(24)};cursor:pointer">${icon("ic_back", "100%", "", "#000")}</span>
          <span class="k-b" style="font-size:${sd(14)};color:#000">Your Shimeji Collection</span>
        </div>
        <div class="ll-h cv" style="margin:${sd(10)} ${sd(8)} 0;background:url(assets/img/ic_background_controller.webp) center / 100% 100% no-repeat">
          <span class="k-b w1" style="margin:16px;font-size:${sd(14)};color:#FFFFFF">Turn On Mooshi</span>
          <i class="swx ${S.shimejiOn ? "on" : ""}" data-act="toggleShimeji" style="margin:0 ${sd(8)}"></i>
        </div>
        ${opt.afterSwitch || ""}
        <div class="d-bg_tab_switcher ll-h" style="height:${sd(32)};margin:${sd(10)} ${sd(14)} 0;padding:${sd(4)};box-sizing:border-box">
          ${tabBtn("onscreen", "On screen")}${div}${tabBtn("unlocked", "Unlocked")}${div}${tabBtn("favorite", "Favorite")}${(opt.tabs || []).map(([k, t]) => div + tabBtn(k, t)).join("")}
        </div>
        <div class="scroll" style="flex:1;min-height:0;${tab === "onscreen" ? `padding:${sd(4)}` : ""}">${body}</div>
        <div class="d-cta_gradient_blue k-b" data-go="${opt.home || "home"}" data-reset style="margin:${sd(8)};padding:${sd(8)} ${sd(12)};text-align:center;font-size:${sd(12)};color:#FFFFFF;cursor:pointer">+ Add more</div>
        ${ads ? `<div style="min-height:70px"></div>
        <div class="nat-slot" style="position:absolute;left:0;right:0;bottom:0">${nat("home_collapse", { collapsed: S.natCollapsed })}</div>` : ""}
      </div>`;
    
  };
  App.add({
    id: "collection", group: "Character", title: "Your Shimeji Collection", file: F, path: ["home", "collection"],
    source: ["layout/activity_your_shimeji.xml", "layout/item_your_shimeji.xml", "shimeji/main/shimeji/YourShimejiActivity.kt", "shimeji/SlotUnlockGate.kt"],
    notes: "Opened from the cart icon on Home (after an interstitial). Master switch for the overlay, then three tabs: <b>On screen</b> — a 3×3 grid of slots (3 free; more unlock with a rewarded ad or Premium), <b>Unlocked</b> — every downloaded character (tap to put on / take off screen), <b>Favorite</b>. \"+ Add more\" goes back to the catalog.",
    links: ["sheet-slot", "home", "sheet-overlay"],
    states: [
      { label: "On screen tab", apply: () => { tab = "onscreen"; } },
      { label: "Unlocked tab", apply: () => { tab = "unlocked"; } },
      { label: "Favorite tab", apply: () => { tab = "favorite"; } },
      { label: "Favorite: empty", apply: (S) => { tab = "favorite"; S.favorites.clear(); } },
      { label: "All 9 slots unlocked", apply: (S) => { S.slots = 9; } },
    ],
    enter: () => { App.S.natCollapsed = false; },
    render: () => collectionView(),
    actions: collectionActions = {
      tab(el) { tab = el.dataset.k; App.refresh(); },
      toUnlocked() { tab = "unlocked"; App.refresh(); App.toast("Pick a Shimeji to show on screen"); },
      takeOff(el) {
        const S = App.S;
        if (S.onScreen.length <= 1) return App.toast("Please choose at least one mascot.");
        S.onScreen = S.onScreen.filter((x) => x !== +el.dataset.id);
        App.refresh(); App.Walker.sync();
      },
      toggleOn(el) {
        const S = App.S; const id = +el.dataset.id;
        if (S.onScreen.includes(id)) { if (S.onScreen.length > 1) S.onScreen = S.onScreen.filter((x) => x !== id); else return App.toast("Please choose at least one mascot."); }
        else if (S.onScreen.length >= S.slots) return App.open("sheet-slot", { id });
        else S.onScreen.push(id);
        App.refresh(); App.Walker.sync();
      },
    },
  });
  App.collectionView = collectionView;
  App.collectionActions = collectionActions;
  App.collectionTab = (k) => { tab = k; };
})();

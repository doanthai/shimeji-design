/* Character details + Your Shimeji Collection */
(function () {
  const { esc, p, sd, sb, icon, charTile, adNative, adBanner, seekRow, sw, nat } = UI;
  const D = window.DATA;
  const F = "character.js";

  /* ---------- Character details ---------- */
  App.add({
    id: "detail", group: "Character", title: "Character Details", file: F, path: ["home", "detail"], demo: { id: 1 },
    source: ["layout/activity_mascot_details.xml", "layout/item_sprite_animation.xml", "layout/item_detail_setting.xml", "shimeji/detail/MascotDetailFragment.kt (MascotDetailActivity)", "shimeji/detail/RelatedPetsAdapter.kt"],
    notes: "Profile (avatar, name, category tag, Edit), a horizontal list of every animation (tap → preview sheet with sound), related pets from the same category and per-character Size / Speed. Apply puts the character on screen; if all slots are taken the Slot Unlock sheet opens, and without the overlay permission the permission sheet opens first. Remove deletes the download.",
    links: ["sheet-sprite", "editor", "collection", "sheet-slot", "sheet-overlay"],
    states: [
      { label: "Collapsible native expanded", apply: (S) => { S.natCollapsed = false; } },
      { label: "Collapsible native collapsed", apply: (S) => { S.natCollapsed = true; } },
    ],
    enter: () => { App.S.natCollapsed = false; },
    render: (pp) => {
      const S = App.S;
      const c = App.char(pp.id) || D.CHARACTERS[0];
      // setupRelatedPets(): same category or a shared tag, max 20; the section hides when empty
      const related = D.CHARACTERS.filter((x) => x.id !== c.id && (x.cat === c.cat || x.tags.some((t) => (c.tags || []).includes(t)))).slice(0, 20);
      const ds = S.detailSettings || (S.detailSettings = { size: 5, speed: 1 });
      const category = (D.TABS.find((t) => t.id === c.cat) || {}).title || "";
      const ads = S.ads && !S.premium;
      const setting = (key, ic, label, max, first) => `
        <div class="d-bg_group_setting" style="padding:${sd(8)};${first ? "" : `margin-top:${sd(8)}`}">
          <span class="k-sb ll-h cv" style="font-size:${sd(12)};color:#000">${icon(ic, 24)}<span style="margin-left:${sd(4)}">${label}</span></span>
          <div style="margin-top:${sd(4)}">${sb(key, max, ds[key], { act: "detailSb", pad: 4 })}</div>
        </div>`;
      return `
      <div class="and ll-v" style="position:relative;flex:1;min-height:0;background:var(--surface-sunken)">
        <div class="ll-h" style="align-items:flex-start;padding:${sd(12)} ${sd(8)}">
          <span data-back style="width:${sd(24)};height:${sd(24)};cursor:pointer">${icon("ic_back", "100%")}</span>
          <span class="k-b w1" style="margin-left:${sd(12)};font-size:${sd(16)};color:#000">Character Details</span>
          <span class="d-btn_secondary ll-h cv k-sb" data-act="remove" style="padding:${sd(8)} ${sd(12)};font-size:${sd(10)};color:var(--text-primary);cursor:pointer">${icon("ic_close", 24)}<span style="margin-left:${sd(4)}">Remove</span></span>
        </div>
        <div class="scroll" style="flex:1;min-height:0;margin-top:${sd(8)}">
          <div style="padding-bottom:${sd(16)}">
            <div class="d-rounded_background_main ll-h" style="margin:0 ${sd(16)};padding:${sd(16)};align-items:stretch">
              <div class="d-bg_character_large" style="flex-shrink:0;width:${sd(120)};height:${sd(120)};padding:${sd(12)};box-sizing:border-box;overflow:hidden">
                <img src="${c.thumb}" alt="" style="width:100%;height:100%;object-fit:cover">
              </div>
              <div class="ll-v w1" style="margin-left:${sd(12)};align-items:flex-start">
                <span class="k-b lines2" style="font-size:${sd(18)};color:#000">${esc(c.name)}</span>
                ${category ? `<span class="d-bg_group_setting k-sb" style="margin-top:${sd(6)};padding:${sd(4)} ${sd(8)};font-size:${sd(10)};color:var(--brand-primary)">${esc(category)}</span>` : ""}
                <span class="w1"></span>
                <span class="d-cta_gradient_blue ll-h cv k-sb" data-go="editor" data-p='${p({ id: c.id })}' style="padding:${sd(8)} ${sd(12)};font-size:${sd(12)};color:#FFFFFF;cursor:pointer">${icon("ic_edit", 16, "", "#FFFFFF")}<span style="margin-left:${sd(4)}">Edit</span></span>
              </div>
            </div>
            <div class="k-b" style="margin:${sd(16)} 0 0 ${sd(16)};font-size:${sd(14)};color:#000">Animation</div>
            <div class="hscroll" style="margin-top:${sd(8)};padding:0 ${sd(12)}">
              ${D.ANIMATIONS.map(([name, pose]) => `
                <div class="ll-v" data-open="sheet-sprite" data-p='${p({ id: c.id, name, pose })}' style="position:relative;flex:0 0 ${sd(100)};padding:${sd(4)};box-sizing:border-box;cursor:pointer">
                  <div class="d-bg_character_large" style="aspect-ratio:1;padding:${sd(12)};box-sizing:border-box">
                    <img src="${Array.isArray(c.frames[pose]) ? c.frames[pose][0] : c.frames[pose]}" alt="" style="width:100%;height:100%;object-fit:contain">
                  </div>
                  <img src="assets/icons/sound_active.svg" alt="" style="position:absolute;top:${sd(4)};right:${sd(4)};margin:${sd(4)};width:${sd(24)};height:${sd(24)};object-fit:contain">
                  <span class="k-sb" style="text-align:center;font-size:${sd(10)};color:rgba(35,26,26,.698)">${name}</span>
                </div>`).join("")}
            </div>
            ${related.length ? `
              <div class="ll-v" style="margin-top:${sd(12)}">
                <span class="k-b" style="margin-left:${sd(16)};font-size:${sd(14)};color:#000">Related Pets</span>
                <div class="hscroll" style="margin-top:${sd(8)};padding:0 ${sd(12)}">${related.map((r) => `<div style="flex:0 0 120px">${charTile(r)}</div>`).join("")}</div>
              </div>` : ""}
            <div class="k-b" style="margin:${sd(12)} 0 0 ${sd(16)};font-size:${sd(14)};color:#000">Settings</div>
            <div class="ll-v" style="margin:${sd(8)} ${sd(16)} 0">
              ${setting("size", "ic_size", "Mooshi Size", 16, true)}
              ${setting("speed", "ic_speed", "Speed", 41, false)}
            </div>
          </div>
        </div>
        <div class="d-cta_gradient_blue k-b" data-act="apply" data-id="${c.id}" style="display:grid;place-items:center;height:${sd(44)};margin:0 ${sd(16)} ${sd(8)};font-size:${sd(14)};color:#FFFFFF;cursor:pointer">Apply</div>
        ${ads ? `<div style="min-height:70px"></div>
        <div class="nat-slot" style="position:absolute;left:0;right:0;bottom:0">${nat("home_collapse", { collapsed: S.natCollapsed })}</div>` : ""}
      </div>`;
    },
    actions: {
      detailSb(el) { App.S.detailSettings[el.dataset.key] = +el.value; el.style.setProperty("--p", (el.value / el.max) * 100 + "%"); },
      apply(el) {
        const S = App.S;
        const id = +el.dataset.id;
        if (!S.onScreen.includes(id)) {
          if (S.onScreen.length >= S.slots) return App.open("sheet-slot", { id });
          S.onScreen.push(id);
        }
        if (!S.overlayGranted) return App.open("sheet-overlay", { then: "collection" });
        S.shimejiOn = true; App.syncToggles(); App.Walker.sync();
        App.go("collection");
        App.toast("Mooshi is on your screen!");
      },
      remove() {
        const id = +App.cur().params.id;
        App.S.downloaded.delete(id);
        App.S.onScreen = App.S.onScreen.filter((x) => x !== id);
        App.back();
        App.toast("Removed from your device");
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
      <div class="and ll-v" style="position:relative;flex:1;min-height:0;background:var(--surface-sunken)">
        <div class="ll-h cv" style="position:relative;justify-content:center;padding:${sd(12)} ${sd(16)}">
          <span data-back style="position:absolute;left:${sd(16)};width:${sd(24)};height:${sd(24)};cursor:pointer">${icon("ic_back", "100%", "", "#000")}</span>
          <span class="k-b" style="font-size:${sd(14)};color:#000">Your Shimeji Collection</span>
        </div>
        <div class="ll-h cv" style="margin:${sd(10)} ${sd(8)} 0;background:url(assets/img/ic_background_controller.png) center / 100% 100% no-repeat">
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

/* Bottom sheets and dialogs shared across the app */
(function () {
  const { esc, p, sd, icon, adNative, nat, s, se, c, canvas, at, box, u, fz } = UI;
  const D = window.DATA;
  const F = "sheets.js";
  const fakeAd = (label, then) => {
    if (App.h5) return then();          // HTML5 no-ad build: rewarded unlocks are free
    App.toast(label);
    setTimeout(then, 900);
  };

  // BaseBottomSheetDialog → ThemeBottomSheetDialog: transparent container, the layout's root draws the rounded card
  const SHEET = { kind: "sheet", bare: true };
  const handle = () => `<div class="d-rounded_background_dialog_4" style="width:${sd(40)};height:${sd(4)};margin:0 auto"></div>`;
  const sheetImg = (inner, pad = 8, extra = "") => `
    <div class="d-rounded_background_dialog_3" style="position:relative;width:${sd(100)};height:${sd(100)};margin:${sd(12)} auto 0;padding:${sd(pad)};box-sizing:border-box">${inner}${extra}</div>`;
  // fr_ads: layout_native_dialog, constrainedHeight max 240dp
  const natDialog = () => `<div class="nat-slot" style="margin-top:${sd(12)};max-height:240px;overflow:hidden">${nat("dialog")}</div>`;
  // RewardOptOutUi: "Close" next to Watch Ad only for organic installs
  const optOut = (pp) => !pp.paid;

  /*
   * 1.5.12 sheet buttons: a 44sdp TextView with drawableStart + gravity=center, so the icon sits on the start padding
   * and the label is centred in the rest of the button (not icon + label centred together).
   */
  const btn = ({ cls, ic, icSize = 24, tint = "", pad = 16, text, font = "k-b", color = "#FFFFFF", attrs = "", style = "" }) => `
    <span class="${cls} ll-h cv" ${attrs} style="position:relative;height:${sd(44)};padding:0 ${sd(pad)};box-sizing:border-box;cursor:pointer;${style}">
      ${ic ? `<span class="btn-ic" style="display:flex;flex-shrink:0;margin-right:${sd(8)}">${icon(ic, `${icSize}px`, "", tint)}</span>` : ""}
      <span class="${font} nfp line1 w1 btn-tx" style="text-align:center;font-size:${sd(13)};color:${color}">${text}</span>
    </span>`;
  // bt_dismiss (gone unless RewardOptOutUi shows it for organic installs) + bt_watch_ad, then bt_go_premium
  const watchRow = (pp, act) => `
    <div class="ll-h" style="margin:${sd(16)} ${sd(16)} 0">
      ${optOut(pp) ? btn({ cls: "d-btn_secondary w1", text: "Close", font: "k-sb", color: c("text_primary"), pad: 0, attrs: "data-close", style: `margin-right:${sd(6)}` }) : ""}
      ${btn({ cls: "d-cta_gradient_blue w1", ic: App.h5 ? null : "ic_video_advertising", text: App.h5 ? "Unlock" : s("watch_reward_ad"), attrs: `data-act="${act}"`, style: optOut(pp) ? `margin-left:${sd(6)}` : "" })}
    </div>
    ${btn({ cls: "d-cta_gradient_blue", ic: "image_premium", text: s("go_premium_now"), attrs: 'data-act="premium"', style: `margin:${sd(8)} ${sd(16)} 0` })}`;
  const organicStates = [["Organic user (Close shown)", {}], ["Paid install (no Close)", { paid: true }]];
  const title = (key, color, font = "k-b", extra = "") => `<div class="${font} ${extra}" style="margin:${sd(12)} ${sd(16)} 0;text-align:center;font-size:${sd(16)};color:${color}">${key}</div>`;
  const nameRow = (name, color) => `<div class="k-sb" style="margin:${sd(4)} ${sd(16)} 0;text-align:center;font-size:${sd(13)};color:${color}">${esc(name)}</div>`;
  const sub = (text, font, color, extra = "") => `<div class="${font} ${extra}" style="margin:${sd(8)} ${sd(16)} 0;text-align:center;font-size:${sd(12)};color:${color}">${text}</div>`;

  /* ---------- Download: dialog_mascot_download.xml (MascotDownloadBottomSheet) ---------- */
  App.add({
    id: "sheet-download", group: "Sheets & dialogs", title: "Download character", ...SHEET, file: F, demo: { id: 3 },
    source: ["layout/dialog_mascot_download.xml", "layout/layout_native_dialog.xml", "ui/component/dialog/MascotDownloadBottomSheet.kt", "shimeji/MascotDownloadGate.kt"],
    notes: "Tapping a character that isn't on the device. bt_download is btn_primary with ic_download. setDownloading(): the indeterminate 4sdp progress bar appears, the button is disabled and reads “Downloading…” without its icon, the subtitle also reads “Downloading…”, and the sheet is no longer cancellable. markFinished() dismisses it and the character opens.",
    states: [["Ready", {}], ["Downloading", { busy: true }]],
    links: ["detail"],
    render: (pp) => {
      const ch = App.char(pp.id) || D.CHARACTERS[2];
      return `
      <div class="and d-rounded_background_dialog_2" style="padding-top:${sd(8)};overflow:hidden">
        ${handle()}
        ${sheetImg(`<img src="${ch.thumb}" alt="" style="width:100%;height:100%;object-fit:contain">`)}
        ${title(se("download_sheet_title"), c("text_primary"))}
        ${nameRow(ch.name, "var(--brand-primary)")}
        ${sub(`<span id="dl-sub">${se("download_sheet_subtitle")}</span>`, "k-r", c("text_secondary"))}
        <div id="dl-pb" class="pb-ind" style="display:none;height:${sd(4)};margin:${sd(12)} ${sd(16)} 0"></div>
        ${btn({ cls: "d-btn_primary", ic: "ic_download", icSize: 14, tint: c("btn_primary_text"), text: s("tap_to_download"), color: c("btn_primary_text"), attrs: `id="dl-btn" data-act="download" data-id="${ch.id}"`, style: `margin:${sd(16)} ${sd(16)} 0` })}
        ${natDialog()}
      </div>`;
    },
    mount: (_, pp) => { if (pp.busy) { const el = document.getElementById("dl-btn"); if (el) setDownloading(el); } },
    actions: {
      download(el) {
        if (el.dataset.busy) return;
        setDownloading(el);
        setTimeout(() => {
          if (!document.body.contains(el)) return;
          App.S.downloaded.add(+el.dataset.id); App.close(); App.go("detail", { id: +el.dataset.id });
        }, 2200);
      },
    },
  });
  function setDownloading(el) {
    el.dataset.busy = 1;
    // setCancelable(false): the scrim no longer closes the sheet
    const scrim = document.querySelector(".layer .scrim[data-close]"); if (scrim) scrim.removeAttribute("data-close");
    document.getElementById("dl-pb").style.display = "";
    el.style.marginTop = sd(8);
    el.classList.add("is-disabled"); el.style.cursor = "default";
    el.querySelector(".btn-ic").remove();
    el.querySelector(".btn-tx").textContent = s("downloading");
    document.getElementById("dl-sub").textContent = s("downloading");
  }

  /* ---------- Premium unlock: dialog_premium_unlock.xml (PremiumUnlockBottomSheet) ---------- */
  App.add({
    id: "sheet-premium", group: "Sheets & dialogs", title: "Unlock premium character", ...SHEET, file: F, demo: { id: 3 },
    source: ["layout/dialog_premium_unlock.xml", "layout/layout_native_dialog.xml", "ui/component/dialog/PremiumUnlockBottomSheet.kt", "common/RewardOptOutUi.kt"],
    notes: "Premium characters (and premium emoji designs): watch a rewarded ad to unlock this one, or go Premium. bt_dismiss (Close) is gone by default and shown next to Watch Ad only for organic installs (AdsManager.isOrganicUser). Title black, name color_blue_main, subtitle Kodchasan SemiBold in color_text_disable.",
    states: organicStates,
    links: ["iap", "sheet-download", "emoji-editor"],
    render: (pp) => {
      const ch = pp.emoji ? null : App.char(pp.id) || D.CHARACTERS[2];
      const d = pp.emoji ? D.EMOJI_DESIGNS.find((x) => x.id === pp.emoji) : null;
      return `
      <div class="and d-rounded_background_dialog_2" style="padding-top:${sd(8)};overflow:hidden">
        ${handle()}
        ${sheetImg(ch ? `<img src="${ch.thumb}" alt="" style="width:100%;height:100%;object-fit:contain">` : `<span style="display:grid;place-items:center;height:100%;font-size:56px">${d.emoji}</span>`, 8,
          `<img src="assets/icons/image_premium.svg" alt="" style="position:absolute;top:0;right:0;width:${sd(24)};height:${sd(24)}">`)}
        ${title(se("premium_unlock_title"), c("black"))}
        ${nameRow(ch ? ch.name : d.name, c("color_blue_main"))}
        ${sub(App.h5 ? "Unlock it for free, or go Premium to use every Shimeji" : se("premium_unlock_subtitle"), "k-sb", c("color_text_disable"))}
        ${watchRow(pp, "watch")}
        ${natDialog()}
      </div>`;
    },
    actions: {
      watch() {
        const pp = App.overlay.params;
        fakeAd("Rewarded ad playing…", () => {
          if (pp.emoji) { App.S.emoji.unlocked = (App.S.emoji.unlocked || []).concat(pp.emoji); App.S.emoji.design = pp.emoji; App.close(); App.go("emoji-editor"); }
          else { App.S.unlocked.add(+pp.id); App.open("sheet-download", { id: pp.id }); }
        });
      },
      premium() { App.close(); App.go("iap"); },
    },
  });

  /* ---------- Slot unlock: dialog_slot_unlock.xml (SlotUnlockBottomSheet) ---------- */
  App.add({
    id: "sheet-slot", group: "Sheets & dialogs", title: "All slots are full", ...SHEET, file: F, host: "home-collection",
    source: ["layout/dialog_slot_unlock.xml", "layout/layout_native_dialog.xml", "ui/component/dialog/SlotUnlockBottomSheet.kt", "shimeji/SlotUnlockGate.kt"],
    notes: "Shown when every free on-screen slot is used. Rewarded ad = +1 slot (up to 9). Close only for organic installs.",
    states: organicStates,
    links: ["iap"],
    render: (pp) => `
      <div class="and d-rounded_background_dialog_2" style="padding-top:${sd(8)};overflow:hidden">
        ${handle()}
        ${sheetImg(`<img src="assets/icons/ic_unlock_slot.svg" alt="" style="width:100%;height:100%;object-fit:contain">`, 24)}
        ${title(se("slot_unlock_title"), c("text_primary"), "k-b", "lines2")}
        ${sub(App.h5 ? "Unlock another slot for free, or go Premium" : se("slot_unlock_subtitle"), "k-r", c("text_secondary"), "lines3")}
        ${watchRow(pp, "watch")}
        ${natDialog()}
      </div>`,
    actions: {
      watch() {
        const S = App.S; const pp = App.overlay.params;
        if (S.slots >= 9) { App.close(); return App.toast("You already have the maximum number of slots"); }
        fakeAd("Rewarded ad playing…", () => {
          S.slots++;
          if (pp.id && !S.onScreen.includes(+pp.id)) S.onScreen.push(+pp.id);
          App.close(); App.refresh(); App.Walker.sync();
          App.toast("New slot unlocked");
        });
      },
      premium() { App.close(); App.go("iap"); },
    },
  });
  /* ---------- Sprite animation preview: dialog_sprite_animation_bottom.xml (SpriteAnimationBottomSheet) ---------- */
  let animTimer = null;
  App.add({
    id: "sheet-sprite", group: "Sheets & dialogs", title: "Animation preview", ...SHEET, file: F, host: "detail", demo: { id: 1, name: "Walk", pose: "walk" },
    source: ["layout/dialog_sprite_animation_bottom.xml", "layout/layout_native_dialog.xml", "shimeji/detail/SpriteAnimationBottomSheet.kt"],
    notes: "Plays the animation's frames every 500 ms and a random character sound once.",
    render: (pp) => `
      <div class="and d-rounded_background_dialog_2" style="padding-top:${sd(8)};overflow:hidden">
        ${handle()}
        <div class="k-b" style="margin:${sd(12)} ${sd(16)} 0;text-align:center;font-size:${sd(14)};color:#000">${esc(pp.name || "Walk")}</div>
        <div class="d-bg_character_large" style="position:relative;width:${sd(200)};height:${sd(200)};margin:${sd(8)} auto 0;padding:${sd(12)};box-sizing:border-box">
          <img id="sprite-anim" alt="" style="width:100%;height:100%;object-fit:contain">
          <img src="assets/icons/sound_active.svg" alt="" style="position:absolute;top:${sd(8)};right:${sd(8)};width:${sd(24)};height:${sd(24)}">
        </div>
        ${natDialog()}
      </div>`,
    mount(root, pp) {
      clearInterval(animTimer);
      const c = App.char(pp.id) || D.CHARACTERS[0];
      const fr = c.frames[pp.pose || "walk"];
      const list = Array.isArray(fr) ? fr : [fr, c.frames.stand];
      let i = 0; const im = document.getElementById("sprite-anim");
      const tick = () => { if (!document.body.contains(im)) return clearInterval(animTimer); im.src = list[i++ % list.length]; };
      tick(); animTimer = setInterval(tick, 500);
    },
  });

  /* ---------- Overlay permission: dialog_overlay_permission_new.xml (OverlayPermissionDialog) ---------- */
  // OverlayPermissionDialog.paint(): GradientDrawable radius / fill / stroke, all in Figma px × canvas scale
  const paint = (r, fill, stroke, w) => `border-radius:${u(r)};background:${fill};${stroke ? `box-shadow:inset 0 0 0 ${u(w)} ${stroke};` : ""}`;
  const midOn = (lead) => `top:calc(${lead.vb} * (100cqh - ${lead.w} * 100cqw));height:calc(${lead.w} * 100cqw);display:flex;align-items:center;`;
  App.add({
    id: "sheet-overlay", group: "Sheets & dialogs", title: "Grant display permission", kind: "dialog", bare: true, file: F,
    source: ["layout/dialog_overlay_permission_new.xml", "layout/layout_native_home_collapse.xml", "ui/component/dialog/OverlayPermissionDialog.kt", "common/PermissionSettings.kt"],
    notes: "A BaseBottomSheetDialog that pinUnderStatusBar() stretches to MATCH_PARENT, expanded and not draggable, over the detail sky (no dim). perm_canvas is a 393:852 Figma canvas: back plate, “Grant display permission”, the one-step headline, a card with the two steps (find Mooshi, turn the switch on) and a mock settings row with the toggle on, the green safety bar, “Open Settings & Turn On →” and “Need help?” (feedback mail). Texts are sized by placeChrome (Figma px × width / 393). A native (layout_native_home_collapse) sits flush at the bottom. Allow opens the system overlay settings; coming back granted shows the Congratulation dialog.",
    links: ["dlg-granted"],
    render: () => {
      const s1 = { w: 0.072, vb: 0.0884 }, s2 = { w: 0.072, vb: 0.3695 };
      const backH = "11.65cqw * 44.7 / 45.8";
      const arrow = `<img src="assets/icons/ic_perm_arrow.svg" alt="" style="width:${u(16)};height:${u(16)};margin-left:${u(8)}">`;
      return `
      <div class="fullscreen and" style="background:${c("detail_sky_top")}">
        <img src="assets/img/bg_detail_sky.webp" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
        ${canvas(393, 852, `
          <img class="tap" src="assets/icons/ic_detail_back.svg" data-close alt="Back" style="${at({ w: 0.1165, r: [45.8, 44.7], hb: 0.0468, vb: 0.0377 })}${paint(14, c("detail_back_fill"), c("detail_stroke"), 1)}padding:${u(12.5)};box-sizing:border-box">
          <span class="f-msb nfp lines2" style="position:absolute;left:17.73%;right:4.07%;top:calc(0.0377 * (100cqh - ${backH}));height:calc(${backH});display:flex;align-items:center;${fz(18)}color:${c("home_text_title")}">${se("perm_grant_display_title")}</span>
          <span class="f-mb nfp" style="position:absolute;left:4.07%;right:4.07%;top:12.32%;${fz(18)}color:${c("egg_title")}">${se("perm_overlay_onestep_title")}</span>
          <span class="f-msb nfp" style="position:absolute;left:4.07%;right:4.07%;top:16.22%;${fz(12)}color:${c("detail_subtitle")}">${se("perm_overlay_subtitle")}</span>
          ${box(at({ w: 0.9186, r: [361, 211], vb: 0.2559 }) + paint(24, c("perm_card_fill"), c("detail_stroke"), 1.5), `
            <span class="f-mb" style="${at({ w: s1.w, r: [1, 1], hb: 0.0478, vb: s1.vb })}border-radius:50%;background:${c("perm_guide_bg")};display:grid;place-items:center;${fz(12)}color:${c("egg_title")}">1</span>
            <span class="f-mb" style="position:absolute;left:14.4%;right:0;${midOn(s1)}${fz(13)}color:${c("egg_title")}">${se("perm_step_find")}</span>
            <i style="${at({ w: 0.9114, h: 0, top: "25.76%" })}height:1px;background:${c("perm_guide_bg")}"></i>
            <span class="f-mb" style="${at({ w: s2.w, r: [1, 1], hb: 0.0478, vb: s2.vb })}border-radius:50%;background:${c("home_nav_active")};display:grid;place-items:center;${fz(12)}color:#FFFFFF">2</span>
            <span class="f-mb" style="position:absolute;left:14.4%;right:0;${midOn(s2)}${fz(13)}color:${c("egg_title")}">${se("perm_step_toggle")}</span>
            ${box(at({ w: 0.9114, r: [329, 86], vb: 0.8668 }) + paint(18, c("perm_guide_bg"), c("home_nav_active"), 2), `
              <img src="assets/img/img_perm_mooshi.webp" alt="" style="${at({ w: 0.1763, r: [1, 1], hb: 0.059, vb: 0.5714 })}object-fit:contain">
              <span class="f-msb line1" style="position:absolute;left:26.75%;right:20.37%;top:20.93%;${fz(14)}color:${c("egg_title")}">${se("app_name")}</span>
              <span class="f-msb line1" style="position:absolute;left:26.75%;right:20.37%;top:54.65%;${fz(12)}color:${c("detail_subtitle")}">${se("perm_mock_subtitle")}</span>
              ${box(at({ w: 0.1459, r: [48, 28], hb: 0.9324 }) + paint(14, c("home_nav_active")), `
                <i style="${at({ w: 0.4583, r: [1, 1], hb: 0.8846 })}border-radius:50%;background:#FFFFFF"></i>`)}`)}`)}
          ${box(at({ w: 0.9186, r: [361, 50], vb: 0.4813 }) + paint(16, c("perm_safe_fill"), c("perm_safe_stroke"), 1), `
            <img src="assets/icons/ic_perm_shield.svg" alt="" style="${at({ w: 0.0388, r: [1, 1], hb: 0.0403 })}">
            <span class="f-mb" style="position:absolute;left:8.86%;right:${u(14)};top:0;bottom:0;display:flex;align-items:center;${fz(11)}color:${c("perm_safe_ink")}">${se("perm_overlay_safe")}</span>`)}
          <span class="f-mb nfp tap" data-act="allow" style="${at({ w: 0.9186, r: [361, 56], vb: 0.5618 })}${paint(16, c("home_nav_active"), c("home_glass"), 2)}display:flex;align-items:center;justify-content:center;${fz(16)}color:#FFFFFF">${se("perm_open_settings_turn_on")}${arrow}</span>
          <span class="f-mb nfp tap" data-toast="Opens a feedback email (SettingUtils.sendFeedbackToMail)" style="${at({ w: 0.9186, r: [361, 44], vb: 0.6366 })}${paint(16, c("detail_secondary"), c("detail_stroke"), 1)}display:grid;place-items:center;${fz(13)}color:${c("detail_subtitle")}">${se("need_help")}</span>`, { vb: 0 })}
        ${App.S.ads && !App.S.premium ? `<div class="nat-slot" style="position:absolute;left:0;right:0;bottom:0;background:${c("ad_surface")}">${nat("home_collapse")}</div>` : ""}
      </div>`;
    },
    actions: {
      allow() {
        const S = App.S; const then = App.overlay.params.then;
        S.overlayGranted = true; S.shimejiOn = true;
        App.syncToggles(); App.Walker.sync();
        App.close();
        if (then) App.go(then);
        App.toast("System settings → Display over other apps");
        setTimeout(() => App.open("dlg-granted"), 700);
      },
    },
  });
  /* ---------- Dialogs ---------- */
  // Dialog(ctx, DialogFull): window match_parent, transparent background
  App.add({
    id: "dlg-granted", group: "Sheets & dialogs", title: "Congratulation (overlay on)", kind: "dialog", bare: true, file: F,
    source: ["layout/dialog_overlay_granted.xml", "shimeji/MainActivity.kt#showOverlayGrantedDialog"],
    render: () => `
      <div class="and d-rounded_background_dialog_2 ll-v cv" style="width:360px;padding:20px;box-sizing:border-box">
        <img src="assets/img/ic_trophy.webp" alt="" style="width:${sd(200)};height:${sd(200)};object-fit:contain">
        <div class="k-b" style="align-self:stretch;margin-top:16px;text-align:center;font-size:22px;color:#000">Congratulation!</div>
        <div class="k-r" style="align-self:stretch;margin-top:8px;text-align:center;font-size:16px;color:var(--text-secondary)">Your Mooshie is now active and ready to play</div>
        <span class="d-cta_gradient_blue k-b" data-close style="margin-top:20px;padding:16px ${sd(16)};font-size:14px;color:#FFFFFF;cursor:pointer">Close</span>
      </div>`,
  });

  // dialog_confirm.xml in Dialog(ctx, Dialog90): 90% wide. raw/happy_dog.json is a vector Lottie → stand-in image.
  const confirm = (title, desc, pos, neg) => `
    <div class="and d-rounded_background_dialog_2" style="position:relative;width:324px;padding:8px;box-sizing:border-box">
      <div style="width:158px;height:158px;margin:0 auto;display:grid;place-items:center" title="raw/happy_dog.json (Lottie)">
        <img src="assets/sprites/skins/mooshi/sit.webp" alt="" style="width:120px;height:120px;object-fit:contain">
      </div>
      <div class="ll-v" style="margin:8px 24px 0;text-align:center">
        <div class="k-b" style="font-size:24px;color:var(--text-primary)">${title}</div>
        <div class="k-m" style="margin-top:8px;min-height:1.25em;font-size:16px;color:var(--text-primary);opacity:.7">${desc}</div>
      </div>
      <div class="ll-v" style="margin:24px">
        <span class="d-cta_gradient_blue k-b" ${pos[0]} style="margin-bottom:8px;padding:16px 20px;text-align:center;font-size:18px;color:var(--surface);cursor:pointer">${pos[1]}</span>
        <span class="d-btn_secondary k-sb" ${neg[0]} style="padding:16px 20px;text-align:center;font-size:18px;color:var(--text-primary);cursor:pointer">${neg[1]}</span>
      </div>
      <span data-close style="position:absolute;top:16px;right:16px;width:44px;height:44px;padding:8px;box-sizing:border-box;cursor:pointer">${icon("ic_close", "100%", "", "var(--text-secondary)")}</span>
    </div>`;
  App.add({
    id: "dlg-exit", group: "Sheets & dialogs", title: "Exit app?", kind: "dialog", bare: true, file: F,
    source: ["layout/dialog_confirm.xml", "common/ui/dialog/ExitConfirmDialog.kt", "ui/bases/BaseActivity.kt#showExitConfirmDialog", "raw/happy_dog.json (Lottie)"],
    notes: "Back on Home / Language root. The filled button is Cancel; the outlined Exit leads to the character survey before closing.",
    links: ["dlg-survey"],
    render: () => confirm("Do you want to exit?", "Mooshi will miss you. Are you sure you want to leave?", ["data-close", "Cancel"], ["data-open='dlg-survey'", "Exit"]),
  });
  App.add({
    id: "dlg-unsaved", group: "Sheets & dialogs", title: "Unsaved changes", kind: "dialog", bare: true, file: F, host: "editor",
    source: ["layout/dialog_confirm.xml", "common/ui/dialog/ConfirmDialog.kt", "shimeji/detail/MascotEditorActivity.kt#showUnsavedChangesDialog"],
    notes: "No description is set, so its TextView stays one empty line. OK leaves (with the back interstitial), Cancel stays.",
    render: () => confirm("Your drawing isn’t saved", "", ["data-act='discard'", "OK"], ["data-close", "Cancel"]),
    actions: { discard() { App.S.draft = null; App.close(); App.back(); } },
  });

  // DialogRateApp: BaseDialog → ThemeDialog (Holo dialog, min width 85%, dim .5)
  let stars = 0;
  const STAR = (on) => `<svg viewBox="0 0 24 24" width="40" height="40"><path d="M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" fill="${on ? "var(--brand-primary)" : "none"}" stroke="${on ? "var(--brand-primary)" : "rgba(0,0,0,.38)"}" stroke-width="1.4"/></svg>`;
  App.add({
    id: "dlg-rate", group: "Sheets & dialogs", title: "Rate app", kind: "dialog", bare: true, file: F, host: "settings",
    source: ["layout/dialog_rating_app.xml", "utils/DialogRateApp.kt", "drawable/rating_0..5.xml", "drawable/star_plus.xml", "drawable/star_here.xml"],
    notes: "Face follows the star count. 1–3 stars: \"Oh, no!\", a feedback field and Send. 4–5: \"We like you too!\" and Rate (Google Play). Rate with no stars toasts \"Please feedback\".",
    render: () => {
      const low = stars && stars <= 3;
      const t = !stars ? ["We are working hard for a better user experience.", "We’d greatly appreciate if you can rate us ."] : low ? ["Oh, no!", "Please leave us some feedback"] : ["We like you too!", "Thank for your feedback."];
      return `
      <div class="and" style="position:relative;width:306px;padding-top:33px">
        <img src="assets/icons/drop_shadow_rate_0.svg" alt="" style="position:absolute;top:0;left:50%;width:68px;height:68px;margin-left:-34px">
        <img src="assets/icons/rating_${stars}.svg" alt="" style="position:absolute;top:10px;left:50%;width:50px;height:50px;margin-left:-25px;z-index:1">
        <div class="ll-v cv" style="margin:0 ${sd(8)};padding:20px 5px;border-radius:${sd(16)};background:#FFFFFF;box-shadow:0 2px 4px rgba(0,0,0,.2)">
          <div class="k-b lines2" style="margin:30px 5px 0;padding:0 5px;text-align:center;font-size:14px;color:#000">${t[0]}</div>
          <div class="k-r lines2" style="margin:10px 15px;padding:0 10px;text-align:center;font-size:13px;color:var(--brand-primary)">${t[1]}</div>
          <div style="position:relative;display:flex">
            ${[1, 2, 3, 4, 5].map((n) => `<span data-act="star" data-n="${n}" style="cursor:pointer">${STAR(n <= stars)}</span>`).join("")}
            <img src="assets/icons/star_plus.svg" alt="" style="position:absolute;left:100%;top:16px;width:18px;height:30px">
            <img src="assets/icons/star_here.svg" alt="" style="position:absolute;right:0;top:100%;width:19px;height:20px">
          </div>
          <div class="k-r lines2" style="margin:0 15px 10px;text-align:center;font-size:13px;color:var(--brand-primary)">The best we can get :)</div>
          ${low ? `<textarea rows="2" placeholder="Writing something…" style="align-self:stretch;margin:10px 0;border:0;border-bottom:2px solid var(--brand-primary);outline:0;resize:none;font:inherit;font-size:16px"></textarea>` : ""}
          <div class="ll-h" style="align-self:stretch">
            <span class="k-r w1 line1" data-close style="margin:5px;padding:10px 0;text-align:center;font-size:${sd(12)};color:#000;cursor:pointer">Maybe later</span>
            <span class="d-adx_border_cta_native_language k-r w1" data-act="rate" style="margin:5px;padding:10px 0;text-align:center;font-size:${sd(12)};color:#FFFFFF;cursor:pointer">${low ? "Send" : "Rate"}</span>
          </div>
        </div>
      </div>`;
    },
    actions: {
      star(el) { stars = +el.dataset.n; App.renderOverlay(true); },
      rate() {
        if (!stars) return App.toast("Please feedback");
        App.close(); App.toast(stars >= 4 ? "Opens Google Play review" : "Thank for your feedback."); stars = 0;
      },
    },
  });

  App.add({
    id: "dlg-survey", group: "Sheets & dialogs", title: "Character survey", kind: "dialog", bare: true, file: F,
    source: ["layout/dialog_character_survey.xml", "common/ui/dialog/CharacterSurveyDialog.kt"],
    notes: "Shown after Exit. Free text plus 8 toggle options (bg_survey_option, 3 per row). Submit and Exit closes the app and schedules a follow-up notification.",
    render: () => `
      <div class="and d-rounded_background_dialog_2" style="position:relative;width:324px;padding-bottom:${sd(16)};box-sizing:border-box">
        <span data-close style="position:absolute;top:8px;right:8px;width:44px;height:44px;padding:10px;box-sizing:border-box;cursor:pointer">${icon("ic_close_x", "100%", "", "var(--text-secondary)")}</span>
        <div class="k-b" style="margin:${sd(12)} calc(${sd(8)} + 52px) 0 ${sd(20)};padding-top:0;text-align:center;font-size:${sd(18)};color:var(--text-primary)">What should we add next?</div>
        <div class="k-m" style="margin:${sd(8)} ${sd(20)} 0;text-align:center;font-size:${sd(12)};color:var(--text-secondary)">Tell us the character you want — name, vibe, or a short description.</div>
        <textarea class="d-bg_survey_input k-r" rows="3" placeholder="Name or describe the character…" style="display:block;width:calc(100% - ${sd(40)});box-sizing:border-box;min-height:${sd(56)};margin:${sd(16)} ${sd(20)} 0;padding:${sd(10)} ${sd(12)};border:0;outline:0;resize:none;font:inherit;font-size:${sd(12)};color:var(--text-primary)"></textarea>
        <div style="display:grid;grid-template-columns:repeat(3,1fr);margin:${sd(12)} ${sd(20)} 0">
          ${["Meme", "Football", "Self", "Anime", "Animal", "Gaming", "Idol", "Chibi"].map((o) => `<span class="d-bg_survey_option k-sb" data-act="opt" style="margin:0 8px 6px 0;padding:6px 8px;text-align:center;font-size:12px;color:var(--text-primary);cursor:pointer">${o}</span>`).join("")}
        </div>
        <div class="d-cta_gradient_blue k-b" data-act="submit" style="margin:${sd(16)} ${sd(20)} 0;padding:${sd(12)} 0;text-align:center;font-size:${sd(16)};color:#FFFFFF;cursor:pointer">Submit and Exit</div>
      </div>`,
    actions: {
      opt(el) { el.classList.toggle("is-selected"); el.style.color = el.classList.contains("is-selected") ? "#FFFFFF" : "var(--text-primary)"; },
      submit() { App.close(); App.toast("We got your request! (app closes)"); },
    },
  });

  // dialog_success / dialog_error in Dialog90: 100 dp icon, bold 18 sp title, CTA, ic_close tinted brand
  const msg = (img, title, btn, act) => `
    <div class="and d-rounded_background_dialog_2 ll-v cv" style="position:relative;width:324px;padding:16px;box-sizing:border-box">
      <img src="${img}" alt="" style="width:100px;height:100px;margin-bottom:16px;object-fit:contain">
      <div class="k-b" style="align-self:stretch;margin-bottom:16px;text-align:center;font-size:18px;color:#000">${esc(title)}</div>
      <span class="d-cta_gradient_blue k-b" ${act} style="margin:${sd(8)} ${sd(16)} 0;padding:14px ${sd(32)};font-size:${sd(14)};color:#FFFFFF;cursor:pointer">${btn}</span>
      <span data-close style="position:absolute;top:16px;right:16px;width:56px;height:56px;padding:16px;box-sizing:border-box;cursor:pointer">${icon("ic_close", "100%", "", "var(--brand-primary)")}</span>
    </div>`;
  App.add({
    id: "dlg-success", group: "Sheets & dialogs", title: "Success", kind: "dialog", bare: true, file: F,
    source: ["layout/dialog_success.xml", "common/ui/dialog/SuccessDialog.kt"],
    notes: "SuccessDialog.create(title, buttonText, icon = ic_video_advertising). Nothing in 1.6.0 calls it.",
    render: (pp) => msg("assets/icons/ic_video_advertising.svg", pp.title || "Success", pp.button || "OK", "data-close"),
  });
  App.add({
    id: "dlg-error", group: "Sheets & dialogs", title: "Error", kind: "dialog", bare: true, file: F, host: "editor",
    source: ["layout/dialog_error.xml", "common/ui/dialog/ErrorDialog.kt", "shimeji/detail/MascotEditorActivity.kt#saveMascot"],
    notes: "Used by the editor's Save: \"Enter character name\", or \"You can start using your Character after completing just one animation\". Button is android OK.",
    states: [["No name", { title: "Enter character name" }], ["No full animation", { title: "You can start using your Character after completing just one animation" }]],
    render: (pp) => msg("assets/icons/ic_close_x.svg", pp.title || "Enter character name", "OK", "data-close"),
  });

  // features/iap/PremiumGateDialog.kt (Compose Dialog, anime theme): surface radius 28, padding 20
  App.add({
    id: "dlg-premium-gate", group: "Sheets & dialogs", title: "Premium feature gate", kind: "dialog", bare: true, file: F, host: "emoji-home",
    source: ["features/iap/PremiumGateDialog.kt", "features/iap/PremiumBadge.kt (Hero)", "ui/components/Common.kt (PokeIconButton, PokePrimaryButton)"],
    notes: "Compose dialog for premium-only items. Nothing calls it in 1.6.0 (premium characters and emoji designs use the Unlock sheet).",
    links: ["iap"],
    render: () => `
      <div class="and ll-v" style="width:312px;padding:20px;box-sizing:border-box;border-radius:28px;background:#FFFFFF">
        <div class="ll-h"><span class="w1"></span>
          <span data-close style="width:48px;height:48px;border-radius:50%;background:var(--poke-surface-alt);display:grid;place-items:center;cursor:pointer">
            <svg viewBox="0 0 24 24" width="22" height="22"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" fill="var(--poke-text)"/></svg>
          </span>
        </div>
        <div style="position:relative;align-self:center;width:56px;height:56px;border-radius:50%;background:linear-gradient(#38BDF8,#F472B6);box-shadow:0 3px 6px rgba(0,0,0,.2),inset 0 0 0 1px rgba(255,255,255,.55);display:grid;place-items:center">
          ${icon("ic_premium_crown", 30, "", "#FFFFFF")}
          <span style="position:absolute;top:0;right:0;padding:6px">${icon("ic_star_point", 12, "", "rgba(255,255,255,.9)")}</span>
        </div>
        <div class="k-b" style="margin-top:12px;text-align:center;font-size:22px;line-height:28px;color:var(--poke-text)">Premium feature</div>
        <div class="k-m" style="margin-top:8px;text-align:center;font-size:15px;line-height:21px;color:var(--poke-text-secondary)">This item is for Premium members. Unlock exclusive pets, hot emojis, and an ad-free experience.</div>
        <div class="ll-v" style="margin-top:14px;gap:8px">
          ${["Remove ads completely", "Unlock exclusive pets", "Access hot & premium emojis"].map((t) => `
            <div class="ll-h cv" style="gap:8px"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z" fill="#3FBF87"/></svg><span class="k-sb" style="font-size:15px;line-height:21px;color:var(--poke-text)">${esc(t)}</span></div>`).join("")}
        </div>
        <span class="k-b" data-close data-go="iap" style="margin-top:16px;height:52px;border-radius:26px;background:var(--brand-primary);display:grid;place-items:center;font-size:15px;color:#FFFFFF;cursor:pointer">Go Premium</span>
        <span class="k-m" data-close style="padding:12px 0 4px;text-align:center;font-size:12px;line-height:16px;color:var(--poke-text-secondary);cursor:pointer">Not now</span>
      </div>`,
  });
})();

/* Bottom sheets and dialogs shared across the app */
(function () {
  const { esc, p, sd, icon, adNative, nat } = UI;
  const D = window.DATA;
  const F = "sheets.js";
  const fakeAd = (label, then) => {
    if (App.h5) return then();          // HTML5 no-ad build: rewarded unlocks are free
    App.toast(label);
    setTimeout(then, 900);
  };

  // BaseBottomSheetDialog → ThemeBottomSheetDialog: transparent container, the layout's root draws the rounded card
  const SHEET = { kind: "sheet", bare: true };
  const shine = () => `<i class="d-bg_button_shine" style="position:absolute;top:0;left:0;width:${sd(56)};height:100%;animation:shine-sweep 2.6s ease-in-out infinite;pointer-events:none"></i>`;
  const handle = () => `<div class="d-rounded_background_dialog_4" style="width:${sd(40)};height:${sd(4)};margin:0 auto"></div>`;
  const sheetImg = (inner, pad = 8, extra = "") => `
    <div class="d-rounded_background_dialog_3" style="position:relative;width:${sd(100)};height:${sd(100)};margin:${sd(12)} auto 0;padding:${sd(pad)};box-sizing:border-box">${inner}${extra}</div>`;
  // fr_ads: layout_native_dialog, constrainedHeight max 240dp
  const natDialog = () => `<div class="nat-slot" style="margin-top:${sd(12)};max-height:240px;overflow:hidden">${nat("dialog")}</div>`;
  // RewardOptOutUi: "Close" next to Watch Ad only for organic installs
  const optOut = (pp) => !pp.paid;
  const watchRow = (pp, act) => `
    <div class="ll-h" style="margin:${sd(16)} ${sd(16)} 0">
      ${optOut(pp) ? `<span class="d-btn_secondary k-sb w1 line1" data-close style="height:${sd(48)};margin-right:${sd(6)};display:grid;place-items:center;font-size:${sd(13)};color:var(--text-primary);cursor:pointer">Close</span>` : ""}
      <span class="d-cta_gradient_blue w1 ll-h cv" data-act="${act}" style="height:${sd(48)};${optOut(pp) ? `margin-left:${sd(6)};` : ""}justify-content:center;padding:0 ${sd(12)};cursor:pointer">
        ${App.h5 ? icon("ic_lock", sd(16), "", "var(--surface)") : icon("ic_video_advertising", sd(18))}<span class="k-b line1" style="margin-left:${sd(8)};font-size:${sd(13)};color:var(--surface)">${App.h5 ? "Unlock" : "Watch Ad"}</span>
      </span>
    </div>
    <span class="d-cta_gradient_blue ll-h cv" data-act="premium" style="position:relative;overflow:hidden;height:${sd(48)};margin:${sd(8)} ${sd(16)} 0;justify-content:center;padding:0 ${sd(16)};cursor:pointer">
      ${icon("image_premium", sd(18))}<span class="k-b line1" style="margin-left:${sd(8)};font-size:${sd(13)};color:var(--surface)">Go Premium</span>${shine()}
    </span>`;
  const organicStates = [["Organic user (Close shown)", {}], ["Paid install (no Close)", { paid: true }]];

  /* ---------- Daily gift: dialog_daily_characters.xml + item_daily_character.xml (Dialog90, full width) ---------- */
  App.add({
    id: "sheet-daily", group: "Sheets & dialogs", title: "Daily gift (7 days)", kind: "dialog", bare: true, file: F,
    source: ["layout/dialog_daily_characters.xml", "layout/item_daily_character.xml", "layout/native_daily.xml", "common/ui/dialog/DailyCharactersDialog.kt", "common/ui/dialog/adapter/DailyCharacterAdapter.kt"],
    notes: "Opened from the gift icon and once a day on Home. Days 1–6 in a 3-column grid (claimed ✓, today's chip filled), Day 7 is the Special Gifts card (tap it on day 7). Claim = rewarded ad (\"Collect Reward\" for premium), then the character downloads and Details opens. Already claimed today → only a Close button. Tapping a future day toasts \"Keep logging in to collect all Moosi\".",
    states: [
      { label: "Ready to claim", apply: (S) => { S.dailyClaimed = 2; S.dailyToday = 3; } },
      { label: "Claimed today", apply: (S) => { S.dailyClaimed = 3; S.dailyToday = 3; } },
      { label: "Day 7 special", apply: (S) => { S.dailyClaimed = 6; S.dailyToday = 7; } },
    ],
    render: () => {
      const S = App.S;
      const claimedToday = S.dailyClaimed >= S.dailyToday;
      const imgH = 360 * 0.5 * 247 / 355;
      return `
      <div class="and" style="position:relative;width:360px;padding-top:${imgH / 2}px;box-sizing:border-box">
        <img src="assets/img/ic_daily_reward.webp" alt="" style="position:absolute;top:0;left:25%;width:50%;height:${imgH}px;z-index:1">
        <div class="d-btn_secondary" style="position:relative;margin:0 ${sd(8)} 8px;padding:8px">
          <div style="display:grid;grid-template-columns:repeat(3,1fr);margin-top:${sd(24)};padding:8px">
            ${[1, 2, 3, 4, 5, 6].map((d) => {
              const c = D.CHARACTERS[(d * 7) % D.CHARACTERS.length];
              const today = d === S.dailyToday;
              return `
              <div class="d-bg_category_item" data-act="day" data-d="${d}" style="padding-bottom:8px;cursor:pointer">
                <div style="position:relative;aspect-ratio:1">
                  <img src="${c.thumb}" alt="" style="position:absolute;inset:8px;width:calc(100% - 16px);height:calc(100% - 16px);object-fit:contain;border-radius:12px">
                  ${d <= S.dailyClaimed ? `<img src="assets/icons/ic_check_badge.svg" alt="" style="position:absolute;right:4px;bottom:4px;width:24px;height:24px">` : ""}
                </div>
                <div class="k-b ${today ? "d-bg_chip_selected" : "d-bg_chip_unselected"}" style="margin:8px;padding:2px 0;text-align:center;font-size:${sd(10)};color:${today ? "var(--surface)" : "var(--text-primary)"}">DAY ${d}</div>
              </div>`;
            }).join("")}
          </div>
          <div style="position:relative;aspect-ratio:484/226;padding:16px;box-sizing:border-box;background:url(assets/img/bg_special_gifts.webp) center/100% 100%" class="ll-v">
            <span class="k-b" style="width:30%;padding:${sd(4)};font-size:16px;color:#000">Special Gifts ++</span>
            <span class="w1 ll-v" style="justify-content:center;align-items:flex-start">
              <span class="d-bg_chip_selected k-b" data-act="day" data-d="7" style="margin-left:${sd(14)};padding:4px 8px;font-size:14px;color:var(--surface);cursor:pointer">DAY 7</span>
            </span>
          </div>
          <div class="nat-slot" style="height:1px;background:var(--stroke-hairline)"></div>
          <div class="nat-slot" style="margin-top:16px">${nat("daily")}</div>
          <div class="ll-h" style="margin-top:16px">
            ${claimedToday ? "" : `<span class="d-btn_secondary k-sb w1" data-close style="height:${sd(44)};min-height:${sd(48)};margin:0 4px 0 8px;display:grid;place-items:center;font-size:${sd(13)};color:var(--text-primary);cursor:pointer">Close</span>`}
            <span class="d-cta_gradient_blue k-b w1" data-act="claim" style="height:${sd(44)};min-height:${sd(48)};margin:0 8px 0 ${claimedToday ? 8 : 4}px;display:grid;place-items:center;font-size:${sd(13)};color:var(--surface);cursor:pointer">${claimedToday ? "Close" : S.premium || App.h5 ? "Collect Reward" : "Watch Ad"}</span>
          </div>
        </div>
      </div>`;
    },
    actions: {
      day(el) {
        const S = App.S; const d = +el.dataset.d;
        if (S.dailyClaimed >= S.dailyToday) return App.toast("You have already claimed your daily gift today");
        if (d !== S.dailyToday) return App.toast("Keep logging in to collect all Moosi");
        document.querySelector('#overlay [data-act="claim"]').click();
      },
      claim() {
        const S = App.S;
        if (S.dailyClaimed >= S.dailyToday) return App.close();
        const go = () => {
          const c = D.CHARACTERS[(S.dailyToday * 7) % D.CHARACTERS.length];
          S.dailyClaimed = S.dailyToday; S.downloaded.add(c.id);
          App.close(); App.go("detail", { id: c.id });
        };
        S.premium ? go() : fakeAd("Rewarded ad (REWARD_DAILY)…", go);
      },
    },
  });

  /* ---------- Download: dialog_mascot_download.xml (MascotDownloadBottomSheet) ---------- */
  App.add({
    id: "sheet-download", group: "Sheets & dialogs", title: "Download character", ...SHEET, file: F, demo: { id: 3 },
    source: ["layout/dialog_mascot_download.xml", "layout/layout_native_dialog.xml", "ui/component/dialog/MascotDownloadBottomSheet.kt", "shimeji/MascotDownloadGate.kt"],
    notes: "Tapping a character that isn't on the device. Button states: Download (ic_download) → \"Downloading…\" with a shine while the size is unknown → cta_disable with a brand fill clipped to N% (label colour flips under the fill) → \"Downloading…\" while saving → Downloaded (ic_check), then Character Details. Not cancellable while downloading.",
    links: ["detail"],
    render: (pp) => {
      const c = App.char(pp.id) || D.CHARACTERS[2];
      return `
      <div class="and d-rounded_background_dialog_2" style="padding-top:${sd(8)};overflow:hidden">
        ${handle()}
        ${sheetImg(`<img src="${c.thumb}" alt="" style="width:100%;height:100%;object-fit:contain">`)}
        <div class="k-b" style="margin:${sd(12)} ${sd(16)} 0;text-align:center;font-size:${sd(16)};color:var(--text-primary)">Download Character</div>
        <div class="k-sb" style="margin:${sd(4)} ${sd(16)} 0;text-align:center;font-size:${sd(13)};color:var(--brand-primary)">${esc(c.name)}</div>
        <div class="k-r" style="margin:${sd(8)} ${sd(16)} 0;text-align:center;font-size:${sd(12)};color:var(--text-secondary)">Add this Shimeji to your collection</div>
        <div id="dl-btn" class="d-cta_gradient_blue" data-act="download" data-id="${c.id}" style="position:relative;overflow:hidden;height:${sd(44)};margin:${sd(16)} ${sd(16)} 0;cursor:pointer">
          <i id="dl-fill" style="display:none;position:absolute;inset:0;background:var(--brand-primary)"></i>
          <span id="dl-under" class="k-b line1" style="visibility:hidden;position:absolute;inset:0;display:grid;place-items:center;padding:0 ${sd(16)};font-size:${sd(13)};color:var(--brand-primary)"></span>
          <span id="dl-over" class="ll-h cv" style="position:absolute;inset:0;justify-content:center;padding:0 ${sd(16)}">
            <span id="dl-ic" style="margin-right:${sd(8)}">${icon("ic_download", sd(14), "", "var(--surface)")}</span><span id="dl-txt" class="k-b line1" style="font-size:${sd(13)};color:var(--surface)">Download</span>
          </span>
          <i id="dl-shine" style="display:none">${shine()}</i>
        </div>
        ${natDialog()}
      </div>`;
    },
    actions: {
      download(el) {
        if (el.dataset.busy) return;
        el.dataset.busy = 1;
        const $ = (id) => document.getElementById(id);
        const solid = (ic, text, sh) => {
          el.className = "d-cta_gradient_blue"; $("dl-fill").style.display = "none"; $("dl-under").style.visibility = "hidden";
          $("dl-over").style.clipPath = ""; $("dl-ic").innerHTML = ic ? icon(ic, sd(14), "", "var(--surface)") : ""; $("dl-ic").style.display = ic ? "" : "none";
          $("dl-txt").textContent = text; $("dl-shine").style.display = sh ? "" : "none";
        };
        solid(null, "Downloading…", true);
        let v = 0;
        setTimeout(() => {
          const t = setInterval(() => {
            if (!document.body.contains(el)) return clearInterval(t);
            v = Math.min(100, v + 6);
            if (v < 100) {
              el.className = "d-cta_disable"; $("dl-shine").style.display = "none";
              $("dl-fill").style.display = ""; $("dl-under").style.visibility = "visible";
              const label = `Downloading… ${v}%`;
              $("dl-under").textContent = label; $("dl-txt").textContent = label; $("dl-ic").style.display = "none";
              const clip = `inset(0 ${100 - v}% 0 0)`; $("dl-fill").style.clipPath = clip; $("dl-over").style.clipPath = clip;
              return;
            }
            clearInterval(t);
            solid(null, "Downloading…", true);
            setTimeout(() => {
              solid("ic_check", "Downloaded");
              setTimeout(() => { App.S.downloaded.add(+el.dataset.id); App.close(); App.go("detail", { id: +el.dataset.id }); }, 500);
            }, 700);
          }, 90);
        }, 600);
      },
    },
  });

  /* ---------- Premium unlock: dialog_premium_unlock.xml (PremiumUnlockBottomSheet) ---------- */
  App.add({
    id: "sheet-premium", group: "Sheets & dialogs", title: "Unlock premium character", ...SHEET, file: F, demo: { id: 3 },
    source: ["layout/dialog_premium_unlock.xml", "layout/layout_native_dialog.xml", "ui/component/dialog/PremiumUnlockBottomSheet.kt", "common/RewardOptOutUi.kt"],
    notes: "Premium characters (and premium emoji designs): watch a rewarded ad to unlock this one, or go Premium. Close appears next to Watch Ad only for organic installs (AdsManager.isOrganicUser).",
    states: organicStates,
    links: ["iap", "sheet-download", "emoji-editor"],
    render: (pp) => {
      const c = pp.emoji ? null : App.char(pp.id) || D.CHARACTERS[2];
      const d = pp.emoji ? D.EMOJI_DESIGNS.find((x) => x.id === pp.emoji) : null;
      return `
      <div class="and d-rounded_background_dialog_2" style="padding-top:${sd(8)};padding-bottom:${sd(0)};overflow:hidden">
        ${handle()}
        ${sheetImg(c ? `<img src="${c.thumb}" alt="" style="width:100%;height:100%;object-fit:contain">` : `<span style="display:grid;place-items:center;height:100%;font-size:56px">${d.emoji}</span>`, 8,
          `<img src="assets/icons/image_premium.svg" alt="" style="position:absolute;top:0;right:0;width:${sd(24)};height:${sd(24)}">`)}
        <div class="k-b" style="margin:${sd(12)} ${sd(16)} 0;text-align:center;font-size:${sd(16)};color:#000">Unlock Premium Character</div>
        <div class="k-sb" style="margin:${sd(4)} ${sd(16)} 0;text-align:center;font-size:${sd(13)};color:var(--brand-primary)">${esc(c ? c.name : d.name)}</div>
        <div class="k-sb" style="margin:${sd(8)} ${sd(16)} 0;text-align:center;font-size:${sd(12)};color:var(--text-secondary)">${App.h5 ? "Unlock it for free, or go Premium to use every Shimeji" : "Watch a rewarded ad or go Premium to use this Shimeji"}</div>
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
    id: "sheet-slot", group: "Sheets & dialogs", title: "All slots are full", ...SHEET, file: F, host: "collection",
    source: ["layout/dialog_slot_unlock.xml", "layout/layout_native_dialog.xml", "ui/component/dialog/SlotUnlockBottomSheet.kt", "shimeji/SlotUnlockGate.kt"],
    notes: "Shown when every free on-screen slot is used. Rewarded ad = +1 slot (up to 9). Close only for organic installs.",
    states: organicStates,
    links: ["iap"],
    render: (pp) => `
      <div class="and d-rounded_background_dialog_2" style="padding-top:${sd(8)};overflow:hidden">
        ${handle()}
        ${sheetImg(`<img src="assets/icons/ic_unlock_slot.svg" alt="" style="width:100%;height:100%;object-fit:contain">`, 24)}
        <div class="k-b lines2" style="margin:${sd(12)} ${sd(16)} 0;text-align:center;font-size:${sd(16)};color:var(--text-primary)">All slots are full</div>
        <div class="k-r lines3" style="margin:${sd(8)} ${sd(16)} 0;text-align:center;font-size:${sd(12)};color:var(--text-secondary)">${App.h5 ? "Unlock another slot for free, or go Premium" : "Watch a rewarded ad or go Premium to unlock another slot"}</div>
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

  /* ---------- Redeem code: dialog_redeem_code.xml (RedeemCodeBottomSheet) ---------- */
  App.add({
    id: "sheet-redeem", group: "Sheets & dialogs", title: "Redeem a code", ...SHEET, file: F, host: "settings",
    source: ["layout/dialog_redeem_code.xml", "features/redeem/RedeemCodeBottomSheet.kt", "features/redeem/RedeemCodeRepository.kt", "deeplink mooshi://redeem?code=…"],
    notes: "From Settings → Enter code, or a mooshi://redeem deep link (prefilled). Try <b>MOOSHI-SNOW</b> for the reward group; anything else shows the invalid-code error. Redeem (btn_primary) is disabled while empty and shows a spinner while checking.",
    states: [["Input", {}], ["Error", { code: "ABC", error: true }], ["Reward", { reward: true }]],
    render: (pp) => {
      const noel = D.CHARACTERS.find((c) => c.skin === "noel") || D.CHARACTERS[0];
      return `
      <div class="and d-rounded_background_dialog_2 ll-v" style="padding:${sd(8)} ${sd(16)} ${sd(16)}">
        <div class="d-rounded_background_dialog_4" style="width:${sd(40)};height:${sd(4)};align-self:center"></div>
        ${pp.reward ? `
        <div class="ll-v cv">
          <div class="d-rounded_background_dialog_3" style="width:${sd(100)};height:${sd(100)};margin-top:${sd(16)};padding:${sd(8)};box-sizing:border-box"><img src="${noel.thumb}" alt="" style="width:100%;height:100%;object-fit:contain"></div>
          <span class="d-bg_badge_soft k-b" style="margin-top:${sd(12)};padding:${sd(4)} ${sd(8)};font-size:${sd(10)};color:var(--brand-primary)">Event exclusive</span>
          <div class="k-b line1" style="align-self:stretch;margin-top:${sd(8)};text-align:center;font-size:${sd(16)};color:var(--text-primary)">${esc(noel.name)}</div>
          <div class="k-r lines2" style="align-self:stretch;margin-top:${sd(4)};text-align:center;font-size:${sd(12)};color:var(--text-secondary)">Added to your collection!</div>
          <span class="d-cta_gradient_blue k-b" data-act="use" style="align-self:stretch;height:50px;margin-top:${sd(16)};display:grid;place-items:center;font-size:${sd(14)};color:var(--surface);cursor:pointer">Put it on my screen</span>
          <span class="d-btn_secondary k-b" data-close style="align-self:stretch;height:50px;margin-top:${sd(8)};display:grid;place-items:center;font-size:${sd(14)};color:var(--text-primary);cursor:pointer">Close</span>
        </div>` : `
        <div class="ll-v cv">
          <div class="d-bg_icon_soft_circle" style="width:${sd(48)};height:${sd(48)};margin-top:${sd(16)};padding:${sd(12)};box-sizing:border-box">${icon("ic_ticket", "100%")}</div>
          <div class="k-b" style="align-self:stretch;margin-top:${sd(12)};text-align:center;font-size:${sd(16)};color:var(--text-primary)">Redeem a code</div>
          <div class="k-r lines3" style="align-self:stretch;margin-top:${sd(4)};text-align:center;font-size:${sd(12)};color:var(--text-secondary)">Got a code from an event or our Discord? Enter it to unlock a special shimeji.</div>
          <input id="rc" class="d-bg_redeem_input k-b" data-act="typing" placeholder="e.g. MOOSHI-SNOW" value="${esc(pp.code || "")}" autocomplete="off"
            style="align-self:stretch;height:56px;margin-top:${sd(16)};padding:0 ${sd(12)};border:0;outline:0;text-align:center;letter-spacing:.12em;text-transform:uppercase;font:inherit;font-weight:700;font-size:${sd(16)};color:var(--brand-primary)">
          ${pp.error ? `<div class="k-m lines2" style="align-self:stretch;margin-top:${sd(8)};text-align:center;font-size:${sd(12)};color:var(--semantic-error)">This code is invalid or has expired.</div>` : ""}
          <div style="position:relative;align-self:stretch;height:50px;margin-top:${sd(16)}">
            <span id="rc-go" class="d-btn_primary k-b ${pp.code ? "" : "is-disabled"}" data-act="redeem" style="position:absolute;inset:0;display:grid;place-items:center;font-size:${sd(14)};color:${pp.code ? "var(--surface)" : "var(--brand-primary)"};cursor:pointer">${pp.loading ? "" : "Redeem"}</span>
            ${pp.loading ? `<i class="pb-small" style="position:absolute;left:50%;top:50%;width:24px;height:24px;margin:-12px"></i>` : ""}
          </div>
          <span class="ll-h cv" data-toast="Opens Discord" style="min-height:48px;margin-top:${sd(8)};padding:0 ${sd(8)};cursor:pointer">
            ${icon("ic_discord", 24)}<span class="k-sb lines2" style="margin-left:${sd(8)};font-size:${sd(12)};color:var(--text-secondary)">No code yet? Get the next one on Discord</span>
          </span>
        </div>`}
      </div>`;
    },
    actions: {
      typing(el) {
        const v = el.value.toUpperCase();
        App.overlay.params.code = v;
        const b = document.getElementById("rc-go");
        b.classList.toggle("is-disabled", !v);
        b.style.color = v ? "var(--surface)" : "var(--brand-primary)";
      },
      redeem() {
        const code = (App.overlay.params.code || "").trim();
        if (!code) return;
        App.open("sheet-redeem", { code, loading: true });
        setTimeout(() => {
          if (code === "MOOSHI-SNOW") App.open("sheet-redeem", { reward: true });
          else App.open("sheet-redeem", { code, error: true });
        }, 700);
      },
      use() {
        const noel = D.CHARACTERS.find((c) => c.skin === "noel");
        App.S.downloaded.add(noel.id); App.close(); App.go("detail", { id: noel.id });
      },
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

  /* ---------- Overlay permission: dialog_overlay_permission_new.xml (OverlayPermissionDialog, bottom sheet) ---------- */
  App.add({
    id: "sheet-overlay", group: "Sheets & dialogs", title: "Display over other apps", ...SHEET, file: F,
    source: ["layout/dialog_overlay_permission_new.xml", "ui/component/dialog/OverlayPermissionDialog.kt", "raw/ic_overlay_app.json (Lottie, 160sdp)"],
    notes: "Explains SYSTEM_ALERT_WINDOW, then Allow opens the system \"Display over other apps\" page. When the user comes back with it granted, MainActivity shows the Congratulation dialog. The Lottie (a settings row being switched on) is vector-only, so the prototype draws a stand-in.",
    links: ["dlg-granted"],
    render: () => `
      <div class="and d-rounded_background_dialog_2 ll-v cv" style="padding:${sd(8)} ${sd(16)} ${sd(20)}">
        <div class="d-rounded_background_dialog_4" style="width:${sd(40)};height:${sd(4)}"></div>
        <img src="assets/img/app_icon.webp" alt="" style="width:${sd(48)};height:${sd(48)};margin-top:${sd(16)};border-radius:22%">
        <div class="k-b" style="align-self:stretch;margin-top:${sd(12)};text-align:center;font-size:${sd(16)};color:#000">Allow Display Over Other Apps</div>
        <div class="k-r" style="align-self:stretch;margin-top:${sd(8)};text-align:center;font-size:${sd(12)};color:var(--text-secondary)">This permission lets Mooshi appear on top of other apps so your pet can walk on your screen. We never record your screen or read other apps.</div>
        <span class="k-sb" data-toast="Opens the Privacy Policy" style="margin-top:${sd(6)};padding:${sd(4)};font-size:${sd(12)};color:var(--brand-primary);cursor:pointer">Read our Privacy Policy</span>
        <div style="position:relative;align-self:stretch;height:${sd(160)};margin-top:${sd(8)};display:grid;place-items:center" title="raw/ic_overlay_app.json">
          <div class="ll-h cv" style="width:78%;padding:10px 12px;border-radius:14px;background:var(--surface-sunken);box-shadow:0 4px 14px rgba(0,0,0,.08)">
            <img src="assets/img/app_icon.webp" alt="" style="width:32px;height:32px;border-radius:8px"><span class="k-sb w1" style="margin-left:10px;font-size:14px;color:#000">Mooshi</span><i class="asw on"></i>
          </div>
          <span class="lottie-hand" style="right:16%;bottom:10%;width:40px;height:40px;font-size:40px"></span>
        </div>
        <div class="ll-h" style="align-self:stretch;margin-top:${sd(12)}">
          <span class="d-btn_secondary k-sb w1" data-close style="height:${sd(44)};margin-right:${sd(6)};display:grid;place-items:center;font-size:${sd(13)};color:var(--text-primary);cursor:pointer">Not Now</span>
          <span class="d-cta_gradient_blue k-b w1" data-act="allow" style="height:${sd(44)};margin-left:${sd(6)};display:grid;place-items:center;font-size:${sd(13)};color:#FFFFFF;cursor:pointer">Allow</span>
        </div>
      </div>`,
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

/* Outside-the-main-flow surfaces: launcher shortcuts, uninstall funnel, full-screen native ad, notifications */
(function () {
  const { esc, sd, icon, adNative, nat } = UI;
  const D = window.DATA;
  const F = "system.js";

  // layout_header_1.xml: ?actionBarSize row, ic_close_x (padding 6sdp), bold 16ssp title; tvRight is hidden on both screens
  const header = (title, act) => `
    <div class="ll-h cv" style="min-height:56px">
      <span ${act} style="margin-left:${sd(8)};padding:${sd(6)};cursor:pointer">${icon("ic_close_x", 24)}</span>
      <span class="k-b" style="margin-left:${sd(8)};font-size:${sd(16)};color:var(--text-primary)">${esc(title)}</span>
    </div>`;
  // relay_ads: 1dp divider + fr_ads (layout_native_welcome: 140dp media, icon row, 46dp CTA)
  const welcomeAd = () => `
    <div class="nat-slot" style="flex-shrink:0">
      <div style="height:1px;background:var(--surface-sunken)"></div>
      <div class="nat d-ad_bg_premium_card" data-toast="Native ad · layout_native_welcome.xml" style="padding:12px">
        <div class="nat-media" style="height:140px">MediaView</div>
        <div class="ll-h cv" style="margin-top:10px">
          <i class="nat-icon" style="width:44px;height:44px"></i>
          <div class="ll-v w1" style="margin-left:10px">
            <div class="ll-h cv"><span class="nat-ad d-ad_badge_premium" style="margin-right:5px">Ad</span><span class="w1 k-b line1" style="font-size:13px;color:var(--text-primary)">App Name</span></div>
            <div class="k-r line1" style="font-size:11px;color:var(--text-secondary)">Description</div>
          </div>
        </div>
        <div class="nat-cta d-cta_gradient_blue" style="height:46px;margin-top:10px;font-size:14px">Install Now</div>
      </div>
    </div>`;

  /* ---------- Launcher (home screen + shortcuts) ---------- */
  App.add({
    id: "launcher", group: "System & outside app", title: "Launcher shortcuts", file: F, firstRun: true, chrome: "dark",
    source: ["utils/AppShortcuts.kt", "drawable/ic_shortcut_*.xml", "strings: shortcut_*"],
    notes: "Long-press on the launcher icon shows dynamic shortcuts: Uninstall (→ Optimize/Caution funnel), Turn on/off Shimeji, Turn on/off Emoji Battery.",
    links: ["caution", "splash"],
    render: () => `
      <div class="launcher">
        <div class="lc-clock">${new Date().toTimeString().slice(0, 5)}</div>
        <div class="lc-menu">
          <div class="lc-item" data-go="caution">${icon("ic_delete", 20)}<span>Uninstall</span></div>
          <div class="lc-item" data-act="pet">${icon("ic_shortcut_pet_glyph", 20)}<span>${App.S.shimejiOn ? "Turn off Shimeji" : "Turn on Shimeji"}</span></div>
          <div class="lc-item" data-act="bat">${icon("ic_shortcut_battery_glyph", 20)}<span>${App.S.emoji.enabled ? "Turn off Emoji Battery" : "Turn on Emoji Battery"}</span></div>
        </div>
        <div class="lc-icon" data-go="splash" data-reset><img src="assets/img/app_icon.webp" alt=""><span>Mooshi</span></div>
      </div>`,
    actions: {
      pet() { App.S.shimejiOn = !App.S.shimejiOn; App.syncToggles(); App.refresh(); App.Walker.sync(); },
      bat() { App.S.emoji.enabled = !App.S.emoji.enabled; App.refresh(); },
    },
  });

  const inter = (then) => { if (!App.S.ads || App.S.premium) return then(); App.toast("INTER_DELELE_APP_IMAGE"); setTimeout(then, 600); };

  /* ---------- Caution: activity_caution.xml (WarningActivity) ---------- */
  App.add({
    id: "caution", group: "System & outside app", title: "Optimize Mooshi (caution)", file: F, path: ["launcher", "caution"], firstRun: true,
    source: ["layout/activity_caution.xml", "layout/layout_header_1.xml", "layout/layout_native_welcome.xml", "shimeji/delete/WarningActivity.kt"],
    notes: "First step of the launcher's Uninstall shortcut. Three bullet lines from strings bullet_point1..3. Settings and Uninstall both show INTER_DELELE_APP_IMAGE first; Settings (and ×) go back into the app, Uninstall opens the reasons screen. Native NATIVE_DELETE_APP_1.",
    links: ["uninstall", "home"],
    render: () => `
      <div class="and ll-v" style="flex:1;min-height:0">
        ${header("Optimize Mooshi", `data-go="home" data-reset`)}
        <div class="scroll" style="flex:1;min-height:0">
          <div class="d-bg_conner_home ll-v" style="margin:${sd(20)} ${sd(12)} 0;padding-bottom:${sd(6)}">
            <span class="k-b" style="margin-top:${sd(6)};padding:0 ${sd(6)};font-size:20px;color:#000">Caution :</span>
            <span class="k-b" style="padding:0 ${sd(10)};font-size:14px;color:#000;white-space:pre-line">The app doesn't work
lag
Lots of ads</span>
            <div style="height:1px;margin:${sd(6)} 0;background:var(--surface-sunken)"></div>
            <span class="d-cta_gradient_blue" data-act="settings" style="height:${sd(32)};margin:0 ${sd(10)};display:grid;place-items:center;font-size:14px;color:#FFFFFF;cursor:pointer">Settings</span>
            <span class="k-b" data-act="uninstall" style="margin:${sd(4)} ${sd(10)} 0;padding:${sd(6)} 0;text-align:center;font-size:14px;color:#000;cursor:pointer">Uninstall</span>
          </div>
        </div>
        ${welcomeAd()}
      </div>`,
    actions: {
      settings() { inter(() => App.go("home", {}, { reset: true })); },
      uninstall() { inter(() => App.go("uninstall")); },
    },
  });

  /* ---------- Uninstall reasons: activity_unistall.xml (DeleteActivity) ---------- */
  let reason = 0;
  App.add({
    id: "uninstall", group: "System & outside app", title: "Uninstall reasons", file: F, path: ["launcher", "caution", "uninstall"], firstRun: true,
    source: ["layout/activity_unistall.xml", "layout/layout_header_1.xml", "layout/layout_native_home.xml", "shimeji/delete/DeleteActivity.kt", "color/radio_button_color.xml"],
    notes: "Three reasons (RadioButtons tinted by radio_button_color: brand when checked, text_secondary otherwise). Uninstall is always enabled and opens the system App info page. × goes back to Caution. Native NATIVE_DELETE_APP_2 (layout_native_home, then layout_native_welcome on reload).",
    links: ["caution"],
    render: () => `
      <div class="and ll-v" style="flex:1;min-height:0">
        ${header("Uninstall", `data-go="caution" data-replace`)}
        <div class="scroll" style="flex:1;min-height:0">
          <div class="d-bg_conner_home ll-v" style="margin:${sd(16)} ${sd(12)} 0;padding-top:${sd(10)}">
            <div class="ll-v" style="margin:0 24px">
              ${["Mooshi consume too much battery.", "Don't work as expected.", "Too much ads"].map((t, i) => {
                const on = reason === i + 1;
                const c = on ? "var(--brand-primary)" : "var(--text-secondary)";
                return `
                <span class="ll-h cv" data-act="pick" data-i="${i + 1}" style="${i ? "margin-top:16px;" : ""}min-height:48px;cursor:pointer">
                  <i style="position:relative;flex-shrink:0;width:20px;height:20px;margin:0 9px 0 6px;border-radius:50%;box-sizing:border-box;border:2px solid ${c}">${on ? `<i style="position:absolute;inset:3px;border-radius:50%;background:${c}"></i>` : ""}</i>
                  <span class="k-r" style="margin-left:4px;font-size:16px;color:${c}">${t}</span>
                </span>`;
              }).join("")}
            </div>
            <div style="height:1px;margin:${sd(12)} 0;background:var(--surface-sunken)"></div>
            <span class="d-cta_gradient_blue k-b" data-toast="Opens system App info (uninstall from there)" style="margin:0 ${sd(10)} ${sd(12)};padding:${sd(8)} 0;text-align:center;font-size:14px;color:#FFFFFF;cursor:pointer">Uninstall</span>
          </div>
        </div>
        <div class="nat-slot" style="flex-shrink:0"><div style="height:1px;background:var(--surface-sunken)"></div>${nat("home")}</div>
      </div>`,
    actions: { pick(el) { reason = +el.dataset.i; App.refresh(); } },
  });

  /* ---------- Full-screen native after an interstitial (bbl module-ads AdPool) ---------- */
  let nfTimer = null;
  App.add({
    id: "native-full", group: "System & outside app", title: "Full-screen native ad", file: F, path: ["home", "native-full"],
    source: ["module-ads: layout/bbl_dialog_native_full_after_inter_single.xml", "layout/layout_native_full_after_inter_1.xml", "layout/layout_native_full_after_inter_2.xml", "base_code/app/GlobalApp.kt (AdPoolManager.registerLayouts)"],
    notes: "Shown by the ads module right after some interstitials (remote config). #CC000000 backdrop, the creative fills the screen (layout_native_full_after_inter_1/2 are identical: media on top, a 150 dp panel 56 dp above the bottom). A numeric countdown sits top-right, then bbl_btn_close_full_2 replaces it. ActivityNativeFullScreen (layout_native_fullscreen) exists too but nothing starts it in 1.6.0.",
    enter: () => { App.S.nfCount = 3; },
    render: () => {
      const n = App.S.nfCount;
      return `
      <div class="and" style="position:relative;flex:1;min-height:0;background:#CC000000">
        <div class="ll-v" style="position:absolute;inset:0;background:var(--surface-sunken)" data-toast="Native ad · layout_native_full_after_inter_1.xml">
          <div class="nat-media w1" style="min-height:0">MediaView</div>
          <div class="d-bg_native_full_panel" style="position:relative;height:150px;margin:0 8px 56px;box-sizing:border-box">
            <span class="nat-ad d-ad_badge_premium" style="position:absolute;top:8px;right:10px">Ad</span>
            <i class="nat-icon" style="position:absolute;left:12px;top:14px;width:40px;height:40px"></i>
            <div style="position:absolute;left:62px;right:12px;top:14px">
              <div class="line1" style="margin-right:30px;font-size:14px;font-weight:700;color:var(--text-primary)">App Name</div>
              <div class="lines2" style="margin-top:4px;min-height:32px;font-size:12px;color:var(--text-secondary)">Description of the app goes here</div>
            </div>
            <span class="d-bg_native_full_cta" style="position:absolute;left:12px;right:12px;bottom:12px;height:48px;display:grid;place-items:center;font-size:16px;font-weight:700;color:#FFFFFF;text-transform:uppercase">Install</span>
          </div>
        </div>
        ${n > 0 ? `<span class="k-b" style="position:absolute;top:48px;right:12px;width:28px;height:28px;display:grid;place-items:center;border-radius:50%;background:rgba(89,89,89,.2);font-size:12px;color:#FFFFFF">${n}</span>`
          : `<span data-back style="position:absolute;top:48px;right:12px;width:28px;height:28px;cursor:pointer"><img src="assets/icons/bbl_btn_close_full_2.svg" alt="Close" style="width:100%;height:100%"></span>`}
      </div>`;
    },
    mount() {
      clearTimeout(nfTimer);
      if (App.S.nfCount > 0) nfTimer = setTimeout(() => { if (App.cur().id !== "native-full") return; App.S.nfCount--; App.refresh(); }, 1000);
    },
  });

  /* ---------- Notifications ---------- */
  // 1.5.12 notifications. AlarmHelper.scheduleNotification(ctx, h, m, title, message, …) is called with text_notification_N
  // as the title and title_notification_N as the message, so the long sentence is the bold line.
  const s = UI.s;
  const NOTIFS = [
    ["Reminder · 08:00", s("text_notification_1"), s("title_notification_1")],
    ["Reminder · 12:00", s("text_notification_2"), s("title_notification_2")],
    ["Reminder · 20:00", s("text_notification_3"), s("title_notification_3")],
    ["Survey follow-up", s("title_notification_survey"), s("text_notification_survey")],
    ["Toggle (ongoing)", s("shimeji_notif_visible"), s("shimeji_notif_disable")],
    ["Emoji battery (ongoing)", s("app_name"), "Your emoji battery is active"],
  ];
  App.add({
    id: "notifications", group: "System & outside app", title: "Notifications", file: F, firstRun: true, chrome: "dark",
    source: ["base_code/utils/AlarmHelper.kt", "base_code/utils/NotificationReceiver.kt", "shimeji/displayservice/ShimejiService.kt (ongoing toggle)", "overlay/OverlayService.kt (emoji battery)"],
    notes: "1.5.12 has no retention system yet (MooshiNotify / RetentionScheduler arrive in 1.6.0). AlarmHelper schedules three daily reminders (08:00, 12:00, 20:00, each with its own sound and ic_notification_N picture) unless they are turned off in Settings, plus the survey follow-up. ShimejiService keeps an ongoing toggle notification (visible / hidden), and OverlayService one for the emoji battery. Tapping a reminder opens the app through NotificationSplashActivity.",
    links: ["splash"],
    render: () => `
      <div class="launcher" style="justify-content:flex-start;padding-top:24px">
        <div class="lc-clock" style="margin-bottom:18px">${new Date().toTimeString().slice(0, 5)}</div>
        ${NOTIFS.map(([k, t, b]) => `
          <div class="notif" data-go="splash" data-reset>
            <img src="assets/img/app_icon.webp" alt="">
            <div class="fill"><div class="row" style="gap:6px;font-size:11px;opacity:.7">Mooshi · ${k}<span class="fill"></span>now</div>
              <div class="bold" style="font-size:13px">${esc(t)}</div><div style="font-size:12px;opacity:.85">${esc(b)}</div></div>
          </div>`).join("")}
      </div>`,
  });
})();

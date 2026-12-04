/*
 * 1.5.12 features: Lucky Wheel, Daily Streak, Mystery Egg (+ reward), Buy Credits, AI Create Shimeji (+ name dialog),
 * Shimeji Fusion, Quick size sheet, Welcome back screens. Each render() translates the layout named in `source`;
 * Figma canvases use UI.canvas / UI.at / UI.u like the activities' applyCanvasScale (Figma px × width / 393).
 */
(function () {
  const { esc, p, sd, icon, nat, s, se, c, canvas, at, box, u, fz } = UI;
  const D = window.DATA;
  const F = "features.js";
  const img = (f) => `assets/img/${f}.webp`;
  const adsOn = () => App.S.ads && !App.S.premium;
  const statusPad = `<div style="flex-shrink:0;height:var(--statusbar-h)"></div>`;
  const later = (() => { let t = null; return (fn, ms) => { clearTimeout(t); t = setTimeout(fn, ms); }; })();
  const pickChars = (n) => { const a = D.CHARACTERS.slice().sort(() => Math.random() - 0.5); return Array.from({ length: n }, (_, i) => a[i % a.length]); };
  const video = (name, style = "") => `<video src="assets/video/${name}.mp4" autoplay muted loop playsinline style="object-fit:cover;${style}"></video>`;

  /* =====================================================================
   * Lucky Wheel: activity_lucky_wheel.xml + luckywheel/LuckyWheelActivity.kt
   * ===================================================================== */
  // SLOT_OFFSETS: character centres relative to the wheel centre in Figma px (wheel 311 px), clockwise from the pin
  const SLOT_OFFSETS = [[-0.5, -94], [81.5, -69], [110.5, 0], [73.5, 69], [0.5, 97], [-75.5, 69], [-110.5, 3], [-75.5, -66]];
  const LK = { picks: null, result: null, angle: 0, spinning: false, closeShown: false };
  const luckyBtn = (extra) => `border-radius:${u(16)};${extra}`;
  const luckyView = (pp) => {
    if (!LK.picks) LK.picks = pickChars(8);
    const r = LK.result;
    const wheel = `
      <img src="${img("img_lucky_wheel")}" alt="" data-lk="board" style="${at({ w: 0.9147, r: [1, 1], hb: 0.4828, vb: 0.5962 })}transform:rotate(${LK.angle}deg)">
      <img src="${img("img_lucky_ring")}" alt="" style="position:absolute;inset:0;width:100%;height:100%">
      <div data-lk="chars" style="${at({ w: 0.9147, r: [1, 1], hb: 0.4828, vb: 0.5962 })}transform:rotate(${LK.angle}deg)">
        ${SLOT_OFFSETS.map(([dx, dy], i) => `
          <img src="${LK.picks[i].thumb}" alt="" data-lk="c${i}" style="position:absolute;width:${64 / 311 * 100}%;height:${66 / 311 * 100}%;left:calc(50% + ${dx / 311 * 100}% - ${32 / 311 * 100}%);top:calc(50% + ${dy / 311 * 100}% - ${33 / 311 * 100}%);object-fit:contain;transform:rotate(${-LK.angle}deg);transition:scale .18s">`).join("")}
      </div>
      <img src="${img("img_lucky_center")}" alt="" style="${at({ w: 0.0971, r: [1, 1], hb: 0.4984, vb: 0.5132 })}">
      <img src="${img("img_lucky_pin")}" alt="" style="${at({ w: 0.0941, r: [32, 44], hb: 0.4968, vb: 0 })}">`;
    return `
    <div class="and" style="position:relative;flex:1;min-height:0">
      <img src="${img("lucky_background")}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
      <div class="ll-v" style="position:absolute;inset:0">
        ${statusPad}
        ${canvas(393, 802, `
          <img src="${img("img_lucky_mascot")}" alt="" style="${at({ w: 0.5089, r: [200, 222], hb: 0, vb: 0.0954 })}">
          ${box(at({ w: 0.8651, r: [340, 337], hb: 0.5094, vb: 0.3269 }), wheel)}
          <img src="${img("img_lucky_bubble")}" alt="" style="${at({ w: 0.7684, r: [302, 129], hb: 0.8901, vb: 0.0342 })}">
          <div class="f-baloo nfp line1" style="${at({ w: 0.5878, r: [231, 38], hb: 0.7407, vb: 0.0825 })}display:grid;place-items:center;font-weight:700;letter-spacing:-0.02em;${fz(24)}color:${c("home_lucky_title")}">${se("lucky_wheel_title")}</div>
          <img src="assets/icons/ic_lucky_sparkle_left.svg" alt="" style="${at({ w: 0.056, r: [22, 24], hb: 0.269, vb: 0.0702 })}">
          <img src="assets/icons/ic_lucky_sparkle_right.svg" alt="" style="${at({ w: 0.0585, r: [23, 26], hb: 0.9308, vb: 0.0965 })}">
          <div class="f-msb nfp" style="${at({ w: 0.3893, r: [153, 42], vb: 0.6586 })}display:grid;place-items:center;text-align:center;${fz(12)}color:${c("home_text_title")}">${se("lucky_wheel_no_favorite")}</div>
          <div class="d-bg_lucky_change_button ll-h cv tap" data-act="change" style="${at({ w: 0.6463, r: [254, 38], vb: 0.712 })}${luckyBtn("justify-content:center;")}">
            <img src="assets/icons/ic_lucky_play.svg" alt="" style="height:63.2%;aspect-ratio:1">
            <span style="width:2.37%"></span>
            <span class="f-msb nfp line1" style="${fz(12)}color:${c("home_nav_active")}">${se("lucky_wheel_change")}</span>
          </div>
          <div class="d-bg_lucky_spin_button tap" data-act="spin" style="${at({ w: 0.7608, r: [299, 64], vb: 0.8862 })}${luckyBtn(`box-shadow:inset 0 0 0 ${u(2)} ${c("home_glass")};display:grid;place-items:center;`)}">
            <span class="f-msb nfp line1" style="${fz(18)}color:${c("surface")}">${se("lucky_wheel_hold_to_spin")}</span>
          </div>`, { base: 393 })}
        ${adsOn() ? `<div class="nat-slot" style="flex-shrink:0">${nat("home")}</div>` : ""}
      </div>
      ${LK.closeShown ? `<img class="tap" src="assets/icons/ic_iap_close.svg" data-act="close" alt="Close" style="position:absolute;z-index:2;top:calc(var(--statusbar-h) + ${sd(2)});right:${sd(4)};width:48px;height:48px;padding:${sd(12)};box-sizing:border-box">` : ""}
      ${r ? `
      <div style="position:absolute;inset:0;z-index:3;animation:fade .25s">
        ${video("luckywheel", "position:absolute;inset:0;width:100%;height:100%")}
        <div class="ll-v" style="position:absolute;inset:0;justify-content:center;align-items:center">
          <img src="${r.thumb}" alt="" style="width:58%;aspect-ratio:129/134;object-fit:contain;animation:lk-pop .45s cubic-bezier(.34,1.56,.64,1)">
          <span class="k-b line1" style="margin-top:${sd(8)};font-size:${sd(22)};color:${c("home_text_title")}">${esc(r.name)}</span>
        </div>
        <div class="ll-v" style="position:absolute;inset:0">
          ${statusPad}
          ${canvas(393, 802, `
            <div class="d-bg_lucky_spin_button f-mb nfp tap" data-act="claim" style="${at({ w: 0.6641, r: [261, 53], vb: 0.8254 })}${luckyBtn(`box-shadow:inset 0 0 0 ${u(2)} ${c("home_glass")};display:grid;place-items:center;`)}${fz(18)}color:${c("surface")}">${se("lucky_get_this")}</div>
            <div class="d-bg_lucky_outline_button ll-h cv tap" data-act="tryAnother" style="${at({ w: 0.6641, r: [261, 54], vb: 0.9244 })}${luckyBtn(`box-shadow:inset 0 0 0 ${u(2)} ${c("home_nav_active")};justify-content:center;`)}">
              <img src="assets/icons/ic_lucky_play.svg" alt="" style="height:44.1%;aspect-ratio:1">
              <span style="width:1.53%"></span>
              <span class="f-mb nfp line1" style="${fz(18)}color:${c("home_nav_active")}">${se("lucky_try_another")}</span>
            </div>`, { base: 393 })}
        </div>
      </div>` : ""}
    </div>`;
  };
  App.add({
    id: "lucky", group: "Features", title: "Lucky Wheel", file: F, edge: "full", path: ["home", "lucky"],
    source: ["layout/activity_lucky_wheel.xml", "shimeji/luckywheel/LuckyWheelActivity.kt", "videos/luckywheel.mp4"],
    notes: "Figma 393:802 canvas above a layout_native_home native ad. Eight random catalog shimeji sit on the wheel (SLOT_OFFSETS); “Let Goooooo!” spins 6 turns + a random slot over 5 s (DecelerateInterpolator), characters stay upright, the winner pulses, then the result layer fades in over videos/luckywheel.mp4. “Change Shimeji…” = rewarded ad, then new picks. The close X appears after 1.5 s. First-run funnel (beforeOnboarding, from Favorite styles): “Get this Shimeji” downloads it, makes it the on-screen pet and opens the Paywall (funnel) — onboarding is skipped in 1.5.12; close also goes to the Paywall. From Home: claim downloads + uses it, then finishes after INTER_SELECT.",
    links: ["iap", "home"],
    states: [
      ["From Home", {}],
      ["First-run funnel (beforeOnboarding)", { beforeOnboarding: true }],
      { label: "Show a result", apply: () => { LK.result = LK.picks ? LK.picks[2] : D.CHARACTERS[2]; App.refresh(); } },
    ],
    enter: () => { LK.picks = pickChars(8); LK.result = null; LK.angle = 0; LK.spinning = false; LK.closeShown = false; },
    onBack() {
      const pp = App.cur().params || {};
      if (LK.result) { LK.result = null; App.refresh(); return true; }
      return !!pp.beforeOnboarding; // funnel: back is swallowed
    },
    render: luckyView,
    mount: () => { if (!LK.closeShown) later(() => { if (App.cur().id === "lucky") { LK.closeShown = true; App.refresh(); } }, 1500); },
    actions: {
      spin() {
        if (LK.spinning) return;
        LK.spinning = true;
        const winner = Math.floor(Math.random() * 8);
        const jitter = Math.random() * 30 - 15;
        const start = LK.angle % 360;
        const landing = (((-winner * 45 + jitter) - start) % 360 + 360) % 360;
        const end = start + 6 * 360 + landing;
        const board = document.querySelector('[data-lk="board"]'), chars = document.querySelector('[data-lk="chars"]');
        const kids = [...document.querySelectorAll('[data-lk^="c"]')];
        const t0 = performance.now();
        const step = (now) => {
          const t = Math.min(1, (now - t0) / 5000);
          const a = start + (end - start) * (1 - Math.pow(1 - t, 4)); // DecelerateInterpolator(2f)
          LK.angle = a;
          board.style.transform = chars.style.transform = `rotate(${a}deg)`;
          kids.forEach((k) => (k.style.transform = `rotate(${-a}deg)`));
          if (t < 1) return requestAnimationFrame(step);
          const w = kids[winner];
          w.style.scale = "1.2";
          setTimeout(() => { w.style.scale = "1"; setTimeout(() => { LK.spinning = false; LK.result = LK.picks[winner]; App.refresh(); }, 180); }, 180);
        };
        requestAnimationFrame(step);
      },
      change() {
        const apply = () => { LK.picks = pickChars(8); LK.result = null; App.refresh(); };
        if (!adsOn()) return apply();
        App.toast("Rewarded ad playing…"); setTimeout(apply, 900);
      },
      tryAnother() { LK.result = null; App.refresh(); },
      claim() {
        const m = LK.result, S = App.S;
        S.downloaded.add(m.id);
        if ((App.cur().params || {}).beforeOnboarding) {
          S.onScreen = [m.id];
          return App.go("iap", { funnel: true }, { reset: true });
        }
        if (!S.onScreen.includes(m.id) && S.onScreen.length < S.slots) S.onScreen.push(m.id);
        App.toast(`${m.name} is on your screen`);
        App.back(); App.back();
      },
      close() {
        if ((App.cur().params || {}).beforeOnboarding) return App.go("iap", { funnel: true }, { reset: true });
        App.back();
      },
    },
  });

  /* =====================================================================
   * Daily streak: dialog_daily_streak.xml + DailyStreakDialog.kt + StreakDayArtView.kt (card 377×444 Figma px)
   * ===================================================================== */
  const X = (v) => `${v / 377 * 100}%`, Y = (v) => `${v / 444 * 100}%`;
  const rectStyle = (x, y, w, h) => `position:absolute;left:${X(x)};top:${Y(y)};width:${X(w)};height:${Y(h)};`;
  const SLOTS = [[9.507, 77, 46, 74, 15.695, 103.556, 32.878, 38.912], [58.687, 77, 48, 74, 68, 102, 29, 39], [109.867, 77, 48, 74, 118, 102, 29, 39],
    [160.547, 77, 48, 74, 163, 106, 43, 31], [211.228, 77, 48, 74, 219, 102, 29, 39], [261.908, 77, 48, 74, 270, 102, 29, 39]];
  const DAY7 = [313, 68, 54, 92, 320, 97, 40, 51];
  const streakArt = (day, claimed) => {
    const today = (x, y, w, h, r) => `<i style="${rectStyle(x, y, w, h)}border-radius:${u(r)};box-shadow:inset 0 0 0 ${u(1.34)} ${c("home_nav_active")}"></i>`;
    const pill = (sx, sw, sy) => `<i style="${rectStyle(sx + (sw - 36) / 2, sy + 5, 36, 18)}border-radius:${u(4)};background:${c("home_nav_active")}"></i>`;
    let h = `<i style="${rectStyle(8, 64, 361, 100)}background:${c("surface")}"></i>`;
    const d7a = day === 7 && !claimed, d7c = day === 7 && claimed;
    h += `<i style="${rectStyle(DAY7[0], DAY7[1], DAY7[2], DAY7[3])}border-radius:${u(12)};background:${c(d7a ? "streak_tile_today" : d7c ? "streak_tile_claimed" : "streak_tile_day7")}"></i>`;
    if (d7a) h += today(DAY7[0], DAY7[1], DAY7[2], DAY7[3], 10.72) + pill(DAY7[0], DAY7[2], DAY7[1]);
    SLOTS.forEach((sl, i) => {
      const d = i + 1, awaiting = d === day && !claimed, done = d < day || (d === day && claimed);
      const [x, y, w, hh] = awaiting ? [sl[0] - 0.5, sl[1] - 4, sl[2] + 1, sl[3] + 8] : sl;
      h += `<i style="${rectStyle(x, y, w, hh)}border-radius:${u(10.72)};background:${c(awaiting ? "streak_tile_today" : done ? "streak_tile_claimed" : "streak_tile_default")}"></i>`;
      if (awaiting) h += today(x, y, w, hh, 10.72) + pill(sl[0], sl[2], sl[1]);
    });
    SLOTS.forEach((sl, i) => {
      const lift = i + 1 === day && !claimed ? 3 : 0;
      h += `<img src="${img("img_streak_day" + (i + 1))}" alt="" style="${rectStyle(sl[4], sl[5] - lift, sl[6], sl[7])}">`;
    });
    h += `<img src="${img("img_streak_day7")}" alt="" style="${rectStyle(DAY7[4], DAY7[5], DAY7[6], DAY7[7])}">`;
    [[69, 27, day === 2 && !claimed], [115, 37.93], [176, 18], [216, 37.93], [267, 37.93]].forEach(([x, w, op]) => {
      h += `<i style="${rectStyle(x, 126, w, 17.25)}border-radius:99px;background:${c("home_orange")};opacity:${op ? 1 : 188 / 255}"></i>`;
    });
    return h;
  };
  const REWARD = { 1: ["img_streak_reward_bg", "img_streak_reward_egg", "reward_common_egg", "streak_today_card"], 4: ["img_streak_reward_bg_ticket", "img_streak_reward_ticket", "reward_lucky_ticket", "surface"],
    7: ["img_streak_reward_bg_mystery", "img_streak_reward_mystery", "reward_mystery_egg", "streak_tile_day7"] };
  const DAY_X = [[0.0287, 0.122], [0.1892, 0.0955], [0.3339, 0.1273], [0.488, 0.1273], [0.642, 0.1273], [0.7961, 0.1273], [0.9678, 0.1432]];
  const VAL_X = [[0.1892, 0.0716, "reward_val_energy"], [0.3392, 0.1006, "reward_val_energy"], [0.4896, 0.0477, "reward_val_ticket"], [0.637, 0.1006, "reward_val_energy"], [0.7874, 0.1006, "reward_val_energy"]];
  const hpos = (hb, w) => `left:calc(${hb} * (100% - ${w * 100}%));width:${w * 100}%;`;
  App.add({
    id: "dlg-streak", group: "Features", title: "Daily streak", kind: "dialog", bare: true, file: F, host: "home",
    source: ["layout/dialog_daily_streak.xml", "common/ui/dialog/DailyStreakDialog.kt", "common/ui/dialog/StreakDayArtView.kt", "shimeji/egg/EggStore.kt"],
    notes: "Full-window dialog over a 72 % black scrim, opened from the Home gift. Figma card 377×444 in a 393:500 frame: “Streak N Days”, a day row drawn by StreakDayArtView (today = pink tile, red stroke and pill, lifted art; claimed = mint; future = grey; day 7 gold), the Today's rewards panel (Day 1 Common Egg, Day 4 Lucky Ticket, Day 7 Mystery egg, otherwise Energy) and “Claim reward”. Claim always grants +20 energy (DAILY_ENERGY_REWARD), unlocks the Common egg on day 1 / Epic on day 7, toasts and hides the button.",
    states: [
      { label: "Day 1, not claimed", apply: (S) => { S.streak = { day: 1, claimed: false }; App.refresh(); } },
      { label: "Day 2, not claimed", apply: (S) => { S.streak = { day: 2, claimed: false }; App.refresh(); } },
      { label: "Day 4, claimed", apply: (S) => { S.streak = { day: 4, claimed: true }; App.refresh(); } },
      { label: "Day 7, not claimed", apply: (S) => { S.streak = { day: 7, claimed: false }; App.refresh(); } },
    ],
    render: () => {
      const { day, claimed } = App.S.streak;
      const rw = REWARD[day] || ["img_streak_reward_bg", "img_streak_reward_energy", "reward_energy", "surface"];
      const grown = !claimed && day <= 6 ? day : 0;
      const lift = (d) => (d === grown && d !== 2 ? -5.7 : d === 2 && grown !== 2 ? 5.7 : 0);
      const dayCol = (n) => n === 7 ? "streak_day7_text" : n === day && !claimed ? "surface" : (n < day || (n === day && claimed)) ? "streak_day_mint" : "streak_day_muted";
      return `
      <div class="fullscreen" style="background:${c("streak_scrim")}">
        ${canvas(393, 500, `
          <div class="cvb" style="${at({ w: 0.9593, r: [377, 444], vb: 0 })}--u:calc(100cqw / 377)">
            <img src="${img("img_streak_card")}" alt="" style="position:absolute;inset:0;width:100%;height:100%">
            ${streakArt(day, claimed)}
            <div class="ll-h f-baloo nfp" style="position:absolute;left:13.26%;top:2.65%;align-items:baseline;font-weight:700;color:${c("streak_title")}">
              <span style="${fz(20)}">${se("streak_label")}&nbsp;</span><span style="${fz(32)}color:${c("home_orange")}">${day}</span><span style="${fz(20)}">&nbsp;${se("streak_days")}</span>
            </div>
            ${DAY_X.map(([hb, w], i) => `<span class="f-msb nfp" style="position:absolute;${hpos(hb, w)}top:calc(${i === 1 ? 17.57 : i === 6 ? 16.82 : 18.85}% + ${u(lift(i + 1))});text-align:center;${fz(12)}color:${c(dayCol(i + 1))}">${s("day_format", i + 1)}</span>`).join("")}
            ${VAL_X.map(([hb, w, k]) => `<span class="f-baloo nfp" style="position:absolute;${hpos(hb, w)}top:28.07%;height:4.5%;display:grid;place-items:center;font-weight:700;${fz(16)}color:${c("surface")}">${s(k)}</span>`).join("")}
            <img src="${img(rw[0])}" alt="" style="position:absolute;left:2.65%;right:2.65%;top:40.99%;height:36.94%;width:94.7%">
            <img src="${img(rw[1])}" alt="" style="position:absolute;left:9.55%;width:26.79%;top:47.3%;height:27.47%;object-fit:contain">
            <img src="${img("img_streak_reward_banner")}" alt="" style="position:absolute;left:2.65%;top:34.91%;width:49.6%;aspect-ratio:187/63">
            <span class="f-baloo nfp" style="position:absolute;left:${X(46)};top:${Y(178.5)};transform-origin:0 0;transform:rotate(-4.78deg);white-space:nowrap;font-weight:700;${fz(16)}color:${c("streak_banner")};text-shadow:0 ${u(1)} ${u(1)} ${c("streak_banner_stroke")}">${se("todays_rewards")}</span>
            <span class="f-msb nfp" style="position:absolute;${hpos(0.5523, 0.1379)}top:49.55%;padding:${u(6)} 0;border-radius:${u(4)};background:${c(rw[3])};text-align:center;${fz(12)}color:${c("streak_energy_day")}">${s("day_format", day)}</span>
            <span class="f-baloo nfp" style="position:absolute;left:47.48%;top:55.41%;${fz(24)}color:${c("streak_energy")}">${se(rw[2])}</span>
            <span class="f-msb nfp" style="position:absolute;left:47.48%;width:37.4%;top:63.06%;${fz(12)}color:${c("streak_body")}">${se("reward_energy_desc")}</span>
            ${claimed ? "" : `<span class="f-mb nfp tap" data-act="claim" style="${at({ w: 0.6499, r: [245, 67.63], hb: 0.4924, vb: 0.9538 })}display:grid;place-items:center;border-radius:${u(16)};background:${c("home_nav_active")};box-shadow:inset 0 0 0 ${u(2)} ${c("home_glass")};${fz(20)}color:${c("surface")}">${se("claim_reward")}</span>`}
          </div>
          <img class="tap" src="assets/icons/ic_streak_close.svg" data-close alt="Close" style="${at({ w: 0.1018, r: [1, 1], vb: 1 })}">`, { base: 393 })}
      </div>`;
    },
    actions: {
      claim() {
        const S = App.S, st = S.streak;
        if (st.claimed) return;
        S.egg.energy += 20;
        if (st.day === 1 && !S.egg.unlocked.includes("COMMON")) S.egg.unlocked.push("COMMON");
        if (st.day === 7 && !S.egg.unlocked.includes("EPIC")) S.egg.unlocked.push("EPIC");
        st.claimed = true;
        App.toast(s("claim_reward_done"));
        App.refresh();
      },
    },
  });

  /* =====================================================================
   * Mystery Egg: activity_mystery_egg.xml + egg/MysteryEggActivity.kt (+ dialog_egg_reward.xml)
   * ===================================================================== */
  const plate = (r, pad, alpha = 1) => `background:${c("surface")};border-radius:${u(r)};box-shadow:inset 0 0 0 ${u(1)} ${c("egg_border")};padding:${u(pad)};box-sizing:border-box;opacity:${alpha};`;
  const EGG = { hatching: false, frame: 1 };
  App.add({
    id: "egg", group: "Features", title: "Mystery Egg", file: F, edge: "full", path: ["home-collection", "egg"], demo: { tier: "COMMON" },
    source: ["layout/activity_mystery_egg.xml", "shimeji/egg/MysteryEggActivity.kt", "shimeji/egg/EggStore.kt", "shimeji/egg/EggSprites.kt"],
    notes: "Opened from a Collection egg card. Edge-to-edge (nav bar hidden), bg_egg_sky under a 393:852 Figma canvas: incubation art, nest, the intact egg of the tier, back + help plates, “Mystery Egg”, the subtitle, a progress bar “p / 100” with a bolt, and the energy button (ring + bolt + orange cost badge 10). Tap “Use energy to speed up”: −10 energy, +20 progress (not enough → toast). At 100 the label becomes “Hatch now”: a 2 s crack animation (4 frames), then the reward dialog with the hatched Emoji Battery design (Select → Emoji editor).",
    links: ["dlg-egg-reward", "emoji-editor"],
    states: [
      { label: "Progress 0, energy 30", apply: (S) => { S.egg.progress.COMMON = 0; S.egg.energy = 30; App.refresh(); } },
      { label: "Progress 80", apply: (S) => { S.egg.progress.COMMON = 80; S.egg.energy = Math.max(S.egg.energy, 10); App.refresh(); } },
      { label: "Ready to hatch", apply: (S) => { S.egg.progress.COMMON = 100; App.refresh(); } },
    ],
    enter: () => { EGG.hatching = false; EGG.frame = 1; },
    render: (pp) => {
      const S = App.S, tier = pp.tier || "COMMON", key = tier.toLowerCase();
      const prog = Math.min(100, S.egg.progress[tier] || 0), ready = prog >= 100;
      return `
      <div class="and ll-v d-bg_egg_sky" style="position:relative;flex:1;min-height:0">
        ${canvas(393, 852, `
          <img src="${img("bg_egg_incubation")}" alt="" style="position:absolute;inset:0;width:100%;height:100%">
          <img src="${img("img_egg_nest")}" alt="" style="${at({ w: 0.5893, r: [2316, 1290], vb: 0.5131 })}">
          <img src="${img(`img_egg_${key}_${EGG.frame}`)}" alt="" data-egg style="${at({ w: 0.5191, r: [1, 1], hb: 0.5079, vb: 0.4506 })}object-fit:contain">
          <img class="tap" src="assets/icons/ic_egg_back.svg" data-back alt="Back" style="${at({ w: 0.112, r: [1, 1], hb: 0.0516, vb: 0.0272 })}${plate(18, 10)}">
          <div class="tap" data-toast="${esc(s("egg_screen_subtitle"))}" style="${at({ w: 0.112, r: [1, 1], hb: 0.9484, vb: 0.0272 })}">
            <i style="position:absolute;inset:0;${plate(18, 0, 0.67)}"></i>
            <img src="assets/icons/ic_egg_help.svg" alt="Help" style="position:absolute;inset:0;width:100%;height:100%;padding:${u(12.6)};box-sizing:border-box">
          </div>
          <span class="f-baloo nfp" style="position:absolute;left:0;right:0;top:6.573%;text-align:center;font-weight:700;${fz(24)}color:${c("egg_title")}">${se("home_egg_hatch")}</span>
          <span class="f-msb" style="position:absolute;left:26.21%;width:47.58%;top:10.563%;text-align:center;line-height:${u(18)};${fz(12)}color:${c("egg_subtitle")}">${se("egg_screen_subtitle")}</span>
          <div style="${at({ w: 0.6489, r: [255, 20], hb: 0.529, vb: 0.7837 })}">
            <span style="position:absolute;inset:0;border-radius:${u(10)};background:${c("egg_progress_track")};box-shadow:inset 0 0 0 ${u(1.5)} ${c("surface")};overflow:hidden">
              <i style="display:block;height:100%;width:${prog}%;border-radius:${u(10)};background:${c("egg_progress_fill")}"></i>
            </span>
            <span class="ll-h cv" style="position:absolute;inset:0;justify-content:center">
              <span class="f-baloo nfp" style="${fz(14)}color:${c("home_text_title")}">${s("egg_progress_fmt", prog, 100)}</span>
              <img src="assets/icons/ic_egg_progress_bolt.svg" alt="" style="width:${u(9.4)};height:${u(13.2)};margin-left:${u(5)}">
            </span>
          </div>
          <i style="${at({ w: 0.2188, r: [1, 1], hb: 0.4984, vb: 0.9204 })}border-radius:50%;background:${c("surface")};box-shadow:inset 0 0 0 ${u(4)} ${c("home_nav_active")}"></i>
          <img src="${img("ic_energy_bolt")}" onerror="this.src='assets/icons/ic_energy_bolt.svg'" alt="" style="${at({ w: 0.112, r: [44, 62], hb: 0.4986, vb: 0.9089 })}object-fit:contain">
          ${ready ? "" : `<span class="f-baloo nfp" style="${at({ w: 0.0814, r: [1, 1], hb: 0.5845, vb: 0.9305 })}display:grid;place-items:center;border-radius:50%;background:${c("home_orange")};font-weight:700;${fz(20)}color:${c("surface")}">10</span>`}
          <span class="f-msb nfp tap" data-act="energy" style="position:absolute;left:50%;transform:translateX(-50%);top:94.014%;white-space:nowrap;${fz(14)}color:${c("home_text_muted")}">${se(EGG.hatching ? "egg_hatching" : ready ? "egg_hatch_now" : "egg_use_energy")}</span>`, { vb: 0, base: 393 })}
      </div>`;
    },
    actions: {
      energy() {
        const S = App.S, pp = App.cur().params || {}, tier = pp.tier || "COMMON";
        if (EGG.hatching) return;
        const prog = S.egg.progress[tier] || 0;
        if (prog >= 100) {
          EGG.hatching = true; App.refresh();
          [2, 3, 4].forEach((f, i) => setTimeout(() => { EGG.frame = f; const e = document.querySelector("[data-egg]"); if (e) e.src = img(`img_egg_${tier.toLowerCase()}_${f}`); }, (i + 1) * 500));
          setTimeout(() => {
            EGG.hatching = false; EGG.frame = 1; S.egg.progress[tier] = 0; App.refresh();
            const d = D.EMOJI_DESIGNS[Math.floor(Math.random() * D.EMOJI_DESIGNS.length)];
            App.open("dlg-egg-reward", { id: d.id });
          }, 2000);
          return;
        }
        if (S.egg.energy < 10) return App.toast(s("egg_not_enough_energy"));
        S.egg.energy -= 10; S.egg.progress[tier] = Math.min(100, prog + 20); App.refresh();
      },
    },
  });

  App.add({
    id: "dlg-egg-reward", group: "Features", title: "Egg reward", kind: "dialog", bare: true, file: F, host: "egg", demo: { id: "e5" },
    source: ["layout/dialog_egg_reward.xml", "shimeji/egg/MysteryEggActivity.kt#showEmojiReward"],
    notes: "DialogFull over the same result art as the Lucky Wheel: the hatched Emoji Battery design pops in (0.3 → 1, overshoot), its name below, “Select” opens the Emoji Battery editor; the X closes.",
    links: ["emoji-editor"],
    render: (pp) => {
      const d = D.EMOJI_DESIGNS.find((x) => x.id === pp.id) || D.EMOJI_DESIGNS[0];
      return `
      <div class="fullscreen">
        <img src="${img("img_lucky_result_bg")}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">
        <div class="ll-v" style="position:absolute;inset:0;justify-content:center;align-items:center">
          <span style="width:32.82%;aspect-ratio:129/134;display:grid;place-items:center;container-type:inline-size;animation:lk-pop .42s cubic-bezier(.34,1.56,.64,1)"><span style="font-size:70cqw;line-height:1">${d.emoji}</span></span>
          <span class="f-baloo line1" style="margin-top:${sd(8)};font-size:${sd(18)};color:${c("home_text_title")}">${esc(d.name)}</span>
        </div>
        <div class="ll-v" style="position:absolute;inset:0">
          ${statusPad}
          ${canvas(393, 802, `
            <img class="tap" src="assets/icons/ic_close_x.svg" data-close alt="Close" style="position:absolute;top:0;left:0;width:48px;height:48px;padding:12px;box-sizing:border-box">
            <span class="d-bg_lucky_spin_button f-mb nfp tap" data-act="select" style="${at({ w: 0.6641, r: [261, 53], vb: 0.8254 })}display:grid;place-items:center;font-size:${sd(13)};color:${c("surface")}">${se("select")}</span>`, { base: 393 })}
        </div>
      </div>`;
    },
    actions: { select() { const id = App.overlay.params.id; App.close(); App.go("emoji-editor", { id }); } },
  });

  /* =====================================================================
   * Buy Credits: activity_buy_credits.xml + item_credit_pack.xml + credits/BuyCreditsActivity.kt
   * ===================================================================== */
  const PACKS = [
    { id: "C200", credits: 200, amount: "buy_credits_pack_200", price: "buy_credits_price_099", art: "img_credit_pack_200" },
    { id: "C600", credits: 600, amount: "buy_credits_pack_600", price: "buy_credits_price_299", art: "img_credit_pack_600", badge: true },
    { id: "C1000", credits: 1000, amount: "buy_credits_pack_1000", price: "buy_credits_price_499", art: "img_credit_pack_1000" },
  ];
  let creditSel = "C1000";
  const packView = (pk, ratio) => `
    <div class="tap" data-act="pack" data-id="${pk.id}" style="position:relative;aspect-ratio:${ratio}">
      <i class="d-bg_credit_pack_shade" style="position:absolute;left:0;right:0;top:${sd(9)};bottom:0"></i>
      <div class="${creditSel === pk.id ? "d-bg_credit_pack_selected" : "d-bg_credit_pack"} ll-v cv" style="position:absolute;left:0;right:0;top:0;bottom:${sd(9)};justify-content:center">
        <img src="${img(pk.art)}" alt="" style="height:42%;max-width:calc(100% - ${sd(36)});margin:${sd(16)} ${sd(18)} 0;object-fit:contain">
        <span class="f-baloo nfp line1" style="margin:${sd(4)} ${sd(8)} 0;font-weight:700;font-size:${sd(17)};color:${c("credit_amount")}">${se(pk.amount)}</span>
        <span class="d-bg_credit_price f-mb nfp" style="height:${sd(22)};min-width:${sd(50)};margin:${sd(4)} 0 ${sd(12)};padding:0 ${sd(10)};box-sizing:border-box;display:grid;place-items:center;font-size:${sd(11)};color:${c("home_text_title")}">${s(pk.price)}</span>
        ${pk.badge ? `<span class="f-msb nfp" style="position:absolute;left:${sd(12)};top:${sd(9)};width:${sd(31)};height:${sd(31)};display:grid;place-items:center;background:url(${img("img_credit_badge_hot")}) center/100% 100% no-repeat;text-transform:uppercase;font-size:${sd(9)};color:${c("surface")}">${se("buy_credits_popular")}</span>` : ""}
      </div>
    </div>`;
  App.add({
    id: "buy-credits", group: "Features", title: "Buy Credits", file: F, path: ["home", "buy-credits"],
    source: ["layout/activity_buy_credits.xml", "layout/item_credit_pack.xml", "shimeji/credits/BuyCreditsActivity.kt"],
    notes: "Opened from the Home credit ring, and when AI Create / Fusion need more credits (credits = EggStore energy). Back, the balance ring with its badge, three consumable packs (200 / 600 HOT / 1000; 1000 pre-selected with the red stroke), Continue → Play Billing for the selected pack. Prices come from Play (fallbacks $0.99 / $2.99 / $4.99). Success toasts “+N Credits added” and closes.",
    enter: () => { creditSel = "C1000"; },
    render: () => {
      const [a, b, k] = PACKS;
      return `
      <div class="and ll-v" style="position:relative;flex:1;min-height:0">
        <div class="ll-h" style="flex-shrink:0;margin:${sd(12)} ${sd(12)} 0;align-items:center">
          <span class="d-bg_detail_back tap" data-back style="width:${sd(35)};height:${sd(34)};display:grid;place-items:center">${icon("ic_detail_back", [sd(15), sd(15)])}</span>
          <span class="w1"></span>
          <span style="position:relative;width:${sd(34)};height:${sd(31)}">
            <span class="d-bg_home_credit_ring" style="position:absolute;inset:0;display:grid;place-items:center"><img src="${img("img_home_coin")}" alt="" style="width:${sd(23)};height:${sd(22)};object-fit:contain"></span>
            <span class="d-bg_home_energy_badge f-mb nfp" style="position:absolute;right:-4px;bottom:-2px;height:${sd(13)};min-width:${sd(20)};padding:0 ${sd(4)};box-sizing:border-box;display:grid;place-items:center;font-size:${sd(9)};color:${c("surface")}">${App.S.egg.energy}</span>
          </span>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 ${sd(12)};margin:${sd(28)} ${sd(12)} 0">${packView(a, "182/206")}${packView(b, "182/206")}</div>
        <div style="margin:${sd(12)} ${sd(12)} 0">${packView(k, "380/206")}</div>
        <span class="w1"></span>
        <span class="d-bg_credit_cta f-msb nfp tap" data-act="buy" style="flex-shrink:0;height:${sd(49)};margin:0 ${sd(14)} ${sd(28)};display:grid;place-items:center;font-size:${sd(12)};color:${c("surface")}">${se("buy_credits_continue")}</span>
      </div>`;
    },
    actions: {
      pack(el) { creditSel = el.dataset.id; App.refresh(); },
      buy() {
        const pk = PACKS.find((x) => x.id === creditSel);
        App.S.egg.energy += pk.credits;
        App.toast(s("buy_credits_success", pk.credits));
        App.back();
      },
    },
  });

  /* =====================================================================
   * AI Create Shimeji: activity_ai_create_shimeji.xml + create/AiCreateShimejiActivity.kt
   * ===================================================================== */
  const AI = { step: "form", prompt: "", ref: false, sel: 0 };
  const ANIMS = ["walk", "idle", "climb", "fall", "sit", "jump", "drag", "wave"];
  const outline = (label, extra = "", attrs = "") => `<span class="d-bg_create_outline_btn f-mb nfp tap" ${attrs} style="display:grid;place-items:center;${extra}">${label}</span>`;
  const aiBody = () => {
    const ready = AI.prompt.length > 0 || AI.ref;
    if (AI.step === "generating") return `
      <div class="d-bg_create_wait_card ll-v cv" style="position:absolute;inset:${sd(11)} ${sd(9)} ${sd(40)};padding:${sd(16)} ${sd(16)} ${sd(18)}">
        <div style="position:relative;flex:1;min-height:0;width:100%;display:grid;place-items:center">
          ${video("gen_new_shimeji", "height:100%;max-width:100%;aspect-ratio:1")}
        </div>
        <span class="f-mb" style="margin-top:${sd(12)};text-align:center;font-size:${sd(23)};color:${c("create_title")}">${se("create_shimeji_shape_title")}</span>
        <span class="f-msb" style="margin-top:${sd(8)};text-align:center;font-size:${sd(13)};color:${c("create_muted")}">${se("create_shimeji_shape_body")}</span>
        <span class="ll-h cv" style="margin-top:${sd(20)}">
          <img src="assets/icons/ic_create_spinner.svg" alt="" style="width:${sd(15)};height:${sd(15)};animation:spin 1s linear infinite">
          <span class="f-msb" style="margin-left:${sd(6)};font-size:${sd(12)};color:${c("create_title")}">${se("create_shimeji_creating_status")}</span>
        </span>
        <span class="d-bg_create_cancel f-msb tap" data-act="cancel" style="align-self:stretch;height:${sd(40)};margin-top:${sd(16)};display:grid;place-items:center;font-size:${sd(12)};color:${c("create_muted")}">${se("create_shimeji_cancel")}</span>
      </div>`;
    if (AI.step === "result") return `
      <div class="ll-v" style="position:absolute;inset:0">
        <div class="vscroll" style="flex:1;min-height:0;padding:${sd(12)} ${sd(15)}">
          <div class="f-mb" style="font-size:${sd(16)};color:${c("create_title")}">${se("create_shimeji_ready")}</div>
          <div class="f-msb" style="margin-top:${sd(4)};font-size:${sd(11)};color:${c("create_muted")}">${se("create_shimeji_ready_body")}</div>
          <div class="d-bg_create_preview" style="height:${sd(180)};margin-top:${sd(12)};display:grid;place-items:center"><img src="${img("img_home_create_art")}" alt="" style="width:${sd(120)};height:${sd(128)};object-fit:contain"></div>
          <div class="f-msb" style="margin-top:${sd(12)};font-size:${sd(10)};color:${c("create_muted")}">${se("create_shimeji_core")}</div>
          <div class="ll-h" style="height:${sd(54)};margin-top:${sd(8)};gap:${sd(6)}">
            ${["walk", "climb", "fall"].map((k) => `<span class="d-bg_create_outline_btn ll-v w1" style="align-items:center;justify-content:center">${icon("ic_create_check", [sd(14), sd(14)])}<span class="f-msb" style="font-size:${sd(10)};color:${c("create_title")}">${se("create_shimeji_" + k)}</span></span>`).join("")}
          </div>
          <div class="ll-h" style="height:${sd(36)};margin-top:${sd(12)};gap:${sd(8)}">
            ${outline(se("create_shimeji_try_again"), `flex:1;font-size:${sd(11)};color:${c("create_title")}`, `data-act="toForm"`)}
            ${outline(se("create_shimeji_edit_prompt"), `flex:1;font-size:${sd(11)};color:${c("create_title")}`, `data-act="toForm"`)}
          </div>
          <span class="f-mb tap" data-act="toReview" style="height:${sd(36)};margin-top:${sd(8)};display:grid;place-items:center;font-size:${sd(11)};color:${c("create_cta")}">${se("create_shimeji_finetune")}</span>
        </div>
        <span class="d-bg_create_generate f-mb tap" data-act="use" style="flex-shrink:0;height:${sd(48)};margin:0 ${sd(15)} ${sd(16)};display:grid;place-items:center;font-size:${sd(13)};color:#FFFFFF">${se("create_shimeji_use")}</span>
      </div>`;
    if (AI.step === "review") return `
      <div class="ll-v" style="position:absolute;inset:0;padding:${sd(12)} ${sd(15)} 0">
        <div class="d-bg_create_preview" style="flex-shrink:0;height:${sd(140)};display:grid;place-items:center"><img src="${img("img_home_create_art")}" alt="" style="width:${sd(100)};height:${sd(108)};object-fit:contain"></div>
        <div class="ll-h cv" style="flex-shrink:0;margin-top:${sd(10)}">
          <span class="f-mb w1" style="font-size:${sd(12)};color:${c("create_title")}">${se("create_shimeji_animations")}</span>
          ${outline(se("create_shimeji_finetune_selected"), `height:${sd(28)};padding:0 ${sd(8)};font-family:inherit;font-size:${sd(8)};color:${c("create_cta")}`, `data-go="editor"`)}
        </div>
        <div class="vscroll" style="flex:1;min-height:0;margin-top:${sd(8)}">
          <div style="display:grid;grid-template-columns:1fr 1fr">
            ${ANIMS.map((k, i) => `
              <div class="${i === AI.sel ? "d-bg_create_anim_selected" : "d-bg_create_outline_btn"} ll-h cv tap" data-act="anim" data-i="${i}" style="height:${sd(56)};margin:${sd(4)};padding:0 ${sd(8)} 0 ${sd(10)}">
                <span class="ll-v w1"><span class="f-mb" style="font-size:${sd(11)};color:${c("create_title")}">${se("create_shimeji_" + k)}</span><span class="f-msb" style="font-size:${sd(9)};color:${c("create_muted")}">${se("create_shimeji_state")}</span></span>
                <img class="d-bg_create_thumb" src="${img("img_home_create_art")}" alt="" style="width:${sd(32)};height:${sd(32)};padding:1px;box-sizing:border-box;object-fit:cover">
              </div>`).join("")}
          </div>
        </div>
        <div class="ll-h" style="flex-shrink:0;margin:${sd(8)} 0 ${sd(16)}">
          <span class="d-bg_create_name_outline f-msb w1 tap" data-act="toForm" style="height:${sd(48)};display:grid;place-items:center;font-size:${sd(10)};color:${c("create_cta")}">${se("create_shimeji_change_prompt")}</span>
          <span class="d-bg_create_generate f-msb w1 tap" data-open="dlg-create-name" style="height:${sd(48)};margin-left:${sd(6)};display:grid;place-items:center;font-size:${sd(12)};color:#FFFFFF">${se("create_shimeji_save")}</span>
        </div>
      </div>`;
    return `
      <div class="vscroll" style="position:absolute;inset:0;padding:${sd(14)} ${sd(15)} ${sd(24)}">
        <div class="f-msb" style="font-size:${sd(10)};color:${c("create_title")}">${se("create_shimeji_describe")}</div>
        <div class="d-bg_create_prompt ll-v" style="height:${sd(166)};margin-top:${sd(8)};padding:${sd(12)};box-sizing:border-box">
          <textarea id="ai-prompt" class="f-msb" maxlength="1000" placeholder="${esc(s("create_shimeji_hint"))}" data-act="prompt" style="flex:1;min-height:0;resize:none;border:0;outline:0;background:transparent;padding:0;font-size:${sd(11)};color:${c("create_title")}">${esc(AI.prompt)}</textarea>
          ${AI.ref ? `<span style="position:relative;align-self:flex-start;margin-top:${sd(8)};padding:${sd(16)} ${sd(8)} 0 0">
            <img class="d-bg_create_thumb" src="${D.CHARACTERS[0].thumb}" alt="" style="width:${sd(52)};height:${sd(52)};padding:1px;box-sizing:border-box;object-fit:cover">
            <img class="d-bg_create_close tap" src="assets/icons/ic_create_close.svg" data-act="removeRef" alt="Remove" style="position:absolute;top:0;right:0;width:${sd(16)};height:${sd(16)};padding:${sd(4)};box-sizing:border-box">
          </span>` : ""}
          <div class="ll-h cv" style="height:${sd(28)};margin-top:${sd(8)}">
            <img class="d-bg_create_image_btn tap" src="assets/icons/ic_create_image.svg" data-act="addRef" alt="Add image" style="width:${sd(32)};height:${sd(28)};padding:${sd(4)};box-sizing:border-box">
            ${AI.assistantUsed ? "" : `<span class="d-bg_create_assistant ${ready ? "is-selected" : ""} f-msb tap" data-act="assistant" style="height:${sd(28)};margin-left:${sd(6)};padding:0 ${sd(10)};display:grid;place-items:center;font-size:${sd(9)};color:${ready ? "#FFFFFF" : c("create_muted")}">${se("create_shimeji_assistant")}</span>`}
            <span class="f-msb w1" style="text-align:end;font-size:${sd(9)};color:${c("create_muted")}" data-out="count">${s("create_shimeji_count", AI.prompt.length)}</span>
          </div>
        </div>
        <div class="d-bg_create_generate ${ready ? "" : "is-disabled"} ll-h cv tap" data-act="generate" data-gen style="height:${sd(46)};margin:${sd(18)} ${sd(6)} 0;padding:0 ${sd(12)};justify-content:center">
          <span class="f-mb nfp" style="font-size:${sd(15)};color:#FFFFFF">${se("create_shimeji_generate")}</span>
          <span class="d-bg_create_cost_badge ll-h cv" style="height:${sd(20)};margin-left:${sd(8)};padding-left:${sd(6)}">
            <span class="f-mb nfp" style="font-size:${sd(9)};color:#FFFFFF">${s("create_shimeji_cost", 100)}</span>
            <img src="${img("img_home_coin")}" alt="" style="width:${sd(20)};height:${sd(20)}">
          </span>
        </div>
        <div class="ll-h cv" style="margin-top:${sd(18)};justify-content:center">
          <span class="f-msb" style="font-size:${sd(10)};color:${c("create_muted")}">${se("create_shimeji_more_control")}</span>
          <span class="f-mb tap" data-go="editor" style="height:${sd(32)};margin-left:${sd(4)};display:grid;place-items:center;font-size:${sd(10)};color:${c("create_cta")}">${se("create_shimeji_manually")}</span>
        </div>
      </div>`;
  };
  App.add({
    id: "ai-create", group: "Features", title: "AI Create Shimeji", file: F, path: ["home", "ai-create"],
    source: ["layout/activity_ai_create_shimeji.xml", "layout/item_create_animation.xml", "shimeji/create/AiCreateShimejiActivity.kt", "videos/gen_new_shimeji.mp4"],
    notes: "Opened by “Create yours Shimeji”. Header (back, title) over a white rounded sheet. Form: prompt (1000 chars), reference image (required by the generator), “✦ AI Assistant” (fills an example once), Generate (100 Credits; not enough → Buy Credits), “Create manually” → Editor. Generating: wait card with videos/gen_new_shimeji.mp4, no back button, sheet background removed. Result: preview, core animations, Try again / Edit prompt, “Fine-tune animations manually →” (review grid of 8 animations), “Use this Shimeji”. Review “Save Shimeji” opens the name dialog. A layout_native_home native sits under the sheet.",
    links: ["buy-credits", "editor", "dlg-create-name"],
    states: [
      { label: "Form (empty)", apply: () => { Object.assign(AI, { step: "form", prompt: "", ref: false }); App.refresh(); } },
      { label: "Form (ready)", apply: () => { Object.assign(AI, { step: "form", prompt: "a sleepy green dragon", ref: true }); App.refresh(); } },
      { label: "Generating", apply: () => { AI.step = "generating"; App.refresh(); } },
      { label: "Result", apply: () => { AI.step = "result"; App.refresh(); } },
      { label: "Review", apply: () => { AI.step = "review"; App.refresh(); } },
    ],
    enter: () => Object.assign(AI, { step: "form", prompt: "", ref: false, sel: 0, assistantUsed: false }),
    onBack() { if (AI.step === "generating") return true; if (AI.step !== "form") { AI.step = "form"; App.refresh(); return true; } return false; },
    render: () => {
      const gen = AI.step === "generating";
      const title = gen ? "create_shimeji_creating" : AI.step === "review" ? "create_shimeji_review" : "create_shimeji_title";
      return `
      <div class="and ll-v" style="position:relative;flex:1;min-height:0">
        <div class="ll-h cv" style="flex-shrink:0;height:${sd(48)};padding:0 ${sd(12)}">
          ${gen ? "" : `<img class="tap" src="assets/icons/ic_create_back.svg" data-back alt="Back" style="width:${sd(40)};height:${sd(40)};padding:${sd(8)};box-sizing:border-box">`}
          <span class="f-mb w1 line1" style="font-size:${sd(18)};color:${c("create_title")}">${se(title)}</span>
        </div>
        <div class="${gen ? "" : "d-bg_create_sheet"}" style="position:relative;flex:1;min-height:0">${aiBody()}</div>
        ${adsOn() ? `<div class="nat-slot" style="flex-shrink:0">${nat("home")}</div>` : ""}
      </div>`;
    },
    actions: {
      prompt(el) {
        AI.prompt = el.value;
        const out = document.querySelector('[data-out="count"]'); if (out) out.textContent = s("create_shimeji_count", AI.prompt.length);
        const g = document.querySelector("[data-gen]"); if (g) g.classList.toggle("is-disabled", !(AI.prompt.length || AI.ref));
      },
      addRef() { AI.ref = true; App.refresh(); },
      removeRef() { AI.ref = false; App.refresh(); },
      assistant() { AI.prompt = AI.prompt || "A sleepy green dragon with a tiny scarf"; AI.assistantUsed = true; App.refresh(); },
      generate() {
        if (!(AI.prompt.length || AI.ref)) return;
        if (!AI.ref) return App.toast(s("create_shimeji_need_photo"));
        if (App.S.egg.energy < 100) return App.go("buy-credits");
        App.S.egg.energy -= 100;
        AI.step = "generating"; App.refresh();
        later(() => { if (App.cur().id === "ai-create" && AI.step === "generating") { AI.step = "result"; App.refresh(); } }, 4000);
      },
      cancel() { AI.step = "form"; App.refresh(); },
      toForm() { AI.step = "form"; App.refresh(); },
      toReview() { AI.step = "review"; App.refresh(); },
      anim(el) { AI.sel = +el.dataset.i; App.refresh(); },
      use() { App.toast(s("create_shimeji_saved")); App.back(); },
    },
  });

  App.add({
    id: "dlg-create-name", group: "Features", title: "Name your Shimeji", kind: "dialog", bare: true, file: F, host: "ai-create",
    source: ["layout/dialog_create_shimeji_name.xml", "shimeji/create/AiCreateShimejiActivity.kt#showNameDialog"],
    notes: "White card (26sdp side margins): title, name field (40 chars), Cancel / Save Shimeji (enabled once the name isn't blank). Save keeps the character and opens the editor as a new mascot.",
    render: () => `
      <div class="d-bg_create_name_card" style="margin:0 ${sd(26)};padding:${sd(15)}">
        <div class="f-mb" style="font-size:${sd(18)};color:${c("create_title")}">${se("create_shimeji_name_title")}</div>
        <input id="ai-name" class="d-bg_create_name_field f-msb" maxlength="40" placeholder="${esc(s("create_shimeji_name_hint"))}" data-act="name"
          style="width:100%;height:${sd(30)};margin-top:${sd(10)};padding:0 ${sd(9)};box-sizing:border-box;border:0;outline:0;font-size:${sd(11)};color:${c("create_title")}">
        <div class="ll-h" style="margin-top:${sd(10)}">
          <span class="d-bg_create_name_outline f-msb w1 tap" data-close style="height:${sd(35)};display:grid;place-items:center;font-size:${sd(10)};color:${c("create_cta")}">${se("create_shimeji_cancel")}</span>
          <span class="d-bg_create_generate is-disabled f-msb w1 tap" data-act="save" data-save style="height:${sd(35)};margin-left:${sd(9)};display:grid;place-items:center;font-size:${sd(12)};color:#FFFFFF">${se("create_shimeji_save")}</span>
        </div>
      </div>`,
    actions: {
      name(el) { document.querySelector("[data-save]").classList.toggle("is-disabled", !el.value.trim()); },
      save() { const v = document.getElementById("ai-name").value.trim(); if (!v) return; App.close(); App.go("editor", { name: v }, { replace: true }); },
    },
  });

  /* =====================================================================
   * Shimeji Fusion: activity_shimeji_fusion.xml + item_fusion_mascot.xml + create/ShimejiFusionActivity.kt
   * ===================================================================== */
  const FU = { step: "select", a: null, b: null };
  const fuSlot = (n, m) => `
    <div style="position:relative;width:${sd(95)}">
      <div class="d-bg_fusion_slot_${n === 1 ? "red" : "blue"}" style="position:relative;width:${sd(95)};height:${sd(95)}">
        ${m ? `<img src="${m.thumb}" alt="" style="position:absolute;inset:${sd(10)};width:calc(100% - ${sd(20)});height:calc(100% - ${sd(20)});object-fit:contain">`
          : `<span class="f-msb nfp" style="position:absolute;inset:0;margin:auto;width:${sd(35)};height:${sd(44)};display:grid;place-items:center;font-size:${sd(30)};color:${c("fusion_plus")}">${s("fusion_add")}</span>`}
        ${m ? `<span class="d-bg_fusion_remove f-mb nfp tap" data-act="clear" data-n="${n}" style="position:absolute;top:0;right:0;width:${sd(21)};height:${sd(21)};transform:translate(${sd(4)},${sd(1)});display:grid;place-items:center;font-size:${sd(14)};color:#FFFFFF">${s("fusion_clear")}</span>` : ""}
      </div>
      <span class="d-bg_fusion_label_${n === 1 ? "red" : "blue"} f-msb nfp" style="position:relative;display:grid;place-items:center;width:${sd(34)};height:${sd(19)};margin:-10px auto 0;font-size:${sd(10)};color:${c("surface")}">${s("fusion_slot_" + n)}</span>
    </div>`;
  App.add({
    id: "fusion", group: "Features", title: "Shimeji Fusion", file: F, path: ["home-collection", "fusion"],
    source: ["layout/activity_shimeji_fusion.xml", "layout/item_fusion_mascot.xml", "shimeji/create/ShimejiFusionActivity.kt", "videos/fusion_wait.mp4", "videos/fusion_bg.mp4"],
    notes: "From the Collection “Shimeji Fusion” banner. Select: portal art with slot 1 (red) and slot 2 (blue); the sheet lists owned shimeji (3 columns) and its title/hint follow the slots (choose first → choose second → “Your Fusion Pair”). With two picks the footer shows “100 Credits” and “Fuse Shimeji” (not enough credits → Buy Credits). Fusing: portal + orbit spin, the two avatars, a progress bar and “Fusing your Shimeji…” over videos/fusion_wait.mp4 (no back). Result: title, “A + B made a new companion”, the new character, the sources card, View in Collection / Show on screen.",
    links: ["buy-credits", "home-collection"],
    states: [
      { label: "Select (empty)", apply: () => { Object.assign(FU, { step: "select", a: null, b: null }); App.refresh(); } },
      { label: "Select (pair)", apply: () => { Object.assign(FU, { step: "select", a: 1, b: 10 }); App.refresh(); } },
      { label: "Fusing", apply: () => { Object.assign(FU, { step: "fusing", a: FU.a || 1, b: FU.b || 10 }); App.refresh(); } },
      { label: "Result", apply: () => { Object.assign(FU, { step: "result", a: FU.a || 1, b: FU.b || 10 }); App.refresh(); } },
    ],
    enter: () => Object.assign(FU, { step: "select", a: null, b: null }),
    onBack() { if (FU.step === "fusing") return true; return false; },
    render: () => {
      const S = App.S;
      const A = FU.a && App.char(FU.a), B = FU.b && App.char(FU.b), both = A && B;
      const owned = D.CHARACTERS.concat(S.created).filter((m) => S.downloaded.has(m.id));
      const [title, hint] = both ? ["fusion_pair_title", "fusion_hint_pair"] : A ? ["fusion_choose_second", "fusion_hint_slot2"] : ["fusion_choose_first", "fusion_hint_slot1"];
      const header = `
        <div class="ll-h cv" style="position:relative;z-index:2;flex-shrink:0;margin-top:${sd(8)}">
          ${FU.step === "fusing" ? `<span style="width:48px;height:48px;margin-left:${sd(6)}"></span>` : `<span class="tap" data-back style="width:48px;height:48px;margin-left:${sd(6)};display:grid;place-items:center">${icon("ic_create_back", [sd(18), sd(18)])}</span>`}
          <span class="f-mb nfp line1 w1" style="margin:0 ${sd(8)} 0 ${sd(4)};font-size:${sd(18)};color:${c("fusion_header")}">${se("collection_shimeji_fusion")}</span>
          <span style="position:relative;margin-right:${sd(16)}">
            <img class="d-bg_fusion_credit_ring" src="${img("img_home_coin")}" alt="" style="width:${sd(31)};height:${sd(31)};padding:${sd(4)};box-sizing:border-box;object-fit:contain">
            <span class="d-bg_fusion_credit_badge f-mb nfp" style="position:absolute;right:0;top:0;transform:translate(40%,-30%);min-width:${sd(20)};padding:1px ${sd(4)};box-sizing:border-box;text-align:center;font-size:${sd(9)};color:${c("surface")}">${S.egg.energy}</span>
          </span>
        </div>`;
      let body = "";
      if (FU.step === "select") body = `
        <div style="position:relative;flex-shrink:0;width:81%;margin:${sd(4)} auto 0;aspect-ratio:320/292">
          <img src="${img("img_fusion_portal")}" alt="" style="width:100%;height:100%;object-fit:contain">
        </div>
        <div class="ll-h" style="position:relative;flex-shrink:0;justify-content:space-between;margin:calc(-${sd(20)} - ${sd(95)}) ${sd(28)} 0">${fuSlot(1, A)}${fuSlot(2, B)}</div>
        <div class="d-bg_fusion_sheet ll-v" style="flex:1;min-height:0;margin:${sd(8)} ${sd(10)} 0;padding-top:${sd(14)}">
          <span class="f-msb nfp" style="margin:0 ${sd(12)};text-align:center;font-size:${sd(14)};color:${c("fusion_title")}">${se(title)}</span>
          <span class="d-bg_fusion_hint f-msb nfp" style="align-self:center;margin-top:${sd(8)};padding:${sd(4)} ${sd(12)};font-size:${sd(10)};color:${c("fusion_muted")}">${se(hint)}</span>
          <div class="vscroll" style="flex:1;min-height:0;margin-top:${sd(10)};padding:0 ${sd(6)} ${sd(12)}">
            <div style="display:grid;grid-template-columns:repeat(3,1fr)">
              ${owned.map((m) => {
                const sel = m.id === FU.a || m.id === FU.b;
                return `
                <div class="d-bg_fusion_cell tap" data-act="pick" data-id="${m.id}" style="position:relative;margin:${sd(4)} ${sd(5)};aspect-ratio:109/103">
                  <img class="d-bg_fusion_cell_thumb" src="${m.thumb}" alt="" style="position:absolute;left:2px;right:2px;top:2px;height:calc(70.87% - 2px);width:calc(100% - 4px);object-fit:contain">
                  ${sel ? `<i class="d-bg_fusion_cell_veil" style="position:absolute;left:2px;right:2px;top:2px;height:calc(70.87% - 2px)"></i>` : ""}
                  <i class="d-bg_fusion_cell_name" style="position:absolute;left:2px;right:2px;top:70.87%;bottom:2px"></i>
                  <span class="f-msb nfp line1" style="position:absolute;left:calc(2px + 4px);right:calc(25.69% + 2px);top:70.87%;bottom:2px;display:flex;align-items:center;font-size:${sd(10)};color:${c("fusion_title")}">${esc(m.name)}</span>
                  <span class="${sel ? "d-bg_fusion_cell_check" : "d-bg_fusion_cell_add"} f-msb nfp" style="position:absolute;left:74.31%;right:4.59%;top:73.79%;bottom:3.88%;display:grid;place-items:center;font-size:${sd(12)};color:${sel ? "#FFFFFF" : c("fusion_slot_blue")}">${s(sel ? "fusion_check" : "fusion_add")}</span>
                </div>`;
              }).join("")}
            </div>
          </div>
        </div>
        ${both ? `
        <div class="ll-h cv" style="flex-shrink:0;margin:0 ${sd(14)} ${sd(14)};padding-top:10px">
          <span class="ll-h cv w1"><img src="${img("img_home_coin")}" alt="" style="width:${sd(22)};height:${sd(22)}"><span class="f-msb nfp" style="margin-left:${sd(6)};font-size:${sd(13)};color:${c("fusion_title")}">${s("fusion_cost_value", 100)}</span></span>
          <span class="d-bg_fusion_cta f-msb nfp tap" data-act="fuse" style="height:${sd(42)};min-width:${sd(140)};padding:0 ${sd(16)};box-sizing:border-box;display:grid;place-items:center;font-size:${sd(13)};color:${c("surface")}">${se("fusion_fuse_cta")}</span>
        </div>` : ""}`;
      else if (FU.step === "fusing") body = `
        ${video("fusion_wait", "position:absolute;inset:0;width:100%;height:100%;z-index:0")}
        <div style="position:relative;flex:1;min-height:0;display:grid;place-items:center">
          <div style="position:relative;width:92%;aspect-ratio:1">
            <img src="${img("img_fusion_portal")}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain">
            <img src="${img("img_fusion_orbit")}" alt="" style="position:absolute;left:0;width:100%;aspect-ratio:393/197;top:calc(0.55 * (100% - 100% * 197 / 393));animation:spin 9s linear infinite">
            <img class="d-bg_fusion_orbit_avatar" src="${A.thumb}" alt="" style="position:absolute;width:30%;aspect-ratio:1;left:calc(0.08 * 70%);top:35%;padding:3px;box-sizing:border-box;object-fit:contain">
            <img class="d-bg_fusion_orbit_avatar" src="${B.thumb}" alt="" style="position:absolute;width:30%;aspect-ratio:1;left:calc(0.92 * 70%);top:35%;padding:3px;box-sizing:border-box;object-fit:contain">
          </div>
        </div>
        <span style="position:relative;align-self:center;width:54.5%;height:${sd(6)};margin-bottom:${sd(10)};border-radius:22px;overflow:hidden" class="d-bg_fusion_progress_track"><i class="d-bg_fusion_progress_fill" style="display:block;height:100%;width:0;animation:fuse-fill 4s linear forwards"></i></span>
        <span class="f-msb nfp" style="position:relative;align-self:center;margin-bottom:${sd(40)};font-style:italic;font-size:${sd(11)};color:${c("fusion_title")}">${se("fusion_fusing")}</span>`;
      else body = `
        ${video("fusion_bg", "position:absolute;inset:0;width:100%;height:100%;z-index:0")}
        ${[[8, 0.18, 0.22], [6, 0.82, 0.28], [10, 0.12, 0.48], [7, 0.88, 0.52], [5, 0.62, 0.16]].map(([z, hb, vb]) => `<i class="d-bg_fusion_sparkle" style="position:absolute;width:${sd(z)};height:${sd(z)};left:calc(${hb} * (100% - ${sd(z)}));top:calc(${vb} * (100% - ${sd(z)}))"></i>`).join("")}
        <span class="f-msb nfp" style="position:relative;margin:${sd(16)} ${sd(16)} 0;text-align:center;font-size:${sd(17)};color:${c("fusion_title")}">${se("fusion_ready_title")}</span>
        <span class="f-msb nfp" style="position:relative;margin:${sd(6)} ${sd(20)} 0;text-align:center;font-size:${sd(11)};color:${c("fusion_muted")}">${se("fusion_ready_body", A.name, B.name)}</span>
        <div style="position:relative;flex:1;min-height:0;margin-top:${sd(14)};display:flex;justify-content:center;align-items:flex-start">
          <img src="${img("img_home_create_art")}" alt="" style="width:85.7%;max-height:100%;aspect-ratio:337/282;object-fit:contain">
        </div>
        <div class="d-bg_fusion_source_card ll-h cv" style="position:relative;flex-shrink:0;height:${sd(79)};margin:${sd(14)} ${sd(20)} ${sd(14)};padding:0 ${sd(12)}">
          <img class="d-bg_fusion_thumb" src="${A.thumb}" alt="" style="width:${sd(41)};height:${sd(41)};object-fit:contain">
          <img class="d-bg_fusion_thumb" src="${B.thumb}" alt="" style="width:${sd(41)};height:${sd(41)};margin-left:${sd(8)};object-fit:contain">
          <i style="width:1px;height:${sd(52)};margin-left:${sd(12)};background:${c("fusion_card_stroke")}"></i>
          <span class="f-msb nfp w1" style="margin-left:${sd(12)};font-size:${sd(10)};color:${c("fusion_muted")}">${se("fusion_keep_sources")}</span>
        </div>
        <span class="d-bg_fusion_cta f-msb nfp tap" data-act="viewCollection" style="position:relative;flex-shrink:0;height:${sd(42)};margin:0 ${sd(20)} ${sd(8)};display:grid;place-items:center;font-size:${sd(13)};color:${c("surface")}">${se("fusion_view_collection")}</span>
        <span class="d-bg_fusion_outline_btn f-msb nfp tap" data-act="showOnScreen" style="position:relative;flex-shrink:0;height:${sd(41)};margin:0 ${sd(20)} ${sd(20)};display:grid;place-items:center;font-size:${sd(12)};color:${c("fusion_title")}">${se("fusion_show_on_screen")}</span>`;
      return `
      <div class="and ll-v d-bg_fusion" style="position:relative;flex:1;min-height:0;background:url(${img("bg_fusion")}) center/cover">
        ${header}
        <div class="ll-v" style="position:relative;flex:1;min-height:0">${body}</div>
        ${UI.adBanner()}
      </div>`;
    },
    actions: {
      pick(el) {
        const id = +el.dataset.id;
        if (FU.a === id) FU.a = null; else if (FU.b === id) FU.b = null;
        else if (!FU.a) FU.a = id; else if (!FU.b) FU.b = id; else FU.b = id;
        App.refresh();
      },
      clear(el, ev) { ev.stopPropagation(); if (el.dataset.n === "1") FU.a = null; else FU.b = null; App.refresh(); },
      fuse() {
        if (App.S.egg.energy < 100) return App.go("buy-credits");
        App.S.egg.energy -= 100;
        FU.step = "fusing"; App.refresh();
        later(() => { if (App.cur().id === "fusion" && FU.step === "fusing") { FU.step = "result"; App.refresh(); } }, 4000);
      },
      viewCollection() { App.S.home.collPage = "shimeji"; App.back(); },
      showOnScreen() { App.toast("Fusion shimeji is on your screen"); App.back(); },
    },
  });

  /* =====================================================================
   * Quick size: dialog_quick_size.xml + main/QuickSizeDialog.kt (Collection → filled slot)
   * ===================================================================== */
  App.add({
    id: "dlg-quick-size", group: "Features", title: "Quick size", kind: "sheet", bare: true, file: F, host: "home-collection", demo: { id: 1 },
    source: ["layout/dialog_quick_size.xml", "shimeji/main/QuickSizeDialog.kt"],
    notes: "Bottom sheet from a filled “Mooshi on screen” slot: the pet's thumbnail and name, a Size slider (0–16, the same scale as Settings → Mooshi Size) and “Apply now”.",
    render: (pp) => {
      const m = App.char(pp.id) || D.CHARACTERS[0];
      const v = (App.S.settings && App.S.settings.size) ?? 1;
      return `
      <div class="and d-rounded_background_dialog_2" style="padding:${sd(8)} ${sd(16)} ${sd(16)}">
        <div class="d-rounded_background_dialog_4" style="width:${sd(40)};height:${sd(4)};margin:0 auto"></div>
        <div class="ll-h cv" style="margin-top:${sd(12)}">
          <img src="${m.thumb}" alt="" style="width:${sd(40)};height:${sd(40)};padding:${sd(4)};box-sizing:border-box;border-radius:16px;background:${c("perm_step_bg")};object-fit:contain">
          <span class="f-mb line1 w1" style="margin-left:${sd(12)};font-size:${sd(15)};color:${c("home_text_title")}">${esc(m.name)}</span>
        </div>
        <i style="display:block;height:1px;margin-top:${sd(12)};background:${c("stroke_hairline")}"></i>
        <div class="ll-h cv" style="margin-top:${sd(16)}">
          <span class="f-msb" style="font-size:${sd(13)};color:${c("home_text_title")}">${se("quick_size_label")}</span>
          <input type="range" class="sb qs w1" min="0" max="16" value="${v}" style="margin-left:${sd(16)};--p:${v / 16 * 100}%" data-act="size">
        </div>
        <span class="d-bg_iap_cta f-mb tap" data-act="apply" style="height:${sd(48)};margin-top:${sd(16)};display:grid;place-items:center;font-size:${sd(14)};color:#FFFFFF">${se("apply_now")}</span>
      </div>`;
    },
    actions: {
      size(el) { el.style.setProperty("--p", (el.value / 16) * 100 + "%"); (App.S.settings || (App.S.settings = { speed: 5, size: 1, time: 1, floor: 100 })).size = +el.value; },
      apply() { App.close(); App.toast("Size applied"); },
    },
  });

  /* =====================================================================
   * Welcome back: activity_welcomback.xml / activity_welcome_back_open.xml (started by GlobalApp on resume)
   * ===================================================================== */
  App.add({
    id: "welcome-back", group: "System", title: "Welcome back", file: F, path: ["home", "welcome-back"],
    source: ["layout/activity_welcomback.xml", "ui/component/welcomeback/WelcomeBackActivity.kt", "app/GlobalApp.kt"],
    notes: "Shown by GlobalApp when the app comes back to the foreground (instead of an app-open ad). Rounded white panel from 50sdp with the welcome illustration, “Welcome back!”, “Continue using the app”, Continue, and a large native ad underneath.",
    render: () => `
      <div class="and ll-v" style="position:relative;flex:1;min-height:0">
        <div class="ll-v sheet-top" style="flex:1;min-height:0;margin-top:${sd(50)}">
          <img src="${img("ic_welcome_back")}" onerror="this.src='assets/icons/ic_welcome_back.svg'" alt="" style="flex:1;min-height:0;width:100%;object-fit:contain">
          <span class="k-b" style="text-align:center;font-size:${sd(16)};color:#000">${se("welcome_back")}</span>
          <span class="k-r" style="padding:${sd(8)};text-align:center;font-size:${sd(12)};color:var(--text-primary)">${se("continue_using_the_app")}</span>
        </div>
        <span class="d-cta_gradient_blue k-sb tap" data-back style="flex-shrink:0;margin:0 8px 8px;padding:${sd(8)} 0;display:grid;place-items:center;font-size:${sd(14)};color:${c("surface")}">${se("txt_continue")}</span>
        ${adsOn() ? `<div class="nat-slot" style="flex-shrink:0;margin:${sd(8)}">${nat("splash")}</div>` : `<div style="height:${sd(270)}"></div>`}
      </div>`,
  });
  App.add({
    id: "welcome-back-open", group: "System", title: "Welcome back (app open)", file: F, path: ["home", "welcome-back-open"],
    source: ["layout/activity_welcome_back_open.xml", "ui/component/welcomeback/WelcomeBackOpenActivity.kt", "app/GlobalApp.kt"],
    notes: "App-open variant: a branding bar (app icon, “Continue to app”, Mooshi, a spinner that turns into a chevron once the ad is ready) above a full-height native ad.",
    render: () => `
      <div class="and ll-v" style="position:relative;flex:1;min-height:0;background:var(--surface)">
        <div class="ll-h cv tap" data-back style="flex-shrink:0;height:${sd(72)};margin:${sd(16)} ${sd(16)} 0 ${sd(50)};padding:0 ${sd(12)};border-radius:16px;background:var(--surface-sunken);overflow:hidden">
          <img src="${img("ic_app")}" alt="" style="width:${sd(48)};height:${sd(48)};border-radius:12px;object-fit:cover">
          <span class="ll-v w1" style="margin:0 ${sd(12)}">
            <span class="k-r line1" style="font-size:${sd(14)};color:var(--text-secondary)">${se("continue_to_app")}</span>
            <span class="k-b line1" style="margin-top:${sd(4)};font-size:${sd(16)};color:var(--text-primary)">${se("app_name")}</span>
          </span>
          ${icon("ic_app_open_chevron", [sd(32), sd(32)])}
        </div>
        <div style="flex:1;min-height:0;margin-top:${sd(15)};background:${c("ad_surface")}">${adsOn() ? `<div class="nat-slot" style="height:100%">${nat("full_closable")}</div>` : ""}</div>
      </div>`,
  });
})();

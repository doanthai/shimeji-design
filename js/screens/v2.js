/*
 * New features from 1.5.12 (tag v1.5.12, branch feature/emoji-battery), drawn for 1.6.0 before the port.
 * 1.6.0 (feat/legacy) branched at 1.5.0 and has none of them. Logic and copy follow the 1.5.12 code;
 * the visuals follow the ui-ux-pro-max design system (css/v2.css: Claymorphism on Mooshi's brand).
 *
 * Wallet: 1.5.12 keeps ONE balance (EggStore.energy). Create / Fusion / Buy Credits call it "Credits",
 * Mystery Egg / Daily Streak call it "Energy". The prototype shows one bolt balance everywhere.
 */
(function () {
  const { esc, p, adNative } = UI;
  const D = window.DATA;
  const F = "v2.js";
  const G = "New · from 1.5.12";
  const A = (n) => `assets/v2/${n}.webp`;
  const SRC = (...f) => f.map((x) => "v1.5.12: " + x);

  /* ---------- state (kept on App.S so Reset clears it) ---------- */
  // Home banner look, chosen in Settings and kept across reloads (the port: a SharedPreferences key)
  const STYLES = [["clay", "Clay pop"], ["sticker", "Sticker"], ["glow", "Night glow"],
    ["diorama", "Toy diorama"], ["comic", "Comic pop"], ["dreamy", "Dreamy glass"]];
  const STYLE_KEY = "mooshi.v2.bannerStyle";
  const readStyle = () => { try { const v = localStorage.getItem(STYLE_KEY); return STYLES.some(([k]) => k === v) ? v : "clay"; } catch { return "clay"; } };
  const setStyle = (k) => { V().bannerStyle = k; try { localStorage.setItem(STYLE_KEY, k); } catch {} };
  const V = () => App.S.v2 || (App.S.v2 = {
    wallet: 120,                         // EggStore.energy (debug builds start at 1000)
    tickets: 1,                          // Lucky Spin tickets (home_spin_tickets)
    bannerStyle: readStyle(),            // Settings → Home banner (a SharedPreferences pref in the port)
    egg: { tier: "COMMON", progress: 68 },
    streak: { day: 3, claimedToday: false },
    chip: "all", search: false, q: "",
    coll: "shimeji",
    pack: 600,
    create: { step: "form", prompt: "", ref: null, result: null },
    fusion: { step: "select", pair: [null, null], result: null },
    lucky: { rot: 0, picks: [], win: null, spinning: false },
    size: 1.0,
  });
  const EGG = {
    boostCost: 10, boostProgress: 20, required: 100,                 // EggConfig defaults
    hours: { COMMON: 6, RARE: 24, EPIC: 72 }, weights: { COMMON: 70, RARE: 25, EPIC: 5 },
  };
  const COST = 100;                                                   // GENERATE_COST / FUSION_COST
  const PACKS = [                                                     // BuyCreditsActivity.Pack
    { credits: 200, price: "$0.99" },
    { credits: 600, price: "$2.99", badge: "HOT" },
    { credits: 1000, price: "$4.99" },
  ];
  const ANIMS = ["Walk", "Idle", "Climb", "Fall", "Sit", "Jump", "Drag", "Wave"];
  const owned = () => D.CHARACTERS.filter((c) => App.S.downloaded.has(c.id)).concat(App.S.created);
  // land on Collection with Home underneath (Back returns to Home, as in the app)
  const toCollection = (tab) => { App.go("v2-home", {}, { reset: true }); App.go("v2-collection", { tab }); };
  const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)];
  let timer = null;
  const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms); };

  /* ---------- icons (vector, stroke = currentColor; no emoji as icons) ---------- */
  const PATHS = {
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    cards: '<rect x="3" y="6" width="13" height="15" rx="2.5"/><path d="M8 3h11a2 2 0 0 1 2 2v12"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5s1.3 1.8 3.5 1.8 3.5-1.8 3.5-1.8M9 9.5h.01M15 9.5h.01"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    filter: '<path d="M3 6h11M18 6h3M3 12h3M10 12h11M3 18h13M20 18h1"/><circle cx="16" cy="6" r="2"/><circle cx="8" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    ticket: '<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2.2a2 2 0 0 0 0 3.6V16a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2.2a2 2 0 0 0 0-3.6z"/><path d="M9 6v12" stroke-dasharray="2 2.5"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
    crown: '<path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
    flame: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4-1-6 1-9z"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    screen: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
    bookmark: '<path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/><path d="M12 7v6M9 10h6"/>',
    pencil: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    play: '<path d="M7 4v16l13-8z"/>',
    resize: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    wand: '<path d="m15 4 1-1M20 9l1-1M18 4l2 2M3 21l12-12M14 6l4 4"/>',
  };
  const FILLED = new Set(["bolt", "crown", "flame", "play"]);
  const I = (n, cls = "") => `<svg class="v2-i ${FILLED.has(n) ? "v2-fill" : ""} ${cls}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[n]}</svg>`;

  /* ---------- shared pieces ---------- */
  const wallet = () => `<button class="v2-pill" data-go="v2-credits" aria-label="Energy ${V().wallet}, buy more">
      <span style="width:24px;height:24px;border-radius:50%;display:grid;place-items:center;background:var(--v2-energy);color:#FFFFFF">${I("bolt", "xs")}</span>${V().wallet}</button>`;
  const top = (title, { right = "", back = true, light = false } = {}) => `
    <div class="v2-top" style="${light ? "color:#FFFFFF" : ""}">
      ${back ? `<button class="v2-icbtn ${light ? "glass" : "clay"}" data-back aria-label="Back" style="${light ? "color:var(--v2-ink)" : ""}">${I("back")}</button>` : `<span style="width:48px"></span>`}
      <div class="v2-h2 line1">${esc(title)}</div>
      <div style="min-width:48px;display:flex;justify-content:flex-end">${right}</div>
    </div>`;
  const tile = (c, { act = "", sel = false, n = 0 } = {}) => `
    <div class="v2-card sm v2-tile v2-tap ${sel ? "sel" : ""}" data-act="${act || "pick"}" data-p="${p({ id: c.id })}" role="button" aria-label="${esc(c.name)}">
      <div class="pic"><img src="${c.thumb}" alt=""></div>
      <div class="name">${esc(c.name)}</div>
      ${c.premium && !App.S.premium && !App.S.unlocked.has(c.id) ? `<span class="crown" aria-label="Premium">${I("crown", "xs")}</span>` : ""}
      ${sel ? `<span class="check">${n ? `<b style="font-size:12px">${n}</b>` : I("check", "xs")}</span>` : ""}
    </div>`;
  const pctOf = () => Math.min(100, Math.round(V().egg.progress * 100 / EGG.required));
  const eggFrame = (tier, pct) => A(`img_egg_${tier.toLowerCase()}_${pct >= 100 ? 4 : pct >= 66 ? 3 : pct >= 33 ? 2 : 1}`);
  const rollTier = () => { const x = Math.random() * 100; return x < EGG.weights.COMMON ? "COMMON" : x < 95 ? "RARE" : "EPIC"; };
  const spend = (n) => { const v = V(); if (v.wallet < n) return false; v.wallet -= n; return true; };
  /* ================================================================ Home (1.6.0 layout + new entries) */
  // Same activity_main_2.xml layout as 1.6.0 (header, search + Create, Emoji Battery card, one horizontal row per
  // category); 1.5.12's features are added as entries, not as a new layout.
  const { sd, icon } = UI;
  // Same size as the 1.6.0 header icons (10% width): the 1.5.12 coin art + the balance as a badge
  const walletPill = () => `<span data-go="v2-credits" role="button" aria-label="Energy ${V().wallet}, buy more"
      style="position:relative;flex-shrink:0;width:10%;aspect-ratio:1;margin-right:${sd(8)};cursor:pointer">
      <img src="${A("img_home_coin")}" alt="" style="width:100%;height:100%;object-fit:contain">
      <span class="k-b" style="position:absolute;left:50%;bottom:${sd(-6)};transform:translateX(-50%);padding:0 ${sd(4)};border-radius:99px;background:var(--brand-primary);font-size:${sd(8)};line-height:1.5;color:#FFFFFF;white-space:nowrap">${V().wallet}</span></span>`;
  /* One carousel in the Emoji Battery card's place: Emoji Battery, Mystery Egg, Lucky Spin. Each slide is the 1.6.0
     entry card (16sdp radius, white Kodchasan, elevation 1), so Home is no taller than 1.6.0's (+ the dots). */
  const SLIDE_MS = 4000;
  /* Banner slides: copy on the left (title, one line, a CTA or progress), layered art bleeding off the right edge,
     soft glows + sparkles on a two-stop gradient. All art is the 1.5.12 drawables or the app's own data (emoji
     designs, mascot sprites), so nothing new needs drawing for the port. */
  const spark = (x, y, s, d = 0) => `<svg class="v2-bn-spark" viewBox="0 0 24 24" style="left:${x}%;top:${y}%;width:${sd(s)};height:${sd(s)};animation-delay:${d}s" aria-hidden="true"><path d="M12 0c.9 6.6 5.4 11.1 12 12-6.6.9-11.1 5.4-12 12-.9-6.6-5.4-11.1-12-12C6.6 11.1 11.1 6.6 12 0z"/></svg>`;
  const banner = (go, mod, label, copy, art) => `<div class="v2-car-slide" role="group" aria-roledescription="slide" aria-label="${label}">
      <div class="v2-bn ${mod}" ${go || ""}>
        <i class="v2-bn-glow"></i><i class="v2-bn-scene" aria-hidden="true"></i>
        <div class="v2-bn-copy">${copy}</div>
        <div class="v2-bn-art" aria-hidden="true">${art}</div>
      </div></div>`;
  const cta = (text) => `<span class="v2-bn-cta">${text}${icon("ic_arrow_right", sd(12), "", "currentColor")}</span>`;
  // preview (Settings): same slides, no navigation, no auto-advance
  const carousel = (style, preview) => {
    const v = V(), t = v.tickets, pct = pctOf();
    const go = (id) => (preview ? "" : `data-go="${id}"`);
    const open = (id) => (preview ? "" : `data-open="${id}"`);
    const toast = (msg) => (preview ? "" : `data-toast="${esc(msg)}"`);
    const skin = (k) => `assets/sprites/skins/${k}/stand.webp`;
    const d = window.DATA.EMOJI_DESIGNS[0], mascot = App.char(window.DATA.CHARACTERS[0].id);
    const tier = v.egg.tier.charAt(0) + v.egg.tier.slice(1).toLowerCase();
    const slides = [
      banner(go("emoji-home"), "emoji", "Emoji Battery", `
          <span class="v2-bn-title">Emoji Battery</span>
          <span class="v2-bn-sub">Your status bar, cuter</span>
          ${cta("Customize")}`, `
          ${spark(8, 14, 10)}${spark(86, 70, 8, .8)}
          <span class="v2-bn-bat"><span class="v2-bn-fill" style="width:78%;background:${d.color}"><b>${d.emoji}</b></span><em>78%</em></span>
          <img class="v2-bn-mascot" src="${mascot.frames.walk[0]}" alt="">`),
      banner(go("v2-egg"), "egg", "Mystery Egg", `
          <span class="v2-bn-title">Mystery Egg</span>
          <span class="v2-bn-sub">${tier} egg · a Shimeji inside</span>
          <span class="v2-bn-prog"><span class="v2-bn-bar"><i style="width:${pct}%"></i></span><b>${pct}%</b></span>`, `
          ${spark(14, 12, 11)}${spark(80, 8, 8, .6)}${spark(90, 52, 6, 1.2)}
          <img class="v2-bn-nest" src="${A("img_egg_nest")}" alt="">
          <img class="v2-bn-egg" src="${eggFrame(v.egg.tier, pct)}" alt="">`),
      banner(go("v2-lucky"), "lucky", "Lucky Spin", `
          <span class="v2-bn-title">Lucky Spin</span>
          <span class="v2-bn-sub">Win a new Shimeji</span>
          <span class="v2-bn-row">${cta("Spin now")}<span class="v2-bn-ticket"><img src="${A("ic_home_ticket")}" alt="">×${t}</span></span>`, `
          ${spark(6, 60, 9, .4)}${spark(70, 4, 7, 1)}
          <span class="v2-bn-wheel"><img class="spin" src="${A("img_home_lucky_wheel")}" alt=""><img class="pin" src="${A("img_lucky_pin")}" alt=""></span>
          <img class="v2-bn-ghost" src="${A("img_lucky_mascot")}" alt="">`),
      // 1.6.0 custom character editor (AI Create first, which links to the manual editor)
      banner(go("v2-create"), "custom", "Create Shimeji", `
          <span class="v2-bn-title">Create Shimeji</span>
          <span class="v2-bn-sub">Design your own mascot</span>
          ${cta("Create")}`, `
          ${spark(10, 16, 9)}${spark(88, 10, 7, .7)}
          <img class="v2-bn-palette" src="assets/img/ic_color_wheel.png" alt="">
          <span class="v2-bn-paint"><img class="base" src="${skin("cat")}" alt=""><img class="sketch" src="${skin("cat")}" alt=""><i class="split"></i></span>
          <svg class="v2-bn-brush" viewBox="0 0 24 24"><path d="M7 14c-1.66 0-3 1.34-3 3 0 1.31-1.16 2-2 2 .92 1.22 2.49 2 4 2 2.21 0 4-1.79 4-4 0-1.66-1.34-3-3-3zm13.71-9.37-1.34-1.34a.996.996 0 0 0-1.41 0L9 12.25 11.75 15l8.96-8.96a.996.996 0 0 0 0-1.41z"/></svg>
          <span class="v2-bn-dots"><i style="background:#FF6FAE"></i><i style="background:#FFC93C"></i><i style="background:#7C5CFF"></i></span>`),
      // Settings → General → Enter code (RedeemCodeBottomSheet)
      banner(open("sheet-redeem"), "gift", "Gift Code", `
          <span class="v2-bn-title">Gift Code</span>
          <span class="v2-bn-sub">Free rewards inside</span>
          ${cta("Redeem")}`, `
          ${spark(6, 18, 10)}${spark(92, 64, 7, .9)}
          <span class="v2-bn-coupon"><b>MOOSHI</b><em>✦✦✦✦</em></span>
          <svg class="v2-bn-giftbox" viewBox="0 0 64 64"><rect x="8" y="28" width="48" height="32" rx="6" fill="#FFC93C"/><rect x="5" y="19" width="54" height="13" rx="5" fill="#FFD966"/><rect x="28" y="19" width="8" height="41" fill="#FF4D6D"/><rect x="8" y="28" width="48" height="4" fill="#E0A800" opacity=".35"/><path d="M32 19c-6-11-19-9-15 0 2 4 15 0 15 0zm0 0c6-11 19-9 15 0-2 4-15 0-15 0z" fill="#FF4D6D"/><circle cx="32" cy="19" r="4" fill="#E23356"/></svg>
          <img class="v2-bn-peek" src="${skin("corgi")}" alt="">`),
      // Settings → General → Discord (invite link); joining gives a free Shimeji
      banner(toast("Opens the Mooshi Discord invite · join to get a free Shimeji"), "discord", "Join our Discord", `
          <span class="v2-bn-title">Join our Discord</span>
          <span class="v2-bn-sub">Get a free Shimeji</span>
          ${cta("Join")}`, `
          ${spark(8, 12, 9)}${spark(90, 70, 7, .5)}
          <span class="v2-bn-dc"><svg viewBox="0 0 24 24"><path d="M20.3,4.4A19.6,19.6 0,0 0,15.5 3l-0.6,1.2a18,18 0,0 0,-5.8 0L8.5,3a19.6,19.6 0,0 0,-4.8 1.4C0.7,9 0,13.4 0.3,17.8A19.8,19.8 0,0 0,6.2 20.8l1.3,-2.1a12.8,12.8 0,0 1,-2 -1l0.5,-0.4a14,14 0,0 0,12 0l0.5,0.4c-0.6,0.4 -1.3,0.7 -2,1l1.3,2.1a19.7,19.7 0,0 0,5.9 -3c0.4,-5.1 -0.7,-9.5 -3.4,-13.4zM8.7,15.1c-1.2,0 -2.1,-1 -2.1,-2.3s0.9,-2.3 2.1,-2.3 2.1,1.1 2.1,2.3 -0.9,2.3 -2.1,2.3zM15.3,15.1c-1.2,0 -2.1,-1 -2.1,-2.3s0.9,-2.3 2.1,-2.3 2.1,1.1 2.1,2.3 -0.9,2.3 -2.1,2.3z"/></svg></span>
          <span class="v2-bn-chat"><i></i><i></i><i></i></span>
          <span class="v2-bn-free"><img src="${skin("fox")}" alt=""><b>FREE</b></span>`),
    ];
    return `<div class="v2-car ${style || v.bannerStyle}${preview ? " preview" : ""}" role="region" aria-roledescription="carousel" aria-label="Features">
        <div class="v2-car-track">${slides.join("")}</div>
        <div class="v2-car-dots">${slides.map((_, i) => `<button data-act="slide" data-i="${i}" aria-label="Slide ${i + 1} of ${slides.length}" class="${i === (v.slide || 0) ? "on" : ""}"><i></i></button>`).join("")}</div>
      </div>`;
  };
  App.add({
    id: "v2-home", group: G, title: "Home + new features", file: F, path: ["v2-home"],
    source: ["layout/activity_main_2.xml (1.6.0 layout)"].concat(SRC("MainActivity.kt: cardEggHatch, cardLuckySpin, gift → DailyStreakDialog, Create → AiCreateShimejiActivity")),
    notes: "The 1.6.0 Home kept as is (menu → Settings, Premium, gift, cart; search + Create; the Emoji Battery card; one horizontal row per category with View More) with the 1.5.12 features plugged in: an energy/credits pill in the header (→ Buy Credits), the gift opens Daily Streak instead of the 7-day character gift, the Create button is dropped (Create Shimeji is a banner now) so the search runs full width and thinner (40 dp), and the Emoji Battery card becomes a 6-slide carousel of illustrated banners (Emoji Battery: a Shimeji on an emoji battery; Mystery Egg: the current egg frame on its nest + hatch bar; Lucky Spin: the 1.5.12 wheel turning + ghost mascot + tickets; Create Shimeji → AI Create; Gift Code → the redeem sheet; Join our Discord → the invite, a free Shimeji for joining) each banner at least 120 dp tall as on Android: swipe, dots, auto-advance every 4 s (paused after a touch, off with reduced motion). The cart opens Your Shimeji Collection with the new Fusion entry and Egg tab.",
    links: ["v2-credits", "v2-streak", "v2-create", "v2-egg", "v2-lucky", "sheet-redeem", "v2-collection", "v2-settings", "iap", "emoji-home", "category", "sheet-download", "detail"],
    states: [
      { label: "Search: \"fox\"", apply: (S) => { S.homeQuery = "kitsune"; } },
      { label: "Clear search", apply: (S) => { S.homeQuery = ""; } },
      // three looks for the same banner markup, to pick one before the port
      { label: "Banner: Clay pop", apply: () => setStyle("clay") },
      { label: "Banner: Sticker", apply: () => setStyle("sticker") },
      { label: "Banner: Night glow", apply: () => setStyle("glow") },
      { label: "Banner: Toy diorama", apply: () => setStyle("diorama") },
      { label: "Banner: Comic pop", apply: () => setStyle("comic") },
      { label: "Banner: Dreamy glass", apply: () => setStyle("dreamy") },
    ],
    render: () => App.homeView({
      headerRight: walletPill(),
      gift: "v2-streak",
      create: false,        // AI Create is a banner in the carousel now
      slimSearch: true,     // so the search runs full width, thinner
      banner: () => carousel(V().bannerStyle),
    }).replace('data-go="collection"', 'data-go="v2-collection"').replace('data-go="settings"', 'data-go="v2-settings"'),
  });
  // search / clear: the same handlers as the 1.6.0 Home; + the carousel dots
  const goSlide = (track, i, smooth) => track.scrollTo({ left: i * track.clientWidth, behavior: smooth ? "smooth" : "instant" });
  App.byId["v2-home"].actions = Object.assign({}, App.byId.home.actions, {
    slide(el) { goSlide(el.closest(".v2-car").querySelector(".v2-car-track"), +el.dataset.i, true); },
  });
  // keeps the slide across re-renders (search), follows swipes, auto-advances unless the user touched it or asked for reduced motion
  const bindCarousel = (root, autoplay) => {
    const track = root.querySelector(".v2-car-track");
    if (!track) return;
    const dots = [...root.querySelectorAll(".v2-car-dots button")];
    const n = dots.length;
    goSlide(track, V().slide || 0, false);
    track.addEventListener("scroll", () => {
      const i = Math.round(track.scrollLeft / track.clientWidth);
      if (i === V().slide) return;
      V().slide = i;
      dots.forEach((d, k) => d.classList.toggle("on", k === i));
    }, { passive: true });
    let touched = 0;
    track.addEventListener("pointerdown", () => { touched = Date.now(); });
    if (!autoplay || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      if (!track.isConnected) return clearInterval(t);
      if (Date.now() - touched < SLIDE_MS * 2 || App.overlay) return;
      goSlide(track, ((V().slide || 0) + 1) % n, true);
    }, SLIDE_MS);
  };
  App.byId["v2-home"].mount = (root) => bindCarousel(root, true);

  /* ================================================================ Settings + Home banner style */
  // fragment_settings.xml as in 1.6.0, with one card above "General": a live preview + the three looks
  const styleCard = () => {
    const cur = V().bannerStyle;
    return `
          <div class="d-bg_setting ll-v" style="margin:${sd(12)} ${sd(12)} 0;padding:${sd(4)} 0 ${sd(10)}">
            <span class="k-b" style="padding:${sd(4)} ${sd(12)};font-size:${sd(16)};color:#000">Home banner</span>
            <span class="k-r" style="padding:0 ${sd(12)} ${sd(8)};font-size:${sd(11)};color:var(--text-secondary)">How the banners at the top of Home look</span>
            ${carousel(cur, true)}
            <div class="v2-style-pick" role="radiogroup" aria-label="Home banner style">
              ${STYLES.map(([k, label]) => `
              <button role="radio" aria-checked="${k === cur}" data-act="bannerStyle" data-k="${k}" class="${k === cur ? "on" : ""}">
                <span class="v2-car ${k}"><span class="v2-bn emoji mini"><i class="v2-bn-glow"></i><i class="v2-bn-scene"></i></span></span>
                <span class="k-sb">${label}</span>
                <i class="v2-style-radio"></i>
              </button>`).join("")}
            </div>
          </div>`;
  };
  App.add({
    id: "v2-settings", group: G, title: "Settings + banner style", file: F, path: ["v2-home", "v2-settings"],
    source: ["layout/fragment_settings.xml (1.6.0 layout)", "new: a \"home_banner_style\" pref (clay | sticker | glow | diorama | comic | dreamy), default clay"],
    notes: "The 1.6.0 Settings kept as is (Customize Mooshi, General) with one new card above General: Home banner. A live preview of the carousel (swipe through the 6 banners, no navigation) and six choices — Clay pop, Sticker, Night glow, Toy diorama, Comic pop, Dreamy glass. The choice applies to Home at once and is kept across launches (the prototype keeps it in localStorage; the port: SharedPreferences, read by the Home carousel adapter).",
    links: ["v2-home", "sheet-redeem", "language-settings", "dlg-rate"],
    states: STYLES.map(([k, label]) => [label, { style: k }]),
    enter: (pp) => { if (pp.style) setStyle(pp.style); },
    render: () => App.settingsView({ beforeGeneral: styleCard() }),
    mount: (root) => bindCarousel(root, false),
    actions: Object.assign({}, App.settingsActions, {
      slide(el) { goSlide(el.closest(".v2-car").querySelector(".v2-car-track"), +el.dataset.i, true); },
      bannerStyle(el) { setStyle(el.dataset.k); App.refresh(); App.toast(`Home banner: ${STYLES.find(([k]) => k === el.dataset.k)[1]}`); },
    }),
  });

  /* ================================================================ Your Shimeji Collection (1.6.0 layout + new entries) */
  const eggRows = () => ["COMMON", "RARE", "EPIC"].map((t) => `
    <div class="d-rounded_background_dialog_3 ll-h cv" data-go="v2-egg" data-p="${p({ tier: t })}" role="button" style="margin:${sd(8)} ${sd(12)} 0;padding:${sd(8)} ${sd(12)};cursor:pointer">
      <img src="${A("img_collection_egg_" + t.toLowerCase())}" alt="" style="width:${sd(56)};height:${sd(56)};object-fit:contain">
      <div class="ll-v w1" style="margin-left:${sd(10)}">
        <span><span class="v2-tier ${t}" style="height:${sd(16)};font-size:${sd(8)};padding:0 ${sd(8)}">${t}</span></span>
        <span class="k-b" style="margin-top:${sd(4)};font-size:${sd(13)};color:#000">${t[0] + t.slice(1).toLowerCase()} egg</span>
        <span class="k-r" style="font-size:${sd(10)};color:var(--text-secondary)">Hatches in ${EGG.hours[t]} h · drop rate ${EGG.weights[t]}%</span>
      </div>
      ${V().egg.tier === t ? `<span class="k-b" style="padding:${sd(3)} ${sd(8)};border-radius:99px;background:#22A06B;font-size:${sd(10)};color:#FFFFFF">${pctOf()}%</span>` : icon("ic_chevron_right", 20, "", "var(--brand-primary)")}
    </div>`).join("");
  App.add({
    id: "v2-collection", group: G, title: "Collection + Fusion / Egg", file: F, path: ["v2-home", "v2-collection"],
    source: ["layout/activity_your_shimeji.xml (1.6.0 layout)"].concat(SRC("HomeCollectionTab.kt (fusion entry, Egg page, slot → QuickSizeDialog)")),
    notes: "The 1.6.0 Your Shimeji Collection kept as is (Turn On Mooshi, On screen / Unlocked / Favorite, 3×3 slots, + Add more) with the 1.5.12 additions: a Shimeji Fusion entry under the switch, an Egg tab listing the three egg tiers (common 6 h, rare 24 h, epic 72 h; rolled 70/25/5), and tapping a Shimeji in an On screen slot opens Quick Size.",
    links: ["v2-fusion", "v2-egg", "v2-quick-size", "sheet-slot", "v2-home"],
    states: [["On screen", { tab: "onscreen" }], ["Unlocked", { tab: "unlocked" }], ["Egg tab", { tab: "egg" }]],
    enter: (pp) => { App.S.natCollapsed = false; if (pp.tab) App.collectionTab(pp.tab); },
    render: () => App.collectionView({
      afterSwitch: `
        <div class="ll-h cv" data-go="v2-fusion" role="button" style="margin:${sd(10)} ${sd(8)} 0;padding:${sd(8)} ${sd(12)};border-radius:${sd(16)};background:linear-gradient(120deg,#2F1B5C,#6A1FB0);box-shadow:0 ${sd(1)} ${sd(2)} rgba(0,0,0,.2);cursor:pointer">
          <img src="${A("img_home_fusion_art")}" alt="" style="width:${sd(40)};height:${sd(40)};object-fit:contain">
          <div class="ll-v w1" style="margin-left:${sd(10)}">
            <span class="k-b" style="font-size:${sd(14)};color:#FFFFFF">Shimeji Fusion</span>
            <span class="k-r" style="margin-top:${sd(2)};font-size:${sd(10)};color:#FFFFFF">Mix two Shimeji into a new one</span>
          </div>
          ${icon("ic_arrow_right", sd(18), "", "#FFFFFF")}
        </div>`,
      tabs: [["egg", "Egg"]],
      tabBody: { egg: eggRows },
      slotTap: "v2-quick-size",
      home: "v2-home",
    }),
  });
  App.byId["v2-collection"].actions = App.collectionActions;

  /* ================================================================ Mystery Egg */
  App.add({
    id: "v2-egg", group: G, title: "Mystery Egg", file: F,
    source: SRC("shimeji/egg/MysteryEggActivity.kt", "EggStore.kt", "EggConfig.kt", "EggSprites.kt", "layout/activity_mystery_egg.xml"),
    notes: "Incubate one egg at a time. Progress grows with real time (tier hours) and with energy: Use energy spends 10 for +20 (egg_boost_energy_cost / egg_boost_progress, Remote Config). Four egg frames by percent (<33, <66, <100, open). At 100% Hatch now plays the frames and grants a random Emoji Battery design (1.5.12 code; the copy still says \"new Shimeji\"), then a new egg is rolled 70/25/5. Out of energy → hint to check in tomorrow.",
    links: ["v2-egg-reward", "v2-streak", "v2-credits"],
    states: [["68% (common)", { tier: "COMMON", progress: 68 }], ["Ready to hatch", { progress: 100 }], ["Epic, 10%", { tier: "EPIC", progress: 10 }], ["Out of energy", { wallet: 0 }]],
    enter: (pp) => { const v = V(); if (pp.tier) v.egg.tier = pp.tier; if (pp.progress != null) v.egg.progress = pp.progress; if (pp.wallet != null) v.wallet = pp.wallet; },
    render: () => {
      const v = V(), pct = pctOf(), ready = pct >= 100, low = v.wallet < EGG.boostCost;
      const left = Math.max(0, Math.round(EGG.hours[v.egg.tier] * (100 - pct) / 100));
      return `
      <div class="v2" style="background:#BFE6FF">
        <div class="v2-scene" style="background-image:url(${A("bg_egg_incubation")})"></div>
        <div class="v2-scene-top">
          <button class="v2-icbtn glass" data-back aria-label="Back">${I("back")}</button>
          <div class="ll-h cv" style="gap:6px">${wallet()}<button class="v2-icbtn glass" data-toast="Energy: daily streak, rewarded ads (+10) or Buy Credits" aria-label="How it works">${I("help")}</button></div>
        </div>
        <div style="position:relative;text-align:center;padding:0 24px">
          <div class="v2-h1" style="font-size:26px;color:var(--v2-brand-dark);text-shadow:0 2px 0 #FFFFFF">Mystery Egg</div>
          <div style="display:inline-block;margin-top:6px;padding:6px 12px;border-radius:999px;background:rgba(255,255,255,.85);font-size:13px;font-weight:600;color:var(--v2-ink)">Care for the egg to unlock a new Shimeji!</div>
        </div>
        <div class="v2-egg-stage">
          <img class="nest" src="${A("img_egg_nest")}" alt="">
          <img class="egg" id="v2-egg-img" src="${eggFrame(v.egg.tier, pct)}" alt="${v.egg.tier.toLowerCase()} egg, ${pct}%">
        </div>
        <div class="v2-card v2-egg-panel" style="margin-bottom:20px">
          <div class="ll-h cv" style="gap:8px;margin-bottom:10px">
            <span class="v2-tier ${v.egg.tier}">${v.egg.tier}</span>
            <div class="v2-cap w1">${ready ? "Ready to hatch!" : `~${left} h left · or speed it up`}</div>
            <div class="v2-h3">${v.egg.progress} / ${EGG.required}</div>
          </div>
          <div class="v2-progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${pct}%"></i></div>
          <button class="v2-btn block ${ready ? "" : "energy"} ${!ready && low ? "off" : ""}" data-act="egg" style="margin-top:16px;font-size:15px;white-space:nowrap">
            ${ready ? `${I("sparkle")}Hatch now` : `Use energy to speed up <span class="ll-h cv" style="gap:2px;padding:2px 10px;border-radius:99px;background:rgba(255,255,255,.55)">${I("bolt", "xs")}${EGG.boostCost}</span>`}
          </button>
          ${!ready && low ? `<div class="v2-center" style="margin-top:10px"><div class="v2-body">Out of energy. Check in tomorrow to get more.</div>
            <button class="v2-link" data-open="v2-streak">Open daily streak</button><button class="v2-link" data-go="v2-credits">Buy Credits</button></div>` : ""}
        </div>
      </div>`;
    },
    actions: {
      egg() {
        const v = V(), img = document.getElementById("v2-egg-img");
        if (pctOf() >= 100) {
          img.classList.add("wobble");
          later(() => {
            img.src = eggFrame(v.egg.tier, 100); img.classList.remove("wobble"); img.classList.add("hatch");
            later(() => {
              const pick = rnd(D.EMOJI_DESIGNS);
              const tier = v.egg.tier;
              v.egg = { tier: rollTier(), progress: 0 };
              App.refresh();
              App.open("v2-egg-reward", { design: pick.id, tier });
            }, 700);
          }, 1500);
          return;
        }
        if (!spend(EGG.boostCost)) return App.toast("Out of energy. Check in tomorrow to get more.");
        v.egg.progress = Math.min(EGG.required, v.egg.progress + EGG.boostProgress);
        App.refresh();
      },
    },
  });

  App.add({
    id: "v2-egg-reward", group: G, title: "Egg reward", kind: "dialog", bare: true, file: F, host: "v2-egg",
    source: SRC("layout/dialog_egg_reward.xml", "MysteryEggActivity.showEmojiReward()"),
    notes: "Shown after hatching: the unlocked design (added to OverlayConfigStore.unlockedIds). Select applies it in Emoji Battery.",
    links: ["emoji-home"],
    demo: { design: "e5", tier: "RARE" },
    render: (pp) => {
      const d = D.EMOJI_DESIGNS.find((x) => x.id === pp.design) || D.EMOJI_DESIGNS[0];
      return `
      <div class="v2" style="background:none;overflow:visible"><div class="v2-dialog">
        <button class="v2-icbtn v2-close" data-close aria-label="Close">${I("x")}</button>
        <span class="v2-tier ${pp.tier || "COMMON"}">${pp.tier || "COMMON"} egg</span>
        <div class="v2-h2" style="margin:10px 0 4px">You hatched a new emoji!</div>
        <div class="v2-body">${esc(d.name)} is now in your Battery collection</div>
        <div style="width:140px;height:140px;margin:16px auto;border-radius:36px;display:grid;place-items:center;background:${d.color}26;box-shadow:var(--v2-shadow-sm)"><span style="font-size:72px" aria-hidden="true">${d.emoji}</span></div>
        <button class="v2-btn block" data-go="emoji-home">Select</button>
        <button class="v2-link" data-close style="width:100%">Keep hatching</button>
      </div></div>`;
    },
  });

  /* ================================================================ Lucky Spin */
  const pickWheel = () => { const v = V(); v.lucky.picks = Array.from({ length: 8 }, () => rnd(D.CHARACTERS.filter((c) => !c.premium)).id); v.lucky.win = null; };
  App.add({
    id: "v2-lucky", group: G, title: "Lucky Spin", file: F,
    source: SRC("shimeji/luckywheel/LuckyWheelActivity.kt", "layout/activity_lucky_wheel.xml"),
    notes: "8 characters (SLOT_COUNT) from the cached catalog (no custom ones). Tap the CTA or the wheel to spin: random winner, several full turns, decelerate, pulse, then the reveal (result video background, the character walking, its name). Get this Shimeji downloads it and puts it on screen; in the first-run funnel (after Favorite styles) it continues to the Paywall and skips the photo onboarding. Try another / Change Shimeji re-rolls the 8 after a rewarded ad (free in the HTML5 build). Native ad: native_lucky. Tickets: 1.5.12 only shows a placeholder count on Home.",
    links: ["iap", "v2-collection", "v2-home"],
    states: [["From Home", {}], ["First-run funnel", { funnel: true }]],
    enter: (pp) => { V().lucky.funnel = !!pp.funnel; pickWheel(); V().lucky.rot = 0; },
    render: () => {
      const v = V(), L = v.lucky;
      const slots = L.picks.map((id, k) => `<div class="slot ${L.win === k && !L.reveal ? "win" : ""}" style="transform:rotate(${k * 45}deg) translateY(-102px) rotate(${-k * 45}deg)"><img src="${App.char(id).thumb}" alt=""></div>`).join("");
      const win = L.reveal ? App.char(L.picks[L.win]) : null;
      return `
      <div class="v2" style="background:#FFD9EC">
        <div class="v2-scene" style="background-image:url(${A("lucky_background")})"></div>
        <div class="v2-scene-top">
          <span style="width:48px"></span>
          ${L.funnel ? "" : `<span class="v2-pill" style="cursor:default">${I("ticket", "sm")}${v.tickets} ticket${v.tickets === 1 ? "" : "s"}</span>`}
          <button class="v2-icbtn glass" data-act="close" aria-label="Close">${I("x")}</button>
        </div>
        <div style="position:relative;display:flex;flex-direction:column;align-items:center;flex:1;min-height:0">
          <div style="position:relative;width:300px;height:92px;margin-top:-6px">
            <img src="${A("img_lucky_bubble")}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain">
            <div class="v2-h1" style="position:relative;line-height:84px;text-align:center;color:var(--v2-brand-dark)">Get first Shimeji</div>
          </div>
          <div class="v2-wheel" data-act="spin" role="button" aria-label="Spin the wheel" style="margin-top:30px">
            <img class="pin" src="${A("img_lucky_pin")}" alt="">
            <img class="ring" src="${A("img_lucky_ring")}" alt="">
            <div class="board" id="v2-board" style="transform:rotate(${L.rot}deg)"><img src="${A("img_lucky_wheel")}" alt="">${slots}</div>
            <img class="center" src="${A("img_lucky_center")}" alt="">
          </div>
          <div style="flex:1"></div>
          <div class="v2-center" style="padding:0 20px 18px;width:100%">
            <div style="font-size:13px;font-weight:700;color:var(--v2-ink-2);margin-bottom:6px">Didn't find a favorite character?</div>
            <button class="v2-btn ghost block" data-act="reroll" style="min-height:48px;font-size:14px;margin-bottom:14px">${App.h5 ? I("refresh", "sm") : I("play", "sm")}Change Shimeji in the spin wheel</button>
            <button class="v2-btn block ${L.spinning ? "off" : ""}" data-act="spin" style="min-height:60px;font-size:20px;background:linear-gradient(180deg,#FF7FB6,var(--v2-ticket));box-shadow:0 2px 0 rgba(255,255,255,.4) inset,0 5px 0 #D63C80,0 12px 20px -10px rgba(214,60,128,.7)">Let Goooooo!</button>
          </div>
        </div>
        ${win ? `
        <div class="v2-reveal" style="background-image:url(${A("img_lucky_result_bg")})">
          <div class="v2-rays"></div>
          <div style="position:relative;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center">
            <img class="hero" id="v2-win" src="${win.frames.walk[0]}" alt="">
            <div class="v2-card" style="padding:10px 22px;text-align:center"><div class="v2-cap" style="letter-spacing:.08em;text-transform:uppercase">You got</div><div class="v2-h1" style="color:var(--v2-brand-dark)">${esc(win.name)}</div></div>
          </div>
          <button class="v2-btn block" data-act="claim" style="position:relative;margin-bottom:12px">${I("check")}Get this Shimeji</button>
          <button class="v2-btn ghost block" data-act="again" style="position:relative">${App.h5 ? I("refresh", "sm") : I("play", "sm")}Try another Shimeji</button>
        </div>` : ""}
      </div>`;
    },
    mount: (root) => {
      const w = root.querySelector("#v2-win");
      if (!w) return;
      const c = App.char(V().lucky.picks[V().lucky.win]);
      let k = 0;
      const t = setInterval(() => { if (!document.body.contains(w)) return clearInterval(t); w.src = c.frames.walk[++k % c.frames.walk.length]; }, 260);
    },
    actions: {
      spin() {
        const v = V(), L = v.lucky;
        if (L.spinning || L.reveal) return;
        if (!L.funnel) { if (v.tickets < 1) return App.toast("No tickets left · Day 4 of the streak gives one"); v.tickets--; }
        const win = Math.floor(Math.random() * 8);
        const start = L.rot % 360;
        const landing = (((-win * 45 + (Math.random() * 16 - 8)) - start) % 360 + 360) % 360;
        L.rot = L.rot + 5 * 360 + landing; L.win = win; L.spinning = true;
        App.refresh();
        requestAnimationFrame(() => { const b = document.getElementById("v2-board"); if (b) b.style.transform = `rotate(${L.rot}deg)`; });
        later(() => { L.spinning = false; L.reveal = true; App.refresh(); }, 4400);
      },
      reroll() { if (V().lucky.spinning) return; const go = () => { pickWheel(); App.refresh(); }; App.h5 || !App.S.ads ? go() : (App.toast("Rewarded ad, then new characters"), later(go, 900)); },
      again() { const L = V().lucky; L.reveal = false; pickWheel(); App.refresh(); },
      claim() {
        const v = V(), S = App.S, c = App.char(v.lucky.picks[v.lucky.win]);
        S.downloaded.add(c.id);
        S.onScreen = [c.id].concat(S.onScreen.filter((x) => x !== c.id)).slice(0, S.slots);
        v.lucky.reveal = false;
        App.toast(`${c.name} is on your screen`);
        if (v.lucky.funnel) App.go("iap", {}, { reset: true });
        else toCollection("onscreen");
      },
      close() { const L = V().lucky; L.reveal = false; L.funnel ? App.go("iap", {}, { reset: true }) : App.back(); },
    },
  });

  /* ================================================================ Daily Streak */
  const DAYS = [
    { d: 1, img: "img_streak_day1", val: "Egg", title: "Common Egg", bg: "img_streak_reward_bg", icon: "img_streak_reward_egg" },
    { d: 2, img: "img_streak_day2", val: "20", title: "Energy", bg: "img_streak_reward_bg", icon: "img_streak_reward_energy" },
    { d: 3, img: "img_streak_day2", val: "20", title: "Energy", bg: "img_streak_reward_bg", icon: "img_streak_reward_energy" },
    { d: 4, img: "img_streak_day4", val: "1", title: "Lucky Ticket", bg: "img_streak_reward_bg_ticket", icon: "img_streak_reward_ticket" },
    { d: 5, img: "img_streak_day2", val: "20", title: "Energy", bg: "img_streak_reward_bg", icon: "img_streak_reward_energy" },
    { d: 6, img: "img_streak_day2", val: "20", title: "Energy", bg: "img_streak_reward_bg", icon: "img_streak_reward_energy" },
    { d: 7, img: "img_streak_day7", val: "Egg", title: "Mystery egg", bg: "img_streak_reward_bg_mystery", icon: "img_streak_reward_mystery" },
  ];
  App.add({
    id: "v2-streak", group: G, title: "Daily Streak", kind: "dialog", bare: true, file: F, host: "v2-home",
    source: SRC("common/ui/dialog/DailyStreakDialog.kt", "StreakCheckInStore.kt", "layout/dialog_daily_streak.xml", "item_streak_day.xml"),
    notes: "Replaces the 7-day character gift (DailyCharactersDialog). One claim per calendar day; a missed day restarts at Day 1; after Day 7 it wraps. Today's card follows the day: Common Egg (1), Energy (2,3,5,6), Lucky Ticket (4), Mystery egg (7). ⚠ 1.5.12 always grants +20 energy whatever the card shows (DAILY_ENERGY_REWARD); the prototype grants what the card shows — decide before porting. Auto-shows on Home and opens from the gift button.",
    links: ["v2-egg", "v2-lucky"],
    states: [["Day 3, not claimed", { day: 3, claimed: false }], ["Day 4 (ticket)", { day: 4, claimed: false }], ["Day 7 (mystery)", { day: 7, claimed: false }], ["Claimed today", { day: 3, claimed: true }]],
    enter: (pp) => { const s = V().streak; if (pp.day) s.day = pp.day; if (pp.claimed != null) s.claimedToday = pp.claimed; },
    render: (pp) => {
      if (pp.day) { const s = V().streak; s.day = pp.day; if (pp.claimed != null) s.claimedToday = pp.claimed; delete pp.day; }
      const s = V().streak, today = DAYS[s.day - 1];
      return `
      <div class="v2" style="background:none;overflow:visible"><div class="v2-streak">
        <button class="v2-icbtn v2-close" data-close aria-label="Close">${I("x")}</button>
        <div class="ll-h cv" style="gap:12px">
          <span class="flame">${I("flame")}</span>
          <div><div class="v2-cap">Streak</div><div class="v2-h1">${s.day} Days</div></div>
        </div>
        <div class="v2-days">${DAYS.map((x) => {
          const done = x.d < s.day || (x.d === s.day && s.claimedToday), isToday = x.d === s.day && !s.claimedToday;
          return `<div class="v2-day ${done ? "done" : ""} ${isToday ? "today" : ""} ${x.d === 7 ? "d7" : ""}" ${x.d === 7 ? 'style="grid-column:span 2;flex-direction:row;gap:8px"' : ""}>
            ${done ? `<span class="tick">${I("check", "xs")}</span>` : ""}
            <img src="${A(x.img)}" alt="">
            <div class="ll-v" style="align-items:center">${x.d === 7 ? `<b style="font-size:12px">Mystery egg</b>` : `<b style="font-size:12px;color:var(--v2-ink)">${x.val}</b>`}<span>Day ${x.d}</span></div>
          </div>`;
        }).join("")}</div>
        <div class="v2-cap" style="margin-bottom:8px">Today's rewards</div>
        <div class="v2-today" style="background-image:url(${A(today.bg)})">
          <img src="${A(today.icon)}" alt="">
          <div class="w1"><span class="v2-badge" style="background:var(--v2-hot)">Day ${today.d}</span><div class="v2-h2" style="margin-top:4px">${today.title}${today.val !== "Egg" ? ` ×${today.val}` : ""}</div>
            <div class="v2-body" style="font-size:12px">${today.title === "Energy" ? "Use to speed up unlocking" : today.title === "Lucky Ticket" ? "One free Lucky Spin" : "Starts incubating right away"}</div></div>
        </div>
        ${s.claimedToday
          ? `<button class="v2-btn block off" style="margin-top:16px">${I("check")}Come back tomorrow</button>`
          : `<button class="v2-btn block" data-act="claim" style="margin-top:16px">Claim reward</button>`}
      </div></div>`;
    },
    actions: {
      claim() {
        const v = V(), s = v.streak, t = DAYS[s.day - 1];
        if (t.title === "Energy") v.wallet += 20;
        else if (t.title === "Lucky Ticket") v.tickets += 1;
        else v.egg = { tier: t.d === 7 ? "EPIC" : "COMMON", progress: 0 };
        s.claimedToday = true;
        App.toast("Reward claimed!");
        App.refresh();
      },
    },
  });

  /* ================================================================ AI Create */
  App.add({
    id: "v2-create", group: G, title: "AI Create Shimeji", file: F,
    source: SRC("shimeji/create/AiCreateShimejiActivity.kt", "ShimejiForgeClient.kt", "GeneratedSpriteNormalizer.kt", "layout/activity_ai_create_shimeji.xml", "shimeji-api.md"),
    notes: "Steps FORM → GENERATING → RESULT (+ REVIEW). Costs 100 Credits (refunded if the job fails or is rejected); not enough → Buy Credits. 1.5.12 needs a reference photo (\"Choose a photo first\") and sends it to the Shimeji Forge API (job + polling + frame pack). Back is blocked while generating. Result: preview, the 8 core animations, Use this Shimeji → name dialog → saved as a custom character; Try again / Edit prompt; Fine-tune / Create manually open the editor. Native ad on the result.",
    links: ["v2-credits", "v2-create-name", "editor"],
    states: [["Form", { step: "form" }], ["Generating", { step: "generating" }], ["Result", { step: "result" }], ["No credits", { step: "form", wallet: 40 }]],
    enter: (pp) => {
      const v = V(), c = v.create;
      if (pp.wallet != null) v.wallet = pp.wallet;
      if (pp.step) c.step = pp.step;
      if (c.step === "result" && !c.result) c.result = rnd(D.CHARACTERS.filter((x) => x.frames.walk.length > 1)).id;
      if (c.step === "generating") later(() => { c.result = rnd(D.CHARACTERS.filter((x) => x.frames.walk.length > 1)).id; c.step = "result"; if (App.cur().id === "v2-create") App.refresh(); }, 3200);
    },
    render: () => {
      const v = V(), c = v.create;
      if (c.step === "generating") return `
      <div class="v2">
        ${top("Creating Shimeji", { back: false })}
        <div class="v2-gen">
          <div class="v2-orb"><img src="${c.ref ? App.char(c.ref).thumb : A("img_home_create_art")}" alt=""></div>
          <div class="v2-h2" style="margin-top:14px">Your Shimeji is taking shape</div>
          <div class="v2-body">We're creating your character from your prompt. This may take a little while.</div>
          <div style="width:220px;margin-top:6px" role="status" aria-live="polite"><div class="v2-progress brand" style="height:12px"><i style="width:70%;animation:v2-gen 3s ease-out"></i></div>
            <div class="v2-cap" style="margin-top:8px">Generating character and core animations</div></div>
        </div>
        <div style="flex:1"></div>
        <div class="v2-body v2-center" style="padding:0 24px 24px;font-size:12px">This usually takes less than a minute. You can keep this screen open.</div>
      </div>`;
      if (c.step === "result") {
        const r = App.char(c.result);
        const fr = r.frames;
        const pics = [fr.walk[0], fr.stand, fr.climb, fr.air, fr.sit, fr.air, fr.dizzy, fr.walk[1] || fr.stand];
        return `
        <div class="v2">
          ${top("Create Shimeji", { right: wallet() })}
          <div class="v2-scroll" style="padding:0 16px 20px">
            <div class="v2-card" style="padding:16px;text-align:center;background:linear-gradient(180deg,#F3E6FF,#FFFFFF)">
              <span class="v2-badge" style="background:var(--v2-good)">${I("check", "xs")}Ready</span>
              <img src="${fr.walk[0]}" alt="" style="width:150px;height:150px;object-fit:contain;margin:8px auto 4px">
              <div class="v2-h2">Your Shimeji is ready!</div>
              <div class="v2-body" style="margin-top:4px">AI created the character and its core animations. You can still fine-tune them.</div>
            </div>
            <div class="ll-h cv" style="margin:16px 0 8px"><div class="v2-h3 w1">Core animations</div><span class="v2-cap">8</span></div>
            <div class="v2-anim">${ANIMS.map((a, i) => `<div><img src="${pics[i]}" alt="">${a}</div>`).join("")}</div>
            <button class="v2-btn block" data-open="v2-create-name" style="margin-top:18px">Use this Shimeji</button>
            <div class="ll-h" style="gap:10px;margin-top:12px">
              <button class="v2-btn ghost w1" data-act="again" style="min-height:48px;font-size:14px">${I("refresh", "sm")}Try again</button>
              <button class="v2-btn ghost w1" data-act="edit" style="min-height:48px;font-size:14px">${I("pencil", "sm")}Edit prompt</button>
            </div>
            <button class="v2-link" data-go="editor" style="width:100%;margin-top:4px">Fine-tune animations manually →</button>
            ${App.S.ads && !App.S.premium ? adNative("small") : ""}
          </div>
        </div>`;
      }
      const ideas = ["a sleepy green dragon", "Mooshi in a hoodie", "pixel cat astronaut", "tiny fox barista"];
      const can = c.ref && v.wallet >= COST;
      return `
      <div class="v2">
        ${top("Create Shimeji", { right: wallet() })}
        <div class="v2-scroll" style="padding:0 16px 20px">
          <div class="ll-h cv" style="gap:12px;margin:4px 0 14px">
            <img src="${A("img_home_create_art")}" alt="" style="width:64px;height:64px;object-fit:contain">
            <div><div class="v2-h2">Describe your Shimeji</div><div class="v2-body" style="font-size:12px">AI draws the character and 8 animations</div></div>
          </div>
          <label class="v2-field" style="display:block">
            <span class="v2-cap" style="display:block;margin-bottom:4px">Prompt</span>
            <textarea id="v2-prompt" maxlength="1000" data-act="prompt" placeholder="Enter a mascot name or describe your character.&#10;e.g. “Mooshi” or “a sleepy green dragon”">${esc(c.prompt)}</textarea>
            <span class="v2-cap" style="display:block;text-align:right">${c.prompt.length} / 1000</span>
          </label>
          <div class="ll-h cv" style="gap:6px;margin:14px 0 8px;color:var(--v2-brand)">${I("sparkle", "sm")}<span class="v2-h3">AI Assistant</span></div>
          <div class="v2-suggest">${ideas.map((x) => `<button class="v2-chip" data-act="idea" data-p="${p({ x })}">${esc(x)}</button>`).join("")}</div>
          <div class="v2-h3" style="margin:18px 0 8px">Reference image <span class="v2-cap">· required</span></div>
          ${c.ref
            ? `<div class="v2-ref" style="border-style:solid;border-color:var(--v2-brand-soft)"><span class="thumb"><img src="${App.char(c.ref).thumb}" alt=""></span><span class="w1">photo.jpg</span><button class="v2-icbtn" data-act="ref" aria-label="Remove image" style="color:var(--v2-ink-2)">${I("x")}</button></div>`
            : `<button class="v2-ref" data-act="ref" style="width:100%"><span class="thumb">${I("image")}</span><span class="w1" style="text-align:left">Add reference image<div class="v2-cap" style="font-weight:600">The generator uses it as the character</div></span></button>`}
          <button class="v2-btn block ${can ? "" : "off"}" data-act="generate" style="margin-top:20px" ${can ? "" : 'aria-disabled="true"'}>
            ${I("wand")}Generate <span class="price ll-h cv" style="gap:2px;padding:2px 10px;border-radius:99px;background:rgba(255,255,255,.2)">${I("bolt", "xs")}${COST}</span>
          </button>
          ${!c.ref ? `<div class="v2-cap v2-center" style="margin-top:8px">Choose a photo first.</div>` : v.wallet < COST ? `<div class="v2-center" style="margin-top:8px"><span class="v2-cap">Not enough credits to generate.</span> <button class="v2-link" data-go="v2-credits" style="min-height:32px">Buy Credits</button></div>` : ""}
          <div class="v2-card sm ll-h cv" style="gap:10px;margin-top:18px;padding:12px 14px">
            <div class="w1"><div class="v2-h3">Want more control?</div><div class="v2-cap">Draw every frame yourself</div></div>
            <button class="v2-link" data-go="editor">Create manually</button>
          </div>
        </div>
      </div>`;
    },
    actions: {
      prompt(el) { V().create.prompt = el.value; const n = el.closest("label").querySelector("span:last-child"); n.textContent = `${el.value.length} / 1000`; },
      idea(el) { V().create.prompt = JSON.parse(el.dataset.p).x; App.refresh(); },
      ref() { const c = V().create; c.ref = c.ref ? null : rnd(D.CHARACTERS).id; App.refresh(); },
      generate() {
        const c = V().create;
        if (!c.ref) return App.toast("Choose a photo first. The generator uses it as the character.");
        if (!spend(COST)) return App.go("v2-credits");
        App.go("v2-create", { step: "generating" }, { replace: true });
      },
      again() { if (!spend(COST)) return App.go("v2-credits"); App.go("v2-create", { step: "generating" }, { replace: true }); },
      edit() { V().create.step = "form"; App.refresh(); },
    },
  });

  App.add({
    id: "v2-create-name", group: G, title: "Name your Shimeji", kind: "dialog", bare: true, file: F, host: "v2-create",
    source: SRC("layout/dialog_create_shimeji_name.xml", "AiCreateShimejiActivity.showNameDialog()"),
    notes: "Save is enabled once a name is entered (defaults to the prompt). Saves the frames as a custom character, then Collection.",
    links: ["v2-collection"],
    render: () => `
      <div class="v2" style="background:none;overflow:visible"><div class="v2-dialog" style="text-align:left">
        <button class="v2-icbtn v2-close" data-close aria-label="Close">${I("x")}</button>
        <div class="v2-h2">Name your Shimeji</div>
        <div class="v2-field" style="margin:14px 0 16px;padding:4px 14px"><input id="v2-name" value="${esc(V().create.prompt.slice(0, 24))}" placeholder="Enter a name" aria-label="Name" data-act="nameInput"
          style="width:100%;height:44px;border:0;outline:0;background:transparent;font:inherit;font-size:16px;font-weight:700;color:var(--v2-ink)"></div>
        <button class="v2-btn block ${V().create.prompt ? "" : "off"}" id="v2-save" data-act="save">Save Shimeji</button>
      </div></div>`,
    actions: {
      nameInput(el) { document.getElementById("v2-save").classList.toggle("off", !el.value.trim()); },
      save() {
        const name = document.getElementById("v2-name").value.trim();
        if (!name) return;
        const c = V().create, base = App.char(c.result || 1);
        const id = 9000 + App.S.created.length;
        App.S.created.push({ id, name, cat: "created", thumb: base.thumb, frames: base.frames, premium: false, tags: ["created"] });
        App.S.downloaded.add(id);
        V().create = { step: "form", prompt: "", ref: null, result: null };
        App.toast("Your Shimeji is saved.");
        toCollection("unlocked");
      },
    },
  });

  /* ================================================================ Fusion */
  App.add({
    id: "v2-fusion", group: G, title: "Shimeji Fusion", file: F,
    source: SRC("shimeji/create/ShimejiFusionActivity.kt", "layout/activity_shimeji_fusion.xml", "item_fusion_mascot.xml"),
    notes: "Steps SELECT → FUSING → RESULT. Pick two owned Shimeji (slot 1, slot 2); the footer (cost 100 Credits + Fuse) appears when both are set. Fusing spins the portal/orbit while the Forge API mixes them (refund on failure or content-filter rejection). Result: the new companion; both sources stay in Collection; Show on screen or View in Collection. Nothing owned → \"Download Shimeji first, then fuse them.\"",
    links: ["v2-credits", "v2-collection"],
    states: [["Select", { step: "select" }], ["Pair chosen", { step: "select", pair: [1, 10] }], ["Fusing", { step: "fusing", pair: [1, 10] }], ["Result", { step: "result", pair: [1, 10] }]],
    enter: (pp) => {
      const f = V().fusion;
      if (pp.step) f.step = pp.step;
      if (pp.pair) f.pair = pp.pair.slice();
      if (f.step === "result" && !f.result) f.result = rnd(D.CHARACTERS.filter((x) => x.frames.walk.length > 1)).id;
      if (f.step === "fusing") later(() => { f.result = rnd(D.CHARACTERS.filter((x) => x.frames.walk.length > 1)).id; f.step = "result"; if (App.cur().id === "v2-fusion") App.refresh(); }, 3400);
    },
    render: () => {
      const v = V(), f = v.fusion, [a, b] = f.pair.map((id) => id && App.char(id));
      if (f.step === "fusing") return `
      <div class="v2" style="background:#DCEBFF">
        <div class="v2-scene" style="background-image:url(${A("bg_fusion")})"></div>
        <div style="position:relative;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:0 24px">
          <div class="v2-portal">
            <img class="orbit" src="${A("img_fusion_orbit")}" alt="">
            <img src="${A("img_fusion_portal")}" alt="">
            <img class="a" src="${a.thumb}" alt=""><img class="b" src="${b.thumb}" alt="">
          </div>
          <div class="v2-card" style="margin-top:18px;padding:12px 22px;text-align:center" role="status"><div class="v2-h2">Fusing your Shimeji…</div>
          <div class="v2-body" style="margin-top:2px">${esc(a.name)} + ${esc(b.name)}</div></div>
        </div>
      </div>`;
      if (f.step === "result") {
        const r = App.char(f.result);
        return `
        <div class="v2" style="background:#F1E6FF">
          <div class="v2-scene" style="background-image:url(${A("bg_fusion_result")})"></div>
          <div class="v2-rays" style="top:36%"></div>
          ${top("", { back: false, light: true, right: `<button class="v2-icbtn glass" data-act="done" aria-label="Close" style="color:var(--v2-ink)">${I("x")}</button>` })}
          <div style="position:relative;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 24px">
            <img src="${r.frames.walk[0]}" alt="" style="width:200px;height:200px;object-fit:contain;filter:drop-shadow(0 10px 12px rgba(0,0,0,.35))">
            <div class="v2-card" style="padding:14px 18px">
              <div class="v2-h1">Your new Shimeji is ready!</div>
              <div class="v2-body" style="margin-top:4px">${esc(a.name)} + ${esc(b.name)} made a new companion</div>
              <div class="ll-h cv" style="gap:6px;justify-content:center;margin-top:10px;padding:8px 12px;border-radius:14px;background:#E8F7EF;color:#17734C;font-size:12px;font-weight:600">${I("check", "sm")}Both source Shimeji stay in your Collection</div>
            </div>
          </div>
          <div style="position:relative;padding:0 20px 24px">
            <button class="v2-btn block cyan" data-act="show" style="margin-bottom:12px">${I("screen")}Show on screen</button>
            <button class="v2-btn ghost block" data-act="view">View in Collection</button>
          </div>
        </div>`;
      }
      const mine = owned(), both = a && b, next = !a ? 0 : !b ? 1 : -1;
      const cell = (c, i) => c
        ? `<div class="cell full"><span class="num">${i + 1}</span><img src="${c.thumb}" alt="${esc(c.name)}"><button class="clear" data-act="clear" data-p="${p({ i })}" aria-label="Remove ${esc(c.name)}">${I("x", "sm")}</button></div>`
        : `<div class="cell" style="${next === i ? "border-color:var(--v2-brand);background:#FFFFFF;color:var(--v2-brand)" : ""}"><span class="num">${i + 1}</span>${I("plus")}</div>`;
      return `
      <div class="v2" style="background:#DCEBFF">
        <div class="v2-scene" style="background-image:url(${A("bg_fusion")})"></div>
        ${top("Shimeji Fusion", { right: wallet() })}
        <div style="position:relative;text-align:center;padding:0 24px">
          <div class="v2-h3">Your Fusion Pair</div>
          <div class="v2-body" style="font-size:12px;margin-top:2px">${next === 0 ? "Tap a character to fill Slot 1" : next === 1 ? "Tap a character to fill Slot 2" : "Both Shimeji stay in your Collection"}</div>
        </div>
        <div class="v2-pair" style="position:relative">${cell(a, 0)}<span class="v2-plus">${I("plus", "sm")}</span>${cell(b, 1)}</div>
        <div class="v2-sheet-dark" style="position:relative;flex:1;min-height:0;display:flex;flex-direction:column;color:var(--v2-ink)">
          <div class="v2-h3" style="padding:0 16px 10px">${next === 1 ? "Choose your second Shimeji" : next === 0 ? "Choose your first Shimeji" : "Your Shimeji"}</div>
          <div class="v2-scroll" style="padding-bottom:12px">${mine.length
            ? `<div class="v2-grid">${mine.map((c) => { const n = f.pair.indexOf(c.id); return tile(c, { act: "pick", sel: n >= 0, n: n + 1 }); }).join("")}</div>`
            : `<div class="v2-body v2-center" style="padding:30px 24px">Download Shimeji first, then fuse them.</div>`}</div>
          ${both ? `
          <div class="ll-h cv" style="gap:12px;padding:12px 16px 18px;border-top:1px solid var(--stroke-hairline)">
            <div><div class="v2-cap">Fusion cost</div><div class="v2-h3 ll-h cv" style="gap:4px;color:var(--v2-energy-dark)">${I("bolt", "sm")}${COST} Credits</div></div>
            <button class="v2-btn cyan w1" data-act="fuse">Fuse Shimeji</button>
          </div>` : ""}
        </div>
      </div>`;
    },
    actions: {
      pick(el) {
        const f = V().fusion, id = JSON.parse(el.dataset.p).id, i = f.pair.indexOf(id);
        if (i >= 0) f.pair[i] = null;
        else if (!f.pair[0]) f.pair[0] = id;
        else if (!f.pair[1]) f.pair[1] = id;
        else App.toast("Remove one first");
        App.refresh();
      },
      clear(el) { V().fusion.pair[JSON.parse(el.dataset.p).i] = null; App.refresh(); },
      fuse() { if (!spend(COST)) { App.toast("Not enough credits for fusion."); return App.go("v2-credits"); } App.go("v2-fusion", { step: "fusing" }, { replace: true }); },
      show() { const f = V().fusion, S = App.S; S.downloaded.add(f.result); S.onScreen = [f.result].concat(S.onScreen.filter((x) => x !== f.result)).slice(0, S.slots); V().fusion = { step: "select", pair: [null, null], result: null }; toCollection("onscreen"); },
      view() { const f = V().fusion; App.S.downloaded.add(f.result); V().fusion = { step: "select", pair: [null, null], result: null }; toCollection("unlocked"); },
      done() { V().fusion = { step: "select", pair: [null, null], result: null }; App.back(); },
    },
  });

  /* ================================================================ Buy Credits */
  App.add({
    id: "v2-credits", group: G, title: "Buy Credits", file: F,
    source: SRC("shimeji/credits/BuyCreditsActivity.kt", "layout/activity_buy_credits.xml", "item_credit_pack.xml"),
    notes: "Three consumable packs (200 $0.99 · 600 $2.99 HOT · 1000 $4.99, Figma 4864-256). Continue · price buys the selected pack (+N Credits added). Premium plans also grant +50 (weekly) / +200 (yearly) / +500 (lifetime).",
    links: ["iap"],
    render: () => {
      const v = V(), sel = PACKS.find((x) => x.credits === v.pack);
      return `
      <div class="v2">
        ${top("Buy Credits")}
        <div class="v2-scroll" style="padding-bottom:20px">
          <div class="v2-card" style="margin:4px 16px 22px;padding:16px;display:flex;align-items:center;gap:12px;background:linear-gradient(120deg,#FFF3D6,#FFFFFF)">
            <span style="width:52px;height:52px;border-radius:18px;display:grid;place-items:center;background:var(--v2-energy);color:#FFFFFF;box-shadow:0 4px 0 var(--v2-energy-dark)">${I("bolt")}</span>
            <div class="w1"><div class="v2-cap">Your balance</div><div class="v2-h1">${v.wallet} Credits</div></div>
          </div>
          <div class="v2-packs" role="radiogroup" aria-label="Credit packs">${PACKS.map((k) => `
            <div class="v2-card sm v2-pack v2-tap ${v.pack === k.credits ? "sel" : ""}" role="radio" aria-checked="${v.pack === k.credits}" data-act="pack" data-p="${p({ c: k.credits })}">
              ${k.badge ? `<span class="v2-badge">${k.badge}</span>` : ""}
              <img src="${A("img_credit_pack_" + k.credits)}" alt="">
              <div class="v2-h3">${k.credits}</div><div class="v2-cap" style="margin-top:-4px">Credits</div>
              <div style="font-size:14px;font-weight:700;color:var(--v2-brand)">${k.price}</div>
            </div>`).join("")}</div>
          <div class="v2-card sm" style="margin:20px 16px 0;padding:12px 14px">
            <div class="v2-h3" style="margin-bottom:6px">What can I do with Credits?</div>
            <div class="ll-h cv v2-body" style="gap:8px">${I("wand", "sm")}Create a Shimeji with AI · ${COST}</div>
            <div class="ll-h cv v2-body" style="gap:8px;margin-top:4px">${I("sparkle", "sm")}Fuse two Shimeji · ${COST}</div>
            <div class="ll-h cv v2-body" style="gap:8px;margin-top:4px">${I("bolt", "sm")}Speed up a Mystery Egg · ${EGG.boostCost}</div>
          </div>
          ${App.S.premium ? "" : `<button class="v2-card sm ll-h cv v2-tap" data-go="iap" style="margin:12px 16px 0;padding:12px 14px;gap:10px;width:calc(100% - 32px);text-align:left">
            <span style="color:var(--v2-energy)">${I("crown")}</span><span class="w1 v2-body" style="color:var(--v2-ink)">Premium adds <b>+50 / +200 / +500</b> Credits</span>${I("chev")}</button>`}
        </div>
        <div style="padding:12px 16px 20px;background:var(--v2-bg)"><button class="v2-btn block" data-act="buy">Continue · ${sel.price}</button></div>
      </div>`;
    },
    actions: {
      pack(el) { V().pack = JSON.parse(el.dataset.p).c; App.refresh(); },
      buy() { const v = V(); v.wallet += v.pack; App.toast(`+${v.pack} Credits added`); App.back(); },
    },
  });

  /* ================================================================ Quick Size */
  App.add({
    id: "v2-quick-size", group: G, title: "Quick Size", kind: "sheet", bare: true, file: F, host: "v2-collection", sheetBg: "#FFFFFF",
    source: SRC("shimeji/main/QuickSizeDialog.kt", "layout/dialog_quick_size.xml"),
    notes: "Tap a Shimeji in an on-screen slot. The slider maps SIZE_MULTIPLIER 0.5–2.1; the running ShimejiService resizes live; Apply now saves. Replaces the size/speed block that 1.5.12 removed from Details.",
    links: [],
    demo: { id: 1 },
    render: (pp) => {
      const c = App.char(pp.id || App.S.onScreen[0] || 1), s = V().size;
      const pct = ((s - 0.5) / 1.6) * 100;
      return `
      <div class="v2 v2-qs" style="background:none"><div class="v2-sheet">
        <div class="grab"></div>
        <div class="ll-h cv" style="gap:12px;margin-bottom:12px">
          <span style="width:48px;height:48px;border-radius:16px;display:grid;place-items:center;background:var(--v2-brand-soft)"><img src="${c.thumb}" alt="" style="width:40px;height:40px;object-fit:contain"></span>
          <div class="w1"><div class="v2-h2">${esc(c.name)}</div><div class="v2-cap">On screen now</div></div>
          <span class="v2-badge" style="background:var(--v2-cyan);height:28px;font-size:13px" id="v2-sz">${s.toFixed(1)}×</span>
        </div>
        <div class="preview"><img id="v2-szimg" src="${c.thumb}" alt="" style="width:${56 * s}px;height:${56 * s}px"></div>
        <div class="ll-h cv" style="gap:10px;margin-top:10px">
          <span class="v2-cap">S</span>
          <input type="range" min="0.5" max="2.1" step="0.1" value="${s}" data-act="size" aria-label="Size" style="--p:${pct}%">
          <span class="v2-cap" style="font-size:14px">L</span>
        </div>
        <button class="v2-btn block cyan" data-act="apply" style="margin-top:12px">Apply now</button>
      </div></div>`;
    },
    actions: {
      size(el) { const s = +el.value; V().size = s; el.style.setProperty("--p", ((s - 0.5) / 1.6) * 100 + "%"); document.getElementById("v2-sz").textContent = s.toFixed(1) + "×"; const im = document.getElementById("v2-szimg"); im.style.width = im.style.height = 56 * s + "px"; },
      apply() { App.toast(`Size ${V().size.toFixed(1)}× applied`); App.close(); },
    },
  });

  /* ================================================================ Welcome Back */
  App.add({
    id: "v2-welcome", group: G, title: "Welcome Back", file: F,
    source: SRC("ui/component/welcomeback/WelcomeBackActivity.kt", "WelcomeBackOpenActivity.kt", "layout/activity_welcomback.xml"),
    notes: "Shown when the app returns from the background (after the welcome-back cooldown, time_welcome_back_cooldown = 10 s) with a native ad (layout_native_welcome). 1.5.12 keeps Continue visible even when no ad loads. Deleted from 1.6.0 in 82a83f3 (ads lib + CloudX): only the placement and cooldown keys remain.",
    links: ["v2-home"],
    render: () => `
      <div class="v2" style="background:linear-gradient(180deg,#F3E6FF,#FFFFFF 55%)">
        <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 28px">
          <img src="${A("ic_welcome_back")}" alt="" style="width:180px;height:180px;object-fit:contain;animation:v2-float 2.4s ease-in-out infinite">
          <div class="v2-h1" style="margin-top:12px">Welcome back!</div>
          <div class="v2-body" style="margin-top:4px">Continue using the app</div>
        </div>
        ${App.S.ads && !App.S.premium ? `<div style="padding:0 16px 12px">${adNative("medium")}</div>` : ""}
        <div style="padding:0 20px 24px"><button class="v2-btn block" data-back>Continue</button></div>
      </div>`,
  });
})();

/*
 * Shared UI builders. Each returns an HTML string so screens stay plain template literals.
 * Interaction is wired by data-attributes handled in app.js:
 *   data-go="screenId"        push a screen        data-p='{"id":3}'  params (JSON)
 *   data-open="overlayId"     open a sheet/dialog  data-back / data-close
 *   data-act="name"           call screen.actions[name](el, event)
 *   data-toast="text"         show a toast
 */
(function () {
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const p = (obj) => esc(JSON.stringify(obj));

  // _Nsdp / _Nssp → CSS length (1 sdp = --sdp on the 360 dp phone)
  const sd = (n) => `calc(${n} * var(--sdp))`;
  const len = (v) => (typeof v === "number" ? v + "px" : v);
  const wh = (size) => (Array.isArray(size) ? [len(size[0]), len(size[1])] : [len(size), len(size)]);

  // A drawable from assets/icons. `tint` (app:tint / drawableTint) masks the vector over that colour.
  const icon = (name, size = 24, cls = "", tint = "") => tint
    ? `<i class="ic ic-t ${cls}" style="width:${wh(size)[0]};height:${wh(size)[1]};-webkit-mask-image:url(assets/icons/${name}.svg);mask-image:url(assets/icons/${name}.svg);background:${tint}"></i>`
    : `<img class="ic ${cls}" src="assets/icons/${name}.svg" style="width:${wh(size)[0]};height:${wh(size)[1]}" alt="">`;
  const img = (file, cls = "", style = "") => `<img class="${cls}" src="assets/img/${file}" style="${style}" alt="">`;

  const toolbar = (title, { back = true, right = "", backAct = "" } = {}) => `
    <div class="tb">
      ${back ? `<button class="icbtn" ${backAct ? `data-act="${backAct}"` : "data-back"} aria-label="Back">${icon("ic_back", 24)}</button>` : `<span style="width:8px"></span>`}
      <div class="tb-title">${esc(title)}</div>
      ${right}
    </div>`;

  function charStatus(c) {
    const S = App.S;
    if (S.downloaded.has(c.id)) return "downloaded";
    if (c.premium && !S.premium && !S.unlocked.has(c.id)) return "premium";
    return "remote";
  }

  /*
   * list_element.xml, bound like MascotsAdapter.ViewHolder.bind():
   * in team → "Select" (status_avaiable); otherwise "Unlock" + ic_lock when it can't be downloaded,
   * else "Download" + ic_download. Selection mode hides the status; selected → rounded_background_dialog_8, alpha 0.8.
   * The tile fills its parent cell (CategoryItemAdapter sets width = parent / 3).
   */
  function charTile(c, { selectable = false, selected = false, showStatus = true } = {}) {
    const st = charStatus(c);
    const fav = App.S.favorites.has(c.id);
    const status = !showStatus || selectable ? "" : st === "downloaded"
      ? `<div class="d-rounded_background_unlock k-b" style="padding:${sd(6)} ${sd(4)};text-align:center;font-size:${sd(7)};color:#FFFFFF">Select</div>`
      : `<div class="d-rounded_background_download k-b" style="position:relative;padding:${sd(6)} ${sd(4)};text-align:center;font-size:${sd(7)};color:var(--brand-primary)">
           <img src="assets/icons/${st === "premium" ? "ic_lock" : "ic_download"}.svg" alt="" style="position:absolute;left:${sd(4)};top:50%;width:14px;height:14px;transform:translateY(-50%)">
           <span style="padding-left:calc(14px + ${sd(4)})">${st === "premium" ? "Unlock" : "Download"}</span>
         </div>`;
    return `
      <div class="and" style="position:relative" data-act="tapChar" data-id="${c.id}">
        <div class="${selectable && selected ? "d-rounded_background_dialog_8" : "d-rounded_background_dialog_4"} ll-v" style="margin:${sd(4)};padding:${sd(8)};cursor:pointer;${selectable && selected ? "opacity:.8" : ""}">
          <div style="position:relative;aspect-ratio:1;padding:${sd(12)};box-sizing:border-box">
            <img src="${c.thumb}" alt="" style="width:100%;height:100%;object-fit:contain">
            <span class="d-bg_favorite_circle" data-act="toggleFav" data-id="${c.id}" style="position:absolute;top:0;right:0;margin:${sd(2)};width:${sd(18)};height:${sd(18)};padding:${sd(4)};box-sizing:border-box;box-shadow:0 1px 3px rgba(0,0,0,.25)">
              <img src="assets/icons/${fav ? "ic_heart_filled" : "ic_heart_outline"}.svg" alt="" style="width:100%;height:100%;object-fit:contain">
            </span>
          </div>
          <div class="k-sb line1" style="text-align:center;font-size:${sd(10)};color:var(--text-primary)">${esc(c.name)}</div>
          ${status}
        </div>
        ${selected ? `<img src="assets/icons/ic_selected.svg" alt="" style="position:absolute;top:0;right:0;width:28px;height:28px">` : ""}
      </div>`;
  }

  // layout_native_* : AdMob native (headline / body / media / CTA + "Ad" badge)
  function adNative(size = "medium", { cta = "Install" } = {}) {
    const media = size === "large" || size === "full";
    return `
      <div class="ad ad-${size}" data-toast="Native ad (${size}) — real fill comes from AdMob/Meta">
        <div class="ad-row">
          <div class="ad-icon"></div>
          <div style="min-width:0;flex:1">
            <div class="ad-h clamp1"><span class="ad-badge">Ad</span>Sponsored app</div>
            <div class="ad-b clamp1">Native ad · layout_native_${size === "small" ? "language_small" : size === "large" ? "language_full" : "home"}</div>
          </div>
          ${size === "small" ? `<button class="btn sm" style="min-height:30px">${cta}</button>` : ""}
        </div>
        ${media ? `<div class="ad-media">MediaView 16:9</div>` : ""}
        ${size !== "small" ? `<button class="ad-cta">${cta}</button>` : ""}
      </div>`;
  }
  const adBanner = () => `
    <div class="ad-banner" data-toast="Banner / collapsible banner ad">
      <div class="ad-icon"></div>
      <div><b>Sponsored</b><span class="ad-badge">Ad</span> Banner 320×50</div>
      <span class="ad-go">Open</span>
    </div>`;

  // item_detail_setting / bg_group_setting + SeekBar
  const seekRow = (label, value, { act = "seek", key = "", suffix = "" } = {}) => `
    <div class="group" style="padding:var(--s10) var(--s14) var(--s4)">
      <div class="row" style="justify-content:space-between">
        <span class="semi" style="font-size:var(--t-body)">${esc(label)}</span>
        ${suffix ? `<span class="t-caption" data-out="${key}">${suffix}</span>` : ""}
      </div>
      <input type="range" class="seek" min="0" max="100" value="${value}" style="--p:${value}%" data-act="${act}" data-key="${key}">
    </div>`;

  // SeekBar @style/CustomSeekBar (android:padding from the layout)
  const sb = (key, max, value, { act = "sb", pad = 10 } = {}) =>
    `<input type="range" class="sb" min="0" max="${max}" value="${value}" data-act="${act}" data-key="${key}" style="--p:${(value / max) * 100}%;padding:${pad}px;height:calc(24 * var(--sdp) + ${2 * pad}px)">`;
  const sw = (on, act, cls = "") => `<button class="sw ${cls} ${on ? "on" : ""}" data-act="${act}" aria-pressed="${on}"></button>`;
  const loader = (text = "") => `<div class="loader"><img src="assets/sprites/skins/mooshi/w1.webp" alt="">${text ? `<div class="t-caption">${esc(text)}</div>` : ""}</div>`;

  /*
   * NativeAdView layouts, translated from res/layout/layout_native_*.xml.
   * The SDK fills icon, headline, body, media and CTA; the placeholders use the layouts' tools: text.
   */
  const toast = (layout) => `data-toast="Native ad · layout_native_${layout}.xml"`;
  const badge = (mr) => `<span class="nat-ad d-ad_badge_premium" style="margin-right:${mr}px">Ad</span>`;
  const NATIVE = {
    // layout_native_language / _language_2 / _splash: stroke card, icon row, 120–140 dp media, 50 dp CTA
    card: (layout, media) => `
      <div class="nat d-ad_bg_premium_card" ${toast(layout)} style="padding:14px 16px">
        <div class="ll-h cv">
          <i class="nat-icon" style="width:44px;height:44px"></i>
          <div class="ll-v w1" style="margin-left:12px">
            <div class="ll-h cv">${badge(8)}<span class="w1 k-b" style="font-size:14px;color:var(--text-primary)">App Name</span></div>
            <div class="k-r" style="margin-top:6px;font-size:11px;color:var(--text-secondary)">Description</div>
          </div>
        </div>
        <div class="nat-media" style="height:${media}px;margin-top:10px">MediaView</div>
        <div class="nat-cta d-cta_gradient_blue" style="height:50px;margin-top:12px;font-size:15px">Install Now</div>
      </div>`,
    // layout_native_language_small: one row, 36 dp CTA, no media
    language_small: () => `
      <div class="nat d-ad_bg_premium_card ll-h cv" ${toast("language_small")} style="min-height:68px;padding:10px 12px">
        <i class="nat-icon" style="width:44px;height:44px"></i>
        <div class="ll-v w1" style="margin-left:8px">
          <div class="ll-h cv">${badge(5)}<span class="w1 k-b line1" style="font-size:13px;color:var(--text-primary)">App Name</span></div>
          <div class="k-r line1" style="font-size:11px;color:var(--text-secondary)">Description</div>
        </div>
        <div class="nat-cta d-cta_gradient_blue" style="height:36px;min-width:72px;padding:0 12px;margin-left:8px;font-size:13px">Install</div>
      </div>`,
    // layout_native_on_boarding: footer strip, text + 200×120 media side by side, 46 dp CTA
    on_boarding: () => `
      <div class="nat d-ad_bg_onboarding_footer" ${toast("on_boarding")} style="padding:6px 8px;overflow:hidden">
        <div class="ll-h cv">
          <i class="nat-icon" style="width:44px;height:44px"></i>
          <div class="ll-v w1" style="margin-left:12px;padding-right:8px">
            <div class="ll-h cv">${badge(8)}<span class="w1 k-b lines2" style="font-size:13px;color:var(--text-primary)">App Name</span></div>
            <div class="k-r lines3" style="margin-top:6px;font-size:11px;color:var(--text-secondary)">Description</div>
          </div>
          <div class="nat-media" style="width:200px;height:120px;flex-shrink:0">MediaView</div>
        </div>
        <div class="nat-cta d-cta_gradient_blue" style="height:46px;margin-top:12px;font-size:14px">Install Now</div>
      </div>`,
    // layout_native_home (1.5.12): 219×120 dp MediaView + text column with a 34 dp CTA
    home: () => `
      <div class="nat d-ad_bg_premium_card ll-h cv" ${toast("home")} style="padding:12px">
        <div class="nat-media" style="width:219px;height:120px;flex-shrink:1;min-width:0">MediaView</div>
        <div class="ll-v w1" style="margin-left:12px">
          <div class="ll-h cv">${badge(5)}<span class="w1 k-sb lines2" style="font-size:14px;color:var(--text-primary)">App Headline</span></div>
          <div class="k-r lines2" style="margin-top:3px;font-size:12px;color:var(--text-secondary)">Ad description body text</div>
          <div class="nat-cta d-cta_gradient_blue k-sb" style="height:34px;margin-top:8px;padding:0 16px;font-size:12px;font-weight:600">Install</div>
        </div>
      </div>`,
    // layout_native_home_collapse (AdsManager.bindCollapsibleNative): expanded panel with a chevron (bbl_btn_native_collapse);
    // collapsed = the one-row bbl_ll_collapse
    home_collapse: (collapsed) => `
      <div class="nat" ${collapsed ? toast("home_collapse") : ""} style="background:var(--surface)">
        <div class="d-bg_native_full_panel ll-v" style="padding:8px">
          ${collapsed ? `
            <div class="ll-h cv" style="min-height:50px;padding:5px 0;box-sizing:border-box">
              <i class="nat-icon" style="width:44px;height:44px"></i>
              <div class="ll-v w1" style="margin-left:8px">
                <div class="ll-h cv">${badge(5)}<span class="w1 k-b line1" style="font-size:13px;color:var(--text-primary)">App Name</span></div>
                <div class="k-r line1" style="font-size:11px;color:var(--text-secondary)">Description</div>
              </div>
              <div class="nat-cta d-cta_gradient_blue" style="height:36px;min-width:72px;padding:0 12px;margin-left:8px;font-size:13px">Install</div>
            </div>` : `
            <div style="position:relative">
              <div class="nat-media" style="height:120px">MediaView</div>
              <img src="assets/icons/bbl_ic_chevron_down.svg" alt="Collapse" data-act="natCollapse" style="position:absolute;top:10px;right:10px;width:24px;height:24px;cursor:pointer">
            </div>
            <div class="ll-h cv" style="margin-top:10px">
              <i class="nat-icon" style="width:44px;height:44px"></i>
              <div class="ll-v w1" style="margin-left:12px">
                <div class="ll-h cv">${badge(8)}<span class="w1 k-b" style="font-size:14px;color:var(--text-primary)">App Name</span></div>
                <div class="k-r" style="margin-top:6px;font-size:11px;color:var(--text-secondary)">Description</div>
              </div>
            </div>
            <div class="nat-cta d-cta_gradient_blue" style="height:50px;margin-top:12px;font-size:15px">Install Now</div>`}
        </div>
      </div>`,
    // layout_native_dialog (download / premium / slot sheets): headline row, 56 dp icon + 120 dp media, 50 dp CTA
    dialog: () => `
      <div class="nat d-ad_bg_onboarding_footer" ${toast("dialog")} style="padding:12px;overflow:hidden">
        <div class="ll-h cv" style="padding-right:24px">${badge(8)}<span class="w1 k-sb line1" style="font-size:14px;color:var(--text-primary)">TikTok</span></div>
        <div class="ll-h cv" style="margin-top:8px">
          <i class="nat-icon" style="width:56px;height:56px"></i>
          <div class="nat-media w1" style="height:120px;margin-left:8px">MediaView</div>
        </div>
        <div class="nat-cta d-cta_gradient_blue" style="height:50px;margin-top:12px;font-size:15px">Download</div>
      </div>`,
    // native_daily (daily gift dialog): text column + 200×90 media, 46 dp CTA
    daily: () => `
      <div class="nat d-ad_bg_onboarding_footer" data-toast="Native ad · native_daily.xml" style="padding:0 8px;overflow:hidden">
        <div class="ll-h cv">
          <div class="ll-v w1" style="margin-left:12px;padding-right:8px">
            <div class="ll-h cv">${badge(8)}<span class="w1 k-b lines2" style="font-size:13px;color:var(--text-primary)">App Name</span></div>
            <div class="k-r lines3" style="margin-top:6px;font-size:11px;color:var(--text-secondary)">Description</div>
          </div>
          <div class="nat-media" style="width:200px;height:90px;flex-shrink:0">MediaView</div>
        </div>
        <div class="nat-cta d-cta_gradient_blue" style="height:46px;font-size:14px">Install Now</div>
      </div>`,
    // layout_native_full_closable: full-height page, header row, media fills, close appears when loaded
    full_closable: (close) => `
      <div class="nat ll-v" ${toast("full_closable")} style="position:absolute;inset:0;background:var(--surface-sunken)">
        <div class="ll-h cv" style="background:var(--surface);padding:10px 12px">
          <i class="nat-icon" style="width:56px;height:56px;border:2px solid var(--surface)"></i>
          <div class="ll-v w1" style="margin-left:12px">
            <div class="ll-h cv">${badge(5)}<span class="w1 k-b line1" style="font-size:15px;color:var(--text-primary)">App Name</span></div>
            <div class="k-r lines2" style="margin-top:3px;font-size:12px;color:var(--text-secondary)">Description</div>
          </div>
        </div>
        <div class="nat-media w1" style="min-height:120px;background-color:var(--surface-sunken)">MediaView</div>
        <div class="nat-cta d-cta_gradient_blue" style="height:50px;margin:12px 16px;font-size:16px">Install Now</div>
      </div>
      ${close ? `<span class="admob-close-wrap" data-act="${close}" style="top:12px;right:12px;width:24px;height:24px"><i class="admob-close"></i></span>` : ""}`,
  };
  function nat(layout, opt = {}) {
    if (layout === "language" || layout === "language_2") return NATIVE.card(layout, 120);
    if (layout === "splash") return NATIVE.card(layout, 140);
    return NATIVE[layout](layout === "home_collapse" ? opt.collapsed : opt.close);
  }

  /*
   * ShimejiLoadingView: plays assets/loading/loading.json (image layers only) on a canvas.
   * The `intro` marker plays once, then `jump_loop` repeats, at 30 fps — same as the widget.
   */
  const Loading = { data: null, imgs: {}, started: false };
  const loading = (style = "") => `<canvas class="shimeji-loading" width="924" height="329" style="${style}" role="img" aria-label="Loading"></canvas>`;
  function kf(prop, t) {
    if (!prop) return null;
    if (!prop.a) return prop.k;
    const ks = prop.k;
    let i = ks.length - 1;
    while (i > 0 && ks[i].t > t) i--;
    const a = ks[i], b = ks[i + 1];
    if (!b || a.h || t <= a.t) return a.s;
    const r = (t - a.t) / (b.t - a.t);
    return a.s.map((v, j) => v + (b.s[j] - v) * r);
  }
  function drawLoading(cv, f) {
    const d = Loading.data, c = cv.getContext("2d");
    c.clearRect(0, 0, 924, 329);
    for (let li = d.layers.length - 1; li >= 0; li--) {
      const l = d.layers[li];
      if (f < l.ip || f >= l.op) continue;
      const im = Loading.imgs[l.refId];
      if (!im || !im.complete) continue;
      const ks = l.ks, p = kf(ks.p, f), a = kf(ks.a, f) || [0, 0], s = kf(ks.s, f) || [100, 100];
      const r = +(kf(ks.r, f) || 0), o = +(kf(ks.o, f) ?? 100);
      c.save();
      c.globalAlpha = Math.max(0, Math.min(1, o / 100));
      c.translate(p[0], p[1]); c.rotate(r * Math.PI / 180); c.scale(s[0] / 100, s[1] / 100); c.translate(-a[0], -a[1]);
      c.drawImage(im, 0, 0);
      c.restore();
    }
  }
  function startLoading() {
    if (Loading.started) return;
    Loading.started = true;
    fetch("assets/loading/loading.json").then((r) => r.json()).then((d) => {
      Loading.data = d;
      d.assets.forEach((a) => { if (a.p) { const im = new Image(); im.src = "assets/loading/images/" + a.p; Loading.imgs[a.id] = im; } });
      const intro = d.markers.find((m) => m.cm === "intro"), loop = d.markers.find((m) => m.cm === "jump_loop");
      const tick = () => {
        const now = performance.now();
        document.querySelectorAll("canvas.shimeji-loading").forEach((cv) => {
          if (!cv._t0) cv._t0 = now;
          let f = ((now - cv._t0) / 1000) * d.fr;
          if (f >= intro.dr + loop.dr) f = loop.tm + ((f - intro.dr) % loop.dr);
          drawLoading(cv, Math.floor(f));
        });
      };
      setInterval(tick, 1000 / d.fr); // the file's 30 fps
    });
  }
  startLoading();

  /*
   * 1.5.12 helpers.
   * s("name", a, b): @string/name from js/strings.js (res/values/strings.xml), %1$s / %2$d / %s / %d filled in order.
   * c("name"): @color/name → var(--c-name) from css/colors.css.
   * dp(n): plain dp/sp value. pct(n): n % of the parent.
   */
  const s = (name, ...args) => {
    let t = (window.STR || {})[name];
    if (t == null) return name;
    if (Array.isArray(t)) return t;
    let i = 0;
    t = t.replace(/%(\d+\$)?[sd]/g, (m, pos) => { const v = pos ? args[parseInt(pos) - 1] : args[i++]; return v == null ? m : v; });
    return t.replace(/%%/g, "%");
  };
  const c = (name) => `var(--c-${name})`;
  const se = (name, ...args) => esc(s(name, ...args)).replace(/\n/g, "<br>");

  /*
   * Figma canvases (1.5.12): a ConstraintLayout with app:layout_constraintDimensionRatio="a:b" and both sizes 0dp,
   * so it is the largest a:b box that fits its parent, placed by its vertical bias. Its children are pinned to all four
   * sides with layout_constraintWidth_percent, DimensionRatio "H,x:y" and horizontal / vertical bias:
   *   canvas(a, b, html, { vb, base })     the canvas; --u = canvas width / base (the activities' "Figma px × scale")
   *   at({ w, r: [x, y], hb, vb })         a child: w = width_percent, r = ratio, biases (default 0.5)
   *   at({ w, r, top: "27.06%" })          a child whose top sits on a Guideline (percent of the parent height)
   *   box(style, html)                     a nested ConstraintLayout: a size container so its own children use at()
   *   fz(n) / u(n)                         n Figma px as font-size / as a length (n × --u)
   * cqw / cqh resolve against the nearest canvas or box.
   */
  const canvas = (a, b, html, { vb = 0.5, base = a, style = "", cls = "" } = {}) => {
    const w = `min(100cqw, 100cqh * ${a} / ${b})`;
    return `<div class="cvw" style="${style}"><div class="cvc ${cls}" style="--u:calc(${w} / ${base});width:${w};height:calc(${w} * ${b} / ${a});left:calc((100cqw - ${w}) / 2);top:calc(${vb} * (100cqh - ${w} * ${b} / ${a}))">${html}</div></div>`;
  };
  const at = ({ w = 1, r = null, h = null, hb = 0.5, vb = 0.5, top = null, left = null, extra = "" } = {}) => {
    const W = `${w} * 100cqw`;
    const H = r ? `${W} * ${r[1]} / ${r[0]}` : h != null ? `${h} * 100cqh` : null;
    let st = `position:absolute;width:calc(${W});`;
    if (H) st += `height:calc(${H});`;
    st += `left:${left != null ? left : `calc(${hb} * (100cqw - ${W}))`};`;
    if (top != null) st += `top:${top};`;
    else if (H) st += `top:calc(${vb} * (100cqh - ${H}));`;
    return st + extra;
  };
  const box = (style, html, attrs = "") => `<div class="cvb" style="${style}" ${attrs}>${html}</div>`;
  const u = (n) => `calc(${n} * var(--u))`;
  const fz = (n) => `font-size:calc(${n} * var(--u));`;

  window.UI = { s, se, c, canvas, at, box, u, fz,
    sb, esc, p, sd, icon, img, toolbar, charTile, charStatus, adNative, adBanner, seekRow, sw, loader, nat, loading };
})();

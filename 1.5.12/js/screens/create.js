/* Create / edit a custom character: editor → action frames sheet → draw */
(function () {
  const { esc, p, sd, icon, adBanner, nat } = UI;
  const D = window.DATA;
  const F = "create.js";
  // SpriteUtil: each animation plays these sprite indices (frames are shared by index across animations)
  const ACTIONS = [
    ["Walk", [0, 1, 0, 2]], ["Dragging", [4, 5, 6, 7]], ["Jump", [21]], ["Falling", [3]], ["Climb Wall", [11, 12, 13]],
    ["Climb Ceiling", [22, 23, 24]], ["Bounce", [17, 18]], ["Wink", [14, 16]], ["Sit", [10]], ["Sit Dangle Legs", [30, 31]],
    ["Sprawl", [20]], ["Creep", [19, 20]], ["Sit Look Up", [25]], ["Trip", [17, 18, 19]],
  ];
  const uniq = (a) => [...new Set(a)];
  // Prototype sprites only have a few poses: map each sprite index to the closest one.
  const poseOf = (i) => (i === 0 || i === 14 || i === 16 ? "stand" : i <= 2 ? "walk" : i <= 7 || i === 21 ? "air" : i === 10 || i === 25 || i >= 30 ? "sit"
    : (i >= 11 && i <= 13) || (i >= 22 && i <= 24) ? "climb" : i <= 18 ? "tumble" : "dizzy");
  const frameFor = (c, i) => { const f = c.frames[poseOf(i)]; return Array.isArray(f) ? f[i % f.length] : f; };

  const draft = () => {
    const S = App.S;
    if (!S.draft) S.draft = { name: "", baseId: null, frames: {} };
    return S.draft;
  };
  const hasFrames = (d) => Object.values(d.frames).some(Boolean);

  /* ---------- Editor: activity_mascot_editor.xml + item_editor_action.xml ---------- */
  App.add({
    id: "editor", group: "Create", title: "Edit Character", file: F, path: ["home", "editor"],
    source: ["layout/activity_mascot_editor.xml", "layout/item_editor_action.xml", "shimeji/detail/MascotEditorActivity.kt", "shimeji/detail/EditorActionsAdapter.kt", "shimeji/mascot/SpriteUtil.java"],
    notes: "Name field (bg_search, ic_edit tinted brand), then one tile per SpriteUtil animation (14). A tile shows the first frame it has, or ic_add_small; tapping it opens the Action Frames sheet. Save (btn_primary) is disabled until a frame exists; saving without a name or without a complete animation shows a message dialog. Leaving with changes asks to discard.",
    links: ["sheet-frames", "dlg-unsaved", "dlg-error", "detail"],
    enter: (pp) => {
      App.S.natCollapsed = false;
      const d = draft();
      if (pp.id && d.baseId !== pp.id) {
        const c = App.char(pp.id);
        d.baseId = pp.id; d.name = c.name; d.frames = {};
        ACTIONS.forEach(([, idx]) => idx.forEach((i) => { d.frames[i] = frameFor(c, i); }));
      }
      if (!pp.id && d.baseId) App.S.draft = null;
    },
    render: () => {
      const S = App.S;
      const d = draft();
      const ok = hasFrames(d);
      return `
      <div class="and ll-v" style="position:relative;flex:1;min-height:0">
        <div class="ll-h" style="align-items:flex-start;padding:${sd(12)} ${sd(8)}">
          <span data-act="leave" style="width:${sd(24)};height:${sd(24)};cursor:pointer">${icon("ic_back", "100%")}</span>
          <span class="k-b" style="margin-left:${sd(12)};font-size:${sd(16)};color:#000">Edit Character</span>
        </div>
        <div class="d-bg_search ll-h cv" style="margin:${sd(8)} ${sd(8)} 0;padding:${sd(12)}">
          <input id="ed-name" class="k-r w1" data-act="name" placeholder="Enter character name" value="${esc(d.name)}"
            style="min-width:0;border:0;outline:0;background:transparent;font:inherit;font-size:${sd(14)};color:#000">
          ${icon("ic_edit", 16, "", "var(--brand-primary)")}
        </div>
        <div class="scroll" style="flex:1;min-height:0;margin-top:${sd(16)}">
          <div class="d-rounded_background_main" style="min-height:100%;padding:${sd(16)};box-sizing:border-box">
            <div class="k-sb" style="font-size:${sd(14)};color:#000">Add animation</div>
            <div class="k-m" style="font-size:${sd(10)};color:var(--text-secondary)">You can start using your Character after completing just one</div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);margin-top:${sd(16)}">
              ${ACTIONS.map(([name, idx], k) => {
                const f = idx.map((i) => d.frames[i]).find(Boolean);
                return `
                <div class="ll-v" data-open="sheet-frames" data-p='${p({ k })}' style="padding:${sd(4)};cursor:pointer">
                  <div class="d-bg_character_large" style="display:grid;place-items:center;aspect-ratio:1;overflow:hidden">
                    ${f ? `<img src="${f}" alt="" style="width:100%;height:100%;object-fit:contain">` : `<img src="assets/icons/ic_add_small.svg" alt="" style="width:51px;height:51px">`}
                  </div>
                  <span class="k-sb" style="text-align:center;font-size:${sd(10)};color:rgba(35,26,26,.698)">${name}</span>
                </div>`;
              }).join("")}
            </div>
          </div>
        </div>
        <div style="margin-top:${sd(8)}">
          <div class="d-btn_primary ${ok ? "" : "is-disabled"} k-sb" ${ok ? `data-act="save"` : ""} style="margin:${sd(8)};padding:${sd(8)} ${sd(16)};text-align:center;font-size:${sd(14)};color:${ok ? "var(--surface)" : "var(--brand-primary)"};cursor:${ok ? "pointer" : "default"}">Save</div>
        </div>
        ${S.ads && !S.premium ? `<div style="min-height:70px"></div>
        <div class="nat-slot" style="position:absolute;left:0;right:0;bottom:0">${nat("home_collapse", { collapsed: S.natCollapsed })}</div>` : ""}
      </div>`;
    },
    actions: {
      name(el) { draft().name = el.value; },
      leave() { if (hasFrames(draft()) || draft().name) App.open("dlg-unsaved"); else App.back(); },
      save() {
        const d = draft();
        const S = App.S;
        // MascotEditorActivity.saveMascot: name first, then at least one frame
        if (!d.name.trim()) return App.open("dlg-error", { title: "Enter character name" });
        if (!hasFrames(d)) return App.open("dlg-error", { title: "You can start using your Character after completing just one animation" });
        const thumb = d.frames[0] || Object.values(d.frames).find(Boolean);
        const id = 1000 + S.created.length;
        const at = (i) => d.frames[i] || thumb;
        const frames = { ...D.frames("mooshi"), stand: at(0), walk: [at(1), at(2)], sit: at(10), air: at(21), climb: [at(11), at(12)], tumble: [at(17), at(18)], dizzy: at(20) };
        S.created.push({ id, name: d.name.trim(), cat: "created", thumb, frames, premium: false, tags: ["created"] });
        S.downloaded.add(id);
        S.draft = null;
        App.go("detail", { id }, { replace: true });
        App.toast("Saved to Created");
      },
    },
  });

  /* ---------- Action frames: dialog_editor_action_frames.xml + item_editor_action_frame.xml ---------- */
  let previewTimer = null;
  App.add({
    id: "sheet-frames", group: "Create", title: "Action frames", kind: "sheet", bare: true, sheetBg: "#FAFAFA", file: F, host: "editor", demo: { k: 0 },
    source: ["layout/dialog_editor_action_frames.xml", "layout/item_editor_action_frame.xml", "shimeji/detail/EditorActionsAdapter.kt (showFramesDialog, ActionFramesAdapter)"],
    notes: "BottomSheetDialog (default theme, so the container behind the rounded sheet is the window colorBackground). Header image plays the action's frames every 200 ms. One row per distinct sprite index: \"Frame N\", Upload (gallery + uCrop) and Draw.",
    links: ["draw"],
    render: (pp) => {
      const [name, idx] = ACTIONS[pp.k || 0];
      const d = draft();
      const list = uniq(idx);
      const first = list.map((i) => d.frames[i]).find(Boolean);
      return `
      <div class="and d-rounded_background_main" style="padding:${sd(20)}">
        <div style="position:relative" class="ll-v cv">
          <div class="d-bg_character_large" style="width:40%;aspect-ratio:1;border-radius:12px;overflow:hidden">
            <img id="frames-preview" src="${first || "assets/icons/bg_frame_action.svg"}" alt="" style="width:100%;height:100%;object-fit:${first ? "contain" : "cover"}">
          </div>
          <span class="k-b" style="margin-top:${sd(8)};font-size:${sd(16)};color:#000">${name}</span>
          <span class="k-r" style="margin-top:${sd(4)};text-align:center;font-size:${sd(12)};color:var(--text-secondary)">Put frames in order to make your animation</span>
          <span data-close style="position:absolute;top:0;right:0;width:${sd(24)};height:${sd(24)};padding:${sd(4)};box-sizing:border-box;cursor:pointer">${icon("ic_close", "100%")}</span>
        </div>
        <div style="margin-top:${sd(16)}">
          ${list.map((i) => `
            <div class="ll-h" style="margin:${sd(4)};padding:${sd(8)}">
              <div class="d-bg_character_large" style="flex-shrink:0;width:${sd(60)};height:${sd(60)};padding:${sd(8)};box-sizing:border-box;border-radius:12px;overflow:hidden">
                <img src="${d.frames[i] || "assets/icons/bg_frame_action.svg"}" alt="" style="width:100%;height:100%;object-fit:cover">
              </div>
              <div class="ll-v w1" style="margin-left:${sd(8)}">
                <span class="k-b" style="font-size:${sd(14)};color:#000">Frame ${i}</span>
                <div class="ll-h" style="margin-top:auto">
                  <span class="d-cta_gradient_blue k-sb w1" data-act="upload" data-i="${i}" style="margin-right:${sd(8)};padding:${sd(10)} ${sd(16)};text-align:center;font-size:${sd(10)};color:#FFFFFF;cursor:pointer">Upload</span>
                  <span class="d-btn_secondary k-sb w1" data-go="draw" data-p='${p({ i })}' style="padding:${sd(10)} ${sd(16)};text-align:center;font-size:${sd(10)};color:var(--text-primary);cursor:pointer">Draw</span>
                </div>
              </div>
            </div>`).join("")}
        </div>
      </div>`;
    },
    mount: (root, pp) => {
      clearInterval(previewTimer);
      const imgs = uniq(ACTIONS[pp.k || 0][1]).map((i) => draft().frames[i]).filter(Boolean);
      if (imgs.length < 2) return;
      let n = 0;
      previewTimer = setInterval(() => {
        const el = document.getElementById("frames-preview");
        if (!el) return clearInterval(previewTimer);
        el.src = imgs[++n % imgs.length];
      }, 200);
    },
    actions: {
      upload(el) {
        const i = +el.dataset.i;
        draft().frames[i] = frameFor(D.CHARACTERS[(i * 7) % D.CHARACTERS.length], i);
        App.toast("Image picked (gallery + uCrop in the app)");
        App.refresh();
      },
    },
  });

  /* ---------- Draw: activity_mascot_draw.xml + MascotDrawActivity.kt + view/DrawingView.kt ---------- */
  const SZ = 600;                       // DrawingView bitmap (the prototype keeps one persistent canvas)
  const actionOf = (i) => Math.max(0, ACTIONS.findIndex(([, idx]) => idx.includes(i)));
  const hex = (c) => c.toUpperCase();
  const W = {
    cv: null, undo: [], redo: [], tool: "pen", sizeVisible: true,
    pen: 2, eraser: 2,                  // DEFAULT_BRUSH_SIZE 2, MIN 1, MAX 20 (seek max 190 = (20-1)×10)
    color: "#000000", history: ["#00FF00", "#0000FF", "#FF0000"], rotateTools: false,
  };
  const snap = () => W.cv.getContext("2d").getImageData(0, 0, SZ, SZ);
  const push = () => { W.undo.push(snap()); W.redo = []; };
  const paintImage = (src) => new Promise((ok) => {
    const im = new Image();
    im.onload = () => {
      const c = W.cv.getContext("2d");
      const k = Math.min(SZ / im.width, SZ / im.height);   // base bitmap is fit-centred
      c.drawImage(im, (SZ - im.width * k) / 2, (SZ - im.height * k) / 2, im.width * k, im.height * k);
      ok();
    };
    im.src = src;
  });
  function transformCanvas(fn) {
    push();
    const tmp = document.createElement("canvas"); tmp.width = tmp.height = SZ;
    tmp.getContext("2d").drawImage(W.cv, 0, 0);
    const c = W.cv.getContext("2d");
    c.save(); c.clearRect(0, 0, SZ, SZ); fn(c); c.drawImage(tmp, 0, 0); c.restore();
  }
  function fitCanvas(root) {
    const box = root.querySelector("#draw-box");
    if (!box || !W.cv) return;
    const s = Math.max(0, Math.min(box.clientWidth, box.clientHeight));
    W.cv.style.width = W.cv.style.height = s + "px";
    W.cv.style.marginTop = (box.clientHeight - s) * 0.447 + "px";   // layout_constraintVertical_bias 0.447
  }

  const toolItem = (k, label, ic, bold) => {
    const on = W.tool === k;
    const c = on ? "#FFFFFF" : "var(--text-secondary)";
    return `
      <div class="ll-v cv w1" data-act="tool" data-k="${k}" style="cursor:pointer">
        ${ic ? icon(ic, sd(24), "", c) : `<span style="width:${sd(28)};height:${sd(28)};background:url(assets/img/ic_color_wheel.webp) center/100% 100%"></span>`}
        <span class="${bold ? "k-b" : "k-sb"}" style="margin-top:${sd(4)};font-size:${sd(12)};color:${c}">${label}</span>
      </div>`;
  };

  function initDraw(pp) {
      W.cv = document.createElement("canvas");
      W.cv.width = W.cv.height = SZ;
      W.cv.style.cssText = "display:block;background:#FFFFFF;touch-action:none;cursor:crosshair";
      W.undo = []; W.redo = []; W.tool = pp.tool || "pen"; W.sizeVisible = true; W.rotateTools = W.tool === "rotate";
      const base = draft().frames[pp.i || 0];
      if (base) paintImage(base);
  }

  App.add({
    id: "draw", group: "Create", title: "Draw frame", file: F, path: ["home", "editor", "draw"], demo: { i: 0 },
    source: ["layout/activity_mascot_draw.xml", "layout/item_color_history.xml", "shimeji/detail/MascotDrawActivity.kt", "shimeji/detail/view/DrawingView.kt", "shimeji/detail/ColorHistoryAdapter.kt"],
    states: [["Pen", { tool: "pen" }], ["Color", { tool: "color" }], ["Rotate", { tool: "rotate" }]],
    notes: "Title = the animation that uses this sprite index. DrawingView is a white square (left-aligned, vertical bias 0.447) holding the frame passed in as base_bitmap. Pen / Erase toggle the brush-size SeekBar (1–20, default 2); Color shows the history row (wheel → ColorPicker dialog, then green, blue, red); Rotate toggles the rotate/mirror row. Import (only when editing an existing character) opens the frame picker. Save shows INTER_SAVE, then returns the bitmap. Back always asks to discard. This canvas really draws.",
    links: ["dlg-frame-picker", "dlg-draw-discard", "dlg-color-picker", "sheet-frames"],
    enter: initDraw,
    render: (pp) => {
      const S = App.S;
      if (!W.cv) initDraw(pp);
      const [name] = ACTIONS[actionOf(pp.i || 0)];
      const seekVisible = W.tool !== "color" && !W.rotateTools && W.sizeVisible;
      const size = W.tool === "erase" ? W.eraser : W.pen;
      const prog = Math.round((size - 1) * 10);
      return `
      <div class="and ll-v" style="flex:1;min-height:0">
        <div class="ll-v" style="flex:1;min-height:0">
          <div class="ll-h cv" style="height:56px;flex-shrink:0;position:relative;z-index:1">
            <div class="w1"><span data-act="leave" style="display:block;width:56px;height:56px;padding:16px;box-sizing:border-box;cursor:pointer">${icon("ic_back", "100%")}</span></div>
            <span class="d-cta_gradient_blue k-sb" data-act="save" style="margin-right:${sd(8)};padding:${sd(10)} ${sd(16)};font-size:14px;color:#FFFFFF;cursor:pointer">Save</span>
          </div>
          <div class="ll-v" style="flex:1;min-height:0;margin:${sd(16)}">
            <div class="ll-h" style="align-items:flex-start">
              <div class="w1">
                <div class="k-b" style="font-size:${sd(14)};color:#000">${name}</div>
                <div class="k-r" style="font-size:${sd(10)};color:var(--text-secondary)">Draw in the white space below</div>
              </div>
              <span class="ll-h cv" data-act="import" style="background:url(assets/icons/bg_button_clear.svg) center/100% 100%;cursor:pointer;padding-right:${sd(8)}">
                <span style="width:${sd(24)};height:${sd(24)};padding:${sd(4)};box-sizing:border-box">${icon("ic_import", "100%")}</span>
                <span class="k-m" style="font-size:${sd(12)};color:#000">Import</span>
              </span>
            </div>
            <div id="draw-box" style="flex:1;min-height:0;margin:${sd(8)} 0"></div>
            <div class="ll-h cv">
              <span data-act="undo" style="width:${sd(28)};height:${sd(28)};cursor:pointer">${icon("ic_undo", "100%")}</span>
              <span data-act="redo" style="width:${sd(28)};height:${sd(28)};margin-left:${sd(8)};cursor:pointer">${icon("ic_redo", "100%")}</span>
              <span class="w1"></span>
              <span class="ll-h cv" data-act="restart" style="background:url(assets/icons/bg_button_clear.svg) center/100% 100%;cursor:pointer;padding-right:${sd(8)}">
                <span style="width:${sd(24)};height:${sd(24)};padding:${sd(4)};box-sizing:border-box">${icon("ic_delete", "100%")}</span>
                <span class="k-m" style="font-size:${sd(12)};color:#000">Restart</span>
              </span>
            </div>
          </div>
        </div>
        <div class="d-rounded_background_main" style="position:relative;flex-shrink:0">
          <div style="height:${sd(48)};margin-top:${sd(16)}">
            ${W.tool === "color" ? `
              <div class="ll-h" style="height:100%;padding:${sd(8)};box-sizing:border-box;overflow-x:auto">
                <div class="ll-h" style="padding:0 ${sd(4)}">
                  ${[null, ...W.history].map((c) => `
                    <div class="ll-v cv" style="margin-right:${sd(4)};justify-content:center">
                      <span ${c ? `data-act="pickColor" data-c="${c}"` : `data-open="dlg-color-picker"`} style="display:grid;place-items:center;width:${sd(32)};height:${sd(32)};margin-bottom:${sd(2)};cursor:pointer">
                        <span style="width:${sd(28)};height:${sd(28)};${c ? `background:${c}` : `background:url(assets/img/ic_color_wheel.webp) center/100% 100%`}"></span>
                      </span>
                    </div>`).join("")}
                </div>
              </div>` : `
              <input type="range" class="sb2" min="0" max="190" value="${prog}" data-act="size" style="--p:${prog / 190 * 100}%;visibility:${seekVisible ? "visible" : "hidden"}">`}
          </div>
          ${W.rotateTools ? `
            <div class="ll-h cv" style="position:absolute;left:0;right:0;top:${sd(12)};height:${sd(60)};padding:${sd(6)};box-sizing:border-box">
              ${[["ic_rotate_left_button", "rotL"], ["ic_rotate_right_button", "rotR"], ["ic_flip_vertical", "flipV"], ["ic_flip_horizontal", "flipH"]].map(([ic, a]) => `
                <div class="w1 ll-h cv" style="justify-content:center;height:100%">
                  <span data-act="${a}" style="display:grid;place-items:center;width:${sd(48)};height:${sd(48)};cursor:pointer">${icon(ic, sd(30))}</span>
                </div>`).join("")}
            </div>` : ""}
          <div class="d-rounded_background_draw ll-h cv" style="margin:${sd(8)};padding:${sd(4)}">
            ${toolItem("pen", "Pen", "ic_brush", true)}${toolItem("erase", "Erase", "ic_eraser")}${toolItem("color", "Color", null)}${toolItem("rotate", "Rotate", "ic_rotate_left")}
          </div>
        </div>
        ${App.S.ads && !App.S.premium ? `<div class="nat-slot" style="flex-shrink:0">${nat("home_collapse")}</div>` : ""}
      </div>`;
    },
    mount(root) {
      const box = root.querySelector("#draw-box");
      box.appendChild(W.cv);
      fitCanvas(root);
      requestAnimationFrame(() => fitCanvas(root));
      const cv = W.cv;
      const ctx = cv.getContext("2d");
      let last = null;
      const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * SZ / r.width, (e.clientY - r.top) * SZ / r.height]; };
      const line = (a, b) => {
        const r = cv.getBoundingClientRect();
        // DrawingView strokeWidth is in bitmap px of a ~3× density screen
        ctx.lineWidth = (W.tool === "erase" ? W.eraser : W.pen) * SZ / (r.width * 3);
        ctx.strokeStyle = W.color; ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.globalCompositeOperation = W.tool === "erase" ? "destination-out" : "source-over";
        ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
        ctx.globalCompositeOperation = "source-over";
      };
      cv.onpointerdown = (e) => { push(); last = pos(e); cv.setPointerCapture(e.pointerId); line(last, last); };
      cv.onpointermove = (e) => { if (!last) return; const pt = pos(e); line(last, pt); last = pt; };
      cv.onpointerup = cv.onpointercancel = () => { last = null; };
    },
    actions: {
      tool(el) {
        const k = el.dataset.k;
        if (k === "rotate") { W.tool = k; W.rotateTools = !W.rotateTools; }
        else {
          if ((k === "pen" || k === "erase")) W.sizeVisible = !W.sizeVisible;   // selectBrushMode / selectEraserMode toggle the popup
          W.tool = k; W.rotateTools = false;
        }
        App.refresh();
      },
      size(el) {
        const v = 1 + el.value / 10;
        if (W.tool === "erase") W.eraser = v; else W.pen = v;
        el.style.setProperty("--p", el.value / 190 * 100 + "%");
      },
      pickColor(el) { W.color = el.dataset.c; App.toast("Color " + hex(W.color)); },
      undo() { if (!W.undo.length) return; W.redo.push(snap()); W.cv.getContext("2d").putImageData(W.undo.pop(), 0, 0); },
      redo() { if (!W.redo.length) return; W.undo.push(snap()); W.cv.getContext("2d").putImageData(W.redo.pop(), 0, 0); },
      restart() { push(); W.cv.getContext("2d").clearRect(0, 0, SZ, SZ); },
      rotL() { transformCanvas((c) => { c.translate(SZ / 2, SZ / 2); c.rotate(-Math.PI / 2); c.translate(-SZ / 2, -SZ / 2); }); },
      rotR() { transformCanvas((c) => { c.translate(SZ / 2, SZ / 2); c.rotate(Math.PI / 2); c.translate(-SZ / 2, -SZ / 2); }); },
      flipH() { transformCanvas((c) => { c.translate(SZ, 0); c.scale(-1, 1); }); },
      flipV() { transformCanvas((c) => { c.translate(0, SZ); c.scale(1, -1); }); },
      import() {
        if (!draft().baseId) return App.toast("No frame found");
        App.open("dlg-frame-picker");
      },
      leave() { App.open("dlg-draw-discard"); },
      save() {
        const pp = App.cur().params;
        const done = () => {
          draft().frames[pp.i || 0] = W.cv.toDataURL("image/png");
          W.cv = null;
          App.back();
          App.open("sheet-frames", { k: actionOf(pp.i || 0) });
        };
        if (App.S.ads && !App.S.premium) { App.toast("INTER_SAVE interstitial, then save"); setTimeout(done, 700); } else done();
      },
    },
  });

  /* ---------- Frame picker: dialog_frame_picker.xml + item_frame_picker.xml (FramePickerDialog, 90% width) ---------- */
  let picked = null;
  App.add({
    id: "dlg-frame-picker", group: "Create", title: "Import frame", kind: "dialog", bare: true, file: F, host: "draw",
    source: ["layout/dialog_frame_picker.xml", "layout/item_frame_picker.xml", "shimeji/detail/FramePickerDialog.kt", "shimeji/detail/FramePickerAdapter.kt"],
    notes: "Frames of the character being edited (SpriteUtil.getUsedSprites), 3 columns. Select stays disabled until a frame is picked; picking draws it as the new base bitmap.",
    render: () => {
      const c = App.char(draft().baseId) || D.CHARACTERS[0];
      const used = uniq(ACTIONS.flatMap(([, idx]) => idx)).sort((a, b) => a - b);
      return `
      <div class="and d-rounded_background_main ll-v" style="width:${360 * 0.9}px;max-height:560px;padding:${sd(16)};box-sizing:border-box">
        <div class="k-sb" style="text-align:center;font-size:${sd(16)};color:#000;margin-bottom:${sd(16)}">Select Frame to Import</div>
        <div class="scroll" style="flex:1;min-height:0;max-height:${sd(300)};margin-bottom:${sd(16)};display:grid;grid-template-columns:repeat(3,1fr)">
          ${used.map((i) => `
            <div class="ll-v cv" data-act="pick" data-i="${i}" style="padding:${sd(8)};cursor:pointer">
              <div class="d-rounded_background_main" style="position:relative;display:grid;place-items:center;width:${sd(80)};height:${sd(80)};overflow:hidden">
                <img src="${frameFor(c, i)}" alt="" style="width:${sd(60)};height:${sd(60)};object-fit:cover">
                ${picked === i ? `<span style="position:absolute;inset:0;background:var(--brand-primary);opacity:.3"></span><span style="position:absolute">${icon("ic_check", sd(24), "", "#FFFFFF")}</span>` : ""}
              </div>
              <span class="k-m" style="margin-top:${sd(4)};font-size:${sd(12)};color:#000">Frame ${i}</span>
            </div>`).join("")}
        </div>
        <div class="ll-h">
          <span class="d-btn_secondary k-m w1" data-close style="margin-right:${sd(8)};padding:${sd(12)} 0;text-align:center;font-size:14px;color:var(--text-primary);cursor:pointer">Cancel</span>
          <span class="d-btn_primary k-sb w1 ${picked == null ? "is-disabled" : ""}" ${picked == null ? "" : `data-act="select"`} style="margin-left:${sd(8)};padding:${sd(12)} 0;text-align:center;font-size:14px;color:${picked == null ? "var(--brand-primary)" : "var(--surface)"};cursor:pointer">Select</span>
        </div>
      </div>`;
    },
    actions: {
      pick(el) { picked = +el.dataset.i; App.renderOverlay(true); },
      select() {
        const i = picked;
        picked = null;
        const c = App.char(draft().baseId) || D.CHARACTERS[0];
        App.close();
        if (W.cv) { push(); W.cv.getContext("2d").clearRect(0, 0, SZ, SZ); paintImage(frameFor(c, i)); }
        App.toast(`Frame ${i} imported`);
      },
    },
  });

  /* ---------- Back from Draw: androidx AlertDialog built in handleBackPressed() ---------- */
  App.add({
    id: "dlg-draw-discard", group: "Create", title: "Discard drawing?", kind: "dialog", bare: true, file: F, host: "draw",
    source: ["shimeji/detail/MascotDrawActivity.kt#handleBackPressed"],
    notes: "Plain AlertDialog (AppCompat Light, default teal accent, Roboto). Shown on every back press, even with no strokes.",
    render: () => `
      <div class="alert">
        <div class="alert-title">Discard Changes?</div>
        <div class="alert-msg">Are you sure you want to discard your drawing?</div>
        <div class="alert-btns"><span data-close>Continue Drawing</span><span data-act="discard">Discard</span></div>
      </div>`,
    actions: { discard() { W.cv = null; App.close(); App.back(); } },
  });

  /* ---------- Color picker: com.skydoves.colorpickerview ColorPickerDialog ---------- */
  const CP = { h: 0, s: 0, v: 1, a: 1 };
  const hsv = ({ h, s, v }) => {
    const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return "#" + [f(5), f(3), f(1)].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
  };
  App.add({
    id: "dlg-color-picker", group: "Create", title: "Color picker", kind: "dialog", bare: true, file: F, host: "draw",
    source: ["shimeji/detail/MascotDrawActivity.kt#showColorPickerDialog", "com.github.skydoves:colorpickerview"],
    notes: "Library dialog: title \"ColorPicker Dialog\", HSV palette, alpha slide bar, brightness slide bar, Cancel / Select. Select sets the pen colour and adds it to the history row (max 9).",
    render: () => {
      const col = hsv(CP);
      const rad = (CP.h * Math.PI) / 180;
      return `
      <div class="alert" style="padding-bottom:8px">
        <div class="alert-title">ColorPicker Dialog</div>
        <div id="cp-wheel" data-act="wheel" style="position:relative;width:220px;height:220px;margin:20px auto 0;border-radius:50%;background:radial-gradient(circle closest-side,#fff,rgba(255,255,255,0)),conic-gradient(from 90deg,red,magenta,blue,cyan,lime,yellow,red);filter:brightness(${CP.v});cursor:crosshair">
          <span style="position:absolute;left:${50 + Math.cos(rad) * CP.s * 50}%;top:${50 - Math.sin(rad) * CP.s * 50}%;width:14px;height:14px;margin:-7px;border-radius:50%;box-shadow:0 0 0 2px #fff,0 0 2px 3px rgba(0,0,0,.3);pointer-events:none"></span>
        </div>
        <input type="range" min="0" max="100" value="${CP.a * 100}" data-act="alpha" style="display:block;width:100%;margin-top:14px;accent-color:${col}">
        <input type="range" min="0" max="100" value="${CP.v * 100}" data-act="bright" style="display:block;width:100%;margin-top:8px;accent-color:${col}">
        <div style="height:12px"></div>
        <div class="alert-btns" style="margin-top:0"><span data-close>Cancel</span><span data-act="select">Select</span></div>
      </div>`;
    },
    actions: {
      wheel(el, ev) {
        const r = document.getElementById("cp-wheel").getBoundingClientRect();
        const e = ev || window.event;
        const x = (e.clientX - r.left) / r.width * 2 - 1;
        const y = 1 - (e.clientY - r.top) / r.height * 2;
        CP.h = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
        CP.s = Math.min(1, Math.hypot(x, y));
        App.renderOverlay(true);
      },
      alpha(el) { CP.a = el.value / 100; },
      bright(el) { CP.v = el.value / 100; App.renderOverlay(true); },
      select() {
        const c = hsv(CP).toUpperCase();
        W.color = c;
        W.history = [c, ...W.history.filter((x) => x !== c)].slice(0, 9);
        App.close();
        App.refresh();
      },
    },
  });
})();

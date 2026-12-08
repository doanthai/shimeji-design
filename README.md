# Mooshi 1.6.0 — web UI prototype

> Older version: the **1.5.12** prototype is at [`/1.5.12/`](https://doanthai.github.io/shimeji-design/1.5.12/).

Clickable HTML/CSS/JS copy of every screen, bottom sheet and dialog of the Android app at
**versionName 1.6.0**, for designing changes and upgrades before touching XML/Compose.
No build step, no dependencies.

```bash
python3 -m http.server 5318 --directory prototype
```

Open <http://localhost:5318>. (Also in `.claude/launch.json` as `prototype`.)
The 1.5.12 prototype is in `prototype/1.5.12/`: <http://localhost:5318/1.5.12/>.

Published on GitHub Pages: <https://doanthai.github.io/shimeji-design/> (repo `doanthai/shimeji-design`, branch
`main`, root). Deploy with `prototype/tools/deploy.sh` (dry run) then `prototype/tools/deploy.sh --push`.

## What's on the page

| Area | What it does |
|---|---|
| **Left: screen map** | Every screen / sheet / dialog grouped like the app (First run, Home, Character, Create, Emoji Battery, Sheets & dialogs, System). Search by title, layout file or class. |
| **Center: phone** | 360×780 (1 sdp = 1.2 px). Fully clickable: navigation stack, back, sheets, dialogs, toasts. A walking pet appears when "Mooshi on screen" is on; the status bar shows the Emoji Battery once it is enabled. |
| **Top bar** | Back · restart the first-run funnel · Home · toggles for *Premium user*, *Show ads*, *Mooshi on screen*. |
| **Right: spec** | For the current screen: description, the Android files it reproduces, quick **States** (empty, error, tab…), every screen it **leads to**, and the prototype file to edit. |

URLs are deep-linkable: `#/detail`, `#/home/sheet-daily`, `#/emoji-editor` …

## New features from 1.5.12 (group "New · from 1.5.12")

1.6.0 (`feat/legacy`) branched at 1.5.0, so it has none of the 1.5.1–1.5.12 features. They are drawn here before
the port, **inside the 1.6.0 layout**: no bottom menu, categories stay as horizontal rows. `v2-home` and
`v2-collection` reuse the 1.6.0 renders (`App.homeView(opt)` / `App.collectionView(opt)`, see the hooks listed in each file) and only plug entries in:
an Energy badge in the header (→ Buy Credits), the gift opens Daily Streak, the Create button is dropped (a
thinner full-width search instead), and the Emoji Battery card becomes a 6-slide carousel (each banner ≥ 120 dp) of illustrated banners (Emoji Battery with a
Shimeji on a battery, Mystery Egg with the live egg frame + hatch bar, Lucky Spin with the turning wheel + tickets,
Create Shimeji → AI Create, Gift Code → redeem sheet, Join our Discord → invite + free Shimeji;
swipe, dots, auto-advance; six looks — Clay pop / Sticker / Night glow / Toy diorama / Comic pop / Dreamy glass — picked in
Settings → Home banner (`v2-settings`: the 1.6.0 Settings + a preview card; kept in localStorage, a
SharedPreferences pref in the port); ChatGPT
prompts for the final art in `docs/HOME_BANNER_PROMPTS.md`) so
Home stays as tall as 1.6.0's; in Collection a Fusion entry, an Egg tab and a tap on a slot → Quick Size.
The feature screens: Mystery Egg + egg reward, Lucky Spin (+ reveal, first-run funnel), Daily Streak, AI Create
(form → generating → result → name), Shimeji Fusion (select → fusing → result), Buy Credits, Quick Size and Welcome
Back. The 1.5.12 Details and Grant permission redesigns are left out: 1.6.0's own screens stay. Logic, numbers and copy come from the `v1.5.12` code (EggConfig, StreakCheckInStore,
BuyCreditsActivity, LuckyWheelActivity…); each screen's spec lists its 1.5.12 sources and the open port decisions.

The new feature screens follow a ui-ux-pro-max design system: Claymorphism on Mooshi's brand (soft 3D cards, chunky pill
buttons, SVG icons, 48 dp targets, reduced-motion support). Code in `js/screens/v2.js` + `css/v2.css`; the 1.5.12
art is in `assets/v2/` (webp, exported from `drawable-nodpi`). The 1.5.12 Christmas paywall is not redrawn: 1.6.0's
paywall is newer.

## HTML5 no-ad build: `app.html`

<http://localhost:5318/app.html> runs the same screens as a standalone web app: no screen map, no spec
panel, no toggles, starting at the Splash. It sets `window.MOOSHI_HTML5 = true` before the scripts, which
makes `App.h5` true and changes the following:

- **Ads are off.** `S.ads` starts false, so native ads, banners, interstitial toasts, onboarding ad pages and
  the splash's "Ads are about to be shown..." line all disappear.
- **Rewarded unlocks are free.** Watch Ad becomes **Unlock** (lock icon) on the premium-character and slot
  sheets, and the Daily gift shows **Collect Reward**. All of them unlock at once (`fakeAd` in
  `js/screens/sheets.js` calls `then()` directly). Go Premium / the paywall stay.
- **Layout.** `css/html5.css` replaces the shell. On a desktop the 360 dp phone is scaled to the window height.
  In windows ≤ 600 px wide it fills the screen edge to edge, with zoom = width / 360, and the fake status
  and nav bars are hidden. The browser's Back button pops the app stack, like Android back.

To change the HTML5 build, edit the shared screen code and branch on `App.h5` where the web app must differ.

## Files

```
index.html                shell (map / phone / spec)
app.html                  HTML5 no-ad build: the phone only, full screen (App.h5)
css/html5.css             app.html layout (full-screen phone, mobile edge to edge)
css/v2.css                design system + styles for the 1.5.12 features (Claymorphism, .v2-*)
js/screens/v2.js          the 1.5.12 features (group "New · from 1.5.12")
assets/v2/                1.5.12 art (egg, lucky wheel, streak, credit packs, fusion…)
css/tokens.css            design tokens = app values/colors.xml + dimens.xml (Design.md)
css/components.css        app components: buttons, chips, cards, tiles, seekbar, switch, ads, sheets, dialogs
css/screens.css           per-screen styles, in the same order as js/screens/* (older screens)
css/drawables.css         GENERATED: one .d-<name> class per res/drawable shape/selector/layer-list (tools/)
css/android.css           building blocks for the 1:1 XML translations: Kodchasan weights (.k-r/.k-m/.k-sb/.k-b),
                          LinearLayout helpers (.ll-h/.ll-v/.w1), tinted icons (.ic-t), SeekBar styles (input.sb/.sb2),
                          Switch / SwitcherX, native-ad placeholders, AppCompat AlertDialog (.alert)
tools/                    converters for drawables → CSS and vectors → SVG (see tools/README.md)
js/data.js                mock catalog, tabs, languages, IAP plans, emoji designs (shapes follow the app models)
js/ui.js                  shared builders: UI.sd(n) (= _Nsdp), UI.icon (tint → mask), character tile (list_element),
                          UI.nat(layout) = every layout_native_*.xml in use, UI.loading (ShimejiLoadingView Lottie), seek rows…
js/app.js                 runtime: registry, nav stack, overlays, shared state, spec panel, walking pet
js/screens/firstrun.js    Splash → Language → Apply language → Favorite styles → Onboarding → Paywall
js/screens/home.js        Home, Category (View More), Settings, Language from Settings
js/screens/character.js   Character Details, Your Shimeji Collection
js/screens/create.js      Edit Character, Action frames sheet, Draw (working canvas)
js/screens/emoji.js       Emoji Battery (Compose): home, customize, status-bar editor, view more,
                          background, notch, stickers, troll, hidden apps, permissions, a11y consent
js/screens/sheets.js      Daily gift, Download, Premium unlock, Slot unlock, Redeem code, Animation preview,
                          Overlay permission, Congratulation, Exit, Unsaved, Rate, Survey, Success, Error, Premium gate
js/screens/system.js      Launcher shortcuts, Optimize/Caution, Uninstall reasons, full-screen native ad, notifications
assets/icons/*.svg        auto-converted from res/drawable vector XML (same names)
assets/img/*              raster drawables copied from res/drawable + splash video
assets/fonts/             Kodchasan (res/font)
assets/sprites/           pet sprites from website/assets (stand-ins for the private CDN thumbnails)
```

## How screens are translated

Screens are written 1:1 from the XML layout plus the Kotlin that styles it at runtime (visibility, texts,
backgrounds, colours), not from screenshots. A screen's root has the class `and` (TextView metrics), sizes use
`UI.sd(n)` for `@dimen/_Nsdp` / `_Nssp` and plain px for `dp` / `sp` (the phone is 360 dp wide, 1 sdp = 1.2 px),
and every `android:background="@drawable/x"` becomes `class="d-x"` from `css/drawables.css`.
Dialog themes decide the frame, so overlays use `bare: true` and draw the layout's own root:
`BaseBottomSheetDialog` (transparent container), `Dialog90` (90 % wide), `DialogFull`, AppCompat `AlertDialog` (`.alert`).
Emoji Battery is Compose (`emoji/*`, anime theme, Kodchasan): Home, Customize and the shared CutieUi pieces
(top bar, circle icons, card, M3 switch, DesignCell) follow the Compose code; the editors are older approximations.

## Changing a screen

Each screen is one `App.add({...})` block:

```js
App.add({
  id: "detail",                       // used in URLs and data-go
  group: "Character", title: "Character Details",
  kind: "screen",                     // or "sheet" | "dialog"
  source: ["layout/activity_mascot_details.xml", "…"],   // shown in the spec panel
  path: ["home", "detail"],           // back stack when opened from the map
  render: (params) => `…html…`,       // template literal
  mount: (root, params) => {},        // optional: after render (timers, canvas)
  enter: (params) => {},              // optional: when the screen is pushed (reset per-visit state)
  states: [["Error", { error: true }]],   // spec-panel shortcuts: [label, params] or { label, apply(S) }
  bare: true,                         // overlays: no default sheet/dialog chrome, the layout draws its own
  actions: { apply(el) { … } },       // called by data-act="apply"
});
```

Wiring is done with attributes, so most markup needs no JS:

| Attribute | Effect |
|---|---|
| `data-go="id"` (+ `data-p='{"id":3}'`, `data-replace`, `data-reset`) | push a screen |
| `data-open="id"` | open a sheet/dialog |
| `data-back` / `data-close` | pop / close overlay |
| `data-act="name"` | `actions.name(el, event)` of the current screen (fields fire on input) |
| `data-toast="text"` | toast |

Rules carried over from `Design.md`: only the tokens in `css/tokens.css`, one accent
(`--brand-primary`), two text colours, hairline borders instead of shadows, pill buttons
(`--radius-pill` = `_21sdp`), Kodchasan only. Hex values that the 1.6.0 drawables still hardcode
are kept as `--legacy-*` so the prototype matches the build; replace them in both places together.

## Updating assets after an app change

```bash
# icons: vector XML → SVG
python3 prototype/tools/vec2svg.py app/src/main/res prototype/assets/icons
# shape / selector / layer-list drawables → css/drawables.css
python3 prototype/tools/drawables2css.py app/src/main/res prototype/css/drawables.css
```

Library drawables (ads SDKs) and the hand-written ones are listed in `tools/README.md`.

## Not covered

Real ad creatives (native layouts are drawn with placeholder media), Play Billing, the overlay service itself
(the pet walks inside the phone only), server data (thumbnails, emoji artwork, IAP video), and the vector Lotties
(`hand_click`, `happy_dog`, `ic_overlay_app` are stand-ins; the image-based loading Lottie does play).
Dead code in 1.6.0 is kept but marked in its notes: `ActivityNativeFullScreen`, `SuccessDialog`, `PremiumGateDialog`.

## Hide & Seek mini-game: `puzzle/`

<http://localhost:5318/puzzle/> is a playable prototype of the Shimeji logic puzzle (find N hidden Shimeji: one
per row, column and color, none touching). It is a standalone page with its own designer panel. Spec:
[`docs/HIDE_AND_SEEK_GDD.md`](../docs/HIDE_AND_SEEK_GDD.md). Puzzle logic is in `puzzle/js/engine.js` (shared with
Node). Regenerate the 100 Adventure levels with `node prototype/puzzle/tools/gen-levels.js`.

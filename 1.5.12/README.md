# Mooshi 1.5.12 — web UI prototype

Clickable HTML/CSS/JS copy of every screen, bottom sheet and dialog of the Android app at
**versionName 1.5.12** (versionCode 198, `feature/emoji-battery` @ 88d95a2), translated from the XML layouts and
the Kotlin / Compose code only (never run on a device). No build step, no dependencies.

```bash
python3 -m http.server 5318 --directory prototype
```

Open <http://localhost:5318/1.5.12/>. The 1.6.0 prototype is published at the root of the Pages site; this one lives under
`/1.5.12/`.

## What's on the page

| Area | What it does |
|---|---|
| **Left: screen map** | Every screen / sheet / dialog grouped like the app (First run, Home, Character, Create, Features, Emoji Battery, Sheets & dialogs, System). Search by title, layout file or class. |
| **Center: phone** | 360×780 (1 sdp = 1.2 px). Fully clickable: navigation stack, back, sheets, dialogs, toasts. A walking pet appears when "Mooshi on screen" is on. |
| **Top bar** | Back · restart the first-run funnel · Home · toggles for *Premium user*, *Show ads*, *Mooshi on screen*. |
| **Right: spec** | For the current screen: description, the Android files it reproduces, quick **States**, every screen it **leads to**, and the prototype file to edit. |

URLs are deep-linkable: `#/home-emoji`, `#/home/sheet-download`, `#/emoji-editor` …

## What 1.5.12 looks like (vs 1.6.0)

- **First run:** Splash → Language → Apply language → Favorite styles → Lucky Wheel (`beforeOnboarding`) → Paywall →
  Home. Onboarding is still in the code but nothing starts it, so it is listed as "not reached".
- **Home** is one activity with a bottom nav: Shimeji (egg / spin cards, Create your Shimeji, search, sticky
  category chips, 3-column grid with native rows), Emoji (chips + emoji grid → Status Bar editor), Collection
  (Mooshi on screen card with 9 slots, Fusion, Shimeji / Battery / Egg pages) and Setting. Header: gift (Daily
  streak), energy ring (Buy credits), Premium.
- **Features:** Lucky Wheel, Daily streak, Mystery egg + reward, Buy credits, AI Create (form → generating →
  result → name), Shimeji Fusion, Quick size, Welcome back.
- **Redesigned in 1.5.12:** Character details (sky canvas, Show on screen / Save to Collection), Grant display
  permission (full-screen two-step guide instead of a bottom sheet), Status Bar editor (white sheet with Size /
  Percentage / Color sliders over a dark scrim), Download / Premium / Slot sheets (44 sdp buttons, `btn_primary`
  download with an indeterminate bar).
- **Not in 1.5.12:** the redeem-code sheet, the Discord row, the daily characters dialog (only reachable from
  the legacy MainActivity, which nothing starts) and the retention notifications of 1.6.0 (1.5.12 has the three
  AlarmHelper reminders, the survey follow-up and the ongoing toggle notifications).

## HTML5 no-ad build: `app.html`

`app.html` runs the same screens as a standalone web app (no map, no spec panel, no ads, rewarded unlocks are
free). It sets `window.MOOSHI_HTML5 = true`, which makes `App.h5` true.

## Files

```
index.html / app.html     shell (map / phone / spec) / phone only (App.h5)
css/tokens.css            design tokens from values/colors.xml + dimens.xml
css/colors.css            GENERATED: every @color as --c-<name> (tools/res2web.py)
css/drawables.css         GENERATED: one .d-<name> class per shape/selector/layer-list drawable
css/android.css           LinearLayout helpers (.ll-h/.ll-v/.w1), Kodchasan weights, tinted icons, SeekBar, Switch
css/v1512.css             1.5.12 window (bg_screen), Montserrat (.f-msb/.f-mb), Figma canvases, full-window dialogs
js/strings.js             GENERATED: values/strings.xml (UI.s / UI.se)
js/ui.js                  UI.sd(n) (= _Nsdp), UI.icon, UI.nat(layout), Figma canvas helpers (canvas / at / box / u / fz)
js/app.js                 runtime: registry, nav stack, overlays, shared state, spec panel, walking pet
js/screens/firstrun.js    Splash → Language → Apply language → Favorite → (Lucky Wheel) → Paywall, Onboarding (unused)
js/screens/home.js        Home tabs (Shimeji / Emoji / Collection / Setting), Language from Settings
js/screens/features.js    Lucky Wheel, Daily streak, Mystery egg, Buy credits, AI Create, Fusion, Quick size, Welcome back
js/screens/character.js   Character Details, Your Shimeji Collection
js/screens/create.js      Edit Character, Action frames sheet, Draw (working canvas)
js/screens/emoji.js       Emoji Battery (Compose): Status Bar editor, launcher-shortcut home, customize, view more…
js/screens/sheets.js      Download, Premium unlock, Slot unlock, Animation preview, Grant permission, dialogs
js/screens/system.js      Launcher shortcuts, Optimize/Caution, Uninstall reasons, full-screen native ad, notifications
assets/                   icons (vector XML → SVG), raster drawables, videos, fonts, sprites
tools/                    res2web.py, drawables2css.py, vec2svg.py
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
Dead code in 1.5.12 is kept but marked in its notes (Onboarding: `Routes.startOnBoardingActivity` has no caller): `ActivityNativeFullScreen`, `SuccessDialog`, `PremiumGateDialog`.

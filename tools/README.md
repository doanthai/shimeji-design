# Converters

| Script | Input | Output |
|---|---|---|
| `vec2svg.py` | `res/drawable/*.xml` `<vector>` (gradients, clip-path, tint) | `assets/icons/<name>.svg` |
| `drawables2css.py` | `res/drawable/*.xml` shape / selector / ripple / layer-list | `css/drawables.css` (`.d-<name>`) |

```bash
python3 prototype/tools/vec2svg.py app/src/main/res prototype/assets/icons
python3 prototype/tools/drawables2css.py app/src/main/res prototype/css/drawables.css
```

Some drawables live in libraries, not in `app/src/main/res`. Their SVGs in `assets/icons` were converted once
from the Gradle cache (`~/.gradle/caches/*/transforms/*/transformed/<lib>/res/drawable`) with `vec2svg.py`:

- `module-ads-3.6.6`: `ic_close`, `bbl_ic_chevron_down`, `bbl_btn_close_full_2`
- `ads-mobile-sdk-1.6.0`: `admob_close_button_black_circle_white_cross`, `admob_close_button_white_circle_black_cross`, `admob_close_button_white_cross`

Raster `ic_color_wheel.png` is copied to `assets/img`.

Inset layer-lists (`ic_radio_selected`, `bg_iap_radio_on`) and the stretched vector background
`rounded_background_dialog_8` are written by hand in `css/android.css`.

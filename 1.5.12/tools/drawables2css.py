#!/usr/bin/env python3
"""
Generate prototype/css/drawables.css from app/src/main/res/drawable/*.xml (non-vector drawables).

Each drawable becomes a class `.d-<name>` with the same fill / gradient / stroke / corners / padding.
Selectors add state classes: `.is-selected`, `.is-checked`, `.is-activated`, `.is-disabled`.
Colours that point at a token in colors.xml become `var(--token)` so tokens.css stays the source of truth.

Usage: python3 prototype/tools/drawables2css.py app/src/main/res prototype/css/drawables.css
"""
import os
import re
import sys
import xml.etree.ElementTree as ET

A = "{http://schemas.android.com/apk/res/android}"
res, out = sys.argv[1], sys.argv[2]

TOKENS = {"brand_primary", "brand_soft", "surface", "surface_sunken", "text_primary", "text_secondary",
          "stroke_hairline", "semantic_error"}
colors = {}
for fn in sorted(os.listdir(f"{res}/values")):
    if fn.endswith(".xml"):
        for c in ET.parse(f"{res}/values/{fn}").getroot():
            if c.tag == "color":
                colors[c.get("name")] = (c.text or "").strip()
dimens = {d.get("name"): (d.text or "").strip() for d in ET.parse(f"{res}/values/dimens.xml").getroot()}


def hexcss(v):
    v = v.lstrip("#")
    if len(v) in (3, 4):
        v = "".join(ch * 2 for ch in v)
    if len(v) == 8:
        a = int(v[:2], 16) / 255
        r, g, b = (int(v[i:i + 2], 16) for i in (2, 4, 6))
        return f"rgba({r}, {g}, {b}, {a:.3f})" if a < 1 else f"#{v[2:].upper()}"
    return "#" + v.upper()


def color(v):
    if not v:
        return None
    seen = 0
    while v.startswith("@color/") and seen < 6:
        name = v[7:]
        if name in TOKENS:
            return f"var(--{name.replace('_', '-')})"
        v = colors.get(name, "#000")
        seen += 1
    if v.startswith("@android:color/"):
        return {"white": "#FFFFFF", "black": "#000000", "transparent": "transparent"}.get(v[15:], "#000")
    if v.startswith("?"):
        return "var(--brand-primary)"
    return hexcss(v)


def dim(v):
    if v is None:
        return None
    if v.startswith("@dimen/"):
        n = v[7:]
        m = re.fullmatch(r"_(\d+(?:\.\d+)?)sdp", n)
        if m:
            return f"calc({m.group(1)} * var(--sdp))"
        if n.startswith("radius_"):
            return {"radius_primary": "var(--radius-pill)"}.get(n, f"var(--{n.replace('_', '-')})")
        v = dimens.get(n, "0dp")
    m = re.fullmatch(r"(-?[\d.]+)(dp|dip|px|sp)", v)
    return f"{m.group(1)}px" if m else v


def shape_css(sh):
    """<shape> → list of CSS declarations."""
    css = []
    kind = sh.get(A + "shape", "rectangle")
    for el in sh:
        t = el.tag
        if t == "solid":
            c = color(el.get(A + "color"))
            if c:
                css.append(f"background: {c}")
        elif t == "gradient":
            cols = [color(el.get(A + k)) for k in ("startColor", "centerColor", "endColor") if el.get(A + k)]
            if el.get(A + "type") == "radial":
                # gradientRadius "N%" = N/100 × min(width, height) (GradientDrawable RADIUS_TYPE_FRACTION):
                # closest-side is 0.5 × min, so the last stop sits at (N / 50) × 100 %.
                rad = el.get(A + "gradientRadius", "50%")
                k = float(rad[:-1]) / 50 if rad.endswith("%") else 1.0
                cx = float(el.get(A + "centerX", "0.5")) * 100
                cy = float(el.get(A + "centerY", "0.5")) * 100
                stops = [f"{cols[0]} 0%"] + ([f"{cols[1]} {k * 50:.0f}%"] if len(cols) == 3 else []) + [f"{cols[-1]} {k * 100:.0f}%"]
                css.append(f"background: radial-gradient(circle closest-side at {cx:.0f}% {cy:.0f}%, {', '.join(stops)})")
            else:
                ang = (90 - int(float(el.get(A + "angle", "0")))) % 360
                css.append(f"background: linear-gradient({ang}deg, {', '.join(cols)})")
        elif t == "stroke":
            w = dim(el.get(A + "width", "1dp"))
            c = color(el.get(A + "color")) or "transparent"
            # Android paints the stroke inside the bounds without moving the content: an inset shadow does the same.
            # Dashed strokes need a real border (it shifts the content by the stroke width).
            if el.get(A + "dashWidth"):
                css.append(f"border: {w} dashed {c}")
            else:
                css.append(f"box-shadow: inset 0 0 0 {w} {c}")
        elif t == "corners":
            r = el.get(A + "radius")
            tl, tr, bl, br = (el.get(A + k) for k in ("topLeftRadius", "topRightRadius", "bottomLeftRadius", "bottomRightRadius"))
            if any((tl, tr, bl, br)):
                d = lambda x: dim(x) if x else (dim(r) if r else "0")
                css.append(f"border-radius: {d(tl)} {d(tr)} {d(br)} {d(bl)}")
            elif r:
                css.append(f"border-radius: {dim(r)}")
        elif t == "padding":
            p = [dim(el.get(A + k, "0dp")) for k in ("top", "right", "bottom", "left")]
            css.append(f"padding: {' '.join(p)}")
    if kind == "oval":
        css.append("border-radius: 50%")
    return css


def item_css(it):
    """<item> of a layer-list / selector / ripple → declarations (shape or color)."""
    for ch in it:
        if ch.tag == "shape":
            return shape_css(ch)
    if it.get(A + "drawable", "").startswith("@color/") or it.get(A + "drawable", "").startswith("#"):
        return [f"background: {color(it.get(A + 'drawable'))}"]
    if it.get(A + "drawable", "").startswith("@drawable/"):
        return css_of(it.get(A + "drawable")[10:])
    return []


def css_of(name):
    """Declarations of another drawable (shape/ripple → CSS, vector → background-image)."""
    path = f"{res}/drawable/{name}.xml"
    if not os.path.exists(path):
        return [f"background: url(../assets/img/{name}) center / contain no-repeat"]
    r = ET.parse(path).getroot()
    if r.tag == "vector":
        return [f"background: url(../assets/icons/{name}.svg) center / contain no-repeat"]
    if r.tag == "shape":
        return shape_css(r)
    if r.tag == "ripple":
        items = [i for i in r if i.tag == "item" and i.get(A + "id") != "@android:id/mask"]
        return item_css(items[0]) if items else []
    return []


rules = []
HAND = []  # drawables to write by hand in css/android.css
for fn in sorted(os.listdir(f"{res}/drawable")):
    if not fn.endswith(".xml"):
        continue
    name = fn[:-4]
    try:
        root = ET.parse(f"{res}/drawable/{fn}").getroot()
    except ET.ParseError:
        continue
    tag = root.tag
    if tag in ("vector", "animated-vector"):
        continue
    if tag == "shape":
        rules.append((f".d-{name}", shape_css(root)))
    elif tag == "ripple":
        items = [i for i in root if i.tag == "item" and i.get(A + "id") != "@android:id/mask"]
        rules.append((f".d-{name}", item_css(items[0]) if items else []))
    elif tag == "inset":
        rules.append((f".d-{name}", [f"background: {color(root.get(A + 'drawable'))}"] if root.get(A + "drawable", "").startswith("@color") else []))
    elif tag == "layer-list" and any(i.get(A + k) for i in root if i.tag == "item" for k in ("top", "left", "right", "bottom")):
        # Inset layers (a dot inside a ring, a shadow offset…) have no single-box CSS equivalent.
        HAND.append(name)
    elif tag == "layer-list":
        # Layers are stacked: the last solid wins the fill, the first stroke/solid becomes an outline.
        layers = []
        for i in root:
            if i.tag != "item":
                continue
            l = item_css(i)
            # A thin item (android:height / android:width) is a divider line: draw it as a border on that edge.
            h, w = i.get(A + "height"), i.get(A + "width")
            fill = next((d.split(": ", 1)[1] for d in l if d.startswith("background:")), None)
            if fill and (h or w):
                edge = "bottom" if "bottom" in i.get(A + "gravity", "") else ("top" if h else ("right" if "right" in i.get(A + "gravity", "") or "end" in i.get(A + "gravity", "") else "left"))
                l = [f"box-shadow: inset 0 {'-' if edge == 'bottom' else ''}{dim(h)} 0 0 {fill}" if h else f"box-shadow: inset {'-' if edge == 'right' else ''}{dim(w)} 0 0 0 {fill}"]
            layers.append(l)
        decl = []
        for l in layers:
            decl = [d for d in decl if not any(d.split(":")[0] == x.split(":")[0] for x in l)] + l
        rules.append((f".d-{name}", decl + [f"/* layer-list of {len(layers)} items */"]))
    elif tag == "selector":
        default = None
        for it in root:
            states = [k.replace(A, "") for k, v in it.attrib.items() if k.startswith(A + "state_") and v == "true"]
            neg = [k.replace(A, "") for k, v in it.attrib.items() if k.startswith(A + "state_") and v == "false"]
            css = item_css(it)
            if not states and not neg:
                default = css
            for s in states:
                cls = {"state_selected": "is-selected", "state_checked": "is-checked", "state_activated": "is-activated",
                       "state_pressed": "is-pressed", "state_enabled": "is-enabled"}.get(s, s)
                rules.append((f".d-{name}.{cls}", css))
            for s in neg:
                if s == "state_enabled":
                    rules.append((f".d-{name}:disabled, .d-{name}.is-disabled", css))
                elif default is None:
                    default = css
        if default is not None:
            rules.insert(len(rules) - sum(1 for r in rules if r[0].startswith(f".d-{name}.") or r[0].startswith(f".d-{name}:")), (f".d-{name}", default))

with open(out, "w") as f:
    f.write("/* GENERATED by prototype/tools/drawables2css.py from app/src/main/res/drawable — do not edit by hand. */\n")
    f.write("[class*=\"d-\"] { box-sizing: border-box; }\n")
    for sel, decl in rules:
        body = "; ".join(d for d in decl if not d.startswith("/*"))
        comments = " ".join(d for d in decl if d.startswith("/*"))
        f.write(f"{sel} {{ {body}{';' if body else ''} }}{(' ' + comments) if comments else ''}\n")
    f.write(f"/* Not generated (inset layer-lists, see css/android.css): {', '.join(HAND)} */\n")
print(f"{len(rules)} rules → {out}; by hand: {', '.join(HAND)}")

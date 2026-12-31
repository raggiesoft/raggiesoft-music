#!/bin/bash
# ============================================================================
# ARCHITECTURAL BLOCK COMMENT: generate_pwa_assets.sh (RaggieSoft Engine Room / music.raggiesoft.com)
# ============================================================================
# Plain-English Overview (Beginner Guide to PWA Icons & iOS Splash Screens):
#     When someone installs RaggieSoft Engine Room (`music.raggiesoft.com`) onto
#     their iPhone, iPad, Android phone, or desktop computer ("Add to Home Screen"),
#     the operating system expects crisp icons at exact pixel sizes (16x16 up to
#     512x512) PLUS device-matched launch splash screens so the app opens just
#     like a native App Store download.
#
#     Instead of manually exporting 100+ image files in Photoshop every time we
#     tweak an icon, this Bash script runs an embedded Python 3 program (using
#     the Pillow `PIL` image library) to generate every icon and all 92 Light/Dark
#     iOS/iPadOS startup splash screens automatically!
#
# Design Decisions & Future Maintenance:
#     1. Separation of App Icon vs. Record Label Logo:
#        - Uses `listening-room-app-icon.png` (polished gold-and-chrome vinyl record
#          and studio headphones with cyan/magenta soundwaves) as the primary App Icon
#          for favicons, Home Screen icons, and the center hero of the iOS launch screen.
#        - Preserves `engine-room-records-logo.png` (Light Mode black gear) and
#          `engine-room-records-logo-white.png` (Dark Mode white gear) as the corporate
#          record label logo, co-featured in the bottom imprint attribution lockup of
#          every iOS startup splash screen (and on `engineroom.raggiesoft.com`).
#     2. Full 92-Screen iOS/iPadOS Matrix (46 Light Mode + 46 Dark Mode):
#        - Generates all 23 portrait + 23 landscape device resolutions in both
#          Light Mode (`#F8FAFC` light studio slate) and Dark Mode (`#020617` deep
#          studio slate) referenced by `<link rel="apple-touch-startup-image">` in `src/app.html`.
#     3. Zero-Network Deterministic Build:
#        - Uses Python 3 + Pillow (`PIL`) with Lanczos resampling and 2x supersampled
#          squircle masks so curved corners look razor-sharp without jagged pixel edges.
# ============================================================================

# `set -e` ("exit on error"): stops the script immediately if any command fails
set -e

# Navigate to the `subdomains/music/` project root regardless of where the script was called from
cd "$(dirname "$0")/.." || exit

echo "Generating RaggieSoft Engine Room PWA icons and 92 Light/Dark Co-Branded iOS splash screens..."

# Run an inline Python 3 script via a Bash "heredoc" (`<< 'EOF' ... EOF`)
/opt/homebrew/bin/python3 - << 'EOF'
import os, io, base64
from PIL import Image, ImageDraw, ImageFilter, ImageFont

# Resolve local music app directories and the shared CDN `pwa-icons` asset folder
music_root = os.getcwd()
cdn_pwa_dir = os.path.abspath(os.path.join(music_root, "../../../raggiesoft-assets/engine-room-records/images/pwa-icons"))
static_icons_dir = os.path.join(music_root, "static/icons")
static_logos_dir = os.path.join(music_root, "static/logos")

# Create output folders if they don't exist yet (`exist_ok=True` prevents errors if they do)
os.makedirs(cdn_pwa_dir, exist_ok=True)
os.makedirs(static_icons_dir, exist_ok=True)

# Load master source PNGs in RGBA mode (Red, Green, Blue, Alpha transparency)
app_icon = Image.open(os.path.join(static_logos_dir, "listening-room-app-icon.png")).convert("RGBA")
logo_black = Image.open(os.path.join(static_logos_dir, "engine-room-records-logo.png")).convert("RGBA")
logo_white = Image.open(os.path.join(static_logos_dir, "engine-room-records-logo-white.png")).convert("RGBA")

# Tight bounding box around the Engine Room Records gear logo (trims transparent outer padding)
bbox = logo_black.getbbox()
cropped_gear_black = logo_black.crop(bbox)
cropped_gear_white = logo_white.crop(bbox)

# RGB color tuples `(Red, Green, Blue)` matching our Tailwind CSS v4 Studio Cobalt theme in `src/app.css`
ICON_EDGE_BG = (6, 6, 18)           # Deep obsidian-indigo matching the master icon edge
DARK_BG = (2, 6, 23)                # #020617 (Studio Dark Mode background)
LIGHT_BG = (248, 250, 252)          # #F8FAFC (Studio Light Mode background)

DARK_TEXT_PRIMARY = (248, 250, 252) # #F8FAFC
DARK_TEXT_ACCENT = (56, 189, 248)   # #38BDF8 (Studio Cyan-Blue)
DARK_TEXT_MUTED = (148, 163, 184)   # #94A3B8

LIGHT_TEXT_PRIMARY = (15, 23, 42)   # #0F172A
LIGHT_TEXT_ACCENT = (2, 132, 199)   # #0284C7 (Studio Deep Cyan-Blue)
LIGHT_TEXT_MUTED = (71, 85, 105)    # #475569

# Helper to load macOS system Helvetica / San Francisco fonts with a safe fallback
def load_font(candidates, size):
    for path, idx in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size=size, index=idx)
            except Exception:
                pass
    return ImageFont.load_default()

SANS_BOLD_CANDIDATES = [
    ("/System/Library/Fonts/Helvetica.ttc", 1),
    ("/System/Library/Fonts/SFNS.ttf", 0),
]
SANS_REG_CANDIDATES = [
    ("/System/Library/Fonts/Helvetica.ttc", 0),
    ("/System/Library/Fonts/SFNS.ttf", 0),
]

def make_rounded_squircle(img_rgba, size, radius_ratio=0.225, border_rgba=None):
    """Creates a 2x-supersampled anti-aliased rounded squircle icon.
    Drawing at 2x resolution (`ss = size * 2`) and downscaling with LANCZOS
    eliminates stair-step pixelation ('jaggies') along the rounded corners."""
    ss = size * 2
    resized = img_rgba.resize((ss, ss), Image.Resampling.LANCZOS)
    mask = Image.new("L", (ss, ss), 0)
    draw = ImageDraw.Draw(mask)
    r = int(round(ss * radius_ratio))
    draw.rounded_rectangle((0, 0, ss - 1, ss - 1), radius=r, fill=255)

    out = Image.new("RGBA", (ss, ss), (0, 0, 0, 0))
    out.paste(resized, (0, 0), mask)

    if border_rgba is not None:
        bdraw = ImageDraw.Draw(out)
        bw = max(2, int(round(ss * 0.012)))
        bdraw.rounded_rectangle((bw // 2, bw // 2, ss - 1 - bw // 2, ss - 1 - bw // 2), radius=r, outline=border_rgba, width=bw)

    return out.resize((size, size), Image.Resampling.LANCZOS)

def make_maskable_icon(img_rgba, size, safe_padding_ratio=0.10):
    """Creates a full-bleed maskable icon with safe-zone padding so Android/OS masks
    (circle, teardrop, or squircle) never clip the vinyl headphones artwork."""
    canvas = Image.new("RGB", (size, size), ICON_EDGE_BG)
    inner = int(round(size * (1.0 - 2.0 * safe_padding_ratio)))
    resized = img_rgba.resize((inner, inner), Image.Resampling.LANCZOS)
    offset = (size - inner) // 2
    canvas.paste(resized, (offset, offset), resized)
    return canvas

# 1. Generate SVG Favicon (rounded borderless squircle embedded as base64 PNG inside `<svg>`)
fav_png = make_rounded_squircle(app_icon, 128, radius_ratio=0.22, border_rgba=None)
buf = io.BytesIO()
fav_png.save(buf, format="PNG", optimize=True)
b64_fav = base64.b64encode(buf.getvalue()).decode("ascii")

svg_favicon = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128">
  <title>RaggieSoft Engine Room — Engine Room Records</title>
  <image width="128" height="128" href="data:image/png;base64,{b64_fav}" />
</svg>
"""
with open(os.path.join(music_root, "static/favicon.svg"), "w") as f:
    f.write(svg_favicon)
with open(os.path.join(music_root, "src/lib/assets/favicon.svg"), "w") as f:
    f.write(svg_favicon)
with open(os.path.join(cdn_pwa_dir, "icon.svg"), "w") as f:
    f.write(svg_favicon)

# 2. Generate Multi-Resolution favicon.ico (packs 16x16, 32x32, and 48x48 into one `.ico` file)
ico_base = make_rounded_squircle(app_icon, 256, radius_ratio=0.22, border_rgba=None)
ico_base.save(os.path.join(music_root, "static/favicon.ico"), format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])
ico_base.save(os.path.join(cdn_pwa_dir, "favicon.ico"), format="ICO", sizes=[(16, 16), (32, 32), (48, 48)])

# 3. Generate iOS & macOS Safari Dock Touch Icons (180x180 & 512x512 full-bleed RGB; OS applies its own squircle mask)
apple_180 = app_icon.resize((180, 180), Image.Resampling.LANCZOS).convert("RGB")
apple_512 = app_icon.resize((512, 512), Image.Resampling.LANCZOS).convert("RGB")
apple_512.save(os.path.join(static_icons_dir, "apple-touch-icon.png"), format="PNG", optimize=True)
apple_180.save(os.path.join(static_icons_dir, "apple-icon-180.png"), format="PNG", optimize=True)
apple_512.save(os.path.join(static_icons_dir, "apple-icon-512.png"), format="PNG", optimize=True)
apple_180.save(os.path.join(cdn_pwa_dir, "apple-icon-180.png"), format="PNG", optimize=True)
apple_512.save(os.path.join(cdn_pwa_dir, "apple-icon-512.png"), format="PNG", optimize=True)

# 4. Generate Full-Bleed Standard ("any") & Maskable ("maskable") Manifest Icons (192, 512, 1024)
icon_192_any = app_icon.resize((192, 192), Image.Resampling.LANCZOS).convert("RGB")
icon_512_any = app_icon.resize((512, 512), Image.Resampling.LANCZOS).convert("RGB")
icon_1024_any = app_icon.resize((1024, 1024), Image.Resampling.LANCZOS).convert("RGB")
icon_192_any.save(os.path.join(static_icons_dir, "icon-192.png"), format="PNG", optimize=True)
icon_512_any.save(os.path.join(static_icons_dir, "icon-512.png"), format="PNG", optimize=True)
icon_1024_any.save(os.path.join(static_icons_dir, "icon-1024.png"), format="PNG", optimize=True)
icon_192_any.save(os.path.join(cdn_pwa_dir, "icon-192.png"), format="PNG", optimize=True)
icon_512_any.save(os.path.join(cdn_pwa_dir, "icon-512.png"), format="PNG", optimize=True)
icon_1024_any.save(os.path.join(cdn_pwa_dir, "icon-1024.png"), format="PNG", optimize=True)

icon_192_mask = make_maskable_icon(app_icon, 192, safe_padding_ratio=0.09)
icon_512_mask = make_maskable_icon(app_icon, 512, safe_padding_ratio=0.09)
icon_192_mask.save(os.path.join(static_icons_dir, "manifest-icon-192.maskable.png"), format="PNG", optimize=True)
icon_512_mask.save(os.path.join(static_icons_dir, "manifest-icon-512.maskable.png"), format="PNG", optimize=True)
icon_192_mask.save(os.path.join(cdn_pwa_dir, "manifest-icon-192.maskable.png"), format="PNG", optimize=True)
icon_512_mask.save(os.path.join(cdn_pwa_dir, "manifest-icon-512.maskable.png"), format="PNG", optimize=True)

# 5. Generate All 46 iOS / iPadOS Startup Splash Screen Resolutions (Light & Dark = 92 files)
#    Each pair lists `(portrait_w, portrait_h)` and `(landscape_w, landscape_h)` in physical device pixels.
splash_resolutions = [
    (2048, 2732), (2732, 2048),
    (2064, 2752), (2752, 2064),
    (1668, 2420), (2420, 1668),
    (1668, 2388), (2388, 1668),
    (1668, 2224), (2224, 1668),
    (1536, 2048), (2048, 1536),
    (1640, 2360), (2360, 1640),
    (1620, 2160), (2160, 1620),
    (1488, 2266), (2266, 1488),
    (1320, 2868), (2868, 1320),
    (1206, 2622), (2622, 1206),
    (1260, 2736), (2736, 1260),
    (1290, 2796), (2796, 1290),
    (1179, 2556), (2556, 1179),
    (1170, 2532), (2532, 1170),
    (1284, 2778), (2778, 1284),
    (1080, 2340), (2340, 1080),
    (1242, 2688), (2688, 1242),
    (1125, 2436), (2436, 1125),
    (828, 1792),  (1792, 828),
    (1242, 2208), (2208, 1242),
    (750, 1334),  (1334, 750),
    (640, 1136),  (1136, 640),
]

# Renders one co-branded launch splash image (`w` x `h`) in either Light Mode or Dark Mode
def make_cobranded_splash(w, h, is_dark):
    bg_rgb = DARK_BG if is_dark else LIGHT_BG
    text_primary = DARK_TEXT_PRIMARY if is_dark else LIGHT_TEXT_PRIMARY
    text_accent = DARK_TEXT_ACCENT if is_dark else LIGHT_TEXT_ACCENT
    text_muted = DARK_TEXT_MUTED if is_dark else LIGHT_TEXT_MUTED
    border_rgba = (56, 189, 248, 155) if is_dark else (15, 23, 42, 90)
    gear_src = cropped_gear_white if is_dark else cropped_gear_black

    canvas = Image.new("RGBA", (w, h), bg_rgb + (255,))
    short_side = min(w, h)
    is_landscape = w > h

    # Center Hero App Icon size (proportional to the shorter screen dimension)
    icon_dim = int(round(short_side * (0.24 if is_landscape else 0.28)))
    squircle = make_rounded_squircle(app_icon, icon_dim, radius_ratio=0.225, border_rgba=border_rgba)

    # Soft Gaussian-blurred elevation drop shadow behind the squircle app icon
    shadow_pad = int(round(icon_dim * 0.18))
    shadow = Image.new("RGBA", (icon_dim + shadow_pad * 2, icon_dim + shadow_pad * 2), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(shadow)
    sr = int(round(icon_dim * 0.225))
    shadow_alpha = 145 if is_dark else 70
    sdraw.rounded_rectangle(
        (shadow_pad, shadow_pad, shadow_pad + icon_dim - 1, shadow_pad + icon_dim - 1),
        radius=sr,
        fill=(0, 0, 0, shadow_alpha),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=max(6, int(round(icon_dim * 0.045)))))

    center_x = w // 2
    icon_y = int(round(h * (0.22 if is_landscape else 0.27))) - (icon_dim // 2)
    shadow_offset_y = max(4, int(round(icon_dim * 0.03)))

    canvas.alpha_composite(shadow, (center_x - icon_dim // 2 - shadow_pad, icon_y - shadow_pad + shadow_offset_y))
    canvas.alpha_composite(squircle, (center_x - icon_dim // 2, icon_y))

    draw = ImageDraw.Draw(canvas)

    # Typography sizes scaled dynamically to `short_side` so iPhone SE and 13" iPad Pro both look balanced
    title_sz = max(24, int(round(short_side * (0.045 if is_landscape else 0.052))))
    sub_sz = max(13, int(round(short_side * (0.019 if is_landscape else 0.021))))
    imp_sub_sz = max(11, int(round(short_side * (0.015 if is_landscape else 0.0165))))

    font_title = load_font(SANS_BOLD_CANDIDATES, title_sz)
    font_sub = load_font(SANS_BOLD_CANDIDATES, sub_sz)
    font_imp_sub = load_font(SANS_REG_CANDIDATES, imp_sub_sz)

    # App Title + Subtitle centered horizontally below the squircle hero icon
    title_text = "RaggieSoft Engine Room"
    sub_text = "HI-RES NARRATIVE AUDIO & LYRICS"

    title_y = icon_y + icon_dim + int(round(short_side * 0.042))
    tb = draw.textbbox((0, 0), title_text, font=font_title)
    tw = tb[2] - tb[0]
    draw.text((center_x - tw // 2, title_y), title_text, font=font_title, fill=text_primary)

    sub_y = title_y + (tb[3] - tb[1]) + int(round(short_side * 0.018))
    sb = draw.textbbox((0, 0), sub_text, font=font_sub)
    sw = sb[2] - sb[0]
    draw.text((center_x - sw // 2, sub_y), sub_text, font=font_sub, fill=text_accent)

    # Bottom Co-Branded Imprint Lockup (Engine Room Records Gear Logo + Division Label)
    gear_h = max(36, int(round(short_side * (0.068 if is_landscape else 0.078))))
    gear_w = int(round(gear_h * (gear_src.width / gear_src.height)))
    gear_resized = gear_src.resize((gear_w, gear_h), Image.Resampling.LANCZOS)

    imp_line2 = "Official Record Label & Audio Imprint of RaggieSoft Media"
    ib2 = draw.textbbox((0, 0), imp_line2, font=font_imp_sub)
    iw2, ih2 = ib2[2] - ib2[0], ib2[3] - ib2[1]

    bottom_margin = int(round(h * (0.085 if is_landscape else 0.075)))
    imp_sub_y = h - bottom_margin - ih2
    gear_y = imp_sub_y - int(round(short_side * 0.018)) - gear_h

    canvas.alpha_composite(gear_resized, (center_x - gear_w // 2, gear_y))
    draw.text((center_x - iw2 // 2, imp_sub_y), imp_line2, font=font_imp_sub, fill=text_muted)

    # Convert RGBA -> RGB before saving as optimized JPEG
    return canvas.convert("RGB")

# Loop through all 46 device resolutions and export both Light and Dark splash JPEGs (92 total)
for (w, h) in splash_resolutions:
    light_img = make_cobranded_splash(w, h, is_dark=False)
    light_img.save(os.path.join(cdn_pwa_dir, f"apple-splash-{w}-{h}.jpg"), format="JPEG", quality=92, optimize=True)

    dark_img = make_cobranded_splash(w, h, is_dark=True)
    dark_img.save(os.path.join(cdn_pwa_dir, f"apple-splash-dark-{w}-{h}.jpg"), format="JPEG", quality=92, optimize=True)

print(f"Generated {len(splash_resolutions)} Light and {len(splash_resolutions)} Dark Listening Room splash screens in {cdn_pwa_dir}")
EOF

echo "RaggieSoft Engine Room PWA assets generated successfully!"

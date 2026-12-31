#!/usr/bin/env python3
"""
================================================================================
scripts/generate-song-og-cards.py — Zero-Token Deterministic Song OG Compositor
================================================================================
Plain-English Overview (100-Level Python & Digital Graphics Guide):
  What does this script do, and why does it exist?
    When you share a song link from RaggieSoft Engine Room (`https://music.raggiesoft.com`)
    in iMessage, Discord, Bluesky, Slack, LinkedIn, Facebook, or X, social apps look
    for a `1200x630` OpenGraph preview card (`<meta property="og:image">`).

    Instead of spending AI image-generation credits on 501+ individual song cards—or
    falling back to one generic album cover for every track—this script composites
    broadcast-quality `1200x630` widescreen cards locally using pure deterministic
    Python + Pillow (`PIL`) pixel math (0 AI tokens, ~0.03s per card!):

      1. Full-Bleed Story Cinema Style ("Style A") — For songs with slideshow scenes
         (`stageMedia`) or an optional custom `ogBackground` scene:
           - Smart upper-third crop (`y_bias`) keeps character faces unobstructed.
           - Smooth multi-stop cinema vignette across the lower third guarantees
             crisp WCAG contrast over both bright daylight and dark night scenes.
           - Displays the Artist Emblem (`band-icon.png` or corner flood-keyed
             `band-logo.png`/`.jpg`), `ARTIST • ALBUM` eyebrow, bold `Song Title`,
             a top-right `STORY CINEMA • N SCENES` (or `MUSIC VIDEO`) pill badge,
             and a subtle `RAGGIESOFT ENGINE ROOM` corner signature.

      2. Atmospheric Album-Sleeve Fallback — For songs that do not yet have their
         own slideshow scene:
           - Creates a rich blurred backdrop from `album-art.jpg`, floats a crisp
             `356x356` rounded album sleeve on the right, and aligns the Artist
             Emblem, Artist Name, Song Title, and Album Name cleanly on the left
             so typography never collides with baked-in album-cover lettering.

  Incremental Content-Hash Caching (`< 0.15s` Rebuilds):
    Stores a SHA-256 fingerprint of each track's inputs in
    `~/Developer/ai-staging/music-og-card-cache.json`. Unchanged tracks whose
    `<album>/og/<trackSlug>-og.jpg` file already exists on disk are skipped
    instantly without touching file modification times or churning Git history!

  Optional Per-Track Customization in `tracks.json` (Zero Code Edits Needed):
    - Mark `"ogHero": true` on any cue inside a track's `"stageMedia"` array to
      feature that exact moment (e.g., Courtney's Chorus One vocal booth frame on
      "The Illusion: Syntax Error").
    - Or set `"ogSceneIndex": 3` (0-based) on a track object.
    - Or set `"ogBackground": "/raggiesoft-books/images/..."` if you ever direct
      an artist or AI to paint a dedicated widescreen background for a song's card.
    - Optional `"ogFocusY": 0.18` (`0.0` = top edge, `0.5` = center, `1.0` = bottom)
      fine-tunes vertical framing on any individual song or cue.
================================================================================
"""

from __future__ import annotations

import argparse
from collections import deque
import hashlib
import json
import math
import os
from pathlib import Path
import re
import sys
from typing import Any

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

# Bump `TEMPLATE_VERSION` whenever visual layout geometry or typography changes
# so the incremental cache knows to re-render existing cards cleanly.
TEMPLATE_VERSION = "style-a-v2.1"

# Standard OpenGraph / Twitter `summary_large_image` dimensions (1.905:1 widescreen).
CARD_W = 1200
CARD_H = 630

# Base public CDN prefix mapped to `raggiesoft-servers/raggiesoft-assets/`.
CDN_ORIGIN = "https://assets.raggiesoft.com"

# Per-artist signature accent RGB colors matching Engine Room Records visual lore.
ARTIST_ACCENTS: dict[str, tuple[int, int, int]] = {
    "crimson-node": (244, 63, 78),
    "the-stardust-engine": (129, 140, 248),
    "the-paper-wall": (245, 194, 92),
    "mana-canvas": (56, 189, 248),
    "firelight": (192, 132, 252),
    "fractured-prisms": (167, 139, 250),
    "the-arctic-symphony-project": (52, 211, 153),
    "the-hoshizora-ensemble": (251, 191, 36),
}
DEFAULT_ACCENT: tuple[int, int, int] = (129, 140, 248)


# ------------------------------------------------------------------------------
# 1. CROSS-PLATFORM FONT LOADER (macOS SF Pro, Windows 11 Segoe UI, Linux Sans)
# ------------------------------------------------------------------------------
# Caches loaded FreeType font objects by `(size, weight, width)` so rendering
# 501 cards doesn't re-open font files from disk thousands of times.
_FONT_CACHE: dict[tuple[int, int, int], ImageFont.FreeTypeFont] = {}


def load_ui_font(size: int, weight: int = 600, width: int = 100) -> ImageFont.FreeTypeFont:
    """
    Loads a crisp system UI font across macOS (`SFNS.ttf` variable font),
    Windows 11 Pro (`SegUIVar.ttf` / `segoeuib.ttf`), and Linux (`DejaVuSans`).
    """
    key = (size, weight, width)
    if key in _FONT_CACHE:
        return _FONT_CACHE[key]

    # 1. macOS San Francisco Variable Font (`Width`, `Optical Size`, `GRAD`, `Weight`)
    mac_sf = Path("/System/Library/Fonts/SFNS.ttf")
    if mac_sf.exists():
        font = ImageFont.truetype(str(mac_sf), size)
        try:
            opt = max(17, min(96, size))
            font.set_variation_by_axes([width, opt, 400, weight])
        except Exception:
            pass
        _FONT_CACHE[key] = font
        return font

    # 2. Windows 11 Pro Segoe UI Variable / Bold / Regular
    win_fonts = Path(os.environ.get("WINDIR", r"C:\Windows")) / "Fonts"
    win_var = win_fonts / "SegUIVar.ttf"
    if win_var.exists():
        font = ImageFont.truetype(str(win_var), size)
        try:
            # Segoe UI Variable axes: Weight (300..700), Optical Size (8..36)
            w_clamped = max(300, min(700, weight))
            opt = max(8, min(36, size))
            font.set_variation_by_axes([w_clamped, opt])
        except Exception:
            pass
        _FONT_CACHE[key] = font
        return font

    candidates = [
        win_fonts / ("segoeuib.ttf" if weight >= 680 else "segoeui.ttf"),
        Path("/usr/share/fonts/truetype/inter/Inter-Bold.ttf" if weight >= 680 else "/usr/share/fonts/truetype/inter/Inter-Medium.ttf"),
        Path("/usr/share/fonts/truetype/liberation2/LiberationSans-Bold.ttf" if weight >= 680 else "/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf"),
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if weight >= 680 else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
    ]
    for cand in candidates:
        if cand.exists():
            font = ImageFont.truetype(str(cand), size)
            _FONT_CACHE[key] = font
            return font

    fallback = ImageFont.load_default(size=size)
    _FONT_CACHE[key] = fallback  # type: ignore[assignment]
    return fallback  # type: ignore[return-value]


# ------------------------------------------------------------------------------
# 2. ARTIST EMBLEM LOADER & PERIMETER FLOOD-FILL BACKGROUND KEYING
# ------------------------------------------------------------------------------
def crop_to_alpha_bounds(im: Image.Image, pad: int = 10) -> Image.Image:
    """
    Centers the non-transparent foreground of an RGBA emblem inside a clean
    square canvas with uniform optical padding (`pad` pixels on all sides).
    """
    alpha_thresh = im.getchannel("A").point(lambda a: 255 if a > 18 else 0)
    bbox = alpha_thresh.getbbox()
    if not bbox:
        return im
    x0, y0, x1, y1 = bbox
    bw, bh = x1 - x0, y1 - y0
    side = max(bw, bh) + pad * 2
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    out = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    paste_x = (side - im.width) // 2 + (im.width // 2 - cx)
    paste_y = (side - im.height) // 2 + (im.height // 2 - cy)
    out.alpha_composite(im, (paste_x, paste_y))
    return out


def load_keyed_artist_emblem(logo_path: Path, threshold: int = 34) -> Image.Image:
    """
    Loads an artist's emblem (`band-icon.png`, `band-logo.png`, or `band-logo.jpg`).
    If the image already has transparency, preserves it directly. Otherwise, runs a
    Breadth-First Search (BFS) flood-fill starting ONLY from the outer perimeter pixels
    to strip solid dark backgrounds while keeping 100% of dark interior seal pixels intact.
    """
    im = Image.open(logo_path).convert("RGBA")
    alpha_min, _ = im.getchannel("A").getextrema()
    if alpha_min < 16:
        return crop_to_alpha_bounds(im, pad=10)

    work = im.resize((512, 512), Image.Resampling.LANCZOS)
    px = work.load()
    w, h = work.size

    # Average the 4 outer corner pixels to detect the background backdrop color.
    corners = [px[0, 0], px[w - 1, 0], px[0, h - 1], px[w - 1, h - 1]]
    bg_r = sum(c[0] for c in corners) / 4.0
    bg_g = sum(c[1] for c in corners) / 4.0
    bg_b = sum(c[2] for c in corners) / 4.0

    def is_outer_dark_bg(x: int, y: int) -> bool:
        r, g, b, _ = px[x, y]
        dist = math.sqrt((r - bg_r) ** 2 + (g - bg_g) ** 2 + (b - bg_b) ** 2)
        return dist <= threshold and max(r, g, b) <= 62

    visited = bytearray(w * h)
    fg_mask = Image.new("L", (w, h), 255)
    mpx = fg_mask.load()
    queue: deque[tuple[int, int]] = deque()

    # Seed BFS strictly along the 4 outer edges of the square image.
    for x in range(w):
        for y in (0, h - 1):
            idx = y * w + x
            if not visited[idx] and is_outer_dark_bg(x, y):
                visited[idx] = 1
                queue.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            idx = y * w + x
            if not visited[idx] and is_outer_dark_bg(x, y):
                visited[idx] = 1
                queue.append((x, y))

    while queue:
        cx, cy = queue.popleft()
        mpx[cx, cy] = 0
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                nidx = ny * w + nx
                if not visited[nidx] and is_outer_dark_bg(nx, ny):
                    visited[nidx] = 1
                    queue.append((nx, ny))

    # 1px erosion + 1.1px Gaussian feather removes anti-aliased dark fringe halos.
    eroded = fg_mask.filter(ImageFilter.MinFilter(3))
    smooth_alpha = eroded.filter(ImageFilter.GaussianBlur(radius=1.1))
    work.putalpha(smooth_alpha)
    return crop_to_alpha_bounds(work, pad=10)


# ------------------------------------------------------------------------------
# 3. GEOMETRY, GRADIENTS & TYPOGRAPHY COMPOSITING HELPERS
# ------------------------------------------------------------------------------
def smart_cover_crop(im: Image.Image, target_w: int, target_h: int, y_bias: float = 0.20) -> Image.Image:
    """
    Scales `im` uniformly to fill `(target_w, target_h)` (CSS `object-fit: cover`),
    biasing vertical placement toward the upper fifth (`y_bias=0.20`) so character
    faces and upper focal points stay clear of the lower-third broadcast gradient.
    """
    src_w, src_h = im.size
    scale = max(target_w / src_w, target_h / src_h)
    nw = max(target_w, int(round(src_w * scale)))
    nh = max(target_h, int(round(src_h * scale)))
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - target_w) // 2
    bias_clamped = max(0.0, min(1.0, float(y_bias)))
    top = int(round((nh - target_h) * bias_clamped))
    return resized.crop((left, top, left + target_w, top + target_h))


def build_vertical_gradient(
    w: int,
    h: int,
    stops: list[tuple[float, tuple[int, int, int, int]]],
) -> Image.Image:
    """
    Generates a smooth 1D vertical RGBA gradient stretched across `w x h` using
    smoothstep (`3u^2 - 2u^3`) interpolation to prevent visible color banding.
    """
    col = Image.new("RGBA", (1, h))
    cpx = col.load()
    for y in range(h):
        t = y / max(1, h - 1)
        for i in range(len(stops) - 1):
            t0, c0 = stops[i]
            t1, c1 = stops[i + 1]
            if t <= t1 or i == len(stops) - 2:
                u = 0.0 if t1 == t0 else max(0.0, min(1.0, (t - t0) / (t1 - t0)))
                u = u * u * (3.0 - 2.0 * u)
                cpx[0, y] = tuple(int(round(c0[k] + (c1[k] - c0[k]) * u)) for k in range(4))  # type: ignore[assignment]
                break
    return col.resize((w, h), Image.Resampling.NEAREST)


# Pre-compute the two shared 1200x630 vertical vignette layers once per process!
_STYLE_A_GRADIENT = build_vertical_gradient(
    CARD_W,
    CARD_H,
    [
        (0.00, (6, 9, 15, 110)),
        (0.16, (6, 9, 15, 0)),
        (0.50, (6, 9, 15, 0)),
        (0.68, (7, 10, 18, 138)),
        (0.83, (7, 10, 18, 226)),
        (1.00, (5, 8, 14, 248)),
    ],
)

_FALLBACK_GRADIENT = build_vertical_gradient(
    CARD_W,
    CARD_H,
    [
        (0.00, (6, 9, 16, 125)),
        (0.45, (6, 9, 16, 75)),
        (1.00, (5, 8, 14, 208)),
    ],
)


def fit_single_line(
    draw: ImageDraw.ImageDraw,
    text: str,
    max_w: int,
    start_size: int,
    min_size: int,
    weight: int = 800,
) -> tuple[ImageFont.FreeTypeFont, str]:
    """
    Shrinks font size between `start_size` and `min_size` until `text` fits inside
    `max_w` pixels, adding an ellipsis (`…`) only if still wider at `min_size`.
    """
    size = start_size
    while size > min_size:
        font = load_ui_font(size, weight=weight)
        bbox = draw.textbbox((0, 0), text, font=font)
        if (bbox[2] - bbox[0]) <= max_w:
            return font, text
        size -= 2

    font = load_ui_font(min_size, weight=weight)
    trimmed = text
    while len(trimmed) > 4 and (draw.textbbox((0, 0), trimmed + "…", font=font)[2]) > max_w:
        trimmed = trimmed[:-1].rstrip()
    return font, (trimmed + "…" if trimmed != text else trimmed)


def wrap_lines(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: ImageFont.FreeTypeFont,
    max_w: int,
    max_lines: int = 2,
) -> list[str]:
    """Word-wraps `text` across at most `max_lines`, ellipsizing the final line if needed."""
    words = text.split()
    if not words:
        return [""]
    lines: list[str] = []
    cur = ""
    for idx, word in enumerate(words):
        cand = f"{cur} {word}".strip()
        if not cur or draw.textbbox((0, 0), cand, font=font)[2] <= max_w:
            cur = cand
        else:
            if len(lines) == max_lines - 1:
                rem = f"{cur} {' '.join(words[idx:])}".strip()
                while len(rem) > 4 and draw.textbbox((0, 0), rem + "…", font=font)[2] > max_w:
                    rem = rem[:-1].rstrip()
                lines.append(rem + "…")
                return lines
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines[:max_lines]


def draw_play_triangle(draw: ImageDraw.ImageDraw, cx: float, cy: float, r: float, fill: tuple[int, int, int, int]) -> None:
    pts = [
        (cx - r * 0.45, cy - r * 0.65),
        (cx - r * 0.45, cy + r * 0.65),
        (cx + r * 0.72, cy),
    ]
    draw.polygon(pts, fill=fill)


# ------------------------------------------------------------------------------
# 4. STYLE A & FALLBACK CARD RENDERERS (`1200x630` RGB)
# ------------------------------------------------------------------------------
def render_style_a_scene_card(
    scene_path: Path,
    emblem_im: Image.Image | None,
    song_title: str,
    artist_name: str,
    album_name: str,
    accent_rgb: tuple[int, int, int],
    badge_text: str,
    focus_y: float = 0.20,
    left_badge_text: str = "STORY CINEMA™",
) -> Image.Image:
    """
    Renders Style A (Layout A): Full-bleed widescreen Story Cinema™ poster card
    designed to serve BOTH as the `1200x630` social OpenGraph card AND as the
    primary widescreen thumbnail displayed inside RaggieSoft Engine Room:
      - Top-Left Pill: `▶ STORY CINEMA™` (signature rose-crimson outline)
      - Top-Right Pill: Edition / Era Name (`X-1 STARDUST PROTOTYPE`, `1987 4:3 BROADCAST VHS`, etc., with ZERO scene counts)
      - Bottom-Left Lower-Third: `| ARTIST • ALBUM` eyebrow, bold `Song Title`, and `RAGGIESOFT ENGINE ROOM • music.raggiesoft.com`
      - Bottom-Right Corner: Clean, unboxed transparent `band-logo.png` medallion with soft alpha drop shadow
      - Horizontal `52px` safe margin keeps 100% of pills, text, and logo uncropped inside both `1200x630` and `16:9` containers.
    """
    safe_x = 52
    top_y = 28
    bot_margin = 28
    rose_rgb = (244, 63, 94)

    scene = Image.open(scene_path).convert("RGBA")
    canvas = smart_cover_crop(scene, CARD_W, CARD_H, y_bias=focus_y)
    canvas.alpha_composite(_STYLE_A_GRADIENT)

    overlay = Image.new("RGBA", (CARD_W, CARD_H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)

    f_badge = load_ui_font(16, weight=760, width=104)
    pill_h = 38
    pad_x = 18
    icon_space = 22

    # 1A. Top-Left Story Cinema™ Brand Pill (`▶ STORY CINEMA™`)
    if left_badge_text:
        ltb = d.textbbox((0, 0), left_badge_text, font=f_badge)
        ltw, lth = ltb[2] - ltb[0], ltb[3] - ltb[1]
        lpill_w = pad_x * 2 + icon_space + ltw
        lx0, ly0 = safe_x, top_y
        lx1, ly1 = lx0 + lpill_w, ly0 + pill_h
        d.rounded_rectangle(
            [lx0, ly0, lx1, ly1],
            radius=19,
            fill=(10, 14, 22, 218),
            outline=(*rose_rgb, 215),
            width=2,
        )
        draw_play_triangle(d, lx0 + pad_x + 6, (ly0 + ly1) / 2.0, 7.0, (*rose_rgb, 255))
        d.text(
            (lx0 + pad_x + icon_space, ly0 + (pill_h - lth) // 2 - ltb[1]),
            left_badge_text,
            font=f_badge,
            fill=(255, 255, 255, 255),
        )

    # 1B. Top-Right Edition / Era Pill (Zero Scene Counts for Motion-Video Future-Proofing)
    if badge_text:
        rtb = d.textbbox((0, 0), badge_text, font=f_badge)
        rtw, rth = rtb[2] - rtb[0], rtb[3] - rtb[1]
        rpill_w = pad_x * 2 + rtw
        rx1 = CARD_W - safe_x
        rx0 = rx1 - rpill_w
        ry0, ry1 = top_y, top_y + pill_h
        d.rounded_rectangle(
            [rx0, ry0, rx1, ry1],
            radius=19,
            fill=(10, 14, 22, 218),
            outline=(*accent_rgb, 205),
            width=2,
        )
        d.text(
            (rx0 + pad_x, ry0 + (pill_h - rth) // 2 - rtb[1]),
            badge_text,
            font=f_badge,
            fill=(248, 250, 255, 255),
        )

    # 2. Bottom-Right Transparent Artist Emblem (`band-logo.png`, unboxed with soft drop shadow)
    logo_size = 112
    logo_x = CARD_W - safe_x - logo_size
    logo_y = CARD_H - bot_margin - logo_size
    if emblem_im is not None:
        trimmed_emblem = crop_to_alpha_bounds(emblem_im, pad=4)
        resized_emblem = trimmed_emblem.resize((logo_size, logo_size), Image.Resampling.LANCZOS)
        shadow_alpha = resized_emblem.getchannel("A").filter(ImageFilter.GaussianBlur(radius=6))
        shadow_layer = Image.new("RGBA", (logo_size, logo_size), (0, 0, 0, 185))
        shadow_layer.putalpha(shadow_alpha)
        overlay.alpha_composite(shadow_layer, (logo_x + 2, logo_y + 4))
        overlay.alpha_composite(resized_emblem, (logo_x, logo_y))
        max_text_w = logo_x - safe_x - 28
    else:
        max_text_w = CARD_W - safe_x * 2

    # 3. Bottom-Left Lower-Third (`| ARTIST • ALBUM` + Bold Song Title + RaggieSoft Engine Room Signature)
    text_x = safe_x
    eyebrow = f"{artist_name.upper()}   •   {album_name.upper()}"
    sub_line = "RAGGIESOFT ENGINE ROOM   •   music.raggiesoft.com"

    f_eye, eye_fit = fit_single_line(d, eyebrow, max_text_w, start_size=18, min_size=13, weight=740)
    f_title, title_fit = fit_single_line(d, song_title, max_text_w, start_size=48, min_size=26, weight=860)
    f_sub = load_ui_font(14, weight=640, width=102)

    eb = d.textbbox((0, 0), eye_fit, font=f_eye)
    tb = d.textbbox((0, 0), title_fit, font=f_title)
    sb = d.textbbox((0, 0), sub_line, font=f_sub)
    eh, th, sh = eb[3] - eb[1], tb[3] - tb[1], sb[3] - sb[1]
    gap1 = 8
    gap2 = 10
    total_h = eh + gap1 + th + gap2 + sh
    start_y = CARD_H - bot_margin - total_h - 4

    d.rounded_rectangle([text_x, start_y + 2, text_x + 4, start_y + eh + 2], radius=2, fill=(*accent_rgb, 255))
    d.text((text_x + 13, start_y - eb[1] + 1), eye_fit, font=f_eye, fill=(0, 0, 0, 200))
    d.text((text_x + 12, start_y - eb[1]), eye_fit, font=f_eye, fill=(224, 232, 248, 248))

    ty = start_y + eh + gap1
    d.text((text_x + 2, ty - tb[1] + 2), title_fit, font=f_title, fill=(0, 0, 0, 220))
    d.text((text_x, ty - tb[1]), title_fit, font=f_title, fill=(255, 255, 255, 255))

    sy = ty + th + gap2
    d.text((text_x + 1, sy - sb[1] + 1), sub_line, font=f_sub, fill=(0, 0, 0, 195))
    d.text((text_x, sy - sb[1]), sub_line, font=f_sub, fill=(*accent_rgb, 235))

    canvas.alpha_composite(overlay)
    return canvas.convert("RGB")


def render_fallback_sleeve_card(
    album_art_path: Path,
    emblem_im: Image.Image | None,
    song_title: str,
    artist_name: str,
    album_name: str,
    accent_rgb: tuple[int, int, int],
) -> Image.Image:
    """
    Renders the matching widescreen card for tracks that do not yet have their own
    individual slideshow scene: atmospheric blurred album-cover backdrop + crisp
    floating 356x356 rounded album sleeve on the right + Artist Emblem, Artist Name,
    Song Title, and Album Name on the left.
    """
    art = Image.open(album_art_path).convert("RGBA")
    bg = smart_cover_crop(art, CARD_W, CARD_H, y_bias=0.5).filter(ImageFilter.GaussianBlur(radius=34))
    bg = ImageEnhance.Brightness(bg).enhance(0.36)
    bg = ImageEnhance.Color(bg).enhance(1.18)
    bg.alpha_composite(_FALLBACK_GRADIENT)

    overlay = Image.new("RGBA", (CARD_W, CARD_H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)

    sleeve_size = 356
    sx = CARD_W - 64 - sleeve_size
    sy = (CARD_H - sleeve_size) // 2

    # Soft drop shadow beneath floating square album sleeve
    shadow = Image.new("RGBA", (CARD_W, CARD_H), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(
        [sx + 6, sy + 14, sx + sleeve_size + 6, sy + sleeve_size + 14],
        radius=24,
        fill=(0, 0, 0, 175),
    )
    overlay.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(radius=18)))

    sleeve = art.resize((sleeve_size, sleeve_size), Image.Resampling.LANCZOS)
    smask = Image.new("L", (sleeve_size, sleeve_size), 0)
    ImageDraw.Draw(smask).rounded_rectangle([0, 0, sleeve_size - 1, sleeve_size - 1], radius=22, fill=255)
    sleeve.putalpha(smask)
    overlay.alpha_composite(sleeve, (sx, sy))
    d.rounded_rectangle(
        [sx, sy, sx + sleeve_size, sy + sleeve_size],
        radius=22,
        outline=(255, 255, 255, 68),
        width=2,
    )

    lx = 60
    left_w = sx - lx - 48
    cur_y = sy

    if emblem_im is not None:
        logo_box = 112
        d.rounded_rectangle(
            [lx - 6, sy - 6, lx + logo_box + 6, sy + logo_box + 6],
            radius=26,
            fill=(11, 15, 24, 188),
            outline=(*accent_rgb, 155),
            width=2,
        )
        overlay.alpha_composite(emblem_im.resize((logo_box, logo_box), Image.Resampling.LANCZOS), (lx, sy))
        cur_y = sy + logo_box + 28

    f_art, art_fit = fit_single_line(d, artist_name.upper(), left_w, start_size=20, min_size=14, weight=760)
    ab = d.textbbox((0, 0), art_fit, font=f_art)
    d.rounded_rectangle([lx, cur_y + 2, lx + 4, cur_y + (ab[3] - ab[1]) + 2], radius=2, fill=(*accent_rgb, 255))
    d.text((lx + 14, cur_y - ab[1]), art_fit, font=f_art, fill=(*accent_rgb, 255))
    cur_y += (ab[3] - ab[1]) + 14

    # Dynamic 1-to-2 line song title sizing
    title_font_size = 42 if len(song_title) <= 34 else 36
    f_song = load_ui_font(title_font_size, weight=860)
    lines = wrap_lines(d, song_title, f_song, left_w, max_lines=2)
    for ln in lines:
        lb = d.textbbox((0, 0), ln, font=f_song)
        d.text((lx, cur_y - lb[1]), ln, font=f_song, fill=(255, 255, 255, 255))
        cur_y += (lb[3] - lb[1]) + 10

    cur_y += 8
    f_alb, alb_fit = fit_single_line(d, album_name, left_w, start_size=20, min_size=14, weight=580)
    alb_b = d.textbbox((0, 0), alb_fit, font=f_alb)
    d.text((lx, cur_y - alb_b[1]), alb_fit, font=f_alb, fill=(214, 224, 242, 236))

    f_brand = load_ui_font(14, weight=720)
    d.text(
        (lx, sy + sleeve_size - 16),
        "RAGGIESOFT ENGINE ROOM  •  music.raggiesoft.com",
        font=f_brand,
        fill=(168, 180, 204, 212),
    )

    bg.alpha_composite(overlay)
    return bg.convert("RGB")


# ------------------------------------------------------------------------------
# 5. ASSET URL -> LOCAL DISK PATH RESOLUTION & HERO SCENE SELECTION
# ------------------------------------------------------------------------------
def is_sept11_protected_path(raw: str) -> bool:
    """Immutable RaggieSoft guardrail: NEVER attach any image referencing Sept 11, 2001."""
    low = raw.lower()
    return "2001-09-11" in low or "sept-11-2001" in low or "september-11-2001" in low


def url_or_rel_to_local_asset(raw: str, assets_root: Path, music_static_dir: Path) -> Path | None:
    """
    Maps a CDN URL (`https://assets.raggiesoft.com/...`) or root-relative asset
    path (`/raggiesoft-books/...`) to its physical file inside `raggiesoft-assets/`.
    """
    s = str(raw or "").strip()
    if not s or is_sept11_protected_path(s):
        return None

    rel = ""
    if s.startswith(CDN_ORIGIN + "/"):
        rel = s[len(CDN_ORIGIN) + 1 :]
    elif s.startswith("https://music.raggiesoft.com/"):
        mrel = s[len("https://music.raggiesoft.com/") :]
        cand_static = music_static_dir / mrel
        if cand_static.is_file():
            return cand_static
    elif s.startswith("/"):
        rel = s.lstrip("/")
    else:
        rel = s

    rel = rel.split("?", 1)[0].split("#", 1)[0]
    if not rel:
        return None

    cand = assets_root / rel
    if cand.is_file():
        return cand
    cand_static = music_static_dir / rel
    if cand_static.is_file():
        return cand_static
    return None


def select_track_hero_scene(
    track: dict[str, Any],
    raw_track: dict[str, Any],
    assets_root: Path,
    music_static_dir: Path,
) -> tuple[Path | None, str, float]:
    """
    Selects the best local scene image, badge label, and vertical crop `focus_y`
    for a track using a 3-tier priority order:
      1. Explicit `ogBackground` / `ogSceneSrc` in `tracks.json`
      2. `stageMedia` cue marked `"ogHero": true` (or `raw_track["ogSceneIndex"]`)
      3. First valid image/poster in compiled `track["stageMedia"]`
    Returns `(None, "", 0.20)` when no individual scene exists (triggering the
    blurred-backdrop + floating square album sleeve fallback layout).
    """
    default_focus = float(raw_track.get("ogFocusY", track.get("ogFocusY", 0.20)))
    stage_media: list[dict[str, Any]] = list(track.get("stageMedia") or [])
    raw_stage_media: list[dict[str, Any]] = list(raw_track.get("stageMedia") or [])

    # STRICT STORY CINEMA APPROVAL GATE:
    # Only songs with an approved, hand-built Story Cinema slideshow (`stage_media`
    # populated by `build-catalog.js` after checking `APPROVED_STORY_CINEMA_TRACKS`
    # or `storyCinemaApproved === true`)—or an explicit `"ogApproved": true` flag—
    # may use a character/story scene backdrop. Every other song MUST render the
    # Album-Sleeve card (`render_fallback_sleeve_card`) using its album artwork!
    if len(stage_media) == 0 and raw_track.get("ogApproved") is not True:
        return None, "", default_focus

    stage_shows: list[dict[str, Any]] = list(track.get("stageShows") or [])
    is_bts = (
        str(raw_track.get("storyCinemaFormat") or track.get("storyCinemaFormat") or "").strip()
        == "behind-the-scenes"
    )
    explicit_badge = str(raw_track.get("ogBadge") or track.get("ogBadge") or "").strip().upper()
    if len(stage_shows) > 1:
        badge = f"{len(stage_shows)} EDITIONS AVAILABLE"
    elif explicit_badge:
        badge = explicit_badge
    elif is_bts:
        badge = "DOCUMENTARY FEATURE"
    else:
        badge = "OFFICIAL EDITION"

    # Tier 1: Explicit custom background image (`ogBackground` / `ogSceneSrc`)
    custom_bg = str(raw_track.get("ogBackground") or raw_track.get("ogSceneSrc") or "").strip()
    if custom_bg:
        p = url_or_rel_to_local_asset(custom_bg, assets_root, music_static_dir)
        if p is not None:
            return p, (badge or "STORY SCENE"), default_focus

    # Tier 2: Cue flagged `"ogHero": true` inside `tracks.json` (or `ogSceneIndex`)
    chosen_cue: dict[str, Any] | None = None
    for idx, rc in enumerate(raw_stage_media):
        if isinstance(rc, dict) and rc.get("ogHero"):
            chosen_cue = stage_media[idx] if idx < len(stage_media) else rc
            if "ogFocusY" in rc:
                default_focus = float(rc["ogFocusY"])
            break

    if chosen_cue is None and "ogSceneIndex" in raw_track:
        try:
            sidx = int(raw_track["ogSceneIndex"])
            if 0 <= sidx < len(stage_media):
                chosen_cue = stage_media[sidx]
        except (TypeError, ValueError):
            pass

    # Tier 3: First available `stageMedia` frame
    candidates = ([chosen_cue] if chosen_cue is not None else []) + stage_media
    for cue in candidates:
        if not isinstance(cue, dict):
            continue
        src = str(cue.get("poster") or cue.get("src") or "").strip()
        p = url_or_rel_to_local_asset(src, assets_root, music_static_dir)
        if p is not None:
            cue_focus = float(cue.get("ogFocusY", default_focus))
            return p, badge, cue_focus

    return None, "", default_focus


def select_stage_show_hero_scene(
    show: dict[str, Any],
    raw_show: dict[str, Any],
    assets_root: Path,
    music_static_dir: Path,
    default_focus: float = 0.20,
) -> tuple[Path | None, str, float]:
    """
    Selects the dedicated hero scene, custom top-right pill badge, and vertical
    crop `focus_y` for an individual slideshow entry inside `track["stageShows"]`
    so multi-slideshow tracks (e.g., 1987 Apex Neon Video vs. Draft 1 X-1 Stardust)
    each receive their own truthful `1200x630` OpenGraph preview card!
    """
    show_focus = float(raw_show.get("ogFocusY", show.get("ogFocusY", default_focus)))
    show_media: list[dict[str, Any]] = list(show.get("media") or [])
    raw_show_media: list[dict[str, Any]] = list(raw_show.get("media") or [])
    if len(show_media) == 0:
        return None, "", show_focus

    # Strip any legacy trailing `(N Pages)` / `(N Scenes)` from `shortLabel` so the
    # top-right edition pill carries ONLY the edition title (zero scene counts).
    raw_badge_base = str(
        raw_show.get("ogBadge") or show.get("shortLabel") or show.get("label") or "OFFICIAL EDITION"
    ).strip()
    clean_badge_base = re.sub(
        r"\s*\(\d+\s*(?:pages?|scenes?)\)\s*$",
        "",
        raw_badge_base,
        flags=re.IGNORECASE,
    ).strip()
    badge = clean_badge_base.upper()

    custom_bg = str(raw_show.get("ogBackground") or raw_show.get("ogSceneSrc") or "").strip()
    if custom_bg:
        p = url_or_rel_to_local_asset(custom_bg, assets_root, music_static_dir)
        if p is not None:
            return p, badge, show_focus

    chosen_cue: dict[str, Any] | None = None
    for idx, rc in enumerate(raw_show_media):
        if isinstance(rc, dict) and rc.get("ogHero"):
            chosen_cue = show_media[idx] if idx < len(show_media) else rc
            if "ogFocusY" in rc:
                show_focus = float(rc["ogFocusY"])
            break

    if chosen_cue is None:
        for sc in show_media:
            if isinstance(sc, dict) and sc.get("ogHero"):
                chosen_cue = sc
                break

    candidates = ([chosen_cue] if chosen_cue is not None else []) + show_media
    for cue in candidates:
        if not isinstance(cue, dict):
            continue
        src = str(cue.get("poster") or cue.get("src") or "").strip()
        p = url_or_rel_to_local_asset(src, assets_root, music_static_dir)
        if p is not None:
            cue_focus = float(cue.get("ogFocusY", show_focus))
            return p, badge, cue_focus

    return None, "", show_focus


# ------------------------------------------------------------------------------
# 6. MAIN BATCH GENERATOR WITH INCREMENTAL SHA-256 CACHE MANIFEST
# ------------------------------------------------------------------------------
def main() -> int:
    parser = argparse.ArgumentParser(description="Generate deterministic 1200x630 OpenGraph cards for all Listening Room songs.")
    parser.add_argument("--force", action="store_true", help="Re-render all song OG cards even when cache hashes match.")
    parser.add_argument("--artist", default="", help="Optional single artist slug filter (e.g., crimson-node).")
    parser.add_argument("--album", default="", help="Optional single album slug filter (e.g., 2002-crimson-node).")
    args = parser.parse_args()

    script_dir = Path(__file__).resolve().parent
    music_root = script_dir.parent
    servers_root = music_root.parent.parent.parent
    workspace_root = servers_root.parent
    assets_root = servers_root / "raggiesoft-assets"
    artists_root = assets_root / "engine-room-records" / "artists"
    music_static_dir = music_root / "static"
    catalog_path = music_root / "src" / "lib" / "data" / "musicCatalog.json"

    if not catalog_path.is_file():
        print(f"❌ Cannot find compiled musicCatalog.json at {catalog_path}", file=sys.stderr)
        return 1
    if not artists_root.is_dir():
        print(f"❌ Cannot find engine-room-records artists directory at {artists_root}", file=sys.stderr)
        return 1

    # Store the incremental hash cache in `~/Developer/ai-staging/` so local cache
    # bookkeeping never dirties any Git repository!
    ai_staging_dir = workspace_root / "ai-staging"
    ai_staging_dir.mkdir(parents=True, exist_ok=True)
    cache_path = ai_staging_dir / "music-og-card-cache.json"

    old_cache: dict[str, str] = {}
    if cache_path.is_file() and not args.force:
        try:
            loaded = json.loads(cache_path.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                old_cache = {str(k): str(v) for k, v in loaded.items()}
        except Exception:
            old_cache = {}

    new_cache: dict[str, str] = dict(old_cache)
    catalog: list[dict[str, Any]] = json.loads(catalog_path.read_text(encoding="utf-8"))

    # Pre-load & cache keyed artist emblems (`band-icon.png` -> `band-logo.png` -> `band-logo.jpg`)
    emblem_cache: dict[str, tuple[Image.Image | None, Path | None, int]] = {}

    def get_artist_emblem(artist_slug: str) -> tuple[Image.Image | None, Path | None, int]:
        if artist_slug in emblem_cache:
            return emblem_cache[artist_slug]
        adir = artists_root / artist_slug
        for fname in ("band-icon.png", "band-logo.png", "band-logo.jpg"):
            cand = adir / fname
            if cand.is_file():
                mtime_ns = cand.stat().st_mtime_ns
                emblem_im = load_keyed_artist_emblem(cand)
                emblem_cache[artist_slug] = (emblem_im, cand, mtime_ns)
                return emblem_cache[artist_slug]
        emblem_cache[artist_slug] = (None, None, 0)
        return emblem_cache[artist_slug]

    rendered_count = 0
    cached_count = 0
    scene_card_count = 0
    fallback_card_count = 0

    for album in catalog:
        artist_slug = str(album.get("artistSlug") or "").strip()
        album_slug = str(album.get("slug") or "").strip()
        if not artist_slug or not album_slug:
            continue
        if args.artist and artist_slug != args.artist:
            continue
        if args.album and album_slug != args.album:
            continue

        artist_name = str(album.get("artist") or artist_slug).strip()
        album_title = str(album.get("title") or album_slug).strip()
        accent_rgb = ARTIST_ACCENTS.get(artist_slug, DEFAULT_ACCENT)
        album_dir = artists_root / artist_slug / album_slug
        if not album_dir.is_dir():
            continue

        # Load raw `tracks.json` so per-track/per-cue overrides (`ogHero`, `ogBackground`, `ogFocusY`) work directly
        raw_tracks_file = album_dir / "tracks.json"
        raw_tracks_list: list[dict[str, Any]] = []
        if raw_tracks_file.is_file():
            try:
                rt = json.loads(raw_tracks_file.read_text(encoding="utf-8"))
                if isinstance(rt, list):
                    raw_tracks_list = rt
                elif isinstance(rt, dict) and isinstance(rt.get("tracks"), list):
                    raw_tracks_list = rt["tracks"]
            except Exception:
                raw_tracks_list = []

        emblem_im, emblem_path, emblem_mtime = get_artist_emblem(artist_slug)
        album_art_path = album_dir / "album-art.jpg"
        if not album_art_path.is_file():
            alt_png = album_dir / "album-art.png"
            album_art_path = alt_png if alt_png.is_file() else album_art_path

        og_dir = album_dir / "og"
        og_dir.mkdir(parents=True, exist_ok=True)
        expected_filenames: set[str] = set()

        tracks: list[dict[str, Any]] = list(album.get("tracks") or [])
        for idx, track in enumerate(tracks):
            track_slug = str(track.get("slug") or "").strip()
            if not track_slug:
                continue
            raw_track = raw_tracks_list[idx] if idx < len(raw_tracks_list) and isinstance(raw_tracks_list[idx], dict) else {}

            base_title = str(track.get("title") or f"Track {idx + 1}").strip()
            version = str(track.get("version") or "").strip()
            display_title = (
                f"{base_title} ({version})"
                if version and version.lower() not in base_title.lower()
                else base_title
            )

            out_name = f"{track_slug}-og.jpg"
            expected_filenames.add(out_name)
            out_path = og_dir / out_name

            hero_scene_path, badge_text, focus_y = select_track_hero_scene(
                track, raw_track, assets_root, music_static_dir
            )

            if hero_scene_path is not None:
                scene_card_count += 1
                bg_ident = str(hero_scene_path.relative_to(servers_root))
                bg_mtime = hero_scene_path.stat().st_mtime_ns
                card_mode = "style-a-scene"
            else:
                fallback_card_count += 1
                bg_ident = str(album_art_path.relative_to(servers_root)) if album_art_path.is_file() else "missing-art"
                bg_mtime = album_art_path.stat().st_mtime_ns if album_art_path.is_file() else 0
                card_mode = "style-a-fallback-sleeve"

            is_bts_track = (
                str(raw_track.get("storyCinemaFormat") or track.get("storyCinemaFormat") or "").strip()
                == "behind-the-scenes"
            )
            left_pill = "BEHIND THE SCENES" if is_bts_track else "STORY CINEMA™"
            cache_key = f"{artist_slug}/{album_slug}/{track_slug}"
            digest_payload = json.dumps(
                {
                    "v": TEMPLATE_VERSION,
                    "mode": card_mode,
                    "artist": artist_name,
                    "album": album_title,
                    "title": display_title,
                    "badge": badge_text,
                    "leftPill": left_pill,
                    "accent": accent_rgb,
                    "focusY": round(focus_y, 4),
                    "bg": bg_ident,
                    "bgMtime": bg_mtime,
                    "logo": str(emblem_path.name) if emblem_path else "",
                    "logoMtime": emblem_mtime,
                },
                sort_keys=True,
            )
            digest = hashlib.sha256(digest_payload.encode("utf-8")).hexdigest()

            if not args.force and out_path.is_file() and old_cache.get(cache_key) == digest:
                cached_count += 1
            else:
                rendered_card: Image.Image | None = None
                if hero_scene_path is not None:
                    rendered_card = render_style_a_scene_card(
                        scene_path=hero_scene_path,
                        emblem_im=emblem_im,
                        song_title=display_title,
                        artist_name=artist_name,
                        album_name=album_title,
                        accent_rgb=accent_rgb,
                        badge_text=badge_text,
                        focus_y=focus_y,
                        left_badge_text=left_pill,
                    )
                elif album_art_path.is_file():
                    rendered_card = render_fallback_sleeve_card(
                        album_art_path=album_art_path,
                        emblem_im=emblem_im,
                        song_title=display_title,
                        artist_name=artist_name,
                        album_name=album_title,
                        accent_rgb=accent_rgb,
                    )

                if rendered_card is not None:
                    rendered_card.save(out_path, format="JPEG", quality=90, optimize=True, progressive=True)
                    new_cache[cache_key] = digest
                    rendered_count += 1

            # Also render dedicated `1200x630` Style A cards (`<trackSlug>--<showId>-og.jpg`)
            # for every slideshow option when a track offers multiple Story Cinema slideshows!
            stage_shows: list[dict[str, Any]] = list(track.get("stageShows") or [])
            raw_stage_shows: list[dict[str, Any]] = list(raw_track.get("stageShows") or [])
            if len(stage_shows) > 1:
                default_track_focus = float(raw_track.get("ogFocusY", track.get("ogFocusY", 0.20)))
                for s_idx, show in enumerate(stage_shows):
                    if not isinstance(show, dict):
                        continue
                    show_id = str(show.get("id") or "").strip()
                    if not show_id:
                        continue
                    raw_show = (
                        raw_stage_shows[s_idx]
                        if s_idx < len(raw_stage_shows)
                        and isinstance(raw_stage_shows[s_idx], dict)
                        and str(raw_stage_shows[s_idx].get("id") or "").strip() == show_id
                        else next(
                            (
                                rs
                                for rs in raw_stage_shows
                                if isinstance(rs, dict) and str(rs.get("id") or "").strip() == show_id
                            ),
                            {},
                        )
                    )
                    show_hero_path, show_badge, show_focus = select_stage_show_hero_scene(
                        show, raw_show, assets_root, music_static_dir, default_track_focus
                    )
                    if show_hero_path is None:
                        continue

                    show_out_name = f"{track_slug}--{show_id}-og.jpg"
                    expected_filenames.add(show_out_name)
                    show_out_path = og_dir / show_out_name
                    scene_card_count += 1

                    show_bg_ident = str(show_hero_path.relative_to(servers_root))
                    show_bg_mtime = show_hero_path.stat().st_mtime_ns
                    show_cache_key = f"{artist_slug}/{album_slug}/{track_slug}--{show_id}"
                    show_digest_payload = json.dumps(
                        {
                            "v": TEMPLATE_VERSION,
                            "mode": "style-a-stage-show",
                            "artist": artist_name,
                            "album": album_title,
                            "title": display_title,
                            "showId": show_id,
                            "badge": show_badge,
                            "accent": accent_rgb,
                            "focusY": round(show_focus, 4),
                            "bg": show_bg_ident,
                            "bgMtime": show_bg_mtime,
                            "logo": str(emblem_path.name) if emblem_path else "",
                            "logoMtime": emblem_mtime,
                        },
                        sort_keys=True,
                    )
                    show_digest = hashlib.sha256(show_digest_payload.encode("utf-8")).hexdigest()

                    if not args.force and show_out_path.is_file() and old_cache.get(show_cache_key) == show_digest:
                        cached_count += 1
                        continue

                    show_rendered = render_style_a_scene_card(
                        scene_path=show_hero_path,
                        emblem_im=emblem_im,
                        song_title=display_title,
                        artist_name=artist_name,
                        album_name=album_title,
                        accent_rgb=accent_rgb,
                        badge_text=show_badge,
                        focus_y=show_focus,
                    )
                    show_rendered.save(
                        show_out_path, format="JPEG", quality=90, optimize=True, progressive=True
                    )
                    new_cache[show_cache_key] = show_digest
                    rendered_count += 1

        # Remove any orphaned `*-og.jpg` files in this album's `og/` directory if a track slug ever changed
        for existing in og_dir.glob("*-og.jpg"):
            if existing.name not in expected_filenames:
                existing.unlink(missing_ok=True)

    # Also render the 5-chapter Story Cinema™ Feature card (`engine-room-records/playlists/ad-astra-evolution/social-preview.jpg`)
    # and the canonical `/story-cinema` Theater Hub card (`engine-room-records/images/og/story-cinema-og.jpg`) in Layout A!
    err_root = assets_root / "engine-room-records"
    stardust_logo_path = artists_root / "the-stardust-engine" / "band-logo.png"
    stardust_emblem = load_keyed_artist_emblem(stardust_logo_path) if stardust_logo_path.is_file() else None
    stardust_accent = ARTIST_ACCENTS["the-stardust-engine"]

    playlist_dir = err_root / "playlists" / "ad-astra-evolution"
    playlist_preview = playlist_dir / "social-preview.jpg"
    playlist_clean = playlist_dir / "social-preview-clean.jpg"
    if playlist_preview.is_file() and not playlist_clean.is_file():
        playlist_clean.write_bytes(playlist_preview.read_bytes())
    if playlist_clean.is_file():
        pl_card = render_style_a_scene_card(
            scene_path=playlist_clean,
            emblem_im=stardust_emblem,
            song_title="From Blueprints to the Stars: U.S.S. Ad Astra",
            artist_name="The Stardust Engine",
            album_name="5-Chapter Story Cinema™ Feature",
            accent_rgb=stardust_accent,
            badge_text="5 CHAPTERS  •  42:11",
            focus_y=0.35,
            left_badge_text="STORY CINEMA™ FEATURE",
        )
        pl_card.save(playlist_preview, format="JPEG", quality=92, optimize=True, progressive=True)

    # Also render deterministic 1200x630 Layout A posters + 1:1 cover copies (`0` AI tokens)
    # for the two official 10-chapter Engine Room Records Planetarium Story Cinema™ Features!
    planetarium_features = [
        {
            "slug": "planetarium-sanctuary-zero-g",
            "album_slug": "2003-sanctuary-zero-g",
            "scene_rel": "raggiesoft-books/images/scenes/ad-astra/slides-planetarium-sanctuary/plan1-02-dome-house-lights-dimming-moon1-rise.jpg",
            "title": "Sanctuary (Zero-G) — Planetarium Show 1",
            "album_line": "Engine Room Records Planetarium",
            "badge": "10 CHAPTERS  •  SHOW 1",
            "focus_y": 0.24,
        },
        {
            "slug": "planetarium-mile-marker-98",
            "album_slug": "2003-mile-marker-98",
            "scene_rel": "raggiesoft-books/images/scenes/ad-astra/slides-planetarium-mm98/mm98-02-fragmentation-debris-field-dome.jpg",
            "title": "Mile Marker 98 — Planetarium Show 2",
            "album_line": "Engine Room Records Planetarium",
            "badge": "10 CHAPTERS  •  SHOW 2",
            "focus_y": 0.24,
        },
        {
            "slug": "live-in-chicago-true-concert",
            "album_slug": "1990-live-in-chicago",
            "scene_rel": "raggiesoft-books/images/scenes/stardust-engine/slides-1989-chicago-true/chi89-12-track6-spine-to-spine-closeup-solo.jpg",
            "title": "Live in Chicago — The True Concert (1989)",
            "album_line": "Engine Room Records Archive",
            "badge": "7 CHAPTERS  •  SHOW 1",
            "focus_y": 0.22,
        },
        {
            "slug": "live-in-chicago-apex-promo",
            "album_slug": "1990-live-in-chicago",
            "scene_rel": "raggiesoft-books/images/scenes/stardust-engine/slides-1990-chicago-apex/chi90-apex-02-track1-wide-neon-heart-dream-stage.jpg",
            "title": "Live in Chicago — 1990 Apex Promo Cut",
            "album_line": "Historical Archive Edition",
            "badge": "7 CHAPTERS  •  SHOW 2",
            "focus_y": 0.24,
        },
    ]
    for pf in planetarium_features:
        pf_dir = err_root / "playlists" / pf["slug"]
        pf_dir.mkdir(parents=True, exist_ok=True)
        pf_cover = pf_dir / "cover.jpg"
        src_album_art = artists_root / "the-stardust-engine" / pf["album_slug"] / "album-art.jpg"
        if not pf_cover.is_file() and src_album_art.is_file():
            pf_cover.write_bytes(src_album_art.read_bytes())
        pf_scene = assets_root / pf["scene_rel"]
        pf_preview = pf_dir / "social-preview.jpg"
        if pf_scene.is_file():
            pf_card = render_style_a_scene_card(
                scene_path=pf_scene,
                emblem_im=stardust_emblem,
                song_title=pf["title"],
                artist_name="The Stardust Engine",
                album_name=pf["album_line"],
                accent_rgb=stardust_accent,
                badge_text=pf["badge"],
                focus_y=pf["focus_y"],
                left_badge_text="STORY CINEMA™ FEATURE",
            )
            pf_card.save(pf_preview, format="JPEG", quality=92, optimize=True, progressive=True)

    theater_scene = (
        assets_root
        / "raggiesoft-books"
        / "images"
        / "scenes"
        / "ad-astra"
        / "slides-x1-prototype"
        / "x1-03-appalachian-night-liftoff.jpg"
    )
    theater_og_path = err_root / "images" / "og" / "story-cinema-og.jpg"
    if theater_scene.is_file():
        theater_og_path.parent.mkdir(parents=True, exist_ok=True)
        err_logo_path = err_root / "images" / "logos" / "engine-room-records-logo.png"
        err_emblem = load_keyed_artist_emblem(err_logo_path) if err_logo_path.is_file() else stardust_emblem
        th_card = render_style_a_scene_card(
            scene_path=theater_scene,
            emblem_im=err_emblem,
            song_title="Story Cinema™ Theater",
            artist_name="Engine Room Records",
            album_name="RaggieSoft Engine Room",
            accent_rgb=stardust_accent,
            badge_text="OFFICIAL THEATER",
            focus_y=0.22,
            left_badge_text="STORY CINEMA™",
        )
        th_card.save(theater_og_path, format="JPEG", quality=92, optimize=True, progressive=True)

    radio_scene = (
        workspace_root
        / "ai-staging"
        / "raw-images"
        / "story-cinema-baselines"
        / "sets"
        / "set-fortress-03-studio-a-live-tracking-room-upright-piano.jpg"
    )
    radio_og_path = music_static_dir / "og-radio.jpg"
    if radio_scene.is_file():
        err_logo_path = err_root / "images" / "logos" / "engine-room-records-logo.png"
        err_emblem = load_keyed_artist_emblem(err_logo_path) if err_logo_path.is_file() else stardust_emblem
        radio_card = render_style_a_scene_card(
            scene_path=radio_scene,
            emblem_im=err_emblem,
            song_title="RaggieSoft Engine Room Radio",
            artist_name="Engine Room Records",
            album_name="Full Roster & Artist Broadcasts",
            accent_rgb=stardust_accent,
            badge_text="24/7 COMMERCIAL-FREE",
            focus_y=0.16,
            left_badge_text="ON AIR • RADIO",
        )
        radio_card.save(radio_og_path, format="JPEG", quality=92, optimize=True, progressive=True)

    cache_path.write_text(json.dumps(new_cache, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(
        f"🎬 Song OG Cards: {rendered_count} rendered, {cached_count} up-to-date "
        f"({scene_card_count} Story Scene cards + {fallback_card_count} Album Sleeve cards; 0 AI tokens used)."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

#!/usr/bin/env python3
"""Генератор пиксельных фонов для экранов SABER WORKSHOP.

Сцены рисуются на холсте 320x180 и увеличиваются методом NEAREST,
поэтому картинка остаётся честной пиксельной графикой.
Результат кладётся в assets/game/bg/.
"""
import math
import os
import random
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "game", "bg")

W, H = 320, 180
SCALE = 4


def ensure(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)


def save(img, name):
    path = os.path.join(OUT, name + ".png")
    ensure(path)
    big = img.resize((img.width * SCALE, img.height * SCALE), Image.NEAREST)
    big = big.convert("P", palette=Image.ADAPTIVE, colors=112).convert("RGB")
    big.save(path, optimize=True)
    print("  +", os.path.relpath(path, ROOT))


def clamp(v):
    return max(0, min(255, int(v)))


def mix(a, b, t):
    return (clamp(a[0] + (b[0] - a[0]) * t),
            clamp(a[1] + (b[1] - a[1]) * t),
            clamp(a[2] + (b[2] - a[2]) * t))


def shade(c, k):
    return (clamp(c[0] * k), clamp(c[1] * k), clamp(c[2] * k))


def vgrad(img, top, bottom, y0=0, y1=None):
    d = ImageDraw.Draw(img)
    y1 = img.height if y1 is None else y1
    span = max(1, y1 - y0 - 1)
    for y in range(y0, y1):
        d.line([(0, y), (img.width, y)], fill=mix(top, bottom, (y - y0) / span))


def glow(img, cx, cy, radius, color, strength=1.0, steps=10):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for i in range(steps, 0, -1):
        t = i / steps
        r = radius * t
        alpha = int(96 * strength * (1 - t) ** 1.5)
        if alpha <= 0:
            continue
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=tuple(color) + (alpha,))
    img.paste(Image.alpha_composite(img.convert("RGBA"), layer).convert("RGB"), (0, 0))


def stars(img, rnd, count, ymax=None, bright=(255, 255, 255)):
    d = ImageDraw.Draw(img)
    ymax = img.height if ymax is None else ymax
    for _ in range(count):
        x = rnd.randrange(img.width)
        y = rnd.randrange(ymax)
        if rnd.random() > 0.94:
            d.point((x, y), fill=bright)
            d.point((x + 1, y), fill=shade(bright, 0.55))
            d.point((x, y + 1), fill=shade(bright, 0.55))
        else:
            d.point((x, y), fill=mix(bright, (70, 100, 170), rnd.random() * 0.8))


def mountain_layer(img, rnd, base_y, amp, color, steps=6):
    pts = [(0, base_y + rnd.randint(-amp, amp))]
    for i in range(1, steps + 1):
        x = int(img.width * i / steps)
        pts.append((x, base_y + rnd.randint(-amp, amp)))
    ImageDraw.Draw(img).polygon(pts + [(img.width, img.height), (0, img.height)], fill=color)


def tree_row(img, rnd, base_y, height, color, trunk=None, spread=(4, 11)):
    d = ImageDraw.Draw(img)
    x = -6
    while x < img.width + 6:
        step = rnd.randint(*spread)
        h = int(height * rnd.uniform(0.55, 1.3))
        w = max(2, step - rnd.randint(0, 3))
        top = base_y - h
        d.polygon([(x, base_y), (x + w // 2, top), (x + w, base_y)], fill=color)
        if trunk and h > 12:
            d.rectangle([x + w // 2 - 1, top + h // 2, x + w // 2, base_y], fill=trunk)
        x += step + rnd.randint(0, 5)


def buildings(img, rnd, base_y, color, win, min_h=18, max_h=70, glow_chance=0.16):
    d = ImageDraw.Draw(img)
    x = -6
    while x < img.width:
        w = rnd.randint(9, 24)
        h = rnd.randint(min_h, max_h)
        d.rectangle([x, base_y - h, x + w, base_y], fill=color)
        if rnd.random() > 0.5:
            d.rectangle([x + w // 3, base_y - h - 5, x + w // 3 + 2, base_y - h], fill=color)
        for wy in range(base_y - h + 3, base_y - 2, 5):
            for wx in range(x + 2, x + w - 2, 4):
                if rnd.random() > 0.45:
                    d.point((wx, wy), fill=win)
                    if rnd.random() < glow_chance:
                        glow(img, wx, wy, 5, win, 0.5)
        x += w + rnd.randint(2, 8)


def dunes(img, rnd, base_y, colors):
    d = ImageDraw.Draw(img)
    for i, col in enumerate(colors):
        y = base_y + i * 11
        pts = [(0, y)]
        for x in range(0, img.width + 24, 24):
            pts.append((x, y + rnd.randint(-6, 6)))
        d.polygon(pts + [(img.width, img.height), (0, img.height)], fill=col)


def ice_peaks(img, rnd, base_y, colors):
    d = ImageDraw.Draw(img)
    for i, col in enumerate(colors):
        y = base_y + i * 13
        pts = [(0, y)]
        for x in range(0, img.width + 30, 30):
            pts.append((x, y - rnd.randint(8, 30)))
        d.polygon(pts + [(img.width, img.height), (0, img.height)], fill=col)


def panels(img, rnd, wall, light, floor_ratio=0.62):
    """Технологичная стена: панели, стыки, трубы, пол."""
    d = ImageDraw.Draw(img)
    floor_y = int(img.height * floor_ratio)
    vgrad(img, shade(wall, 0.6), shade(wall, 1.0), 0, floor_y)
    vgrad(img, shade(wall, 1.5), shade(wall, 0.6), floor_y, img.height)
    for x in range(0, img.width, 40):
        d.rectangle([x, 0, x + 1, floor_y], fill=shade(light, 0.3))
    for y in range(10, floor_y, 26):
        d.rectangle([0, y, img.width, y + 1], fill=shade(light, 0.22))
    for x in range(20, img.width, 80):
        d.rectangle([x, 14, x + 10, 22], fill=shade(light, 0.6))
        d.rectangle([x + 2, 16, x + 8, 20], fill=light)
    for _ in range(3):
        x = rnd.randrange(10, img.width - 60)
        d.rectangle([x, rnd.randrange(30, floor_y - 40), x + 2, floor_y], fill=shade(wall, 2.0))
    d.rectangle([0, floor_y, img.width, floor_y + 2], fill=shade(light, 0.55))
    for x in range(0, img.width, 26):
        d.line([(x, floor_y + 2), (x - 20, img.height)], fill=shade(wall, 1.15))


def vignette(img, strength=0.45):
    """Затемняет края, центр оставляет нетронутым."""
    mask = Image.new("L", img.size, 0)
    d = ImageDraw.Draw(mask)
    d.ellipse([-img.width * 0.12, -img.height * 0.18,
               img.width * 1.12, img.height * 1.18], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(img.width * 0.09))
    mask = mask.point(lambda v: int(255 - (255 - v) * strength))
    dark = Image.new("RGB", img.size, (3, 5, 12))
    return Image.composite(img, dark, mask)


def top_shade(img, height=44, alpha=0.5):
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for y in range(height):
        a = int(255 * alpha * (1 - y / height) ** 1.6)
        d.line([(0, y), (img.width, y)], fill=(4, 7, 14, a))
    return Image.alpha_composite(img.convert("RGBA"), layer).convert("RGB")


# ------------------------------------------------------------------ outdoors
# style: (sky_top, sky_bottom, sun, far, mid, near)
OUTDOOR = {
    "forest": ((26, 44, 56), (78, 124, 108), (255, 232, 176), (40, 76, 66), (22, 50, 42), (10, 26, 22)),
    "plains": ((52, 96, 156), (176, 198, 196), (255, 240, 196), (92, 108, 100), (118, 132, 94), (76, 90, 56)),
    "valley": ((64, 54, 86), (206, 146, 108), (255, 214, 150), (72, 50, 54), (112, 70, 58), (54, 32, 30)),
    "ice": ((54, 86, 138), (192, 220, 240), (236, 248, 255), (128, 172, 208), (176, 208, 232), (224, 242, 252)),
    "desert": ((68, 48, 88), (228, 158, 92), (255, 226, 160), (146, 86, 58), (188, 118, 68), (222, 152, 94)),
    "field": ((66, 116, 178), (198, 224, 236), (255, 246, 214), (104, 134, 148), (134, 172, 138), (100, 144, 100)),
    "ruins": ((38, 42, 58), (118, 108, 108), (255, 214, 168), (58, 56, 58), (84, 80, 78), (44, 42, 42)),
    "temple": ((28, 38, 68), (118, 128, 168), (214, 232, 255), (56, 62, 88), (84, 90, 118), (44, 48, 68)),
    "city": ((16, 12, 38), (62, 30, 82), (255, 196, 150), (30, 20, 48), (18, 12, 32), (9, 7, 18)),
    "docks": ((28, 42, 70), (88, 128, 158), (255, 226, 176), (34, 44, 62), (52, 62, 80), (24, 30, 42)),
}


def outdoor(style, seed):
    sky_top, sky_bottom, sun, far, mid, near = OUTDOOR[style]
    rnd = random.Random(seed)
    img = Image.new("RGB", (W, H), sky_bottom)
    vgrad(img, sky_top, sky_bottom)
    horizon = int(H * 0.60)
    d = ImageDraw.Draw(img)

    if style in ("forest", "plains", "valley", "field", "ruins", "temple", "docks", "desert"):
        glow(img, W * 0.70, horizon - 34, 40, sun, 1.0)
        d.ellipse([W * 0.70 - 7, horizon - 41, W * 0.70 + 7, horizon - 27], fill=sun)
    if style == "city":
        stars(img, rnd, 130, horizon)
        glow(img, W * 0.78, 26, 22, (255, 220, 180), 0.9)

    if style == "forest":
        mountain_layer(img, rnd, horizon - 12, 12, mix(sky_bottom, far, 0.55))
        mountain_layer(img, rnd, horizon - 4, 9, far)
        tree_row(img, rnd, horizon + 2, 30, mid)
        tree_row(img, rnd, horizon + 12, 44, near, shade(near, 1.6))
        tree_row(img, rnd, H + 8, 60, shade(near, 0.7), shade(near, 1.2), (7, 15))
    elif style == "plains":
        mountain_layer(img, rnd, horizon - 16, 16, mix(sky_bottom, far, 0.5))
        mountain_layer(img, rnd, horizon - 2, 10, far)
        vgrad(img, mid, near, horizon + 4, H)
        for _ in range(240):
            d.point((rnd.randrange(W), rnd.randrange(horizon + 6, H)),
                    fill=mix(mid, near, rnd.random()))
    elif style == "valley":
        mountain_layer(img, rnd, horizon - 24, 18, mix(sky_bottom, far, 0.45))
        mountain_layer(img, rnd, horizon - 6, 14, far)
        d.polygon([(0, 0), (W * 0.2, 0), (W * 0.32, H), (0, H)], fill=shade(near, 1.25))
        d.polygon([(W, 0), (W * 0.82, 0), (W * 0.70, H), (W, H)], fill=shade(near, 1.1))
        vgrad(img, mid, near, horizon + 10, H)
    elif style == "ice":
        ice_peaks(img, rnd, horizon - 34, [mix(sky_bottom, far, 0.4), far])
        ice_peaks(img, rnd, horizon - 6, [mid, near])
        vgrad(img, mix(near, mid, 0.4), near, horizon + 26, H)
        for _ in range(160):
            d.point((rnd.randrange(W), rnd.randrange(horizon, H)), fill=(255, 255, 255))
    elif style == "desert":
        dunes(img, rnd, horizon - 8, [far, mid, near])
    elif style == "field":
        mountain_layer(img, rnd, horizon - 18, 18, mix(sky_bottom, far, 0.5))
        mountain_layer(img, rnd, horizon - 4, 10, far)
        vgrad(img, mid, near, horizon + 4, H)
        for _ in range(300):
            d.point((rnd.randrange(W), rnd.randrange(horizon + 6, H)), fill=mix(mid, near, rnd.random()))
    elif style == "ruins":
        mountain_layer(img, rnd, horizon - 10, 10, mix(sky_bottom, far, 0.5))
        vgrad(img, mid, near, horizon, H)
        for _ in range(7):
            x = rnd.randrange(6, W - 18)
            h = rnd.randint(28, 66)
            w = rnd.randint(6, 13)
            d.rectangle([x, horizon - h, x + w, horizon + 6], fill=mid)
            d.rectangle([x - 2, horizon - h - 4, x + w + 2, horizon - h], fill=shade(mid, 1.3))
            d.rectangle([x + 2, horizon - h + 6, x + w - 2, horizon - h + 9], fill=shade(mid, 0.6))
    elif style == "temple":
        mountain_layer(img, rnd, horizon - 8, 9, mix(sky_bottom, far, 0.5))
        vgrad(img, mid, near, horizon, H)
        for i in range(5):
            x = 26 + i * 60
            d.rectangle([x, horizon - 74, x + 12, horizon + 4], fill=mid)
            d.rectangle([x - 3, horizon - 78, x + 15, horizon - 72], fill=shade(mid, 1.35))
        d.rectangle([14, horizon - 88, W - 14, horizon - 78], fill=shade(mid, 0.85))
        for i in range(9):
            glow(img, 26 + i * 33, horizon - 70, 10, sun, 0.6)
    elif style == "city":
        buildings(img, rnd, horizon + 12, far, (255, 214, 150), 24, 76)
        buildings(img, rnd, H - 2, near, (255, 176, 120), 34, 104)
        d.rectangle([0, H - 14, W, H], fill=shade(near, 0.7))
        for x in range(0, W, 34):
            d.rectangle([x, H - 16, x + 20, H - 14], fill=(255, 190, 120))
            glow(img, x + 10, H - 15, 8, (255, 190, 120), 0.7)
    elif style == "docks":
        vgrad(img, far, mid, horizon, H)
        d.rectangle([0, horizon + 8, W, H], fill=shade(near, 1.2))
        for x in range(0, W, 20):
            d.rectangle([x, horizon + 8, x + 2, H], fill=shade(near, 2.2))
        d.polygon([(36, horizon - 14), (124, horizon - 14), (110, horizon + 8), (48, horizon + 8)], fill=shade(far, 0.8))
        d.rectangle([72, horizon - 32, 86, horizon - 14], fill=shade(far, 1.3))
        glow(img, 79, horizon - 30, 12, sun, 1.0)
        for x in (156, 246):
            d.rectangle([x, horizon - 40, x + 3, horizon + 8], fill=shade(far, 1.5))
            glow(img, x + 1, horizon - 40, 12, (150, 232, 255), 0.9)

    return img


# ------------------------------------------------------------------ indoors
# style: (wall, light, accent)
INDOOR = {
    "station": ((20, 28, 44), (120, 160, 190), (140, 220, 255)),
    "cave": ((18, 18, 26), (90, 96, 120), (120, 210, 240)),
    "market": ((44, 28, 56), (200, 160, 90), (255, 190, 110)),
    "undercity": ((16, 10, 28), (150, 70, 130), (255, 90, 190)),
    "forge": ((44, 22, 18), (200, 110, 60), (255, 150, 60)),
    "academy": ((32, 28, 52), (150, 140, 200), (190, 170, 255)),
    "hangar": ((22, 30, 46), (120, 150, 180), (140, 220, 255)),
    "command": ((16, 26, 42), (90, 180, 210), (120, 230, 255)),
    "tomb": ((26, 20, 26), (130, 100, 90), (150, 220, 190)),
}


def indoor(style, seed, floor_ratio=0.66):
    wall, light, accent = INDOOR[style]
    rnd = random.Random(seed)
    img = Image.new("RGB", (W, H), wall)
    panels(img, rnd, wall, light, floor_ratio)
    floor_y = int(H * floor_ratio)
    d = ImageDraw.Draw(img)

    if style == "station":
        d.rectangle([30, 24, W - 30, floor_y - 24], fill=(6, 9, 18))
        stars(img, rnd, 120, floor_y - 26)
        glow(img, W * 0.36, 58, 30, accent, 0.8)
        d.ellipse([W * 0.36 - 18, 40, W * 0.36 + 18, 76], fill=shade(accent, 0.45))
        d.rectangle([30, 24, W - 30, floor_y - 24], outline=light, width=2)
        d.line([(W * 0.36, 24), (W * 0.36, floor_y - 24)], fill=light)
    elif style == "cave":
        vgrad(img, (8, 8, 14), shade(wall, 1.4), 0, floor_y)
        for _ in range(20):
            x = rnd.randrange(W)
            h = rnd.randint(8, 34)
            d.polygon([(x, 0), (x + 8, 0), (x + 3, h)], fill=shade(wall, 1.8))
            d.polygon([(x + 3, h), (x + 6, h), (x + 5, h + 4)], fill=shade(wall, 1.4))
        d.ellipse([W * 0.24, floor_y - 12, W * 0.76, floor_y + 20], fill=shade(accent, 0.25))
        glow(img, W * 0.5, floor_y + 2, 44, accent, 0.9)
        for _ in range(14):
            x = rnd.randrange(W)
            glow(img, x, rnd.randrange(floor_y + 4, H), 8, accent, 0.5)
    elif style == "market":
        for i in range(5):
            x = 8 + i * 62
            d.rectangle([x, floor_y - 48, x + 52, floor_y], fill=shade(wall, 1.5))
            d.polygon([(x - 5, floor_y - 48), (x + 57, floor_y - 48), (x + 48, floor_y - 62), (x + 4, floor_y - 62)],
                      fill=mix(accent, (190, 60, 70), (i % 3) / 4))
            glow(img, x + 26, floor_y - 42, 18, accent, 0.85)
            for j in range(3):
                d.rectangle([x + 6 + j * 15, floor_y - 32, x + 15 + j * 15, floor_y - 22], fill=shade(light, 1.1))
            d.rectangle([x + 4, floor_y - 20, x + 48, floor_y - 18], fill=shade(light, 0.7))
        for x in (10, W - 14):
            glow(img, x, 24, 16, accent, 0.8)
    elif style == "undercity":
        vgrad(img, (18, 12, 34), (40, 20, 56), 0, floor_y)
        for _ in range(10):
            x = rnd.randrange(4, W - 32)
            y = rnd.randrange(16, floor_y - 42)
            w = rnd.randint(10, 28)
            col = mix(accent, (120, 220, 255), rnd.random())
            d.rectangle([x, y, x + w, y + 9], fill=col)
            glow(img, x + w // 2, y + 4, 18, col, 0.9)
        d.rectangle([0, floor_y, W, H], fill=(14, 9, 24))
        for x in range(0, W, 16):
            d.line([(x, floor_y), (x + 44, H)], fill=(44, 22, 60))
        d.rectangle([0, floor_y - 4, W, floor_y], fill=shade(accent, 0.5))
    elif style == "forge":
        glow(img, W * 0.5, floor_y - 8, 62, accent, 1.1)
        d.rectangle([W * 0.32, floor_y - 26, W * 0.68, floor_y + 6], fill=shade(wall, 1.3))
        d.rectangle([W * 0.40, floor_y - 18, W * 0.60, floor_y - 4], fill=(255, 170, 80))
        glow(img, W * 0.5, floor_y - 12, 28, (255, 210, 140), 1.2)
        for x in (36, W - 46):
            d.rectangle([x, 16, x + 7, floor_y], fill=shade(light, 0.5))
            d.rectangle([x - 3, 14, x + 10, 19], fill=shade(light, 0.9))
        d.rectangle([0, 6, W, 10], fill=shade(wall, 1.7))
        for x in range(0, W, 18):
            d.rectangle([x, 10, x + 9, 14], fill=shade(light, 0.4))
    elif style == "academy":
        for i in range(4):
            x = 22 + i * 76
            d.rectangle([x, 14, x + 15, floor_y], fill=shade(wall, 1.6))
            d.rectangle([x - 4, 12, x + 19, 19], fill=shade(light, 0.8))
            glow(img, x + 7, 22, 20, accent, 0.6)
        d.rectangle([0, 6, W, 11], fill=shade(light, 0.6))
        for x in range(0, W, 8):
            d.point((x, 9), fill=shade(light, 1.1))
        d.rectangle([W * 0.3, floor_y - 10, W * 0.7, floor_y + 4], fill=shade(wall, 1.3))
        glow(img, W * 0.5, floor_y - 6, 30, accent, 0.7)
    elif style == "hangar":
        d.rectangle([22, 12, W - 22, floor_y - 10], fill=(5, 8, 16))
        stars(img, rnd, 80, floor_y - 12)
        d.rectangle([22, 12, W - 22, floor_y - 10], outline=light, width=2)
        d.polygon([(108, floor_y - 14), (212, floor_y - 14), (198, floor_y - 34), (122, floor_y - 34)], fill=shade(wall, 1.8))
        d.rectangle([148, floor_y - 48, 172, floor_y - 34], fill=shade(light, 0.7))
        glow(img, 160, floor_y - 44, 16, accent, 0.9)
        for x in range(26, W - 26, 22):
            d.rectangle([x, floor_y - 14, x + 2, floor_y], fill=shade(light, 0.45))
        d.rectangle([0, floor_y - 14, W, floor_y - 12], fill=shade(light, 0.7))
    elif style == "command":
        for i in range(5):
            x = 12 + i * 60
            d.rectangle([x, 24, x + 50, 64], fill=(8, 16, 28))
            d.rectangle([x + 2, 26, x + 48, 62], outline=shade(light, 1.2))
            for j in range(3):
                d.line([(x + 6, 34 + j * 9), (x + 44, 34 + j * 9)], fill=mix(light, (0, 0, 0), j * 0.2))
            d.rectangle([x + 20, 28, x + 28, 60], fill=shade(accent, 0.35))
            glow(img, x + 25, 44, 22, accent, 0.6)
        d.rectangle([0, floor_y - 8, W, floor_y], fill=shade(wall, 1.7))
        glow(img, W * 0.5, floor_y - 20, 40, accent, 0.35)
    elif style == "tomb":
        vgrad(img, (8, 6, 10), (24, 18, 24), 0, floor_y)
        for i in range(3):
            x = 40 + i * 96
            d.rectangle([x, floor_y - 22, x + 54, floor_y + 2], fill=shade(wall, 1.9))
            d.rectangle([x + 4, floor_y - 18, x + 50, floor_y - 2], fill=shade(wall, 0.9))
        for x in (24, W - 30):
            d.rectangle([x, 8, x + 6, floor_y], fill=shade(light, 0.5))
            glow(img, x + 3, 24, 16, accent, 0.85)
        d.rectangle([0, floor_y + 2, W, H], fill=(12, 10, 14))
        d.rectangle([0, floor_y - 2, W, floor_y + 2], fill=shade(light, 0.6))

    return img


def workshop_interior(seed):
    """Хаб: мастерская с панорамным окном на планету."""
    rnd = random.Random(seed)
    wall, light = (26, 34, 52), (130, 168, 198)
    img = Image.new("RGB", (W, H), wall)
    floor_y = int(H * 0.70)
    panels(img, rnd, wall, light, 0.70)
    d = ImageDraw.Draw(img)

    wx0, wy0, wx1, wy1 = 24, 18, 148, 96
    d.rectangle([wx0, wy0, wx1, wy1], fill=(5, 9, 20))
    vgrad(img, (7, 11, 26), (18, 30, 54), wy0 + 2, wy1 - 2)
    stars(img, rnd, 70, wy1 - 2)
    glow(img, 100, 56, 28, (110, 210, 255), 1.0)
    d.ellipse([84, 42, 118, 72], fill=(52, 110, 142))
    d.ellipse([88, 46, 108, 62], fill=(86, 164, 188))
    d.ellipse([100, 54, 116, 68], fill=(64, 132, 158))
    d.rectangle([wx0, wy0, wx1, wy1], outline=(160, 190, 210), width=2)
    d.line([(wx0 + 41, wy0), (wx0 + 41, wy1)], fill=(120, 150, 175))
    d.line([(wx0 + 83, wy0), (wx0 + 83, wy1)], fill=(120, 150, 175))

    d.rectangle([186, 22, 300, 112], fill=(30, 38, 56))
    for row in range(3):
        y = 34 + row * 28
        d.rectangle([186, y, 300, y + 3], fill=(130, 162, 190))
        for c in range(4):
            x = 194 + c * 27
            col = [(150, 190, 220), (200, 140, 90), (140, 210, 170), (210, 170, 110)][(row + c) % 4]
            d.rectangle([x, y - 16, x + 15, y], fill=shade(col, 0.6))
            d.rectangle([x + 2, y - 14, x + 13, y - 3], fill=col)
            d.point((x + 3, y - 12), fill=(255, 255, 255))

    d.rectangle([0, floor_y, W, H], fill=(20, 26, 40))
    for x in range(0, W, 18):
        d.line([(x, floor_y), (x + 62, H)], fill=(32, 40, 58))
    d.rectangle([92, floor_y - 20, 236, floor_y + 8], fill=(38, 46, 66))
    d.rectangle([92, floor_y - 23, 236, floor_y - 18], fill=(160, 186, 210))
    glow(img, 164, floor_y - 38, 52, (95, 232, 255), 0.9)
    d.rectangle([116, floor_y - 44, 216, floor_y - 38], fill=(150, 245, 255))
    d.rectangle([116, floor_y - 43, 216, floor_y - 39], fill=(240, 255, 255))
    d.rectangle([100, floor_y - 48, 120, floor_y - 32], fill=(64, 76, 98))
    d.rectangle([102, floor_y - 46, 118, floor_y - 34], fill=(96, 112, 138))

    for x in (58, 164, 266):
        d.rectangle([x - 9, 0, x + 9, 3], fill=(206, 186, 146))
        glow(img, x, 9, 24, (255, 212, 152), 0.95)
    return img


def cargo_bay(seed):
    rnd = random.Random(seed)
    wall, light = (20, 28, 44), (110, 150, 180)
    img = Image.new("RGB", (W, H), wall)
    floor_y = int(H * 0.72)
    panels(img, rnd, wall, light, 0.72)
    d = ImageDraw.Draw(img)
    for i in range(7):
        x = 6 + i * 45
        h = rnd.randint(22, 50)
        y = floor_y - h
        d.rectangle([x, y, x + 36, floor_y], fill=(30, 40, 58))
        d.rectangle([x + 2, y + 2, x + 34, floor_y - 2], fill=(40, 52, 74))
        d.rectangle([x + 9, y + 8, x + 27, y + 15], fill=(120, 172, 202))
        if rnd.random() > 0.4:
            glow(img, x + 18, y + 11, 13, (120, 220, 255), 0.6)
    for x in (12, W - 22):
        d.rectangle([x, 10, x + 7, floor_y], fill=(74, 96, 122))
        glow(img, x + 3, 20, 18, (120, 220, 255), 0.8)
    return img


def arena(seed):
    rnd = random.Random(seed)
    img = Image.new("RGB", (W, H), (10, 10, 16))
    floor_y = int(H * 0.56)
    vgrad(img, (10, 12, 20), (24, 26, 38), 0, floor_y)
    d = ImageDraw.Draw(img)
    for row in range(5):
        y = 16 + row * 9
        d.rectangle([0, y, W, y + 4], fill=shade((44, 48, 64), 0.8 + row * 0.08))
        for x in range(4 + (row % 2) * 6, W, 12):
            d.point((x, y + 1), fill=(130, 150, 180))
    for x in (30, W - 48):
        d.rectangle([x, 14, x + 16, floor_y], fill=(56, 60, 76))
        d.rectangle([x - 3, 12, x + 19, 18], fill=(90, 96, 116))
        glow(img, x + 8, 30, 20, (150, 220, 255), 0.7)
    vgrad(img, (44, 42, 52), (18, 18, 26), floor_y, H)
    for i in range(10):
        y = floor_y + 4 + i * i * 0.6
        d.line([(0, y), (W, y)], fill=(54, 52, 64))
    for x in range(0, W, 40):
        d.line([(x, floor_y), (x - 44, H)], fill=(54, 52, 64))
    d.ellipse([W * 0.26, floor_y - 8, W * 0.74, floor_y + 30], outline=(130, 210, 240), width=1)
    glow(img, W * 0.5, floor_y + 10, 46, (110, 200, 230), 0.6)
    for x in (58, 160, 262):
        d.rectangle([x - 6, 0, x + 6, 4], fill=(190, 210, 230))
        glow(img, x, 8, 30, (225, 242, 255), 0.9)
    return img


def starfield(seed):
    rnd = random.Random(seed)
    img = Image.new("RGB", (W, H), (5, 6, 16))
    vgrad(img, (4, 5, 14), (16, 12, 34))
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for _ in range(40):
        cx = rnd.gauss(W * 0.68, 50)
        cy = rnd.gauss(H * 0.42, 34)
        r = rnd.uniform(12, 52)
        col = rnd.choice([(110, 50, 190), (36, 110, 200), (170, 60, 150), (40, 150, 180)])
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=col + (78,))
    for _ in range(16):
        cx = rnd.uniform(0, W)
        cy = rnd.uniform(H * 0.1, H * 0.85)
        r = rnd.uniform(30, 90)
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(78, 34, 132, 34))
    img = Image.alpha_composite(img.convert("RGBA"), layer).convert("RGB")
    img = img.filter(ImageFilter.GaussianBlur(2.6))
    stars(img, rnd, 520)

    d = ImageDraw.Draw(img)
    for i in range(90):
        a = i * 0.30
        r = 2 + i * 0.42
        x = 226 + r * 1.55 * math.cos(a)
        y = 64 + r * 0.60 * math.sin(a)
        col = mix((235, 242, 255), (150, 170, 255), i / 90)
        d.point((x, y), fill=col)
        d.point((x + 1, y), fill=shade(col, 0.65))
    glow(img, 226, 64, 30, (215, 228, 255), 1.0)

    glow(img, 66, 122, 40, (80, 140, 200), 0.8)
    d.ellipse([38, 94, 94, 148], fill=(30, 58, 92))
    d.ellipse([48, 102, 78, 130], fill=(46, 84, 126))
    d.ellipse([62, 116, 88, 138], fill=(36, 68, 104))
    return img


def corridor(seed):
    rnd = random.Random(seed)
    wall, light = (18, 24, 40), (120, 160, 190)
    img = Image.new("RGB", (W, H), wall)
    panels(img, rnd, wall, light, 0.66)
    d = ImageDraw.Draw(img)
    d.polygon([(0, 16), (W, 16), (W * 0.74, H * 0.30), (W * 0.26, H * 0.30)], fill=(12, 16, 28))
    d.polygon([(0, H), (W, H), (W * 0.74, H * 0.70), (W * 0.26, H * 0.70)], fill=(24, 30, 44))
    for i in range(6):
        t = i / 6
        x0 = t * W * 0.26
        x1 = W - x0
        y0 = 16 + t * (H * 0.30 - 16)
        d.line([(x0, y0), (x1, y0)], fill=shade(light, 0.35))
    d.rectangle([W * 0.26, H * 0.30, W * 0.74, H * 0.70], fill=(30, 42, 62))
    glow(img, W * 0.5, H * 0.5, 54, (120, 210, 255), 0.9)
    d.rectangle([W * 0.45, H * 0.42, W * 0.55, H * 0.58], fill=(120, 215, 245))
    d.rectangle([W * 0.465, H * 0.44, W * 0.535, H * 0.56], fill=(230, 252, 255))
    for x in (0.16, 0.84):
        d.rectangle([W * x - 4, 12, W * x + 4, 36], fill=(206, 196, 166))
        glow(img, W * x, 26, 22, (255, 212, 152), 0.95)
    return img


def finish(img, shade_top=True):
    # Мягкий лифт теней: сцена остаётся тёмной, но перестаёт быть «серым прямоугольником».
    lut = [clamp(255 * ((v / 255) ** 0.8)) for v in range(256)]
    img = img.point(lut * 3)
    img = vignette(img, 0.35)
    if shade_top:
        img = top_shade(img, 26, 0.28)
    return img


LOCATION_STYLE = {
    "forest": "forest", "plains": "plains", "city": "city", "ice": "ice",
    "desert": "desert", "station": "station", "temple": "temple", "ruins": "ruins",
    "cave": "cave", "market": "market", "undercity": "undercity", "docks": "docks",
    "field": "field", "forge": "forge", "valley": "valley", "tomb": "tomb",
    "academy": "academy", "hangar": "hangar", "command": "command",
}

PLANET_STYLE = {
    "tython": "forest", "dantooine": "plains", "nar-shaddaa": "city",
    "ilum": "ice", "korriban": "desert", "citadel": "station",
}


def paint(style, seed):
    if style in OUTDOOR:
        return outdoor(style, seed)
    return indoor(style, seed)


def main():
    print("Фоны локаций:")
    for name, style in sorted(LOCATION_STYLE.items()):
        save(finish(paint(style, "loc-" + name)), "loc-" + name)

    print("Фоны планет:")
    for name, style in sorted(PLANET_STYLE.items()):
        save(finish(paint(style, "planet-" + name)), "planet-" + name)

    print("Крупные сцены:")
    save(finish(workshop_interior("hub")), "hub")
    save(finish(starfield("galaxy"), shade_top=False), "galaxy")
    save(finish(cargo_bay("inventory")), "inventory")
    save(finish(indoor("forge", "craft")), "craft")
    save(finish(arena("arena")), "arena")
    save(finish(corridor("dialogue")), "dialogue")
    save(finish(indoor("academy", "skills")), "skills")
    save(finish(indoor("command", "quests")), "quests")
    save(finish(indoor("tomb", "achievements")), "achievements")
    save(finish(indoor("station", "collections")), "collections")
    save(finish(indoor("station", "settings")), "settings")
    save(finish(indoor("market", "shop")), "shop")
    save(finish(indoor("market", "create")), "create")
    print("Готово.")


if __name__ == "__main__":
    main()

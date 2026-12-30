#!/usr/bin/env python3
"""Генератор пиксельных ассетов SABER WORKSHOP.

Создаёт портреты, спрайты противников, иконки планет, фоны локаций
и иконки предметов. Всё рисуется процедурно — без внешних библиотек
кроме Pillow.
"""
import os
import random
import math
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "assets", "game")

PALETTES = {
    "human": {"skin": (214, 168, 132), "hair": (60, 40, 30), "cloth": (70, 90, 130), "accent": (120, 200, 255)},
    "miraluka": {"skin": (226, 206, 190), "hair": (230, 230, 240), "cloth": (90, 80, 140), "accent": (200, 180, 255)},
    "zabrak": {"skin": (176, 120, 96), "hair": (40, 30, 30), "cloth": (120, 60, 60), "accent": (255, 140, 90)},
    "droid": {"skin": (150, 160, 175), "hair": (90, 100, 115), "cloth": (70, 80, 95), "accent": (110, 220, 255)},
}

PORTRAITS = {
    "portrait-human-1": ("human", 0),
    "portrait-human-2": ("human", 1),
    "portrait-miraluka-1": ("miraluka", 0),
    "portrait-miraluka-2": ("miraluka", 1),
    "portrait-zabrak-1": ("zabrak", 0),
    "portrait-droid-1": ("droid", 0),
}

ENEMIES = [
    ("training-droid", "droid", 4),
    ("scav-beast", "beast", 3),
    ("raider", "humanoid", 2),
    ("temple-guardian", "droid", 6),
    ("ice-stalker", "beast", 5),
    ("sith-acolyte", "humanoid", 7),
    ("bounty-hunter", "humanoid", 8),
    ("war-droid", "droid", 9),
    ("boss-inquisitor", "humanoid", 10),
    ("boss-warlord", "humanoid", 11),
    ("boss-guardian", "droid", 12),
    ("boss-overseer", "droid", 13),
    # Этап 5: архетипы (быстрый/тяжёлый/защитный/дальнобойный/Сила).
    ("swift-stalker", "beast", 4),
    ("siege-droid", "droid", 6),
    ("aegis-frame", "droid", 5),
    ("sniper-droid", "droid", 5),
    ("force-adept", "humanoid", 7),
]

PLANETS = [
    ("tython", (90, 160, 110), (40, 90, 70), "forest"),
    ("dantooine", (180, 170, 110), (120, 110, 70), "plains"),
    ("nar-shaddaa", (200, 120, 200), (90, 40, 120), "city"),
    ("ilum", (150, 210, 240), (80, 140, 190), "ice"),
    ("korriban", (200, 110, 70), (120, 50, 40), "desert"),
    ("citadel", (150, 160, 180), (70, 80, 100), "station"),
]

LOCATIONS = [
    ("forest", (40, 90, 60), (90, 160, 110), "trees"),
    ("plains", (120, 110, 70), (180, 170, 110), "hills"),
    ("city", (30, 20, 60), (200, 120, 200), "buildings"),
    ("ice", (120, 170, 210), (220, 240, 255), "peaks"),
    ("desert", (140, 70, 40), (220, 150, 90), "dunes"),
    ("station", (40, 50, 70), (120, 140, 170), "interior"),
    ("temple", (60, 70, 100), (180, 190, 220), "temple"),
    ("ruins", (80, 80, 80), (150, 140, 120), "ruins"),
    ("cave", (40, 40, 50), (90, 90, 110), "cave"),
    ("market", (60, 40, 80), (220, 180, 90), "market"),
    ("undercity", (20, 20, 40), (180, 80, 120), "neon"),
    ("docks", (30, 40, 60), (100, 130, 160), "docks"),
    ("field", (150, 200, 230), (230, 245, 255), "field"),
    ("forge", (90, 40, 30), (255, 140, 60), "forge"),
    ("valley", (150, 90, 60), (220, 160, 100), "valley"),
    ("tomb", (60, 40, 50), (140, 100, 120), "tomb"),
    ("academy", (70, 60, 90), (170, 150, 200), "academy"),
    ("hangar", (40, 50, 70), (130, 150, 180), "hangar"),
    ("command", (30, 40, 60), (100, 200, 220), "command"),
]

ICONS = [
    ("ore", (150, 140, 130), (200, 190, 170)),
    ("fiber", (120, 160, 110), (180, 220, 150)),
    ("tech", (90, 140, 200), (150, 200, 255)),
    ("crystal", (140, 220, 255), (220, 250, 255)),
    ("med", (220, 90, 90), (255, 160, 160)),
    ("artifact", (200, 170, 90), (255, 230, 150)),
    ("saber", (120, 200, 255), (220, 250, 255)),
    ("armor", (130, 140, 160), (200, 210, 230)),
    ("tool", (170, 150, 110), (230, 210, 160)),
    ("key", (220, 190, 90), (255, 240, 170)),
    ("mod", (180, 120, 220), (240, 200, 255)),
]


def ensure(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)


def save(img, name, folder):
    path = os.path.join(ASSETS, folder, name + ".png")
    ensure(path)
    img.save(path, optimize=True)
    print("  +", os.path.relpath(path, ROOT))


def make_portrait(race_key, variant, size=64):
    pal = PALETTES[race_key]
    rnd = random.Random(race_key + str(variant))
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Фон-виньетка.
    for y in range(size):
        t = y / size
        col = (int(20 + 30 * t), int(24 + 34 * t), int(40 + 50 * t), 255)
        d.line([(0, y), (size, y)], fill=col)

    cx = size // 2
    # Плечи.
    d.rectangle([cx - 22, size - 18, cx + 22, size], fill=pal["cloth"])
    d.rectangle([cx - 20, size - 16, cx + 20, size], fill=tuple(min(255, c + 20) for c in pal["cloth"]))
    # Шея.
    d.rectangle([cx - 5, size - 24, cx + 5, size - 14], fill=pal["skin"])
    # Голова.
    d.ellipse([cx - 13, 8, cx + 13, 38], fill=pal["skin"])
    # Волосы / шлем.
    if race_key == "droid":
        d.rectangle([cx - 13, 8, cx + 13, 16], fill=pal["hair"])
        d.rectangle([cx - 13, 8, cx - 9, 30], fill=pal["hair"])
        d.rectangle([cx + 9, 8, cx + 13, 30], fill=pal["hair"])
        # Глаз-сенсор.
        d.rectangle([cx - 8, 20, cx - 3, 24], fill=pal["accent"])
        d.rectangle([cx + 3, 20, cx + 8, 24], fill=pal["accent"])
        d.rectangle([cx - 2, 28, cx + 2, 32], fill=(60, 70, 85))
    else:
        hair = pal["hair"]
        d.ellipse([cx - 14, 6, cx + 14, 26], fill=hair)
        d.rectangle([cx - 14, 16, cx + 14, 22], fill=hair)
        if variant == 1:
            d.rectangle([cx - 14, 18, cx - 10, 34], fill=hair)
            d.rectangle([cx + 10, 18, cx + 14, 34], fill=hair)
        # Глаза.
        d.rectangle([cx - 7, 24, cx - 4, 26], fill=(30, 30, 40))
        d.rectangle([cx + 4, 24, cx + 7, 26], fill=(30, 30, 40))
        # Рот.
        d.rectangle([cx - 3, 31, cx + 3, 32], fill=(120, 70, 60))
        if race_key == "zabrak":
            # Татуированные полосы забрака.
            d.rectangle([cx - 12, 26, cx - 10, 34], fill=(90, 50, 50))
            d.rectangle([cx + 10, 26, cx + 12, 34], fill=(90, 50, 50))
            d.rectangle([cx - 1, 10, cx + 1, 16], fill=(90, 50, 50))
        if race_key == "miraluka":
            # Слепые повязки миралуки.
            d.rectangle([cx - 13, 22, cx + 13, 28], fill=(240, 240, 250))
            d.rectangle([cx - 13, 22, cx + 13, 23], fill=(200, 200, 220))

    # Контур.
    d.ellipse([cx - 13, 8, cx + 13, 38], outline=(15, 18, 30), width=1)
    d.rectangle([cx - 22, size - 18, cx + 22, size], outline=(15, 18, 30), width=1)

    # Акцентный блик на плече.
    d.rectangle([cx - 20, size - 15, cx - 14, size - 13], fill=pal["accent"])
    d.rectangle([cx + 14, size - 15, cx + 20, size - 13], fill=pal["accent"])

    # Лёгкий шум.
    for _ in range(40):
        x, y = rnd.randrange(size), rnd.randrange(size)
        px = img.getpixel((x, y))
        img.putpixel((x, y), (px[0], px[1], px[2], max(0, px[3] - rnd.randrange(10))))

    return img.resize((size * 4, size * 4), Image.NEAREST)


def make_enemy(enemy_id, kind, level, size=64):
    rnd = random.Random(enemy_id)
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = size // 2, size // 2

    boss = enemy_id.startswith("boss")
    elite = kind in ("droid",) and level >= 6

    body = {
        "droid": (140, 150, 165),
        "beast": (110, 90, 70),
        "humanoid": (90, 80, 110),
    }[kind]
    accent = {
        "droid": (110, 220, 255),
        "beast": (255, 170, 80),
        "humanoid": (255, 90, 110),
    }[kind]
    if boss:
        accent = (255, 210, 90)

    # Тень под ногами.
    d.ellipse([cx - 18, size - 10, cx + 18, size - 4], fill=(0, 0, 0, 90))

    if kind == "droid":
        # Корпус.
        d.rectangle([cx - 12, cy - 8, cx + 12, cy + 16], fill=body)
        d.rectangle([cx - 10, cy - 6, cx + 10, cy + 14], fill=tuple(min(255, c + 25) for c in body))
        # Голова.
        d.rectangle([cx - 8, cy - 22, cx + 8, cy - 10], fill=body)
        d.rectangle([cx - 6, cy - 18, cx + 6, cy - 14], fill=accent)
        # Руки.
        d.rectangle([cx - 18, cy - 6, cx - 12, cy + 10], fill=body)
        d.rectangle([cx + 12, cy - 6, cx + 18, cy + 10], fill=body)
        # Ноги.
        d.rectangle([cx - 9, cy + 16, cx - 3, cy + 26], fill=body)
        d.rectangle([cx + 3, cy + 16, cx + 9, cy + 26], fill=body)
        # Светящееся ядро.
        d.rectangle([cx - 3, cy, cx + 3, cy + 6], fill=accent)
    elif kind == "beast":
        # Туловище.
        d.ellipse([cx - 16, cy - 6, cx + 16, cy + 16], fill=body)
        # Голова.
        d.ellipse([cx + 8, cy - 16, cx + 24, cy - 2], fill=body)
        d.rectangle([cx + 14, cy - 10, cx + 22, cy - 6], fill=accent)
        # Лапы.
        d.rectangle([cx - 14, cy + 12, cx - 8, cy + 24], fill=body)
        d.rectangle([cx - 4, cy + 12, cx + 2, cy + 24], fill=body)
        d.rectangle([cx + 6, cy + 12, cx + 12, cy + 24], fill=body)
        # Хвост.
        d.line([(cx - 16, cy + 2), (cx - 26, cy - 8)], fill=body, width=3)
    else:
        # Humanoid: капюшон, плащ, клинок.
        d.polygon([(cx, cy - 26), (cx - 14, cy - 8), (cx + 14, cy - 8)], fill=body)
        d.rectangle([cx - 10, cy - 8, cx + 10, cy + 14], fill=body)
        d.rectangle([cx - 6, cy - 18, cx + 6, cy - 10], fill=(20, 20, 30))
        d.rectangle([cx - 4, cy - 16, cx - 1, cy - 13], fill=accent)
        d.rectangle([cx + 1, cy - 16, cx + 4, cy - 13], fill=accent)
        # Плащ.
        d.polygon([(cx - 12, cy - 6), (cx - 18, cy + 24), (cx + 18, cy + 24), (cx + 12, cy - 6)], fill=tuple(max(0, c - 30) for c in body))
        # Клинок.
        d.rectangle([cx + 14, cy - 20, cx + 17, cy + 8], fill=accent)
        d.rectangle([cx + 12, cy + 8, cx + 19, cy + 11], fill=(80, 80, 90))

    if boss:
        # Ореол босса.
        d.ellipse([cx - 26, cy - 30, cx + 26, cy + 28], outline=(255, 210, 90, 120), width=2)

    # Контур.
    for _ in range(30):
        x, y = rnd.randrange(size), rnd.randrange(size)
        px = img.getpixel((x, y))
        if px[3] > 0:
            img.putpixel((x, y), (max(0, px[0] - 8), max(0, px[1] - 8), max(0, px[2] - 8), px[3]))

    return img.resize((size * 4, size * 4), Image.NEAREST)


def make_planet(planet_id, base, dark, kind, size=64):
    rnd = random.Random(planet_id)
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = size // 2, size // 2
    r = 26

    # Сфера.
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=base)
    # Тень.
    d.pieslice([cx - r, cy - r, cx + r, cy + r], start=120, end=300, fill=dark)
    # Блики.
    d.ellipse([cx - r + 6, cy - r + 6, cx - r + 16, cy - r + 16], fill=tuple(min(255, c + 60) for c in base))

    if kind == "forest":
        for _ in range(14):
            x = rnd.randrange(cx - r + 4, cx + r - 4)
            y = rnd.randrange(cy - r + 4, cy + r - 4)
            if (x - cx) ** 2 + (y - cy) ** 2 < (r - 4) ** 2:
                d.rectangle([x, y, x + 2, y + 2], fill=(40, 110, 60))
    elif kind == "plains":
        for _ in range(10):
            x = rnd.randrange(cx - r + 4, cx + r - 4)
            y = rnd.randrange(cy - r + 4, cy + r - 4)
            if (x - cx) ** 2 + (y - cy) ** 2 < (r - 4) ** 2:
                d.line([(x, y), (x + 4, y)], fill=(120, 130, 70))
    elif kind == "city":
        for _ in range(12):
            x = rnd.randrange(cx - r + 4, cx + r - 4)
            y = rnd.randrange(cy - r + 4, cy + r - 4)
            if (x - cx) ** 2 + (y - cy) ** 2 < (r - 4) ** 2:
                d.rectangle([x, y, x + 2, y + 4], fill=(255, 220, 120))
    elif kind == "ice":
        for _ in range(12):
            x = rnd.randrange(cx - r + 4, cx + r - 4)
            y = rnd.randrange(cy - r + 4, cy + r - 4)
            if (x - cx) ** 2 + (y - cy) ** 2 < (r - 4) ** 2:
                d.rectangle([x, y, x + 3, y + 1], fill=(240, 250, 255))
    elif kind == "desert":
        for _ in range(10):
            x = rnd.randrange(cx - r + 4, cx + r - 4)
            y = rnd.randrange(cy - r + 4, cy + r - 4)
            if (x - cx) ** 2 + (y - cy) ** 2 < (r - 4) ** 2:
                d.line([(x, y), (x + 5, y + 1)], fill=(160, 90, 50))
    elif kind == "station":
        # Кольца станции.
        d.ellipse([cx - r - 6, cy - 8, cx + r + 6, cy + 8], outline=(180, 200, 220), width=2)
        d.rectangle([cx - 3, cy - r - 4, cx + 3, cy - r + 2], fill=(180, 200, 220))

    # Контур.
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(10, 14, 26), width=1)

    return img.resize((size * 4, size * 4), Image.NEAREST)


def make_location(loc_id, dark, light, kind, size=96):
    rnd = random.Random(loc_id)
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Небо / верхний градиент.
    for y in range(size // 2):
        t = y / (size / 2)
        col = tuple(int(dark[i] + (light[i] - dark[i]) * (1 - t)) for i in range(3)) + (255,)
        d.line([(0, y), (size, y)], fill=col)
    # Земля / нижний градиент.
    for y in range(size // 2, size):
        t = (y - size / 2) / (size / 2)
        col = tuple(int(light[i] * (1 - t * 0.6) + dark[i] * t * 0.6) for i in range(3)) + (255,)
        d.line([(0, y), (size, y)], fill=col)

    horizon = size // 2

    if kind in ("trees", "forest"):
        for _ in range(18):
            x = rnd.randrange(0, size)
            h = rnd.randrange(10, 26)
            d.polygon([(x, horizon - h), (x - 6, horizon), (x + 6, horizon)], fill=(30, 70, 45))
            d.rectangle([x - 1, horizon, x + 1, horizon + 4], fill=(60, 40, 30))
    elif kind in ("hills", "plains", "field", "valley"):
        for _ in range(8):
            x = rnd.randrange(0, size)
            w = rnd.randrange(16, 40)
            d.ellipse([x - w, horizon - 8, x + w, horizon + 10], fill=tuple(max(0, c - 25) for c in light))
    elif kind in ("buildings", "city", "neon", "market"):
        for _ in range(14):
            x = rnd.randrange(0, size)
            w = rnd.randrange(6, 14)
            h = rnd.randrange(14, 40)
            d.rectangle([x, horizon - h, x + w, horizon], fill=tuple(max(0, c - 40) for c in dark))
            for _ in range(3):
                wx = x + rnd.randrange(1, max(2, w - 1))
                wy = horizon - rnd.randrange(2, h - 2)
                d.rectangle([wx, wy, wx + 1, wy + 1], fill=(255, 230, 140))
    elif kind in ("peaks", "ice"):
        for _ in range(7):
            x = rnd.randrange(0, size)
            h = rnd.randrange(16, 36)
            d.polygon([(x, horizon - h), (x - 12, horizon), (x + 12, horizon)], fill=(220, 240, 255))
            d.polygon([(x, horizon - h), (x - 5, horizon - h + 8), (x + 5, horizon - h + 8)], fill=(255, 255, 255))
    elif kind in ("dunes", "desert"):
        for _ in range(6):
            x = rnd.randrange(0, size)
            w = rnd.randrange(20, 50)
            d.ellipse([x - w, horizon - 6, x + w, horizon + 12], fill=(200, 140, 80))
    elif kind in ("interior", "station", "hangar", "command"):
        for _ in range(10):
            x = rnd.randrange(0, size)
            w = rnd.randrange(8, 20)
            d.rectangle([x, horizon - rnd.randrange(6, 20), x + w, horizon], fill=tuple(max(0, c - 30) for c in dark))
        for _ in range(16):
            x = rnd.randrange(0, size)
            y = rnd.randrange(0, horizon)
            d.rectangle([x, y, x + 1, y + 1], fill=(120, 220, 255))
    elif kind in ("temple", "academy"):
        # Колонны.
        for i in range(5):
            x = 10 + i * 18
            d.rectangle([x, horizon - 30, x + 6, horizon], fill=(200, 205, 225))
            d.rectangle([x - 2, horizon - 32, x + 8, horizon - 28], fill=(220, 225, 240))
        d.rectangle([0, horizon - 36, size, horizon - 30], fill=(180, 190, 215))
    elif kind in ("ruins", "tomb"):
        for _ in range(10):
            x = rnd.randrange(0, size)
            w = rnd.randrange(5, 12)
            h = rnd.randrange(6, 22)
            d.rectangle([x, horizon - h, x + w, horizon], fill=tuple(max(0, c - 20) for c in dark))
    elif kind in ("cave", "forge"):
        d.ellipse([size // 2 - 20, horizon - 24, size // 2 + 20, horizon + 10], fill=(15, 15, 25))
        if kind == "forge":
            d.ellipse([size // 2 - 8, horizon - 6, size // 2 + 8, horizon + 6], fill=(255, 140, 60))
    elif kind in ("docks",):
        for _ in range(6):
            x = rnd.randrange(0, size)
            d.rectangle([x, horizon - 4, x + 14, horizon], fill=(70, 90, 120))
            d.line([(x + 7, horizon - 4), (x + 7, horizon - 16)], fill=(90, 110, 140))

    # Звёзды в верхней половине.
    for _ in range(24):
        x, y = rnd.randrange(0, size), rnd.randrange(0, horizon - 6)
        d.rectangle([x, y, x + 1, y + 1], fill=(255, 255, 255))

    return img.resize((size * 3, size * 3), Image.NEAREST)


def make_item_icon(icon_id, base, light, size=32):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy = size // 2, size // 2

    # Подложка-ромб.
    d.polygon([(cx, 2), (size - 2, cy), (cx, size - 2), (2, cy)], fill=(18, 22, 36))
    d.polygon([(cx, 4), (size - 4, cy), (cx, size - 4), (4, cy)], outline=base, width=1)

    if icon_id == "ore":
        d.polygon([(10, 20), (14, 10), (20, 12), (22, 20)], fill=base)
        d.rectangle([13, 14, 16, 17], fill=light)
    elif icon_id == "fiber":
        for i in range(4):
            d.line([(8 + i * 4, 22), (10 + i * 4, 8)], fill=base, width=2)
        d.line([(8, 16), (24, 14)], fill=light, width=1)
    elif icon_id == "tech":
        d.rectangle([10, 10, 22, 22], fill=base)
        d.rectangle([12, 12, 20, 20], fill=(18, 22, 36))
        d.rectangle([14, 14, 18, 18], fill=light)
        d.line([(16, 6), (16, 10)], fill=light, width=1)
    elif icon_id == "crystal":
        d.polygon([(16, 6), (22, 16), (16, 26), (10, 16)], fill=base)
        d.polygon([(16, 8), (20, 16), (16, 22)], fill=light)
    elif icon_id == "med":
        d.rectangle([8, 12, 24, 22], fill=(240, 240, 245))
        d.rectangle([14, 9, 18, 25], fill=base)
        d.rectangle([10, 15, 22, 19], fill=base)
    elif icon_id == "artifact":
        d.polygon([(16, 7), (24, 16), (16, 25), (8, 16)], fill=base)
        d.ellipse([13, 13, 19, 19], fill=light)
    elif icon_id == "saber":
        d.rectangle([14, 6, 18, 18], fill=light)
        d.rectangle([13, 18, 19, 26], fill=base)
        d.rectangle([15, 20, 17, 24], fill=(60, 70, 90))
    elif icon_id == "armor":
        d.polygon([(16, 7), (24, 11), (22, 24), (16, 26), (10, 24), (8, 11)], fill=base)
        d.line([(16, 9), (16, 24)], fill=light, width=1)
    elif icon_id == "tool":
        d.line([(9, 22), (20, 10)], fill=base, width=3)
        d.ellipse([18, 7, 25, 14], outline=light, width=2)
    elif icon_id == "key":
        d.ellipse([10, 8, 18, 16], outline=base, width=2)
        d.line([(16, 15), (24, 23)], fill=base, width=2)
        d.line([(21, 20), (24, 17)], fill=base, width=2)
    elif icon_id == "mod":
        d.rectangle([10, 10, 22, 22], fill=base)
        d.rectangle([13, 13, 19, 19], fill=light)
        for x in (11, 15, 19):
            d.rectangle([x, 7, x + 1, 10], fill=light)
            d.rectangle([x, 22, x + 1, 25], fill=light)

    # Блик.
    d.line([(6, 6), (10, 6)], fill=(255, 255, 255, 120), width=1)

    return img.resize((size * 4, size * 4), Image.NEAREST)


def main():
    print("Генерация ассетов в", ASSETS)

    for name, (race, variant) in PORTRAITS.items():
        save(make_portrait(race, variant), name, "portraits")

    for enemy_id, kind, level in ENEMIES:
        save(make_enemy(enemy_id, kind, level), "enemy-" + enemy_id, "enemies")

    for planet_id, base, dark, kind in PLANETS:
        save(make_planet(planet_id, base, dark, kind), "planet-" + planet_id, "planets")

    for loc_id, dark, light, kind in LOCATIONS:
        save(make_location(loc_id, dark, light, kind), "loc-" + loc_id, "locations")

    for icon_id, base, light in ICONS:
        save(make_item_icon(icon_id, base, light), "icon-" + icon_id, "icons")

    print("Готово.")


if __name__ == "__main__":
    main()

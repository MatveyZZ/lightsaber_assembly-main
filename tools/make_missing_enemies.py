#!/usr/bin/env python3
"""Точечная генерация недостающих спрайтов врагов в WebP.

Пять архетипов этапа 5 (swift-stalker, siege-droid, aegis-frame,
sniper-droid, force-adept) добавлены в js/data/world.js, но спрайты для
них никогда не генерировались — в бою выживания получали 404.
Скрипт использует штатный процедурный генератор проекта (make_assets.py)
и создаёт ТОЛЬКО отсутствующие файлы, не трогая существующие ассеты.

Запуск: python tools/make_missing_enemies.py
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_assets import ENEMIES, make_enemy  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "game", "enemies")

# Архетипы этапа 5: их не было в наборе спрайтов.
MISSING = ["swift-stalker", "siege-droid", "aegis-frame", "sniper-droid", "force-adept"]


def main():
    os.makedirs(OUT, exist_ok=True)
    created = 0
    for enemy_id, kind, level in ENEMIES:
        if enemy_id not in MISSING:
            continue
        path = os.path.join(OUT, "enemy-" + enemy_id + ".webp")
        if os.path.exists(path):
            print("  = уже существует:", os.path.relpath(path, ROOT))
            continue
        img = make_enemy(enemy_id, kind, level)
        img.save(path, "WEBP", quality=92, method=6)
        created += 1
        print("  +", os.path.relpath(path, ROOT), img.size)
    print("Готово. Создано файлов:", created)


if __name__ == "__main__":
    main()
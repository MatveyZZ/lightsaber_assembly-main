#!/usr/bin/env python3
"""Отчёт о CSS-классах, которые используются в JS, но не описаны в CSS."""
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

css_text = ""
for name in ("tokens.css", "base.css", "components.css", "screens.css"):
    path = os.path.join(ROOT, "css", name)
    with open(path, encoding="utf-8") as handle:
        css_text += handle.read()

defined = set(re.findall(r"\.([A-Za-z][\w-]*)", css_text))

# Классы-маркеры экранов и модификаторы без собственных правил:
# оформляются через базовые классы (.screen, .fighter, .sprite, .beam).
STRUCTURAL = {
    "achievements-screen", "collections-screen", "craft-screen", "create-screen",
    "galaxy-screen", "hub-screen", "inventory-screen", "orders-screen", "planet-screen", "profile-screen",
    "quests-screen", "settings-screen", "shop-screen", "skills-screen", "upgrades-screen",
    "beam-one", "enemy-fighter", "player-fighter", "enemy-sprite",
    # Этапы 3–9: экраны оформляются базовым классом .screen.
    "activities-screen", "codex-screen", "crew-screen", "dungeon-screen", "guide-screen", "ship-screen",
    "outcome",
}

used = set()
pattern = re.compile(r'class="([^"]*)"')
# Отбрасываем фрагменты шаблонных строк: настоящий класс — только слово из букв, цифр, "-" и "_".
class_token = re.compile(r"^[A-Za-z][A-Za-z0-9_-]*$")
dynamic_markers = ("'", "+", "$", "(", ")", "{", "}")
# js/app.js — legacy-прототип, не подключён в index.html: его классы не часть разметки.
SKIP_FILES = {"app.js"}
for dirpath, _, files in os.walk(os.path.join(ROOT, "js")):
    for name in files:
        if not name.endswith(".js") or name in SKIP_FILES:
            continue
        with open(os.path.join(dirpath, name), encoding="utf-8") as handle:
            text = handle.read()
        for match in pattern.findall(text):
            if any(marker in match for marker in dynamic_markers):
                continue
            for token in re.split(r"[\s]+", match):
                token = token.strip()
                if not class_token.match(token):
                    continue
                used.add(token)

unknown = sorted(used - defined - STRUCTURAL)
structural_used = sorted((used - defined) & STRUCTURAL)
print("Классов в JS:", len(used), "| описано правилами CSS:", len(defined & used),
      "| структурных маркеров (стилизуются базовыми классами):", len(structural_used))
if unknown:
    print("Не описаны:")
    for item in unknown:
        print("  -", item)
else:
    print("Все классы описаны.")
if structural_used:
    print("Структурные маркеры:", ", ".join(structural_used))

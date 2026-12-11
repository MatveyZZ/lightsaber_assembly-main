#!/usr/bin/env python3
"""Отчёт о CSS-классах, которые используются в JS, но не описаны в CSS."""
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

css_text = ""
for name in ("styles.css", "game.css"):
    path = os.path.join(ROOT, "css", name)
    with open(path, encoding="utf-8") as handle:
        css_text += handle.read()

defined = set(re.findall(r"\.([A-Za-z][\w-]*)", css_text))

used = set()
pattern = re.compile(r'class="([^"]*)"')
for dirpath, _, files in os.walk(os.path.join(ROOT, "js")):
    for name in files:
        if not name.endswith(".js"):
            continue
        with open(os.path.join(dirpath, name), encoding="utf-8") as handle:
            text = handle.read()
        for match in pattern.findall(text):
            for token in re.split(r"[\s]+", match):
                token = token.strip()
                if not token or "'" in token or "+" in token or "(" in token:
                    continue
                used.add(token)

unknown = sorted(used - defined)
print("Классов в JS:", len(used), "| описано в CSS:", len(defined & used))
if unknown:
    print("Не описаны:")
    for item in unknown:
        print("  -", item)
else:
    print("Все классы описаны.")

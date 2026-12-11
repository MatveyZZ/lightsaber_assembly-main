#!/usr/bin/env python3
"""Проверка ссылок на ассеты и скрипты в index.html и js/**/*.js."""
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
missing = set()
pattern = re.compile(r"'((?:assets|js|css)/[^']+\.(?:png|js|css|ttf|json))'")

for dirpath, _, files in os.walk(os.path.join(ROOT, "js")):
    for name in files:
        if not name.endswith(".js"):
            continue
        path = os.path.join(dirpath, name)
        with open(path, encoding="utf-8") as handle:
            text = handle.read()
        for match in pattern.findall(text):
            if not os.path.exists(os.path.join(ROOT, match.replace("/", os.sep))):
                missing.add(match + "  <- " + os.path.relpath(path, ROOT))

html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
for match in re.findall(r'(?:href|src)="([^"]+)"', html):
    if match.startswith("http"):
        continue
    if not os.path.exists(os.path.join(ROOT, match.replace("/", os.sep))):
        missing.add(match + "  <- index.html")

if missing:
    print("НЕ НАЙДЕНО:")
    for item in sorted(missing):
        print("  -", item)
    sys.exit(1)
print("Все ссылки целы.")

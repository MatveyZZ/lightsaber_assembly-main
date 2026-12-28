# -*- coding: utf-8 -*-
"""Инвентаризация ассетов: какие файлы реально подключены игрой.

Скрипт ничего не удаляет. Он только сопоставляет файлы assets/ со ссылками
в index.html, css/ и js/, включая пути, собранные конкатенацией строк
('assets/game/planets/planet-' + id + '.webp'). Such templates раскрываются
по префиксу, поэтому динамические каталоги не считаются осиротевшими.
"""

import os
import re
import glob
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, 'assets')

SOURCES = ['index.html'] + glob.glob(os.path.join(ROOT, 'css', '*.css')) + \
    glob.glob(os.path.join(ROOT, 'js', '*.js')) + glob.glob(os.path.join(ROOT, 'js', '*', '*.js'))

# js/app.js не подключён к index.html и в расчёте не участвует.
SOURCES = [s for s in SOURCES if not s.replace('\\', '/').endswith('js/app.js')]


def collect():
    exact = set()
    prefixes = set()
    for path in SOURCES:
        with open(path, 'r', encoding='utf-8', errors='ignore') as fh:
            text = fh.read()
        for m in re.findall(r'assets/[A-Za-z0-9_./-]+', text):
            exact.add(m.replace('\\', '/'))
        # Шаблоны конкатенации: 'assets/parts/handle-' + styles[i] + '-pixel.webp'
        for m in re.findall(r"'(assets/[^']*?\-\s*'\s*\+|assets/[A-Za-z0-9_./-]*?-'\s*\+)", text):
            prefixes.add(m.rstrip("'+ ").strip())
        for m in re.findall(r"'(assets/[^']*?)'\s*\+", text):
            prefixes.add(m)
    return exact, prefixes


def main():
    exact, prefixes = collect()
    files = []
    for root, _dirs, names in os.walk(ASSETS):
        for name in names:
            full = os.path.join(root, name)
            files.append(os.path.relpath(full, ROOT).replace('\\', '/'))
    files.sort()

    used = []
    unused = []
    for rel in files:
        hit = rel in exact
        if not hit:
            for pre in prefixes:
                if rel.startswith(pre):
                    hit = True
                    break
        (used if hit else unused).append(rel)

    total = sum(os.path.getsize(os.path.join(ROOT, r)) for r in files)
    print('Файлов в assets/: %d (%.1f МБ)' % (len(files), total / 1048576.0))
    print('Подключено: %d' % len(used))
    print('Без явной ссылки: %d' % len(unused))
    for rel in unused:
        print('   ' + rel)
    return 0


if __name__ == '__main__':
    sys.exit(main())

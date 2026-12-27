# Справочник: `tools/`

## Node.js-тесты (без зависимостей)

| Файл | Запуск | Назначение |
|---|---|---|
| `tools/smoke_test.js` | `node tools/smoke_test.js` | Смоук-тест логики и экранов на минимальном DOM + `localStorage` (638 проверок) |
| `tools/stage_tests.js` | `node tools/stage_tests.js` | Тесты этапов 3–9: мир/POI/подземелья, корабль, сюжет, мини-игры, выживание, испытания, кодекс, советы, стойки, нормализация (157 проверок) |
| `tools/scenario_test.js` | `node tools/scenario_test.js` | Сквозные сценарии A–F на движках |
| `tools/save_migration_test.js` | `node tools/save_migration_test.js` | Миграция сохранений |

Тесты используют самописные заглушки DOM/`localStorage`/`location` и загружают модули
через `vm` в том же порядке, что и `index.html`.

## Python-инструменты

| Файл | Запуск | Назначение |
|---|---|---|
| `tools/check_css.py` | `python tools/check_css.py` | Список классов из JS, не описанных в CSS |
| `tools/check_assets.py` | `python tools/check_assets.py` | Проверка существования путей к ассетам |
| `tools/make_assets.py` | `python tools/make_assets.py` | Генерация пиксельных ассетов `assets/game/` |
| `tools/make_backgrounds.py` | `python tools/make_backgrounds.py` | Генерация фонов `assets/game/bg/` |

## Browser-QA (`tools/browser-qa/`)

- `qa.js` — Playwright-QA (426 проверок). Режимы:
  `node tools/browser-qa/qa.js [screens|journey|responsive|workshop|mechanics|orders|dismantle|saves|all]`.
  Сервер поднимается из `serve.js` на `http://127.0.0.1:4173/` (переопределяется `QA_BASE`).
- `serve.js` — локальный статический сервер.
- `package.json` — зависимость `playwright ^1.66.0`; репозиторий
  `github.com/MatveyZZ/lightsaber_assembly-main`.
- Вспомогательные скрипты: `capture.js`, `layout.js`, `measure.js`, `screen-audit.js`,
  `stage-a-capture.js`, `stage2-audit.js`, `ui-audit.js`, `catalog-hit-qa.js`,
  `catalog-contact.js`, `contact-sheet.js`, `bgcheck.js`, `redesign-1a.js`, `_*.js`.
- `results/` — отчёты `report.json`/`summary*.txt` и скриншоты.
- `REPORT.md` — отчёт QA.

> Зависимости ставятся только в `tools/browser-qa/` (изолированно). Основное приложение
> зависимостей не имеет.

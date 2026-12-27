# Полный индекс файлов

## Корень проекта

| Файл | Назначение |
|---|---|
| `index.html` | Вход в приложение; подключение CSS и 68 JS |
| `README.md` | Краткое описание проекта (корневое) |
| `Dockerfile` | Статическая раздача через `nginx:alpine` |
| `docker-compose.yml` | Сервис `web`, порт `8080:80` |
| `.dockerignore` | Исключения для Docker-контекста |
| `catalog.html`, `constructor-1..4.html`, `preview-catalog.html`, `preview-editor.html`, `settings.html`, `pages.html`, `notice-*.html` | Ранние HTML-прототипы/страницы; не являются частью SPA-потока |
| `FINAL-POLISH-REPORT.md` | Отчёт финальной шлифовки UI/UX |
| `FULL-GAME-IMPLEMENTATION-REPORT.md` | Отчёт полной реализации игры |
| `STAGE-1B-REPORT.md`, `STAGE-2-REPORT.md`, `STAGE-2.1..2.7-REPORT.md`, `STAGE-3-REPORT.md`, `STAGE-3.1-REPORT.md`, `STAGE-4..10-REPORT.md` | Отчёты по этапам |
| `UI-UX-OPTIMIZATION-PLAN.md` | План оптимизации UI/UX |

## CSS (`css/`)

| Файл | Назначение |
|---|---|
| `styles.css` | Шрифты, сброс, оформление мастерской, геометрия клинка |
| `game.css` | Игровой каркас: HUD, док, экраны, бой, фоны, адаптация |
| `redesign.css` | Редизайн-слой |
| `design-system.css` | Дизайн-система: переменные, компоненты, адаптивные разрешения (21 раздел) |

## JavaScript (`js/`) —69 файлов

### `js/core/` (5)

`namespace.js`, `storage.js`, `ui.js`, `audio.js`, `router.js` → [`REF-JS-CORE.md`](REF-JS-CORE.md)

### `js/data/` (8)

`parts.js`, `items.js`, `workshop.js`, `world.js`, `progress.js`, `explore.js`, `story.js`, `activities.js` → [`REF-JS-DATA.md`](REF-JS-DATA.md)

### `js/game/` (20)

`state.js`, `quality.js`, `upgrades.js`, `orders.js`, `derived.js`, `save.js`, `inventory.js`, `economy.js`, `crafting.js`, `quests.js`, `progress.js`, `world.js`, `explore.js`, `ship.js`, `codex.js`, `story.js`, `minigames.js`, `survival.js`, `challenges.js`, `guide.js` → [`REF-JS-GAME.md`](REF-JS-GAME.md)

### `js/workshop/` (2)

`model.js`, `save.js` → [`REF-JS-WORKSHOP.md`](REF-JS-WORKSHOP.md)

### `js/combat/` (10)

`combat.js`, `physics.js`, `effects.js`, `ai.js`, `abilities.js`, `stances.js`, `rewards.js`, `tutorial.js`, `input.js`, `realtime.js` → [`REF-JS-COMBAT.md`](REF-JS-COMBAT.md)

### `js/screens/` (22)

`common.js`, `home.js`, `profile.js`, `galaxy.js`, `planet.js`, `inventory.js`, `workshop.js`, `upgrades.js`, `orders.js`, `craft.js`, `skills.js`, `quests.js`, `achievements.js`, `settings.js`, `dialogue.js`, `ship.js`, `dungeon.js`, `codex.js`, `activities.js`, `crew.js`, `guide.js`, `battle.js` → [`REF-JS-SCREENS.md`](REF-JS-SCREENS.md)

### Корневые JS

| Файл | Назначение |
|---|---|
| `js/main.js` | Запуск приложения (`boot`) |
| `js/app.js` | Устаревший монолит, **не подключён** в `index.html` |

## Ассеты (`assets/`) —241 PNG +2 шрифта

| Путь | Количество | Назначение |
|---|---|---|
| `assets/asset-*.png` | 114 | UI-иконки/арты (`asset-001..asset-114`) |
| `assets/parts/` | 35 | Рукояти, эмиттеры, кристаллы |
| `assets/game/bg/` | 38 | Фоны экранов (`--sw-art`) |
| `assets/game/enemies/` | 12 | Спрайты противников |
| `assets/game/icons/` | 11 | Иконки предметов |
| `assets/game/locations/` | 19 | Арты локаций |
| `assets/game/planets/` | 6 | Иконки планет |
| `assets/game/portraits/` | 6 | Портреты персонажей/NPC |
| `assets/fonts/` | 2 | `Ithaca.ttf`, `EpilepsySans.ttf` |

Подробно — [`REF-ASSETS.md`](REF-ASSETS.md).

## Инструменты (`tools/`)

| Файл | Назначение |
|---|---|
| `tools/smoke_test.js` | Смоук-тест логики и экранов (638 проверок) |
| `tools/stage_tests.js` | Тесты этапов 3–9 (157 проверок) |
| `tools/scenario_test.js` | Сквозные сценарии A–F |
| `tools/save_migration_test.js` | Тест миграции сохранений |
| `tools/check_css.py` | Отчёт о CSS-классах в JS |
| `tools/check_assets.py` | Проверка существования путей к ассетам |
| `tools/make_assets.py` | Генератор пиксельных ассетов `assets/game/` |
| `tools/make_backgrounds.py` | Генератор фонов `assets/game/bg/` |
| `tools/browser-qa/` | Playwright-QA (`qa.js`, `serve.js`, отчёты, скрипты) |

Подробно — [`REF-TOOLS.md`](REF-TOOLS.md).

## Документация (`docs/`)

| Путь | Назначение |
|---|---|
| `docs/global-redesign/` | Глобальный редизайн (36 файлов) |
| `docs/combat-redesign/` | Концепция боя (10 файлов) |
| `docs/project-audit/` | Ранний аудит (4 файла) |
| `docs/PROJECT-DOCUMENTATION/` | Этот комплект |

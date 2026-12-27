# Отладка и диагностика

## Инструменты тестирования

| Инструмент | Команда | Назначение |
|---|---|---|
| Смоук-тест | `node tools/smoke_test.js` | Логика и экраны (638 проверок) |
| Тесты этапов | `node tools/stage_tests.js` | Этапы 3–9 (157 проверок) |
| Сценарии | `node tools/scenario_test.js` | Сквозные сценарии A–F |
| Миграции | `node tools/save_migration_test.js` | Миграция сохранений |
| CSS-классы | `python tools/check_css.py` | Классы JS без описания в CSS |
| Ассеты | `python tools/check_assets.py` | Проверка путей к ассетам |
| Browser-QA | `node tools/browser-qa/qa.js all` | Playwright-QA (426 проверок) |

## Диагностика хранилища

- `SW.storage.diagnostics()` — список ключей, тип, размер.
- `SW.storage.available()` — доступность `localStorage`.
- Экспорт/импорт: `SW.storage.exportAll()` / `SW.storage.importAll(text)`.
- Экран `settings` показывает диагностику хранилища.

## Отладочные функции

- `SW.game.crafting.unlockAllForDebug()` — открывает все рецепты крафта.
- `SW.game.data` — доступ к состоянию из консоли DevTools.
- `SW.game.changed('debug')` — принудительное обновление экранов.

## Консольные проверки

- `SW.game.data` — состояние игры.
- `SW.workshop.save.list()` — мечи.
- `SW.game.derived.player()` — производные характеристики.
- `SW.game.orders.summary()` — сводка заказов.
- `SW.game.ship.summary()` — сводка корабля.
- `SW.data.*` — справочники.

## Типичные проблемы

| Симптом | Диагностика |
|---|---|
| Не сохраняются данные | `SW.storage.available()`, `diagnostics()`, ошибки `quota` |
| Повреждённое сохранение | ключи `*.corrupt.*`, `console.warn` |
| Чёрный экран | ошибки консоли, порядок загрузки скриптов |
| Звук не работает | `SW.audio.settings`, инициализация после первого действия |
| Ассеты не грузятся | `python tools/check_assets.py`, пути в `assets/` |

## Логирование

- `console.warn` — повреждённые сохранения, ошибки обработчиков.
- `console.error` — критические ошибки (роутер, экраны).
- В продакшене логирование можно отключить через настройки браузера.

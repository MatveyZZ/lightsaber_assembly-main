# Тестирование

## Быстрый прогон

```bash
node tools/smoke_test.js
node tools/stage_tests.js
node tools/scenario_test.js
node tools/save_migration_test.js
```

Ожидаемые результаты (по состоянию на финальную шлифовку):

| Тест | Проверок |
|---|---|
| `smoke_test.js` | 638 |
| `stage_tests.js` | 157 |
| `scenario_test.js` | сквозные сценарии A–F |
| `save_migration_test.js` | миграции сохранений |

## Browser-QA

```bash
# из tools/browser-qa (Playwright установлен локально в этой папке)
node qa.js all
# или из корня:
node tools/browser-qa/qa.js all
```

Режимы: `screens`, `journey`, `responsive`, `workshop`, `mechanics`, `orders`,
`dismantle`, `saves`, `all`.

- Сервер поднимается из `serve.js` на `http://127.0.0.1:4173/` (переопределяется
  `QA_BASE`).
- Результаты: `tools/browser-qa/results/` (`report.json`, скриншоты).
- Проверок: 426 (на момент финальной шлифовки).
- Зависимость: `playwright ^1.66.0` (`tools/browser-qa/package.json`).

## Проверки ассетов и CSS

```bash
python tools/check_assets.py
python tools/check_css.py
```

## Генераторы

```bash
python tools/make_assets.py
python tools/make_backgrounds.py
```

Генераторы перезаписывают ассеты в `assets/game/` — запускать с осторожностью и
проверять diff.

## Что покрывают тесты

- Логика систем (качество, заказы, крафт, экономика, прогресс, мир, подземелья,
  корабль, сюжет, мини-игры, выживание, испытания, советы).
- Экраны на минимальном DOM (smoke).
- Маршруты, адаптивность, сохранения, механики в реальном браузере (browser-QA).
- Миграции старых сохранений.

## Рекомендации

- Запускать `smoke_test.js`, `stage_tests.js`, `scenario_test.js` после изменений логики.
- Запускать browser-QA после изменений UI/CSS.
- Не коммитить `tools/browser-qa/results/` и `shots/` (проверьте `.gitignore`).

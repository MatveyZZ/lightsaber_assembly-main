# Конфигурация и константы

## `SW.config` (`js/core/namespace.js`)

| Поле | Значение | Назначение |
|---|---|---|
| `workshopKey` | `'sword-workshop.v2'` | Ключ сохранений мастерской |
| `gameKey` | `'saber-workshop.game.v1'` | Ключ состояния игры |
| `legacyBackupKey` | `'sword-workshop.v2.before-five-parts'` | Резервная копия до расширения каталога |
| `backupSuffix` | `'.backup'` | Суффикс резервных копий |
| `corruptSuffix` | `'.corrupt.'` | Суффикс повреждённых копий |
| `maxSwords` | `20` | Лимит мечей в каталоге |
| `slotsPerPage` | `4` | Слот меча на страницу каталога |
| `saveDelay` | `350` | Debounce автосохранения (мс) |
| `schemaVersion` | `1` | Версия схемы состояния игры |
| `version` | `'2.0.0'` | Версия приложения |

## Игровые константы

| Константа | Значение | Модуль |
|---|---|---|
| `QUALITY_MAX_TIER` | `4` | `core/storage.js` |
| `QUALITY_MAX_ROLL` | `9` | `core/storage.js` |
| `quality.MAX` | `87` | `game/quality.js` |
| `MASTER_MAX` | `7` | `data/workshop.js` |
| `DAILY_CAP` (мини-игры) | `6` | `game/minigames.js` |
| `SUPPLY_RULES.perDay` | `3` | `data/workshop.js` |
| `SUPPLY_RULES.maxDiscount` | `0.25` | `data/workshop.js` |
| Арена | `960×540` | `combat/physics.js` |
| `GROUND_Y` | `452` | `combat/physics.js` |
| `BLADE_LEN` | `236` | `combat/physics.js` |
| `STEP` | `1/120` | `combat/realtime.js` |
| `MAX_SUBSTEPS` | `5` | `combat/realtime.js` |
| Базовый шанс события в пути | `0.35` | `game/ship.js` |
| Базовый шанс встречи при исследовании | `0.18` | `game/world.js` |
| Стоимость исследования | `10` энергии | `game/world.js` |
| Стоимость входа в подземелье | `10` энергии | `game/explore.js` |
| Стоимость POI | `5` энергии (по умолчанию) | `game/explore.js` |
| Лимиты: `ledger` | 60 | `game/state.js` |
| Лимиты: `orders.history` | 30 | `game/orders.js` |
| Лимиты: `journey.log` | 20 | `game/ship.js` |

## Звуковые темы (`core/audio.js`)

| Тема | BPM |
|---|---|
| `menu` | 72 |
| `workshop` | 84 |
| `planet` | 60 |
| `battle` | 108 |

## Адаптивные разрешения (`css/design-system.css`, раздел 21)

| Разрешение | Назначение |
|---|---|
| 844×390 | Мобильный ландшафт |
| 390×844 | Мобильная вертикаль |
| 1366×768 | Десктоп (базовый) |
| 1440×900 | Десктоп |
| 1920×1080 | Десктоп (полный) |

## Ограничение изменений

Конфигурация заморожена (`Object.freeze`). Изменение значений требует проверки
тестов (`tools/smoke_test.js`, `tools/stage_tests.js`, `tools/scenario_test.js`).

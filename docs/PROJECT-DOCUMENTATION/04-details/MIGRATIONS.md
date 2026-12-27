# Миграции и совместимость

## Мастерская (`sword-workshop.v2`)

### Версия каталога деталей (`partsVersion`)

- Текущая версия: `3`.
- При загрузке `loadWorkshop()`:
  - если `parsed.partsVersion !== 3` — создаётся резервная копия в
    `sword-workshop.v2.before-five-parts` (один раз, если её ещё нет);
  - индексы `handle`/`emitter` мапятся по таблице `remap = [0, 1, 0, 2, 4, 3, 0]`
    (старые индексы 0..6 → новые 0..4);
  - `draft` мигрируется так же;
  - после миграции данные сразу сохраняются (`saveWorkshop`), `partsVersion = 3`.

### Нормализация меча (`normalizeSword`)

| Поле | Правило |
|---|---|
| `id` | строка или `U.uid('sword')` |
| `name` | строка ≤ 40 символов, иначе `'Без имени'` |
| `handle` | `int(0..4)` |
| `emitter` | `int(0..4)` |
| `crystal` | `int(0..6)` |
| `hue` | `int(0..360)` |
| `quality` | `int(0..4)` (для старых мечей 0) |
| `qualityRoll` | `int(0..9)` (для старых мечей 0) |
| `origin` | строка ≤ 16 символов, иначе `'built'` |

### Нормализация черновика (`normalizeDraft`)

- Как меч, но `id` может быть `null`; добавляется `dirty` (boolean).

### Поля качества

- Аддитивны: у старых мечей `quality = 0` («Обычное», ×1.00) и `qualityRoll = 0`.
- Не ломают существующие сборки.

## Игра (`saber-workshop.game.v1`)

### Схема

- `schemaVersion: 1`.
- При загрузке `SW.game.load()`:
  - читается `readGame()`; при повреждении — `preserveCorrupt` и fallback на `baseGame()`;
  - все секции нормализуются функциями `normalize*`;
  - отсутствующие секции получают дефолты.

### Нормализаторы

| Секция | Функция |
|---|---|
| `orders` | `normalizeOrders` |
| `workshopUp` | `normalizeWorkshopUp` |
| `calendar` | `normalizeCalendar` |
| `poi` | `normalizePoi` |
| `dungeons` | `normalizeDungeons` |
| `ship` | `normalizeShip` |
| `journey` | `normalizeJourney` |
| `story` | `normalizeStory` |
| `codex` | `normalizeCodex` |
| `minigames` | `normalizeMinigames` |
| `survival` | `normalizeSurvival` |
| `challenges` | `normalizeChallenges` |
| `guide` | `normalizeGuide` |

### Инкремент ревизии

- `writeGame` увеличивает `meta.revision` — используется для синхронизации между
  вкладками (событие `storage`).

## Настройки (`saber-workshop.prefs`)

- `{ reducedMotion, bigUi }`; при чтении неизвестные значения заменяются на `false`.

## Правила обратной совместимости

- Новые поля в секциях должны иметь значения по умолчанию в `baseGame()` и в
  `normalize*`.
- Индексы деталей не должны меняться без миграции `partsVersion`.
- Изменения формул качества/экономики должны сопровождаться тестами
  (`tools/save_migration_test.js`, `tools/smoke_test.js`).

## Тест миграций

`tools/save_migration_test.js` проверяет:
- загрузку старых сохранений (без `quality`, без `partsVersion`);
- корректность `remap`;
- создание резервных копий;
- сохранение повреждённых данных.

# 04 — СОХРАНЕНИЯ И ДАННЫЕ

## 1. Ключи localStorage (фактические)

| Ключ | Назначение | Формат |
|---|---|---|
| `saber-workshop.game.v1` | основное прохождение | JSON, `schemaVersion: 1` |
| `sword-workshop.v2` | каталог мечей + черновик + аудио мастерской | JSON, `partsVersion: 3` |
| `saber-workshop.prefs` | настройки интерфейса (`reducedMotion`, `bigUi`) | JSON |
| `sword-workshop.v2.before-five-parts` | резервная копия перед миграцией деталей | сырая строка |
| `*.backup`, `*.before-import`, `*.corrupt.<timestamp>` | резервные копии и повреждённые данные | сырая строка |

Константы заданы в `SW.config` (`js/core/namespace.js`): `workshopKey`, `gameKey`, `legacyBackupKey`,
`backupSuffix`, `corruptSuffix`, `saveDelay: 350`.

## 2. Схема `saber-workshop.game.v1` (`baseGame()` в `js/game/state.js`)

```
{
  schemaVersion: 1,
  meta: { createdAt, updatedAt, revision },
  player: { id, name, race, spec, appearance: { portrait, color }, credits: 120 },
  progression: {
    xp, level, statPoints, skillPoints,
    stats: { strength, agility, endurance, intellect, focus, saber } (все 5),
    skills: {}, abilities: []
  },
  vitals: { hp, energy },
  inventory: {
    capacity: 32,
    items: [ { uid, id, qty, acquiredAt } ],
    equipped: { swordId, armorUid, toolUid }
  },
  mods: { [swordId]: [modId] },
  crafting: { known: ['r-alloy','r-power-cell','r-medkit'], crafted: 0 },
  quests: { active: {}, completed: {}, failed: {} },
  npcs: { met: {}, flags: {} },
  galaxy: { current: 'tython', unlocked: ['tython'], visited: [] },
  exploration: { locations: {} },
  combat: {
    loadout: { swordId, abilityIds: [] },
    record: { wins: 0, losses: 0, bossesDefeated: [] }
  },
  achievements: { unlocked: {}, progress: {} },
  collections: { swords: {}, parts: {}, crystals: {}, items: {}, enemies: {}, planets: {}, locations: {} },
  reputation: { order: 0, syndicate: 0, dominion: 0 },
  flags: {},
  ledger: []
}
```

Наблюдения:
- `npcs.met` — объект-словарь (ранее был массив, из-за чего падал диалог; исправлено).
- `ledger` — журнал операций (кредиты, покупки, продажи, крафт).
- `exploration.locations` — `{ [locationId]: { visits, lastVisit, secretFound } }`.
- `combat.record.bossesDefeated` — массив id.
- `flags` — произвольные булевы/числовые флаги сюжета (`craftUnlocked`, `combatTutorial`, ...).

## 3. Загрузка и слияние

`SW.game.load()`:
1. `SW.storage.readGame()` → `{ok, value}` | `{ok:false, missing}` | `{ok:false, corrupt, backupKey}`.
2. Проверка: обязательны `player` и `meta`.
3. Берётся свежий `baseGame()`, затем **поверхностное слияние по ключам верхнего уровня**:
   массивы и примитивы заменяются, объекты — `Object.assign(base[key], saved[key])`.
4. Отдельно (глубже) восстанавливаются: `progression.stats`, `inventory.equipped`,
   `combat.loadout`, `combat.record`.
5. `game.set(base)`; при повреждении вызывается `preserveCorrupt` и показывается тост.

Следствия:
- Новые поля, добавленные в `baseGame()`, автоматически появляются у старых сохранений (аддитивность).
- Вложенные объекты глубже одного уровня **не** мержатся: если в новой версии добавить
  `player.orders = {...}`, а у старого сохранения есть `player`, то `player` заменится целиком и
  `orders` не появится. Для новых вложенных структур нужен явный шаг миграции.
- Массивы всегда заменяются целиком — безопасно.

## 4. Запись, автосохранение, вкладки

- `changed(reason)` → `save.schedule()` (дебаунс 350 мс) → `save.flush()` → `storage.writeGame`.
- `writeGame` клонирует состояние, обновляет `meta.updatedAt` и **инкрементирует `meta.revision`**.
- `flush` на `pagehide` и `visibilitychange(hidden)`.
- Кросс-вкладочная синхронизация: слушатель `storage`; если `revision` в другой вкладке больше —
  состояние подменяется и показывается тост «Состояние обновлено из другой вкладки».
- Ошибка квоты: тост «Хранилище переполнено. Экспортируйте сохранение.»

## 5. Мастерская `sword-workshop.v2`

```
{
  swords: [ { id, name (≤40), handle 0..4, emitter 0..4, crystal 0..6, hue 0..360 } ],
  draft:  { id|null, name, handle, emitter, crystal, hue, dirty } | null,
  audio:  { music, sound, lastMusic, lastSound },
  partsVersion: 3
}
```

- `normalizeSword` ограничивает значения диапазонами (защита от мусора).
- Миграция `partsVersion !== 3`: карта `remap = [0,1,0,2,4,3,0]` для `handle` и `emitter`,
  резервная копия `sword-workshop.v2.before-five-parts`, затем перезапись с `partsVersion: 3`.
- **Важно:** индексы деталей — часть формата. Если в этапе 2 добавлять новые детали, их можно только
  **дописывать в конец** массивов, иначе старые мечи «переедут» на другие модели.

## 6. Экспорт/импорт

`SW.storage.exportAll()`:
```
{ app: 'saber-workshop', version, exportedAt, workshop, game }
```
`importAll(text)`:
- отклоняет не тот `app`, битый `workshop.swords`, отсутствие `game.player`/`game.meta`;
- делает бэкапы `.before-import` для обоих ключей;
- пишет оба раздела; возвращает `{ok, reason}`.

Ограничение: нет отдельного экспорта только игры/только мастерской; нет проверки версии схемы при импорте.

## 7. Диагностика

`SW.storage.diagnostics()` — список ключей с типом (`workshop`, `game`, `backup`, `corrupt`, `other`)
и размером в байтах. Используется в настройках.

## 8. Что обязательно должно сохраняться после переработки

Персонаж; мастерская и её улучшения; компоненты; мечи; инвентарь; кредиты; редкие ресурсы;
задания и прогресс сюжета; открытые планеты и локации; спутники; навыки; достижения; коллекции;
настройки; прогресс обучения; случайные характеристики предметов; календарь; состояние мира.

## 9. План миграции (предложение, требует согласования)

**Принцип: аддитивность + явные миграции, без обнуления прогресса.**

1. `schemaVersion` остаётся `1` до момента, когда без миграции не обойтись. Все новые поля
   добавляются в `baseGame()`; поверхностное слияние подхватит их у старых сохранений.
2. Для новых **вложенных** структур (например `player.orders`, `workshop.upgrades`, `calendar`)
   добавить в `game.load()` шаг `migrate(data, fromVersion)`:
   - если поле отсутствует — создать из `baseGame()`;
   - если присутствует частично — дополнить недостающие ключи;
   - никогда не удалять существующие данные.
3. Если потребуется `schemaVersion: 2`:
   - читать `v1`, писать `v2` **под тем же ключом** `saber-workshop.game.v1` (ключ менять нельзя
     без согласования) либо добавить `saber-workshop.game.v2` с чтением обоих;
   - перед первой записью делать `backup(gameKey, 'before-v2')`;
   - хранить `meta.migratedFrom` для диагностики;
   - импорт `v1`-файлов обязан работать.
4. Случайные свойства предметов хранить **в самом предмете** (`entry.rolls`), а не вычислять при
   показе: иначе значения изменятся после перезагрузки (запрещено).
5. Заказы, календарь, спутники, улучшения — отдельные секции верхнего уровня (`orders`, `calendar`,
   `companions`, `workshop`), чтобы слияние работало без глубоких миграций.
6. Тесты миграции: `v1`-сейв из текущей версии → загрузка → все поля на месте → сохранение →
   повторная загрузка → ничего не потеряно.

## 10. Ограничения и риски

| Риск | Причина | Мера |
|---|---|---|
| Потеря новых вложенных полей | слияние на 1 уровень | явные миграции + тест |
| Переполнение квоты | рост числа полей | диагностика размера, экспорт, отказ от дублирования данных |
| Конфликт вкладок | `revision` растёт только при записи | не писать чаще необходимого, не менять `revision` вручную |
| Порча формата мастерской | индексы деталей | только дописывать детали в конец, тест миграции |
| Импорт старого файла | нет проверки версии | валидация + мягкая миграция |
| Случайные свойства «перегенерируются» | вычисление на лету | хранить в предмете |
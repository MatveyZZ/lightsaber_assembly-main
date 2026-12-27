# Состояние и сохранение игры

Модули: `js/game/state.js`, `js/game/save.js`, `js/core/storage.js`.

## Структура `SW.game.data`

Создаётся `baseGame()` и нормализуется при загрузке.

| Секция | Содержимое |
|---|---|
| `schemaVersion` | `1` |
| `meta` | `createdAt`, `updatedAt`, `revision`, `playtime` (сек) |
| `player` | `name`, `race`, `spec`, `portrait`, `credits` |
| `progression` | `level`, `xp`, `statPoints`, `skillPoints`, `stats {strength,agility,endurance,focus,saber}`, `skills {}` |
| `vitals` | `hp`, `energy` |
| `inventory` | `items [{uid,id,qty,acquiredAt}]`, `capacity`, `equipped {swordId,armorUid,toolUid}` |
| `mods` | `{ [swordId]: [modId...] }` |
| `crafting` | `known []`, `crafted` |
| `quests` | `active {}`, `completed {}`, `failed {}` |
| `npcs` | `met {}`, `talked {}` |
| `galaxy` | `current`, `visited []`, `unlocked []` |
| `exploration` | `locations {}` |
| `combat` | `wins`, `losses`, `kills {}`, `loadout {swordId}`, `tutorial {}` |
| `achievements` | `unlocked {}` |
| `collections` | `items {}`, `locations {}`, `enemies {}`, `planets {}`, `swords {}`, `parts {}`, `crystals {}` |
| `reputation` | `order`, `syndicate`, `dominion` (−100..100) |
| `orders` | `offers []`, `offersDay`, `active {}`, `history []`, `clients {}`, `supply {day,items}` |
| `workshopUp` | `levels {}`, `rep`, `delivered`, `expired`, `declined` |
| `calendar` | `day`, `lastRest` |
| `poi` | `{ [locationId]: { [poiId]: {at,done,count} } }` |
| `dungeons` | `{ [id]: {entered,room,cleared[],completed,at} }` |
| `ship` | `upgrades {}` |
| `journey` | `lastEventDay`, `log []` |
| `story` | `side` (−100..100), `choices {}`, `ending`, `companions []`, `companion`, `blueprints` |
| `codex` | `entries {}` |
| `minigames` | `best {}`, `plays`, `day`, `count` |
| `survival` | `best`, `runs` |
| `challenges` | `{ [id]: {at, claimed, progress} }` |
| `guide` | `seen {}` |
| `flags` | `{}` |
| `ledger` | `[{at, amount, reason}]` (до 60) |

## Нормализация

При загрузке каждая секция приводится к допустимому виду: отсутствующие поля получают
дефолты, числа ограничиваются (`clamp`), массивы/объекты заменяются при неверном типе.
Функции `normalizeOrders`, `normalizeWorkshopUp`, `normalizeCalendar`, `normalizePoi`,
`normalizeDungeons`, `normalizeShip`, `normalizeJourney`, `normalizeStory`,
`normalizeCodex`, `normalizeMinigames`, `normalizeSurvival`, `normalizeChallenges`,
`normalizeGuide` экспортируются в `SW.game.normalize`.

## Жизненный цикл

- `SW.game.load()` — чтение `saber-workshop.game.v1`, нормализация, fallback на `baseGame()`.
- `SW.game.create({ name, race, spec, portrait })` — создание персонажа:
  - стартовые предметы: `medkit`, `scrap`, `fiber`, `chem`, `crystal-shard`, `durasteel`;
  - стартовый меч через `SW.workshop.save.createStarter()`;
  - `hpMax = round(70 + endurance*9 + level*6 + ...)`, `energyMax = round(35 + focus*6 + level*3 + ...)`;
  - стартовая планета — `tython`, `day = 1`.
- `SW.game.reset()` — остановка боя/гула, удаление ключа игры.
- `SW.game.set(key, value)` / `SW.game.changed(what)` — мутация + `save.schedule()` +
  событие `game:changed` (подписчики `SW.game.subscribe`).
- `SW.game.addXp(amount)` — учёт бонуса `xp`, переходы уровней, `+2` очка характеристик
  и `+1` очко навыков за уровень, событие `player:levelup`, проверка достижений.
  Формула порога: `xpToNext(level) = round(100 * level^1.45)` (см. `state.js`).
- `SW.game.day.current()/next()` — игровой день; растёт от исследования, перелёта, отдыха,
  крафта; событие `calendar:day`; при смене дня обновляются заказы/поставщик.
- `SW.game.rep(faction, delta)` — репутация −100..100; `repLevel` — текстовая ступень.

## Автосохранение

- `save.schedule()` — debounce `350 мс` (`SW.config.saveDelay`).
- `save.flush()` — запись в `localStorage`; при `QuotaExceededError` — тост и отказ без
  повреждения предыдущего сохранения.
- `save.saveNow(reason)` — немедленная запись (настройки, критические операции).
- `save.init()` — сохранение на `pagehide`, `visibilitychange` (скрытие), синхронизация
  между вкладками через событие `storage` и `meta.revision`.

## Ключи хранилища

| Ключ | Содержимое |
|---|---|
| `saber-workshop.game.v1` | Состояние игры |
| `sword-workshop.v2` | Мечи, черновик, аудио мастерской, `partsVersion` |
| `saber-workshop.prefs` | Настройки интерфейса (`reducedMotion`, `bigUi`) |
| `*.backup` | Резервные копии |
| `*.corrupt.<timestamp>` | Копии повреждённых данных |

Подробности форматов и миграций — в [`../04-details/SAVE-FORMATS.md`](../04-details/SAVE-FORMATS.md).

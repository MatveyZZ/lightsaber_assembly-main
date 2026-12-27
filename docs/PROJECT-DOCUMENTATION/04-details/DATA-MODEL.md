# Модель данных

## Уровни данных

1. **Справочники (`SW.data`)** — статические таблицы, не сериализуются.
2. **Состояние (`SW.game.data`)** — сериализуется в `saber-workshop.game.v1`.
3. **Мастерская (`sword-workshop.v2`)** — мечи, черновик, аудио.
4. **Настройки (`saber-workshop.prefs`)** — параметры интерфейса.

## Справочники (`SW.data`)

| Модуль | Содержимое |
|---|---|
| `parts` | `styles`, `handles`, `emitters`, `crystals`, геометрия, статы |
| `items` | `list` (предметы), `recipes`, `byId`, `recipeById` |
| `workshop` | `QUALITY`, `PART_SCORE`, `UPGRADES`, `CLIENT_TYPES`, `ORDER_TEMPLATES`, `ORDER_REWARD_POOL`, `REP_TIERS`, `SUPPLY`, `SUPPLY_RULES`, `DISMANTLE_MAP`, `COMPAT_RULES`, хелперы |
| `world` | `races`, `specs`, `planets`, `locations`, `enemyAbilities`, `enemies`, `factions`, `npcs`, хелперы |
| `progress` | `skillTrees`, `skills`, `quests`, `achievements`, хелперы |
| `explore` | `POI`, `dungeonTypes`, `dungeons`, `roomLoot`, `roomLootRare`, `roomEvents`, `shipUpgrades`, `travelEvents`, `planetWeather`, `weatherTypes`, `timePhases` |
| `story` | `campaign`, `choices`, `endings`, `companions`, хелперы |
| `activities` | `minigames`, `challenges`, `survival`, `tips` |

Хелперы доступа: `SW.data.item(id)`, `SW.data.recipe(id)`, `SW.data.world.planet(id)`,
`planetLocations(id)`, `enemy(id)`, `npc(id)`, `faction(id)`, `SW.data.progress.skill(id)`,
`quest(id)`, `achievement(id)`, `SW.data.story.companion(id)`,
`SW.data.activities.challenge(id)`, `minigame(id)`, `tip(id)`.

## Идентификаторы

- Предметы/враги/локации/планеты/NPC/навыки/задания/достижения — строковые `id`.
- Мечи — `sword-<uid>` (`U.uid('sword')`).
- Предметы инвентаря — `item-<uid>`.
- Заказы — `order-<uid>`.
- Записи инвентаря: `{ uid, id, qty, acquiredAt }`.

## Связи между данными

- `inventory.items[].id` → `items.list[].id`.
- `enemies[].drops[].id` → `items.list[].id`.
- `orders.offers[].reward.items[].id` → `items.list[].id`.
- `SUPPLY[].items[]` → `items.list[].id`.
- `DISMANTLE_MAP` → `items.list[].id`.
- `UPGRADES[].mats[].id` → `items.list[].id`.
- `dungeons[].enemies[]` → `enemies[].id`.
- `planets[].locations[]` → `locations[].id`.
- `locations[].enemies[]` → `enemies[].id`.
- `quests[].giver` → `npcs[].id`.

## Нормализация

Все данные, приходящие из `localStorage`, проходят нормализацию:

- числа → `U.int(value, min, max)`;
- строки → обрезка/дефолты;
- массивы/объекты → замена при неверном типе;
- отсутствующие секции → дефолты `baseGame()`.

Подробно — [`MIGRATIONS.md`](MIGRATIONS.md).

## Инварианты

- `vitals.hp <= hpMax`, `vitals.energy <= energyMax` (контролируется в `heal/restore`).
- `reputation` −100..100; `workshopUp.rep` 0..100; `story.side` −100..100.
- `inventory.items` ≤ `capacity` (стек считается за один слот).
- `swords.length <= 20`.
- `ledger` ≤ 60 записей; `orders.history` ≤ 30; `journey.log` ≤ 20.
- `quality` 0..4; `qualityRoll` 0..9; `hue` 0..360.

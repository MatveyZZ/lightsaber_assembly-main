# Исследование и подземелья

Модуль: `js/game/explore.js`; данные: `js/data/explore.js` (`POI`, `dungeonTypes`,
`dungeons`, `roomLoot`, `roomLootRare`, `roomEvents`, `planetWeather`, `timePhases`).

## Погода и время суток

- Погода детерминирована игровым днём и планетой:
  `id = table[(day + planetHash(planetId)) % table.length]`, где `planetHash` — хеш
  строки id планеты.
- Время суток — реальные часы (`timePhases`, 4 фазы).
- `envMods()` — суммарные модификаторы `loot`, `encounter`, `energy` (погода + фаза).
- Только модификаторы исследования; игровой день (календарь) не меняется.

## Точки интереса (POI)

- 28 POI, привязаны к локациям (`poiForLocation`).
- У POI: `energy` (стоимость, по умолчанию 5), `max` (лимит взаимодействий),
  `reward { items [[id, qty]], credits [min, max] }`.
- `interactPoi(locationId, poiId)`:
  - трата энергии;
  - предметы: `qty = max(1, round(base * cargoBonus * (1 + max(0, env.loot))))`, возможен
    `+1` при высоком `env.loot`;
  - кредиты: `round(rand(min, max) * (1 + skillEffect('credits')))`;
  - опыт: `10 + danger * 5`;
  - запись в `poi[locationId][poiId] = { at, done, count }`;
  - кодекс (`poi:<poiId>`), прогресс заданий (`poi`), проверка достижений.
- Повторные посещения не дают наград сверх лимита `max`.

## Подземелья

- 5 подземелий, 5 типов (`dungeonTypes`), у каждого `roomWeights`, `rooms`, `enemies`,
  `danger`, `reward`, `level`, `planet`.
- Детерминированная генерация комнат по seed (`mulberry32(dungeon.seed)`), кэш
  `roomCache[dungeon.id]`.
- Первая комната — вход, последняя — выход (`kind: 'exit'`).
- Типы комнат: `combat`, `loot`, `trap`, `event`, `terminal`, `rest`.
- Комнаты:
  - `combat` — бой; зачистка через `clearCombatRoom(dungeonId, enemyId)`;
  - `loot`/`terminal` — предметы (`qty * cargoBonus`) и кредиты
    (`10 + danger*8 + rand(0..20)` / `15 + danger*10`); редкие предметы с шансом
    `0.12 + danger*0.02`;
  - `trap` — урон `4 + danger*2` и энергия `3 + rand(0..4)`; шанс уклонения
    `dodge + 0.15`;
  - `event` — событие из `roomEvents` (текст + награды);
  - `rest` — `heal = 15 + danger*3` HP и половина от него энергии.
- Вход (`enterDungeon`) стоит 10 энергии; прогресс комнат сохраняется
  (`state.room`, `cleared[]`, `completed`).
- Финальная награда выдаётся один раз при достижении выхода
  (`completed = true`): предметы, кредиты, опыт; событие `dungeon:completed`.
- Отступление/смерть: прогресс комнат сохраняется, возврат к текущей комнате возможен
  при следующем входе.

## Ожидание боя

- `setPendingDungeon(dungeonId, enemyId)` / `getPendingDungeon()` / `clearPendingDungeon()`
  — экран боя зачищает комнату и возвращает игрока в подземелье.

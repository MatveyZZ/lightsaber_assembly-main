# Крафт, разборка и инвентарь

Модули: `js/game/crafting.js`, `js/game/inventory.js`. Данные: `js/data/items.js`
(`list`, `recipes`).

## Инвентарь

- `inventory.items` — список `{ uid, id, qty, acquiredAt }`.
- `capacity` — вместимость (в слотах); `used = items.length`, `free = capacity − used`.
- Стекуются только категории `material`, `crystal`, `component`, `consumable`, `mod`;
  остальные предметы занимают отдельный слот.
- `add(itemId, qty, options)` — добавление/объединение стека, прогресс заданий
  (`collect`), событие `inventory`, проверка достижений.
- `remove(itemId, qty)` / `removeUid(uid, qty)` — удаление; при пустом стеке предмет
  снимается с экипировки.
- `count(itemId)`, `has(itemId, qty)`, `entry(uid)`, `category(cat)`, `sorted(options)`.
- Экипировка: `equip(uid)` (броня/инструмент), `equipSword(swordId)`, `unequip(slot)`;
  слоты `equipped { swordId, armorUid, toolUid }`.
- Использование: `use(uid)` — только `consumable` с `effect.heal`/`effect.energy`;
  проверка «здоровье/энергия уже полны».
- `addRewards(list, options)` — выдача наград (кредиты/опыт/предметы).

## Категории предметов

`material`, `crystal`, `component`, `consumable`, `armor`, `tool`, `artifact`, `key`,
`mod`. У предмета могут быть `stats` (бонусы), `effect` (использование), `mod` (установка
в меч), `price`, `icon`, `desc`, `rarity`.

## Крафт

- Рецепты (`items.recipes`): `inputs [{id, qty}]`, `output {id, qty}`, `credits`,
  `cat`.
- `craft.known()` — изученные рецепты (`crafting.known`); `isKnown(id)`, `recipes(filter)`.
- `canCraft(recipe)` — проверка: изучен, хватает кредитов и материалов, есть место.
- `craft(recipeId)`:
  - списывает материалы и кредиты;
  - бонусный результат: `bonusChance = skillEffect('craft') + eq.craft * 0.01 +
    upgrades.value('light')`; при успехе `+1` к выходу;
  - выдаёт результат, `crafting.crafted++`, прогресс заданий (`craft`), **тратит игровой
    день** (`day.next()`), событие `craft`, тост, проверка достижений.
- `craft.unlockAllForDebug()` — для отладки.

## Разборка (`craft.salvage(uid)`)

- Нельзя разбирать `key` и `artifact`.
- `base = max(3, round(item.price * 0.35))`.
- `bonus = 1 + skillEffect('salvage') + eq.salvage * 0.01`.
- `credits = round(base * bonus)`; с шансом 50% добавляется `scrap`.
- Убирает один предмет из стека.

## Разборка меча

См. `WORKSHOP-CONSTRUCTOR.md` и `ECONOMY-AND-SUPPLIER.md`: возврат материалов по
`DISMANTLE_MAP`, ограничения (экипированный, под заказом, последний меч).

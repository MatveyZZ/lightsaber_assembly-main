# Мир и перелёты

Модули: `js/game/world.js`, `js/game/state.js`; данные: `js/data/world.js`.

## Планеты

6 планет (`tython`, `dantooine`, `nar-shaddaa`, `ilum`, `korriban`, `citadel`), у каждой
ресурсы, локации, NPC, задания, `unlock` (уровень/задание) и `danger`.

- Перелёт доступен, если планета разблокирована или выполнены условия
  (`derived.planetAvailable`).
- Стоимость: `travelCost = max(1, round((10 + planet.danger * 5) * (1 - ship.travelDiscount())))`.
- Перелёт тратит игровой день (`day.next()`).
- После перелёта возможно событие в пути (`ship.travelEvent()`).

## Исследование локаций

- `world.explore(locationId, options)` — стоит 10 энергии (или 0 при `options.free`).
- Награды:
  - ресурсы: 1–2 находки из `location.resources`, количество
    `round(rand(1,2) * lootMult)`, где `lootMult = 1 + max(0, env.loot) + ship.cargoBonus()`;
  - кредиты: `round((rand(4,12) + danger*3) * exploreBonus * (1 + skillEffect('credits')))`,
    `exploreBonus = 1 + skillEffect('explore') + raceBonus('explore') + eq.explore*0.01 +
    story.companionBonus('explore')`;
  - опыт: `round((6 + danger*4) * (1 + skillEffect('xp')))`.
- Тайник (`location.secret`) — один раз на локацию: при `visits > 1` или с шансом
  `0.5 + skillEffect('rareFind')`.
- Исследование тратит игровой день;adds в коллекции и кодекс (`place:<locationId>`).
- Шанс встречи: `min(0.85, max(0.05, 0.18 + danger*0.07 + env.encounter))`; если есть
  `location.enemies` и не `options.noBattle` — выбирается случайный враг.

## Отдых

- `world.rest()` — доступен только при `planet.danger <= 2` (Цитадель и безопасные
  планеты), стоит 15 кредитов, восстанавливает HP/энергию, тратит игровой день.

## Враги и боссы

- 17 врагов в `world.enemies`, 4 класса (`normal`, `elite`, `boss`, а также `defensive`,
  `ranged`, `force`).
- 4 босса с `phases` (пороги HP, множители атаки/скорости, телеграф).
- `world.bossFor(planetId)` — бос планеты; `world.randomEncounter(planetId)` — случайный
  враг из локаций планеты.

## События

`game:changed`, `calendar:day`, `combat:end`.

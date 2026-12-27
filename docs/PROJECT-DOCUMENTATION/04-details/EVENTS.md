# События и подписки

## Шина `SW.events`

- `on(name, handler)` → функция отписки.
- `off(name, handler)`.
- `once(name, handler)`.
- `emit(name, payload)` — обработчики вызываются в `try/catch`.

## События игры

| Событие | Payload | Источник |
|---|---|---|
| `game:changed` | `{ what }` | `game.changed()` |
| `game:saved` | `{ reason }` | `game/save.js` |
| `calendar:day` | `{ day }` | `game/state.js` |
| `player:levelup` | `{ level }` | `game/state.js` |
| `workshop:upgrade` | `{ id, level }` | `game/upgrades.js` |
| `order:accepted` | `{ id }` | `game/orders.js` |
| `order:declined` | `{ id }` | `game/orders.js` |
| `order:delivered` | `{ id, credits, rep }` | `game/orders.js` |
| `order:expired` | `{ count }` | `game/orders.js` |
| `quest:start` | `{ id }` | `game/quests.js` |
| `quest:stage` | `{ id, stage }` | `game/quests.js` |
| `quest:completed` | `{ id }` | `game/quests.js` |
| `achievement:unlocked` | `{ id }` | `game/progress.js` |
| `ship:upgrade` | `{ id, level }` | `game/ship.js` |
| `dungeon:completed` | `{ id }` | `game/explore.js` |
| `story:choice` | `{ id, option }` | `game/story.js` |
| `combat:end` | `{ result, enemy?, rewards? }` | `combat/rewards.js` |
| `sword:mod` | — | `game/state.js` |
| `challenge:claimed` | `{ id }` | `game/challenges.js` |

## Подписки экранов

- Экраны подписываются через `SW.game.subscribe(handler)` и перерисовываются при
  `game:changed`.
- `router.rerender()` используется для точечного обновления без смены маршрута.

## Порядок загрузки

- События `game:changed` не вызываются во время нормализации загрузки (иначе экраны
  перерисовывались бы до инициализации).

# Испытания и советы

Модули: `js/game/challenges.js`, `js/game/guide.js`; данные: `js/data/activities.js`
(`challenges`, `tips`).

## Испытания (`challenges.js`)

- 10 испытаний (`activities.challenges`), у каждого `cond` (условие) и `reward`
  (награда).
- Статусы (`status`): `unavailable` (нет персонажа/недоступно), `claimed` (получено),
  `ready` (выполнено, можно получить), `in-progress` (не выполнено).
- `progressOf(id)` — прогресс выполнения.
- `list()` — список испытаний со статусами.
- `claim(id)` — выдача награды (кредиты/опыт/предметы), запись в `challenges[id] =
  { at, claimed, progress }`, событие `challenge:claimed`, тост, сохранение.
- Экран `activities` показывает список испытаний и прогресс.

## Советы (`guide.js`)

- 15 советов (`activities.tips`), у каждого `id`, `text`, `screen` (привязка к экрану).
- `isSeen(id)` — просматривался ли совет.
- `markSeen(id)` — отметить просмотренным.
- `tipsFor(screen)` — советы для экрана.
- `maybeTip(screen)` — первый непросмотренный совет для экрана (для тоста/подсказки).
- `list()` — все советы со статусами.
- `unseenCount()` — число непросмотренных.
- Экран `guide` показывает советы и журнал подсказок.

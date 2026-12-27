# Маршрутизация (hash-роутер)

Реализация: `js/core/router.js`. Маршруты регистрируются в `js/screens/*.js` вызовом
`SW.router.add(pattern, def)`.

## Механика

- Путь берётся из `location.hash.slice(1)`, по умолчанию — `home`.
- `compile(pattern)` превращает `:param` в группы `([^/]+)` и декодирует параметры.
- `render()`:
  1. `leave` предыдущего `def` (в `try/catch`);
  2. `match(path)` или fallback `home`;
  3. `ctx = { path, params, def }`;
  4. `#app.className = def.className || 'app game-app'`, `dataset.route = path`;
  5. `app.innerHTML = def.view(ctx)`;
  6. `document.title = (def.title || 'SABER WORKSHOP') + ' — SABER WORKSHOP'`;
  7. `SW.ui.shell.render()` (HUD и док);
  8. `def.enter(ctx)` (в `try/catch`);
  9. `app.scrollTop = 0`.
- `navigate(path, { force })`: проверяет `SW.router.guard(path)` (если не `force` и `guard` —
  функция); при запрете возвращает `false`; если путь совпадает с текущим — вызывает `render()`.
- `guard` назначается в `main.js`: `SW.router.guard = SW.workshop.guard` (защита
  несохранённого черновика).
- `rerender()` перерисовывает тело текущего экрана без `leave/enter` и без смены hash.
- `refresh()` = `render()`.

## Контракт `def` экрана

| Поле | Назначение |
|---|---|
| `name` | Имя маршрута (по умолчанию шаблон) |
| `title` | Заголовок вкладки |
| `className` | Класс для `#app` |
| `shell` | `false` — скрыть HUD и док (например, экран создания персонажа/боя при необходимости) |
| `view(ctx)` | Возвращает HTML-строку |
| `enter(ctx)` | Вызывается после вставки HTML |
| `leave(ctx)` | Вызывается перед уходом |
| `afterRender(ctx)` | Вызывается при `rerender()` |
| `actions` | Объект `{ имя: fn(el, event) }` для `[data-act]` |
| `onInput(event)` / `onChange(event)` | Обработчики ввода/изменения |

## Делегированные атрибуты

| Атрибут | Обработчик | Действие |
|---|---|---|
| `data-act="name"` | `SW.ui.init()` → `currentDef.actions[name]` | Действие экрана |
| `data-nav="path"` | `SW.ui.init()` | `SW.router.navigate(path)`; при `data-locked` — тост с причиной |
| `data-ui="back"` | `SW.ui.init()` → `SW.ui.back()` | Переход к родителю по иерархии |
| `data-ui="dock-more"` | `SW.ui.init()` → `SW.ui.dockSheet()` | Меню «Ещё» в доке |
| `data-dlg="index"` | `SW.ui.init()` | Кнопка модального диалога |

`SW.ui.back()` определяет родителя (`parentPath`):
- `constructor*`, `preview*`, `upgrades`, `orders` → `catalog`;
- `battle*` → `planet/<текущая планета>` или `galaxy`;
- `dialogue*`, `shop*` → `galaxy`;
- `planet*` → `galaxy`;
- `create` → `home`;
- иначе → `home`.

## Зарегистрированные маршруты

| Маршрут | Файл | Назначение |
|---|---|---|
| `home` | `screens/home.js` | Хаб |
| `create` | `screens/home.js` | Создание персонажа |
| `profile` | `screens/profile.js` | Профиль персонажа |
| `galaxy` | `screens/galaxy.js` | Карта галактики |
| `planet` и `planet/:planetId` | `screens/planet.js` | Планета/локации |
| `inventory` | `screens/inventory.js` | Инвентарь |
| `catalog` | `screens/workshop.js` | Каталог мечей |
| `constructor/:step` | `screens/workshop.js` | Конструктор (шаги 1–4) |
| `preview/editor` | `screens/workshop.js` | Предпросмотр черновика |
| `preview/:id` | `screens/workshop.js` | Предпросмотр сохранённого меча |
| `upgrades` | `screens/upgrades.js` | Улучшения мастерской |
| `orders` | `screens/orders.js` | Заказы и репутация |
| `craft` | `screens/craft.js` | Крафт |
| `skills` | `screens/skills.js` | Навыки |
| `quests` | `screens/quests.js` | Задания |
| `achievements` | `screens/achievements.js` | Достижения |
| `collections` | `screens/achievements.js` | Коллекции |
| `settings` | `screens/settings.js` | Настройки |
| `dialogue/:npcId` | `screens/dialogue.js` | Диалог с NPC |
| `shop/:npcId` | `screens/dialogue.js` | Магазин NPC |
| `ship` | `screens/ship.js` | Корабль и улучшения |
| `dungeon/:dungeonId` | `screens/dungeon.js` | Подземелье |
| `codex` | `screens/codex.js` | Кодекс |
| `activities` | `screens/activities.js` | Мини-игры, выживание, испытания |
| `crew` | `screens/crew.js` | Спутники/экипаж |
| `guide` | `screens/guide.js` | Советы и журнал |
| `battle/:enemyId` | `screens/battle.js` | Бой |

## Навигация дока

Пункты дока (`NAV` в `js/core/ui.js`):

| id | label | nav | группа | primary |
|---|---|---|---|---|
| `home` | Хаб | `home` | Игра | да |
| `galaxy` | Галактика | `galaxy` | Игра | да |
| `planet` | Планета | `planet/<текущая>` | Игра | нет |
| `workshop` | Мастерская | `catalog` | Мастерская | да |
| `craft` | Крафт | `craft` | Мастерская | нет |
| `inventory` | Инвентарь | `inventory` | Мастерская | да |
| `profile` | Персонаж | `profile` | Персонаж | нет |
| `skills` | Навыки | `skills` | Персонаж | да |
| `quests` | Задания | `quests` | Персонаж | да |
| `achievements` | Достижения | `achievements` | Прогресс | нет |
| `collections` | Коллекции | `collections` | Прогресс | нет |
| `settings` | Настройки | `settings` | Система | нет |

Активность: `workshop` активен на `catalog`, `constructor*`, `preview*`; `planet` — на
`planet*` и `battle`; остальные — по точному совпадению или префиксу `nav + '/'`.

Блокировка: без персонажа (`SW.game.data == null`) все пункты, кроме `home` и `settings`,
помечаются `data-locked="Сначала создайте персонажа"`; клик показывает тост.

## Защита черновика

`SW.workshop.guard(path)` вызывается роутером при `navigate` и `SW.ui.back()`. Если
черновик «грязный» (`draft.dirty`) и текущий маршрут — `constructor*` или `preview/editor`,
показывается диалог с вариантами «Сохранить и выйти», «Выйти», «Отмена».

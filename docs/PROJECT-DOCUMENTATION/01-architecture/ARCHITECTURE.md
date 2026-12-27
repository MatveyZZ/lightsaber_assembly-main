# Архитектура SABER WORKSHOP

## Принципы

1. **Без сборки.** Каждый файл — обычный `<script defer>` в `index.html`. Порядок подключения
   задаёт порядок инициализации. Внешних зависимостей нет.
2. **Глобальное пространство имён `window.SW`.** Каждый модуль — IIFE с `'use strict'`,
   который регистрирует себя в `SW.*` и читает зависимости из уже загруженных `SW.*`.
3. **Данные отделены от логики.** `js/data/*` — статические таблицы и справочники
   (планеты, враги, предметы, рецепты, навыки, квесты, достижения, активности).
   `js/game/*` — операции над состоянием. `js/combat/*` — боевые движки.
   `js/screens/*` — представление и обработчики экранов.
4. **Единый источник состояния.** `SW.game.data` (он же `SW.game.state.data`) — объект
   игры; любые изменения идут через функции модулей и завершаются `SW.game.changed(reason)`.
5. **Сохранение через адаптер.** `SW.storage` инкапсулирует `localStorage`, версии ключей,
   миграции, резервные копии и экспорт/импорт. `SW.game.save` — debounce-сохранение.
6. **Рендер по требованию.** Роутер отдаёт экран целиком строкой HTML; после вставки
   вызываются `enter`/`afterRender`. Внутренние перерисовки — через `SW.router.rerender()`
   или `SW.router.refresh()`.
7. **Делегирование событий.** Глобальные обработчики в `SW.ui.init()` слушают `click`,
   `input`, `change` и вызывают `data-act`-обработчики текущего экрана (`def.actions`),
   `data-nav` (навигация), `data-ui` (назад/меню «Ещё»), `data-dlg` (модальные действия).
8. **Простота и отказоустойчивость.** Ошибка в одном модуле не должна ломать оболочку:
   `SW.events.emit` и подписчики `SW.game.changed` ловят исключения и пишут в `console.error`.

## Слои

```
index.html
   │  (4 CSS, 68 JS через defer)
   ▼
js/core/          namespace.js → storage.js → ui.js → audio.js → router.js
   │
   ├── js/data/    parts, items, workshop, world, progress, explore, story, activities
   │
   ├── js/game/    state, quality, upgrades, orders, derived, save, inventory, economy,
   │               crafting, quests, progress, world, explore, ship, codex, story,
   │               minigames, survival, challenges, guide
   │
   ├── js/workshop/ model.js, save.js
   │
   ├── js/combat/  combat, physics, effects, ai, abilities, stances, rewards,
   │               tutorial, input, realtime
   │
   ├── js/screens/ common + 21 экранный модуль
   │
   └── js/main.js  (boot)
```

## Зависимости между слоями

- `core/*` не зависит от `game/*`, `combat/*`, `screens/*` (только от `SW.config`/`SW.util`).
  Исключение: `ui.js` в `shell.render()` читает `SW.game.derived`, `SW.data.world`, `SW.router`.
- `data/*` не зависит от игровых модулей; только `SW.data = SW.data || {}`.
- `game/*` зависит от `data/*`, `core/*` и других `game/*` (порядок в `index.html`).
- `combat/*` зависит от `game/derived`, `game/state`, `data/world`, `core/audio`.
- `screens/*` зависит от всего перечисленного и регистрирует маршруты в `SW.router`.
- `workshop/save.js` — CRUD мечей поверх `SW.storage`; используется `game/state.js`
  (`createStarter`), `game/derived.js`, `game/progress.js`, `screens/workshop.js`.

## Ключевые подсистемы

| Подсистема | Модули | Ответственность |
|---|---|---|
| Ядро | `core/namespace.js`, `core/storage.js`, `core/ui.js`, `core/audio.js`, `core/router.js` | Конфиг, утилиты, события, хранилище, UI-хелперы, звук, маршруты |
| Данные | `data/*.js` | Справочники и таблицы |
| Состояние | `game/state.js`, `game/save.js` | Создание/загрузка/сброс, нормализация, сохранение |
| Расчёты | `game/derived.js`, `game/quality.js`, `game/upgrades.js` | Производные статы, качество, улучшения |
| Экономика/мастерская | `game/inventory.js`, `game/economy.js`, `game/crafting.js`, `game/orders.js` | Предметы, торговля, крафт, заказы, репутация |
| Мир | `game/world.js`, `game/explore.js`, `game/ship.js`, `game/story.js`, `game/codex.js` | Перелёты, локации, POI, подземелья, корабль, сюжет, кодекс |
| Прогресс | `game/progress.js`, `game/quests.js`, `game/challenges.js`, `game/guide.js` | Достижения, коллекции, задания, испытания, советы |
| Активности | `game/minigames.js`, `game/survival.js` | Мини-игры, выживание |
| Бой | `combat/combat.js`, `combat/physics.js`, `combat/ai.js`, `combat/abilities.js`, `combat/stances.js`, `combat/realtime.js`, `combat/effects.js`, `combat/input.js`, `combat/rewards.js`, `combat/tutorial.js` | Пошаговый и realtime-бой, физика, ИИ, способности, стойки, награды, обучение |
| Мастерская-рендер | `workshop/model.js`, `workshop/save.js` | Геометрия и HTML-модель меча; сохранение мечей |
| Экраны | `screens/*.js` | Маршруты, разметка, действия |

## Особенности реализации

- **IIFE и `'use strict'`** во всех модулях; `window.SW` — единственная глобальная переменная
  (кроме `js/app.js`, который не подключён).
- **HTML-строки** собираются шаблонными литералами; пользовательский ввод экранируется
  `SW.util.esc`.
- **Отсутствие фреймворка:** перерисовка экрана — повторный вызов `view(ctx)` и вставка в `#app`.
- **`defer`** гарантирует выполнение скриптов после разбора DOM и в порядке объявления.
- **`js/app.js`** — легаси-монолит (121 строка), не включён в `index.html`; его функции
  (модель меча, аудио, диалоги) перенесены в `js/workshop/model.js`, `js/core/audio.js`,
  `js/core/ui.js`. Упоминается для полноты индекса.

## Потоки зависимостей (упрощённо)

```
namespace.js
   ├─ storage.js ── (util, config)
   ├─ ui.js ─────── (util, config; при рендере shell — game/derived, data/world, router)
   ├─ audio.js
   └─ router.js
data/*  ── (namespace)
game/state.js ── storage, data/world, derived (лениво), inventory (лениво),
                 workshop/save (лениво), collections (лениво), quests (лениво)
game/derived.js ── data/parts, data/items, data/workshop, data/world, workshop/save
combat/* ── derived, state, data/world, audio
screens/* ── router.add(...), ui, game, combat, workshop, data
main.js ── ui.init, workshop.save.init, audio.load, settings.load, game.load,
           game.save.init, router.start
```

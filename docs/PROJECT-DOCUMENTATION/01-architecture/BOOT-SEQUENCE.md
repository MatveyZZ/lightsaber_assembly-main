# Порядок загрузки и инициализации

## 1. HTML и подключение ресурсов

`index.html`:

- `<head>`: 4 таблицы стилей в порядке:
  1. `css/styles.css`
  2. `css/game.css`
  3. `css/redesign.css`
  4. `css/design-system.css`
- `<body>`: `#hud`, `#app`, `#dock`, `#toasts`, `#dialog`, `<noscript>`.
- В конце `<head>` — 68 `<script defer>` в фиксированном порядке (см. ниже).

`defer` означает: скрипты скачиваются параллельно, но выполняются **после разбора DOM** и
**строго в порядке объявления**. Благодаря этому `js/main.js` (последний) видит все
зарегистрированные модули и маршруты.

## 2. Порядок выполнения скриптов (слоями)

1. **Ядро:** `core/namespace.js` → `core/storage.js` → `core/ui.js` → `core/audio.js` → `core/router.js`.
2. **Данные:** `data/parts.js` → `data/items.js` → `data/workshop.js` → `data/world.js` →
   `data/progress.js` → `data/explore.js` → `data/story.js` → `data/activities.js`.
3. **Игровая логика:** `game/state.js` → `game/quality.js` → `game/upgrades.js` →
   `game/orders.js` → `game/derived.js` → `game/save.js` → `game/inventory.js` →
   `game/economy.js` → `game/crafting.js` → `game/quests.js` → `game/progress.js` →
   `game/world.js` → `game/explore.js` → `game/ship.js` → `game/codex.js` →
   `game/story.js` → `game/minigames.js` → `game/survival.js` → `game/challenges.js` →
   `game/guide.js`.
4. **Мастерская:** `workshop/model.js` → `workshop/save.js`.
5. **Бой:** `combat/combat.js` → `combat/physics.js` → `combat/effects.js` → `combat/ai.js` →
   `combat/abilities.js` → `combat/stances.js` → `combat/rewards.js` → `combat/tutorial.js` →
   `combat/input.js` → `combat/realtime.js`.
6. **Экраны:** `screens/common.js` → `home` → `profile` → `galaxy` → `planet` → `inventory` →
   `workshop` → `upgrades` → `orders` → `craft` → `skills` → `quests` → `achievements` →
   `settings` → `dialogue` → `ship` → `dungeon` → `codex` → `activities` → `crew` → `guide` →
   `battle`.
7. **Запуск:** `main.js`.

> Точный список и порядок — в `index.html` (строки 12–79). При добавлении нового модуля
> его нужно вставить в правильный слой, иначе он не найдёт зависимости при загрузке.

## 3. `boot()` в `js/main.js`

`main.js` вызывает `boot()` сразу, если `document.readyState !== 'loading'`, иначе — по
`DOMContentLoaded`.

Шаги `boot()`:

1. `SW.ui.init()` — глобальные делегированные обработчики (`click`, `input`, `change`,
   `keydown`, `pointerdown` для запуска аудио, `close` диалога).
2. `SW.workshop.save.init()` — загрузка мастерской (`sword-workshop.v2`), миграция
   `partsVersion` → 3, нормализация мечей и черновика.
3. `SW.audio.load(audio)` — перенос громкостей из сохранения мастерской в аудио-движок.
4. `SW.settings.load()` — настройки интерфейса из `saber-workshop.prefs`
   (`reducedMotion`, `bigUi`) и применение классов к `body`.
5. `SW.game.load()` — чтение `saber-workshop.game.v1`, нормализация всех секций;
   при повреждении — тост об ошибке и сброс.
6. `SW.game.save.init()` — подписка на `pagehide`, `visibilitychange` (flush при скрытии),
   `storage` (синхронизация между вкладками по `meta.revision`).
7. `SW.router.guard = SW.workshop.guard` — защита от выхода из несохранённого черновика.
8. `visibilitychange` → `SW.audio.suspend()/resume()`.
9. Тема музыки по маршруту (`applyAudioTheme`): `battle`, `workshop`, `planet`, иначе `menu`;
   подписка на `hashchange`.
10. Глобальный `window.error` → `console.error('[SW] runtime error', ...)`.
11. `SW.router.start()` — подписка на `hashchange` и первый `render()`.
12. `initSceneMotion()` — параллакс (`--sw2-px`, `--sw2-py`) и класс `sw2-enter`
    (отключается настройкой `reducedMotion` и `prefers-reduced-motion`).
13. Приветственный тост, если нет персонажа и/или мечей.

## 4. Что происходит при первом запуске

- `SW.workshop.save.data` — пустой список мечей, черновик `null`, аудио 70/70.
- `SW.game.data` — `null` (персонаж не создан).
- Роутер рендерит `#home` (маршрут по умолчанию).
- HUD показывает кнопку «Новый персонаж»; док блокирует разделы с подсказкой
  «Сначала создайте персонажа» (кроме `home` и `settings`).
- Тост: «Добро пожаловать в мастерскую. Создайте персонажа или соберите первый клинок.»

## 5. Загрузка существующего сохранения

- `SW.storage.readGame()` читает `saber-workshop.game.v1`.
- При повреждённом JSON: `storage.preserveCorrupt()` копирует сырую строку в
  `saber-workshop.game.v1.corrupt.<timestamp>`, `game.load()` возвращает `{ ok:false, corrupt:true }`.
- `game.load()` строит `baseGame()` и поверх него раскладывает сохранённые ключи (на один
  уровень вглубь), затем применяет нормализаторы секций (`normalizeOrders`, `normalizePoi`,
  `normalizeStory` и т. д.).
- Если нет `player` или `meta`, состояние считается отсутствующим (`missing`).

## 6. Точки расширения

- Новый экран: `js/screens/<name>.js` с `SW.router.add(...)` + `<script defer>` в `index.html`
  после `common.js` и до `main.js`.
- Новый игровой модуль: `js/game/<name>.js`, регистрация в `SW.game.<name>`, подключение в
  слое `game` до модулей, которые его используют.
- Новая секция состояния: добавить в `baseGame()`, написать чистый нормализатор, вызвать его
  в `game.load()` и экспортировать в `game.normalize`.
- Новые данные: `js/data/<name>.js`, доступ через `SW.data.<name>`.

# 02 — ТЕКУЩАЯ АРХИТЕКТУРА

Документ описывает **фактическую** архитектуру на момент аудита. Всё ниже проверено по коду.

## 1. Общая схема

```
index.html
  ├─ css/styles.css        (мастерская, конструктор, клинок)
  ├─ css/game.css          (RPG-слой поверх)
  └─ 44 × <script defer>   (порядок фиксирован)
        ├─ core/           namespace → storage → ui → audio → router
        ├─ data/           parts → items → world → progress
        ├─ game/           state → derived → save → inventory → economy → crafting → quests → progress → world
        ├─ workshop/       model → save
        ├─ combat/         combat → physics → effects → ai → abilities → rewards → tutorial → input → realtime
        ├─ screens/        common → home → profile → galaxy → planet → inventory → workshop → craft → skills → quests → achievements → settings → dialogue → battle
        └─ main.js         boot
```

Порядок неслучаен: каждый модуль при загрузке обращается к ранее созданным (`SW.data`, `SW.game`,
`SW.combatPhysics` и т.д.). Нарушение порядка = `TypeError` на старте. `tools/smoke_test.js`
загружает те же файлы в том же порядке — это контракт.

## 2. Namespace и утилиты (`js/core/namespace.js`)

- `window.SW` — единственный глобальный объект. `'use strict'` в каждом файле, IIFE-обёртки,
  никаких ES-модулей.
- `SW.util`: `esc` (HTML-экранирование), `clamp`, `uid`, `now`, `pct`, `url` (абсолютный адрес от
  `document.baseURI` — исправление 404 в CSS-переменных), `format`, `debounce`.
- `SW.events`: `on/off/emit`. **Важно:** `emit` вызывается в 8 модулях (`quest:*`, `achievement:unlocked`,
  `player:levelup`, `sword:*`, `combat:end`, `game:saved`, `workshop:persist`), но подписчиков в runtime нет.
  Шина существует как точка расширения, а не как рабочая связь.
- Спрайты противников и портреты: `UI.enemySprite`, `UI.portrait` — строят путь из id.

## 3. Хранилище (`js/core/storage.js`)

- Обёртка над `localStorage` с try/catch (приватный режим, переполнение квоты).
- `get/set/remove`, JSON-сериализация, `keys`, `clearPrefix`.
- Экспорт/импорт сохранения, создание резервных копий (`*.before-*`).
- Никакой асинхронности: всё синхронно.

## 4. Роутер (`js/core/router.js`)

Контракт маршрута:

```js
SW.router.add('pattern/:param', {
  name, title, className,          // класс для #app
  shell: true|false,               // показывать HUD/док
  view(ctx) -> htmlString,         // чистая отрисовка
  enter(ctx), leave(ctx),          // жизненный цикл
  afterRender(),                   // после вставки HTML (например, привязка canvas)
  actions: { 'data-act': handler },// делегированные действия кнопок
  onInput/onChange                 // обработчики полей
});
```

Поведение:
- `parse()` → `location.hash.slice(1) || 'home'`.
- `render()` → `leave` предыдущего → `view` → `shell.render()` → `enter` → `app.scrollTop = 0`.
- `rerender()` → только `view` + `shell.render()` + `afterRender`, **без** `leave/enter`.
  Используется для обновления экрана после действия.
- `guard(path)` — функция из `js/workshop/save.js` (не пускает в конструктор без черновика и т.п.).
- `navigate(path, {force})` — при совпадении hash вызывает `render()`.
- Ошибки `enter/leave` ловятся и логируются, экран не «белеет».

## 5. Экраны (`js/screens/*`)

Единый паттерн: IIFE → `SW.router.add(...)` → `view(ctx)` возвращает HTML-строку → `actions` обрабатывают
`data-act` через делегирование (в `SW.ui`/оболочке). Состояние экрана хранится в модульной переменной
(например, выбранная вкладка инвентаря), а игровые данные — в `SW.game.data`.

`js/screens/common.js`:
- `screens.refresh` — `debounce(40)` + `router.rerender()`.
- `screens.watchGame()` / `unwatchGame()` — подписка на изменения игры; в `leave` обязательно
  отписываться (проверяется смоук-тестом: слушателей ≤ 1).
- `screens.statLabel`, `rarity`, `planetHeader`, `itemMedia`, `locationBg`, `lockedPanel`, `empty`.

Ограничение: HTML собирается конкатенацией строк, без шаблонизатора. Экранирование обязательно (`U.esc`).

## 6. Оболочка (`js/core/ui.js`)

- `SW.ui.init()` — кэширует `#app`, `#hud`, `#dock`, `#dialog`, `#toasts`, навешивает делегированные
  обработчики (`click` → `[data-nav]`, `[data-act]`; `input/change`).
- `shell.render()` — HUD (имя, уровень, кредиты, HP/энергия, кнопка профиля) и док из 11 пунктов:
  Хаб, Галактика, Планета, Инвентарь, Мастерская, Крафт, Навыки, Задания, Достижения, Коллекции, Настройки.
- `body[data-shell="on|off"]` — режим отображения панелей. Мастерская (`catalog/constructor/preview`)
  работает без HUD/дока (`shell:false`), RPG-экраны — с ними.
- `UI.icon(name)` — 44 встроенные SVG 12×12 (`home, galaxy, planet, bag, sword, hammer, star, scroll,
  trophy, grid, gear, shield, heart, energy, coin, lock, key, mod, armor, tool, med, ore, fiber, tech,
  crystal, artifact, arrow, check, cross, plus, minus, play, pause, ...`).
- `UI.dialog({title, body, actions})`, `UI.confirm`, `UI.toast(text, kind, ms)`.

## 7. Аудио (`js/core/audio.js`)

- Один `AudioContext`, создаётся лениво по первому жесту.
- Синтез: `melody` (фоновая тема), `click`, `swing`, `clash(power)`, `hit`, `parry`, `ability`, `victory`,
  `defeat`, `hum(on)` — гул клинка на треугольном осцилляторе 95 Гц, ровно один экземпляр.
- Громкости `music/sound/ambient` (0–100), mute с восстановлением прежнего значения, сохранение в
  `saber-workshop.prefs`/`SW.audio.settings`.
- `hum` идемпотентен: повторные вызовы не создают второй осциллятор (проверено 60 переключениями).
- Ограничение: в headless-браузере контекст может быть `suspended`; тесты проверяют состояние
  контроллера, а не слышимый звук.

## 8. Игровое состояние (`js/game/state.js`, `derived.js`, `save.js`)

- `SW.game.data` — единственный объект состояния, сериализуется целиком.
- `SW.game.subscribe(fn)` → отписка; `changed(reason)` уведомляет подписчиков и планирует автосохранение.
- `SW.game.create({name, race, spec, portrait, color})` — создаёт персонажа, выдаёт стартовый набор
  (2 медпака, стартовый меч, кредиты).
- `derived.player()` / `combatStats()` / `equippedStats()` — вычисляемые значения, ничего не пишут в state.
- Бонусы: раса (`race.hp/energy/bonus`), специализация (`spec.hp/energy`), экипировка
  (`def, dodge, craft, explore, salvage, speed, crit, energy`), навыки (`skillRank`).

## 9. Мастерская (`js/workshop/*`)

- `save.data` — `{ swords: [], draft: null, partsVersion: 3 }`, ключ `sword-workshop.v2`.
- `commit(draft)` создаёт/обновляет меч, `edit(id)` возвращает копию в черновик, `list()` — каталог.
- `model.render(sword, {mini, lit, exploded})` — HTML/CSS-сборка: рукоять + излучатель + кристалл +
  клинок; геометрия берётся из `SW.data.parts.*Geometry`, поэтому новые детали обязаны иметь геометрию.
- Клинок: CSS-переменные `--hue`, `--blade`, формы `blade-shape-1..6`, анимации в `styles.css`.

## 10. Бой (`js/combat/*`)

Два движка, один маршрут:

```
battle/:enemyId
  ├─ realtime (по умолчанию): canvas 960×540, SW.combatRealtime
  │     physics → input → ai → abilities → effects → rewards → tutorial
  └─ legacy (fallback): пошаговый SW.combat, если нет 2D-контекста
        или SW.combat.realtime.enabled === false
```

- Цикл: фиксированный шаг `1/120`, максимум 5 подшагов на кадр, `MAX_FRAME 0.1` — защита от
  «прыжка» после возврата вкладки.
- Состояние сессии: `phase` (`intro/duel/paused/victory/defeat/flee`), `time`, `cooldowns`, `casting`,
  `barrier`, `blocking`, `log`, `events`, `rewards`, `settled`.
- `start(enemyId, {canvas, onUpdate})` → `{ok, reason}`; `stop(reason)`, `rebind(canvas)` (после
  перерисовки экрана), `togglePause`, `resume`, `setBlock`, `useAbilityAt(index)`.
- HUD обновляется колбэком `onUpdate(snapshot)` не чаще 10 раз в секунду (`HUD_INTERVAL 0.1`),
  DOM переписывается только при изменении ключа (лог, способности, оверлей).
- Награды идемпотентны (`state.settled`), поражение не удаляет предметы и не обнуляет прогресс.

## 11. CSS-архитектура

- `styles.css` — «сцена»: проценты от `.app`, фиксированные слои, оригинальные изображения
  (`workbench-hd.png`, `room-hd.png`, `asset-006.png`), сборка меча.
- `game.css` — «каркас»: токены, HUD/док, панели, экраны, адаптив. Фон экрана задаётся переменной
  `--sw-art` через `#app[data-route="..."]`, слой `::before` (арт) + `::after` (затемнение).
- Оба файла глобальные, без CSS-модулей и scoped-стилей. Селекторы в `game.css` местами переопределяют
  `styles.css` (например, `.game-app` и `.workbench`).
- Адаптив: `@media(max-aspect-ratio:1/1)` (портрет/планшет) в `styles.css`,
  `@media(max-width:...)` и `@media(max-aspect-ratio:1/1)` в `game.css`, плюс
  `@media(prefers-reduced-motion:reduce)`.

## 12. Слабые места архитектуры (для этапов 1–8)

| Место | Проблема | Следствие |
|---|---|---|
| `.game-app { overflow-y: auto }` | прокрутка страницы | нельзя сделать фиксированную сцену без переработки каркаса |
| `body[data-shell]` + абсолютные блоки мастерской | два разных способа позиционирования | правки каркаса ломают мастерскую |
| HTML-строки в `view()` | нет компонентов | сложно переиспользовать панели/карточки |
| `SW.events` без подписчиков | мёртвая связь | события нельзя использовать как контракт без доработки |
| Один `SW.game.data` | нет разделения на «профиль/мир/бой» | новые системы добавляют поля в один объект — нужна аккуратная схема |
| CSS без слоёв | каскад | новые стили могут неожиданно переопределить старые |
| `state.appearance.color` на арене | не связан с мечом | визуальная несогласованность боя и экипировки |

## 13. Что нельзя менять без согласования

1. Порядок скриптов и имена глобальных объектов (`SW.*`).
2. Схему `saber-workshop.game.v1` (только аддитивные поля + миграция).
3. Формат `sword-workshop.v2` (`partsVersion`, индексы деталей).
4. Контракт роутера (`view/enter/leave/afterRender/actions`).
5. Контракт `SW.combatRealtime` (`start/stop/rebind/state/snapshot/isRunning`).
6. Оригинальные изображения конструктора и их геометрию (`handleGeometry`, `emitterGeometry`,
   `nozzleGeometry`).
# Архитектура приложения

## 1. Модель приложения

SABER WORKSHOP — SPA без framework и bundler. Фактическая архитектура:

- **global namespace** `window.SW`;
- **defer script order** как граф загрузки;
- **hash router** с pattern matching;
- **строковый рендер HTML** экранов;
- **делегированные DOM-обработчики** на `document`;
- **сервисы состояния** как объекты в `SW.game`, `SW.workshop`, `SW.combat`;
- **localStorage** как единственный persistence layer;
- **две независимые save-области** (игровое состояние и мастерская мечей).

Framework, DI container, virtual DOM, серверный API и build step отсутствуют.

## 2. Bootstrap и порядок инициализации

```mermaid
sequenceDiagram
  participant HTML as index.html
  participant NS as namespace.js
  participant Data as data/*.js
  participant Services as game/*.js
  participant Screens as screens/*.js
  participant Main as main.js
  HTML->>NS: defer, первый
  NS->>Data: SW.config / SW.util / SW.events готовы
  Data->>Services: routes и services создаются на load
  Services->>Screens: services доступны через SW
  Screens->>Main: все routes зарегистрированы
  Main->>Main: UI init, save init, router.start()
```

`js/main.js`:

```text
boot()
 └─ SW.ui.init()                       // глобальные click/input/change
 └─ SW.workshop.save.init()            // sword-workshop.v2
 └─ SW.audio.load(audio)
 └─ SW.settings.load()                 // saber-workshop.prefs
 └─ SW.game.load()                     // saber-workshop.game.v1
 └─ SW.game.save.init()                // listeners pagehide/visibility/storage
 └─ SW.router.guard = SW.workshop.guard
 └─ visibilitychange -> audio suspend/resume
 └─ window.error -> console.error
 └─ SW.router.start()
 └─ first-run toasts
```

Важно: `SW.workshop.save.init()` выполняется первым, потому что в нём лежат аудио-настройки и совместимый каталог. `SW.game.load()` уже может искать starter sword в мастерской.

## 3. Namespace и конфигурация

`js/core/namespace.js` задаёт:

| Объект | Назначение |
|---|---|
| `SW.version` | `2.0.0` |
| `SW.config` | storage keys, max swords 20, slots per page 4, save delay 350 ms, schema version 1 |
| `SW.util` | escaping, clamp/int, random, weighted choice, UID, formatting, clone/parse, debounce, asset URL, storage probe |
| `SW.events` | минимальная event bus: `on`, `off`, `once`, `emit` |

`SW.events` используется как публикация событий (`workshop:persist`, `sword:created`, `quest:completed`, `combat:end`, `achievement:unlocked`, `player:levelup`), но подписчиков на них в runtime нет. Это важно для будущего tutorial: нужна явная модель подписок либо отдельный tracker.

## 4. Router

`js/core/router.js` реализует:

- `add(pattern, def)`: компилирует `/constructor/:step`, сохраняет route def.
- `match(path)`: возвращает `{def, params, path}`.
- `navigate(path, options)`: вызывает guard, затем меняет `location.hash`; при том же hash делает `render()`.
- `parse()`: `location.hash.slice(1) || 'home'`.
- `render()`: `leave` текущего экрана → устанавливает классы/#app HTML → `shell.render()` → `enter` → `scrollTop = 0`.
- `rerender()`: повторно рендерит только view и shell без `leave/enter`.
- `guard(next)`: глобальная проверка перед navigation; используется для несохранённого черновика меча.

Route definitions содержат:

- `name`, `title`, `className`, `shell`;
- `view(ctx)` — HTML string;
- `enter(ctx)`, `leave(ctx)`;
- `actions` — map `data-act` → функция;
- `onInput(event)`, `onChange(event)`;
- иногда `afterRender`, хотя в текущих экранных модулях он не используется.

### Fallback

Если route не найден, router рендерит `home` (`this.match(path) || this.match('home')`). Это делает неизвестные hash-пути неявным переходом на главную.

## 5. Рендеринг и lifecycle

```mermaid
flowchart TD
  A[hashchange] --> B[router.render]
  B --> C{currentDef.leave}
  C --> D[set app.className + dataset.route]
  D --> E[app.innerHTML = def.view]
  E --> F[UI.shell.render]
  F --> G[def.enter]
  G --> H[app.scrollTop = 0]
```

Экраны не создают DOM-компоненты как объекты: HTML генерируется строками. «Уничтожение» экрана — замена `innerHTML` и вызов `leave`. Это значит, что локальные state вроде выбранной вкладки живут в module-scope переменных (`viewState`, `tab`, `filter`, `colTab`, `node`, `shopTab`, `catalogPage`, `previewLit`) и переживают переходы, пока страница не перезагружена.

### Побочные следствия

- `rerender()` не очищает содержимое `<dialog>`, если он открыт: dialog управляется отдельно через `UI.dialog`.
- Открытые таймеры combat (`setTimeout`) после ухода с battle-route могут продолжить менять `SW.combat.state`.
- `watchGame()` подписывает экран на `SW.game.subscribe`; при уходе `leave` отписывает. Это главный механизм обновления после изменения состояния.

## 6. UI-слой и глобальные обработчики

`js/core/ui.js`:

1. **Icons** — inline `<svg>` 12×12 из rect-описаний. Внешних SVG/PNG для навигационных иконок нет.
2. **asset icons** — `UI.assetIcon(n)` строит `assets/asset-NNN.png`; это единственный путь asset-NNN в modern runtime.
3. **bars** — `UI.bar` с ARIA progressbar.
4. **dialog** — нативный `<dialog>` с `.showModal()`, focus restore и deferred close callback.
5. **confirm** — обёртка над dialog.
6. **toast** — временный DOM-элемент.
7. **shell** — HUD и dock. `route.def.shell === false` скрывает их.
8. **delegated events** — один `document.click` для `[data-nav]`, `[data-dlg]`, `[data-act]`; `input`/`change` проходят в `currentDef`.

### Приоритеты делегирования

Обработчик клика проверяет:

```text
1. [data-nav]  -> router.navigate
2. [data-dlg]  -> dialog action
3. [data-act]  -> route actions[act]
```

Из-за этого элемент не должен одновременно нести `data-nav` и `data-act`, если нужен action: `data-nav` перехватит клик.

### Audio init

Первый `pointerdown` создаёт AudioContext (`SW.audio.init()`). Любой click затем вызывает `SW.audio.click()`. Это соответствует browser autoplay policy.

## 7. Shell: HUD и dock

Shell рендерится `UI.shell.render()`:

- видимость зависит от `route.def.shell`;
- `body.dataset.shell = 'on' | 'off'`;
- HUD: portrait, name, current planet, HP/energy bars, credits, XP;
- dock: 11 пунктов навигации;
- lock rules: planet/skills/quests/inventory без персонажа, craft без `craftUnlocked`;
- активные состояния: workshop объединяет `catalog`, `constructor*`, `preview*`; planet объединяет `planet*` и `battle`.

### Вызовы при изменении состояния

`SW.game.changed()`:

1. вызывает `save.schedule()` (debounce 350 ms);
2. синхронно уведомляет подписчиков `game.listeners`.

Экран с `watchGame()` получает изменение и вызывает debounced `router.rerender()` через `screens.refresh` (40 ms).

## 8. Данные между экранами

Передача данных идёт тремя способами:

1. **route params**: `planet/:planetId`, `constructor/:step`, `preview/:id`, `dialogue/:npcId`, `shop/:npcId`, `battle/:enemyId`.
2. **глобальные сервисы**: `SW.game.data`, `SW.workshop.save.data`, module-scope UI state.
3. **localStorage**: только persistence, не канал реального времени; cross-tab update идёт через `storage` event и сравнивает `meta.revision`.

## 9. Потоки основных действий

### 9.1 Создание персонажа

```mermaid
sequenceDiagram
  participant User
  participant Create as home.js create
  participant State as game/state.js
  participant Inv as game/inventory.js
  participant WS as workshop/save.js
  participant Save as game/save.js
  User->>Create: data-act="start"
  Create->>State: game.create(draft)
  State->>State: baseGame + race/spec stats + abilities
  State->>Inv: add starter kit
  State->>WS: createStarter()
  State->>State: set hp/energy from derived
  State->>State: collections.syncWorkshop()
  State->>Save: saveNow('create')
  State->>State: changed('create')
  Create->>Router: navigate home force
```

### 9.2 Создание меча

```mermaid
sequenceDiagram
  participant User
  participant WS as workshop screen
  participant Save as workshop/save.js
  participant Storage as storage.js
  User->>WS: catalog new
  WS->>Save: startNew()
  Save->>Storage: saveWorkshop(draft)
  User->>WS: select handle/emitter/crystal/hue
  WS->>Save: updateDraft(patch)
  Save->>Storage: saveWorkshop
  User->>WS: assemble
  WS->>Router: preview/editor
  User->>WS: save
  WS->>Save: commit(draft)
  Save->>Storage: saveWorkshop(swords)
  Save->>WS: collections.syncWorkshop
  Save->>WS: quests.progress('build')
```

### 9.3 Исследование и бой

```mermaid
sequenceDiagram
  participant User
  participant Planet as planet.js
  participant World as game/world.js
  participant Dialog as UI.dialog
  participant Battle as battle.js
  participant Combat as combat.js
  User->>Planet: explore(location)
  Planet->>World: explore(id)
  World->>World: energy -10, rewards, xp, quests, achievements
  World-->>Planet: outcomes + encounter?
  Planet->>Dialog: show outcomes
  User->>Dialog: В бой
  Dialog->>Router: navigate battle/enemy
  Battle->>Combat: start(enemy)
  Combat->>Combat: state, turn, rewards on victory
```

### 9.4 Покупка предмета

```text
click [data-act=buy]
 → UI delegated click
 → route actions.buy
 → economy.buy(itemId, 1)
 → inventory.add + addCredits(-total)
 → game.changed
 → debounced save
 → subscribed screen rerender
```

## 10. События и observable-модель

Есть две независимые системы:

| Система | Механизм | Фактические подписчики |
|---|---|---|
| `SW.events` | pub/sub по имени события | в runtime не найдено; события публикуются |
| `SW.game.subscribe` | массив listeners, вызывается из `game.changed` | `screens.watchGame` |

`SW.game.subscribe` — рабочий канал обновления экрана. `SW.events` — потенциальная точка интеграции обучения/аналитики, но без существующих подписчиков.

## 11. Модальные окна и уведомления

- `UI.dialog` — единый нативный modal dialog. `UI.confirm` — обёртка для destructive actions.
- Dialog хранит `dialogActions`, `dialogOnClose`, `dialogPrevFocus`.
- `dialogActions[i].onClick` может вернуть `false`, чтобы оставить dialog открытым (используется в rename и save-and-exit сценариях).
- `UI.toast(message, kind, ms)` виды: `success`, `danger`, `reward`, default dot.
- Toast появляются в `#toasts`, не блокируют игру.

## 12. Изображения и ресурсы

- Background экранов задаётся через CSS, преимущественно `--sw-art` и `background-image` в `game.css`.
- `U.url(assetPath)` нужен для корректного разрешения относительных `url()` внутри CSS-переменных: CSS резолвит относительно stylesheet, а не документа.
- Sword model собирает `<img>` из `parts.*.src` и inline styles с процентами.
- `UI.itemIcon`, `UI.enemySprite`, `UI.planetIcon` строят пути по категории/ID.
- `UI.locationArt` — fallback на `loc-forest.png`.
- `screens.locationBg` заменяет `/locations/loc-` на `/bg/loc-`.

## 13. Ошибки и защита

- `router.render` и lifecycle-хуки ловят исключения `leave`/`enter` и логируют их, чтобы shell не падал.
- `window.error` пишет `[SW] runtime error`.
- `game.load` при повреждённом JSON сохраняет `*.corrupt.<timestamp>` и работает без персонажа.
- `game.save.flush` при quota показывает toast и не теряет in-memory state.
- `workshop.guard` предотвращает уход из constructor/preview editor с `dirty` draft.

## 14. Наблюдаемые архитектурные ограничения

1. Порядок скриптов — неявный контракт; нет dependency manifest.
2. Глобальный namespace исключает tree-shaking и изоляцию.
3. Module-scope UI state переживает navigation и не сбрасывается при смене экрана.
4. `rerender()` не вызывает `enter`, поэтому логика, помещённая в `enter`, не повторится.
5. Шина событий не связана с UI; tutorial-хуки нужно добавлять осознанно.
6. Часть маршрутов (`preview/:id` без существующего меча) корректно показывает locked panel, но `preview/:id` ожидает корректный ID.
7. Legacy `js/app.js` не участвует в production bootstrap; любые выводы по нему не применимы к `index.html`.

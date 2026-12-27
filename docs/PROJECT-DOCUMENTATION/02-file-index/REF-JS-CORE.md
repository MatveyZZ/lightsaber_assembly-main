# Справочник: `js/core/`, `js/main.js`, `js/app.js`

## `js/core/namespace.js`

- Создаёт `window.SW`, `SW.version = '2.0.0'`.
- `SW.config` (`Object.freeze`): ключи хранилища, `maxSwords: 20`, `slotsPerPage: 4`,
  `saveDelay: 350`, `schemaVersion: 1`.
- `SW.util` (`U`): `esc`, `clamp`, `int`, `rand`, `chance`, `pick`, `weighted`, `uid`,
  `fmt`, `clone`, `parse`, `debounce`, `now`, `pct`, `title`, `url`, `sum`, `sortBy`,
  `storageAvailable`.
- `SW.events`: `on`, `off`, `once`, `emit`.

## `js/core/storage.js`

- Обёртки `readRaw/writeRaw`, `read/write/remove/keys`, `available`.
- `backup`, `preserveCorrupt`, `size`, `diagnostics`.
- `qualityFields`, `normalizeSword`, `normalizeDraft`.
- Мастерская: `loadWorkshop` (миграция `partsVersion`, remap `[0,1,0,2,4,3,0]`),
  `saveWorkshop`.
- Игра: `readGame`, `writeGame` (инкремент `meta.revision`).
- Экспорт/импорт: `exportAll`, `importAll`.
- Константы качества: `QUALITY_MAX_TIER = 4`, `QUALITY_MAX_ROLL = 9`.

## `js/core/ui.js`

- `ICONS` — 12×12 пиксельные иконки (SVG-прямоугольники): `home`, `user`, `galaxy`,
  `compass`, `bag`, `hammer`, `flask`, `star`, `scroll`, `trophy`, `grid`, `gear`, `sword`,
  `coin`, `heart`, `energy`, `shield`, `lock`, `close`, `left`, `right`, `plus`, `check`,
  `play`, `map`, `planet`, `talk`, `eye`, `skull`, `arrow`, `bolt`, `heal`, `wave`, `blade`,
  `flame`, `target`, `dot`.
- `icon`, `assetIcon`, `metal`, `bar`, `panel`, `chip`, `lockNote`, `rarity`, `rarityName`.
- Ресурсы: `portrait`, `enemySprite`, `planetIcon`, `locationArt`, `itemIcon`.
- `dialog`, `dialog.close`, `dialog.isOpen`, `dialog.error`, `confirm`.
- `toast(message, kind, ms)`.
- `NAV` — 12 пунктов дока; `shell.render()`, `dockSheet`, `back`, `init`.
- `UI.back()` использует `parentPath` (иерархия экранов, не история браузера).

## `js/core/audio.js`

- `THEMES`: `menu` (72 BPM), `workshop` (84), `planet` (60), `battle` (108).
- `theme(name)`, `load`, `init`, `apply`, `setVolume`, `toggleMute`.
- `click()`, `swing(intensity)`, `clash(kind)`, `hit(kind)`, `parry()`, `ability()`,
  `victory()`, `defeat()` — синтез через `burst`/осцилляторы; троттлинг `clash`/`hit`.
- `hum(true/false)`, `humActive()` — треугольный осциллятор 95 Гц.
- `suspend()/resume()` — пауза в скрытой вкладке.
- Нет аудиофайлов; всё генерируется Web Audio API.

## `js/core/router.js`

- `compile(pattern)`, `add`, `match`, `navigate`, `parse`, `start`, `refresh`, `rerender`, `render`.
- Поддержка `:param`, `guard`, `leave/enter/afterRender`, `actions`, `onInput/onChange`.
- Подробно — [`../01-architecture/ROUTING.md`](../01-architecture/ROUTING.md).

## `js/main.js`

- `SW.settings`: `data { reducedMotion, bigUi }`, `load/persist/apply`, ключ `saber-workshop.prefs`.
- `boot()`: см. [`../01-architecture/BOOT-SEQUENCE.md`](../01-architecture/BOOT-SEQUENCE.md).
- `applyAudioTheme()`: тема музыки по маршруту.
- `initSceneMotion()`: параллакс и `sw2-enter`, отключение при `prefers-reduced-motion`.
- Тост первого запуска.

## `js/app.js` (не подключён)

- Монолитная ранняя версия (121 строка): своя маршрутизация, рендер меча, аудио, диалоги.
- Не включена в `index.html`. Функции перенесены в `js/workshop/model.js`,
  `js/core/audio.js`, `js/core/ui.js`.
- Статус: кандидат на удаление; упоминается только для полноты индекса.

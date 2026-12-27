# Пространство имён `window.SW`

Единственная глобальная переменная приложения (кроме `js/app.js`, который не подключён).
Создаётся в `js/core/namespace.js`.

## Верхний уровень

| Свойство | Где создаётся | Назначение |
|---|---|---|
| `SW.version` | `core/namespace.js` | `'2.0.0'` |
| `SW.config` | `core/namespace.js` | Замороженная конфигурация (`Object.freeze`) |
| `SW.util` (`U`) | `core/namespace.js` | Утилиты |
| `SW.events` | `core/namespace.js` | Шина событий |
| `SW.storage` | `core/storage.js` | Адаптер `localStorage` |
| `SW.ui` | `core/ui.js` | Иконки, бары, панели, диалоги, тосты, HUD/док |
| `SW.audio` | `core/audio.js` | Web Audio: музыка, клики, бой, гул клинка |
| `SW.router` | `core/router.js` | Hash-роутер |
| `SW.data` | `data/*.js` | Справочники и таблицы |
| `SW.game` | `game/*.js` | Состояние и игровые системы |
| `SW.workshop` | `workshop/model.js`, `workshop/save.js` | Рендер модели меча, CRUD мечей |
| `SW.combat` | `combat/*.js` | Боевые движки и подсистемы |
| `SW.settings` | `main.js` | Настройки интерфейса (`reducedMotion`, `bigUi`) |

## `SW.config`

```js
{
  workshopKey: 'sword-workshop.v2',
  gameKey: 'saber-workshop.game.v1',
  legacyBackupKey: 'sword-workshop.v2.before-five-parts',
  backupSuffix: '.backup',
  corruptSuffix: '.corrupt.',
  maxSwords: 20,
  slotsPerPage: 4,
  saveDelay: 350,
  schemaVersion: 1,
  version: '2.0.0'
}
```

## `SW.util` (`U`)

| Функция | Поведение |
|---|---|
| `esc(value)` | Экранирование `& < > " '` для HTML |
| `clamp(value, min, max)` | Числовой clamp; нечисловое → `min` |
| `int(value, min, max)` | `Math.round(clamp(...))` |
| `rand(min, max)` | Целое в `[min, max]` |
| `chance(p)` | `Math.random() < p` |
| `pick(list)` | Случайный элемент или `null` |
| `weighted(entries)` | Взвешенный выбор по парам `[значение, вес]` |
| `uid(prefix)` | `crypto.randomUUID()` с префиксом или fallback `Date.now().toString(36)` |
| `fmt(value)` | Целое с пробелами-разделителями тысяч |
| `clone(value)` | Глубокий клон через JSON (fallback — исходное) |
| `parse(text, fallback)` | `JSON.parse` с fallback |
| `debounce(fn, delay)` | Отложенный вызов |
| `now()` | `new Date().toISOString()` |
| `pct(current, max)` | Процент 0..100 (0 при `max <= 0`) |
| `title(value)` | Первая буква заглавная |
| `url(assetPath)` | Абсолютный URL относительно `document.baseURI` |
| `sum(list, key)` | Сумма чисел или поля |
| `sortBy(list, key, dir)` | Копия списка, сортировка по ключу/функции, `'desc'` |
| `storageAvailable()` | Проверка записи в `localStorage` |

## `SW.events`

`on(name, handler)` → функция отписки; `off`; `once`; `emit(name, payload)`.
Обработчики вызываются в `try/catch`.

## `SW.storage`

- `readRaw/writeRaw`, `read/write/remove/keys`, `available`.
- `backup(key, tag)`, `preserveCorrupt(key, raw)`, `size(key)`, `diagnostics()`.
- Мастерская: `qualityFields`, `normalizeSword`, `normalizeDraft`, `loadWorkshop`, `saveWorkshop`.
- Игра: `readGame`, `writeGame`.
- Экспорт/импорт: `exportAll`, `importAll`.
Подробно — [`../04-details/SAVE-FORMATS.md`](../04-details/SAVE-FORMATS.md).

## `SW.ui`

- Иконки: `icon(name, cls)` (SVG 12×12 из `ICONS`), `assetIcon(n, label, action, extra)`.
- Элементы: `metal`, `bar`, `panel`, `chip`, `lockNote`, `rarity`, `rarityName`.
- Ресурсы: `portrait(player)`, `enemySprite(id)`, `planetIcon(id)`, `locationArt(loc)`, `itemIcon(item)`.
- Диалоги: `dialog(options)`, `dialog.close()`, `dialog.isOpen()`, `dialog.error(text)`, `confirm(...)`.
- `toast(message, kind, ms)` — `success`, `danger`, `reward`, иначе нейтральный.
- Оболочка: `shell.render()`, `dockSheet(force)`, `back()`, `init()`.

## `SW.audio`

- `settings` (`music`, `sound`, `ambient`, `lastMusic`, `lastSound`, `lastAmbient`).
- `THEMES` (`menu`, `workshop`, `planet`, `battle`), `theme(name)`.
- `init()`, `load(settings)`, `apply()`, `setVolume(key, value)`, `toggleMute(key)`.
- `click()`, `swing(intensity)`, `clash(kind)`, `hit(kind)`, `parry()`, `ability()`,
  `victory()`, `defeat()`.
- `hum(true/false)`, `humActive()`, `suspend()`, `resume()`.
Подробно — [`../05-ui/AUDIO.md`](../05-ui/AUDIO.md).

## `SW.router`

`add(pattern, def)`, `match(path)`, `navigate(path, options)`, `parse()`, `start()`,
`refresh()`, `rerender()`, `render()`, поля `routes`, `current`, `currentDef`, `params`,
`guard`, `started`. Подробно — [`ROUTING.md`](ROUTING.md).

## `SW.settings` (`main.js`)

`data: { reducedMotion, bigUi }`, `load()`, `persist()`, `apply()`. Ключ
`saber-workshop.prefs`.

## `SW.data`

`parts`, `items`, `workshop`, `world`, `progress`, `explore`, `story`, `activities`;
хелперы `SW.data.item(id)`, `SW.data.recipe(id)` и вложенные `planet()`, `location()`,
`enemy()`, `npc()`, `faction()`, `planetLocations()`, `skill()`, `quest()`,
`achievement()`, `companion()`, `challenge()`, `tip()`. См. [`../02-file-index/REF-JS-DATA.md`](../02-file-index/REF-JS-DATA.md).

## `SW.game`

`state`, `data`, `active`, `subscribe`, `changed`, `set`, `load`, `create`, `reset`,
`has`, `flag`, `rep`, `repLevel`, `day`, `normalize`, `addCredits`, `addXp`, `addStat`,
`heal`, `restore`, `unlockPlanet`, `unlockRecipe`, `modsFor`, `addMod`, `removeMod`,
`visitPlanet`, `recordBattle`, `xpToNext`, `baseStats`, `defaultState`.
Подсистемы: `derived`, `quality`, `upgrades`, `orders`, `save`, `inventory`, `economy`,
`crafting`, `quests`, `progress`, `collections`, `world`, `explore`, `ship`, `codex`,
`story`, `minigames`, `survival`, `challenges`, `guide`.

## `SW.workshop`

`model.sprite`, `model.beamProfile`, `model.render(sword, options)`;
`save` (CRUD мечей; см. `../03-systems/WORKSHOP-CONSTRUCTOR.md`).

## `SW.combat`

`state`, `physics`, `ai`, `abilities`, `stances`, `effects`, `rewards`, `tutorial`,
`input`, `realtime`, а также пошаговый движок (`combat.js`). См.
[`../03-systems/COMBAT-SYSTEM.md`](../03-systems/COMBAT-SYSTEM.md).

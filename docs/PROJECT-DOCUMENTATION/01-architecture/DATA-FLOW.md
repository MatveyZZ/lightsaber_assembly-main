# Потоки данных

## 1. Состояние игры

Единый объект: `SW.game.data` (дублируется в `SW.game.state.data` для совместимости).
Создаётся `baseGame()` в `js/game/state.js`, загружается `SW.game.load()`, меняется
функциями модулей. Полная схема — в [`../04-details/DATA-MODEL.md`](../04-details/DATA-MODEL.md).

## 2. Цикл изменения

```
действие игрока (data-act / data-nav / input)
        │
        ▼
обработчик экрана или game-модуля
        │  мутирует SW.game.data
        ▼
SW.game.changed(reason)
        ├─ SW.game.save.schedule()  → debounce 350 мс → SW.storage.writeGame()
        └─ подписчики SW.game.subscribe(fn) → fn(data, reason)
        │
        ▼
экран решает, перерисовать ли себя (SW.router.rerender/refresh)
```

- `SW.game.changed()` вызывает `save.schedule()` и всех подписчиков в `try/catch`.
- `SW.game.save.schedule()` ставит таймер `SW.config.saveDelay` (350 мс); `flush()` пишет
  состояние через `SW.storage.writeGame()`.
- `writeGame()` клонирует состояние, обновляет `meta.updatedAt` и увеличивает `meta.revision`,
  затем пишет JSON в `saber-workshop.game.v1`.
- `SW.game.save.saveNow(reason)` — немедленный flush (используется при создании персонажа).
- `SW.game.save.init()` добавляет flush на `pagehide` и `visibilitychange` (скрытие вкладки).

## 3. Событийная шина

`SW.events` (`js/core/namespace.js`): `on(name, handler)`, `off`, `once`, `emit`.
Используется для слабой связи. Известные события (по коду):

| Событие | Источник | Назначение |
|---|---|---|
| `calendar:day` | `game.day.next()` | Смена игрового дня |
| `player:levelup` | `game.addXp()` | Повышение уровня |
| `game:saved` | `game.save.saveNow()` | Уведомление о сохранении |
| `achievement:unlocked` | `game.progress.checkAchievements()` | Открытие достижения |
| `sword:mod` / `sword:mod-remove` | `game.addMod/removeMod` | Установка/снятие мода |
| `workshop:upgrade` | `game.upgrades.buy()` | Покупка улучшения мастерской |

> События не являются единственным механизмом: многие экраны вызывают модули напрямую и
> затем перерисовываются.

## 4. Сохранение мастерской

`SW.workshop.save` (`js/workshop/save.js`) — отдельный слой поверх `SW.storage`:
- читает/пишет `sword-workshop.v2` через `SW.storage.loadWorkshop/saveWorkshop`;
- список мечей (`swords`), черновик (`draft`), аудио (`audio`), `partsVersion: 3`;
- CRUD: создание, сохранение, переименование, удаление, разборка, стартовый меч;
- валидация имени 3–20 символов, уникальность имени (без учёта регистра), лимит
  `SW.config.maxSwords = 20`;
- `qualityRoll` фиксируется при создании меча и далее не меняется.

## 5. Синхронизация вкладок

`SW.game.save.init()` слушает `storage`:
- если изменился `SW.config.gameKey` и `meta.revision` нового состояния больше текущего,
  состояние подменяется (`SW.game.set(parsed)`), показывается тост
  «Состояние обновлено из другой вкладки», вызывается `SW.router.refresh()`.
- Записи без `meta` игнорируются.

## 6. Рендер

- `SW.router.render()`: `leave` предыдущего экрана → выбор `def` → `view(ctx)` → вставка в
  `#app` → `SW.ui.shell.render()` (HUD + док) → `def.enter(ctx)` → `scrollTop = 0`.
- `SW.router.rerender()`: перерисовка тела текущего экрана без `leave/enter`.
- `SW.router.refresh()` = `render()`.
- `SW.ui.shell.render()` строит HUD (портрет, имя, планета, HP/энергия/опыт, кредиты, «Назад»)
  и док (12 пунктов, группы, кнопка «Ещё» для узких экранов).

## 7. Ошибки и отказоустойчивость

- Подписчики `game.changed` и обработчики `SW.events` оборачиваются в `try/catch`.
- `window.error` пишет в консоль, но не останавливает приложение.
- Повреждённый JSON в `localStorage` сохраняется в ключ `.corrupt.<timestamp>`.
- Экспорт/импорт: `SW.storage.exportAll()` / `importAll(text)` с проверкой `app === 'saber-workshop'`,
  резервными копиями `before-import` и валидацией структуры.

# Архитектура новой боевой системы

> Документ Этапа 1. Изменений игрового кода нет.

## 1. Принципы

1. Новое — отдельный модуль, старое не удаляется и не ломается.
2. Ядро (физика, AI, правила боя) не зависит от DOM и Canvas и может тестироваться в Node.
3. Рендер и ввод — тонкие адаптеры поверх ядра.
4. Один активный движок на один бой; гарантированная очистка при `leave`.
5. Сохранения не меняются; в `localStorage` попадают только итоги боя через существующие API.
6. Никаких новых зависимостей, сервера и сборщика.

## 2. Состав новых модулей

| Файл | Ответственность | Зависит от |
|---|---|---|
| `js/combat/physics.js` | Математика клинков: сегменты, скорости, импульсы, столкновения, траектории. Чистые функции и класс `SaberBody` | `SW.util` |
| `js/combat/input.js` | Pointer/клавиатура → намерение движения руки; захват меча; `pointerdown/move/up/cancel`; `setPointerCapture`; `touch-action` | `SW.util` |
| `js/combat/effects.js` | Пул частиц, искры, вспышки, след клинка, тряска, световые волны; буферный рендер | `physics` |
| `js/combat/ai.js` | Конечный автомат противника, профили, оценка ситуации, таймеры реакции | `physics`, данные врагов |
| `js/combat/abilities.js` | Описание способностей, условия доступности, применение эффектов в реальном времени | `SW.game.derived`, `SW.combat.ABILITIES` |
| `js/combat/realtime.js` | Игровой цикл `requestAnimationFrame`, фиксированный шаг, состояние боя, оркестрация, события | все выше |
| `js/combat/rewards.js` | Единый расчёт итогов боя (победа/поражение) с защитой от повторного начисления | `SW.game.*` |
| `js/screens/battle.js` | Переписывается: HTML-каркас арены, HUD, панель способностей, пауза, результат | `realtime` |
| `css/game.css` | Только новые классы арены; старые `.battle-*` не трогаем | — |

Пояснение по структуре: `physics.js`, `ai.js`, `abilities.js`, `effects.js` не знают про DOM. `realtime.js` знает про Canvas и время. `input.js` знает про Pointer Events. Это позволяет тестировать бои в Node без браузера.

## 3. Место в графе загрузки

Новые файлы подключаются в `index.html` после `js/combat/combat.js` и до `js/screens/battle.js`:

```html
<script src="js/combat/combat.js" defer></script>
<script src="js/combat/physics.js" defer></script>
<script src="js/combat/ai.js" defer></script>
<script src="js/combat/abilities.js" defer></script>
<script src="js/combat/effects.js" defer></script>
<script src="js/combat/rewards.js" defer></script>
<script src="js/combat/realtime.js" defer></script>
<script src="js/screens/battle.js" defer></script>
```

Порядок важен: `realtime.js` читает `SW.combat.ABILITIES` и `SW.data.world.enemyAbilities`.

Тот же список нужно добавить в `tools/smoke_test.js` (массив `scripts`), иначе Node-смоук не увидит модулей.

## 4. Пространство имён

```js
window.SW.combat.realtime = {
  state: null,                 // активный бой или null
  start: function (enemyId, options) {},
  stop: function (reason) {},
  pause: function () {},
  resume: function () {},
  isRunning: function () {},
  setAbilityTarget: function (index) {},
  useAbility: function (abilityId) {},
  subscribe: function (fn) {}  // обновления HUD, throttled
};
```

`SW.combat.state` (пошаговый бой) остаётся нетронутым. Реальный бой не пишет в `SW.combat.state`.

## 5. Состояние реального боя

```js
{
  id: 'battle-1734000000',
  enemyId: 'training-droid',
  enemy: { def, hp, hpMax, energy, energyMax, atk, def_, speed, ... },
  player: {
    hp, hpMax, energy, energyMax,
    hand: { x, y, vx, vy },            // рука игрока в координатах арены
    blade: { angle, angVel, length, ... },
    stance: 'idle' | 'attack' | 'block' | 'stagger' | 'recover',
    statuses: {}
  },
  enemyFighter: { x, y, vx, hand, blade, stance, cooldowns, statuses },
  phase: 'intro' | 'duel' | 'paused' | 'victory' | 'defeat' | 'flee',
  time: 0,
  settled: false,                      // награды начислены
  cooldowns: {},                       // перезарядки способностей игрока
  log: [],
  events: []                           // для UI и тестов
}
```

Координаты — виртуальная сетка арены `ARENA_W = 960`, `ARENA_H = 540` (16:9). Рендер масштабирует её в Canvas с учётом DPR и размеров контейнера. Физика работает только в виртуальных координатах, поэтому результат не зависит от размера окна.

## 6. Жизненный цикл

```mermaid
sequenceDiagram
  participant Router
  participant Battle as screens/battle.js
  participant RT as combat.realtime
  participant Loop as rAF loop
  Router->>Battle: enter(ctx)
  Battle->>Battle: build arena DOM + canvas
  Battle->>RT: start(enemyId)
  RT->>RT: read derived stats, build fighters
  RT->>Loop: requestAnimationFrame
  Loop->>Loop: fixed step update (1/120 s)
  Loop->>Battle: onHud (throttled 10 Hz)
  Loop->>RT: victory/defeat
  RT->>RT: rewards.settle() once
  Router->>Battle: leave()
  Battle->>RT: stop('leave')
  RT->>Loop: cancelAnimationFrame
  RT->>RT: clear timers, listeners, particles
```

Правила:

1. `start()` первым делом вызывает `stop('restart')`, чтобы исключить два цикла.
2. `stop()` отменяет RAF, чистит `setTimeout`, снимает слушатели Pointer/keyboard, обнуляет пулы частиц, сбрасывает `state = null`.
3. `leave()` в `battle.js` вызывает `SW.combat.realtime.stop('leave')`.
4. `visibilitychange` → `pause()`; `blur` окна → `pause()`; возврат → `resume()` только если пауза была боевой.
5. После `settled` физика останавливается, но арена продолжает рисовать сцену победы/поражения.
6. `rerender()` не должен ломать бой: `view()` рисует только каркас и не пересоздаёт Canvas, если бой активен (проверка по `data-arena-live`).

## 7. Обновление HUD без пересоздания DOM

Проблема: `screens.watchGame()` вызывает `router.rerender()` на каждый `game.changed`, что уничтожит Canvas.

Решение: экран боя не использует `watchGame()`. Он:

- создаёт DOM один раз в `enter`;
- получает обновления через `realtime.subscribe(fn)`;
- обновляет только значения полос и текста (`el.style.width`, `el.textContent`);
- сам вызывает `SW.game.changed('combat-tick')` не чаще 4 раз в секунду, чтобы HUD в шапке и отложенное сохранение не захлёбывались.

Изменение HP игрока внутри боя пишется напрямую в `SW.game.data.vitals.hp` с клампом по `derived.player().hpMax` и помечается как грязное сохранение. Это совместимо с существующей моделью: `game.save.schedule()` вызывается из `game.changed`.

## 8. Интеграция с маршрутом

Маршрут `battle/:enemyId` сохраняется полностью: тот же URL, те же кнопки результата, тот же `SW.router.navigate('planet/...')` и `battle/<id>` с `force`.

Новое: `className: 'app game-app arena-app'`, чтобы включить режим «без прокрутки» только для боя.

Проверки в `enter`:

- нет персонажа → `lockedPanel`;
- `SW.combat.start` не вызывается; вместо него `realtime.start(enemyId)`;
- если враг не найден → toast и возврат на планету (сохраняем текущее поведение).

## 9. Взаимодействие со старой системой

| Область | Решение |
|---|---|
| `SW.combat.state` и пошаговые функции | Остаются, не вызываются из нового экрана |
| `SW.combat.abilities()` | Используется как источник доступных способностей |
| `SW.combat.ABILITIES` | Источник cost/cd/mult; новые поля не добавляем, параметры реального времени лежат в `abilities.js` |
| `SW.combat.TACTICS` | Не используется в реальном времени; тактика заменяется стойками |
| Награды | Выносятся в `rewards.js`, общий для обоих режимов |
| `SW.game.recordBattle`, `quests.progress('kill')`, `progress.checkAchievements` | Вызываются из `rewards.js` ровно один раз |

## 10. Совместимость сохранений

- Новые ключи в `baseGame()` не добавляются.
- `combat.loadout.abilityIds` остаётся пустым, как сейчас; реальный бой не пишет туда.
- Схема `schemaVersion: 1` не меняется.
- Импорт/экспорт (`storage.importAll`) не затрагивается.
- Reset игры (`game.reset`) уже обнуляет `SW.combat.state`; нужно добавить сброс `SW.combat.realtime.state` — это единственная точка, где старый код требует правки.

Риск: `game.reset()` не остановит цикл. Обязательная правка Этапа 3: `if (SW.combat.realtime) SW.combat.realtime.stop('reset')`.

## 11. Производительность

- Фиксированный шаг 1/120 с, максимум 5 подшагов на кадр, `deltaTime` клампится до 0.1 с.
- Пул частиц фиксированного размера (по умолчанию 220, при `reducedMotion` 80).
- Один Canvas, слои: фон → спрайты → клинки → частицы → вспышки.
- Нет теневых фильтров на каждый кадр; свечение — через `globalCompositeOperation = 'lighter'` и градиенты.
- `image-rendering: pixelated` для спрайтов; Canvas масштабируется с `Math.min(devicePixelRatio, 2)`.

## 12. Ошибки и защита

- Все вызовы из цикла обёрнуты так, чтобы ошибка не оставляла RAF живым без состояния.
- `window.error` уже логируется в `main.js`; добавляем только явный `stop()` при фатальной ошибке арены.
- Отсутствующий Canvas → fallback-сообщение, бой не стартует.
- `enemyAbilities[id]` может отсутствовать → fallback на `slash` (как сейчас в `combat.js`).

## 13. Что остаётся неизвестным

Требует проверки на Этапе 2:

1. Реальная задержка Pointer Events на мобильных и корректность `setPointerCapture`.
2. Ощущение «инерции» при конкретных значениях пружины руки.
3. Баланс урона при реальном темпе попаданий (шаговый бой был медленнее).
4. Поведение на устройствах с частотой 120 Гц.

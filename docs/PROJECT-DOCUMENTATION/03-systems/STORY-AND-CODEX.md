# Сюжет, спутники и кодекс

Модули: `js/game/story.js`, `js/game/codex.js`; данные: `js/data/story.js`.

## Кампания

- 9 заданий кампании (`SW.data.story.campaign`), одно из них — задание-концовка
  (`q-c-ending`).
- Задания кампании проходят через общий движок заданий (`quests.js`).
- Акт = `1 + число завершённых заданий кампании (без концовки)`, ограничение 1..5.
- `story.isCampaignComplete()` — завершена ли кампания (`q-c-ending`).

## Шкала стороны Силы

- `story.side` — −100..100; `story.changeSide(delta)`; `story.sideLabel()` — текст.
- Влияет на концовку и события.

## Выборы

- 5 ключевых выборов (`choices`), у каждого `options [{ id, side, rep, flag, ... }]`.
- `choiceAvailable(choiceId)` — активно задание кампании, чей этап содержит цель
  `story-choice` с данным id, и цель не достигнута.
- `choose(choiceId, optionId)`:
  - фиксирует выбор (`story.choices[choiceId] = true`);
  - применяет `side`, `rep`, `flag`;
  - финальный выбор (`c5-final`) фиксирует концовку и записывает в кодекс;
  - продвигает задание (`quests.progress('story-choice', choiceId, 1)`);
  - некоторые выборы дают чертежи (`addBlueprint`).
- `availableChoices()` — список доступных выборов.

## Чертежи

- `story.blueprints` (0..99); `addBlueprint(qty)` — для задания акта V
  (`collect-blueprints`).

## Спутники

- 4 спутника (`companions`), у каждого `bonuses` (`loot`, `explore`, `xp`, `travel`,
  `event`, `minigame`, `shield`).
- Открытие по флагам сюжета (`syncUnlocks`), вызывается после выборов/заданий.
- `setCompanion(id)` / `activeCompanion()` / `companionBonus(key)`.
- `eventBonus() = travel + event`.

## Концовки

- 4 концовки (`endings`): `ending-light`, `ending-dark`, `ending-free`, `ending-tech`.
- `story.ending()` — выбранная концовка; `suggestedEnding()` — подсказка по шкале стороны
  и репутации:
  - `side >= 40 && rep.order >= 40` → light;
  - `side <= -40 && rep.syndicate >= 40` → dark;
  - все репутации ≤ 20 → free;
  - иначе → tech.

## Кодекс (`codex.js`)

- Категории записей: `enemy`, `place`, `poi`, `dungeon`, `item`, `planet`, `quest`,
  `companion`, `ending`, `sword`, `achievement` и др.
- `codex.add(id, category, name)` — добавление записи (идемпотентно).
- `codex.has(id)`, `codex.list(category)`, `codex.count()`, `codex.sync()`.
- Записи создаются автоматически: побеждённые враги, посещённые места, POI, подземелья,
  спутники, концовки и т. д.
- Экран `codex` показывает прогресс по категориям.

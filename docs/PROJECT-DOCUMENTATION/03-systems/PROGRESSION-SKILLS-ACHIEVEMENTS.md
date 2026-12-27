# Прогресс: уровни, навыки, задания, достижения, коллекции

Модули: `js/game/quests.js`, `js/game/progress.js`, `js/game/state.js`.
Данные: `js/data/progress.js` (`skillTrees`, `skills`, `quests`, `achievements`).

## Уровни и опыт

- `progression.level`, `progression.xp`.
- Порог уровня: `xpToNext(level) = round(100 * level^1.45)`.
- `addXp(amount)` — учёт расового бонуса `xp`, переходы уровней, `+2` очка характеристик и
  `+1` очко навыков за уровень, событие `player:levelup`, проверка достижений.

## Характеристики

`stats { strength, agility, endurance, focus, saber }` — очки характеристик тратятся на
экране профиля; каждый пункт повышает производные параметры (см. `DERIVED-STATS.md`).

## Навыки

- 6 деревьев: `saber`, `defense`, `speed`, `energy`, `craft`, `explore`.
- 24 навыка; у каждого `max`, `req {id, rank}`, `effects`, `desc`.
- Очки навыков тратятся через `progression.skillPoints`; доступность проверяет
  `derived.skillAvailable` и `derived.canBuySkill`.
- Эффекты навыков участвуют в расчётах: `skillEffect(key)` (см. `DERIVED-STATS.md`).

## Задания

- 8 заданий в `progress.quests` + 9 кампаний в `story.js`.
- Структура задания: `stages [{ objectives [{type, id, label, count}], rewards }]`,
  `requires`, `giver`, `failIf`.
- Типы целей: `collect`, `equip`, `craft`, `explore`, `poi`, `dungeon`, `dungeon-room`,
  `kill`, `story-choice`, `collect-blueprints` и др.
- `quests.progress(type, id, count)` — продвигает цели всех активных заданий; при
  завершении стадии применяет награды (`applyRewards`): `xp`, `credits`, `items`,
  `unlockRecipe`, `unlockPlanet`, `flag`, `rep`, `startQuest`.
- Статусы: `unavailable`, `available`, `active`, `completed`, `failed`.
- Провал: `quests.fail(id, reason)`; автопроверка `checkFailure()` (например, падение
  репутации).
- Задания выдаются NPC (`quests.availableFor(npcId)`).

## Достижения

- 22 достижения (`progress.achievements`), у каждого `cond` и `reward`.
- `progress.metrics()` — сводные метрики (уровень, кредиты, победы, коллекции и т. д.).
- `checkAchievements()` — проверяет условия; при разблокировке: награда (кредиты/опыт),
  тост, событие `achievement:unlocked`, запись в `achievements.unlocked`.
- Защита от рекурсии (`checking`).

## Коллекции

- 7 коллекций: мечи, детали, кристаллы, предметы, враги, планеты, локации.
- `collections.syncWorkshop()` — синхронизация мечей/деталей/кристаллов из каталога.
- `collections.progress(kind)` — прогресс (коллекция/итого).
- Записи создаются автоматически при получении предметов/посещении локаций/победах.

## События

`player:levelup`, `quest:start`, `quest:stage`, `quest:completed`, `quest-fail`,
`achievement:unlocked`, `game:changed`.

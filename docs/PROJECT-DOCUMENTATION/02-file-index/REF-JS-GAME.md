# Справочник: `js/game/`

20 модулей. Все регистрируются в `SW.game.*` или в подпространствах `SW.game.<name>`.

| Модуль | Назначение |
|---|---|
| `state.js` | Состояние: `baseGame()`, `load`, `create`, `reset`, нормализаторы 12+ секций, `changed`, `subscribe`, `day`, `rep`, `addCredits/addXp/addStat`, `addMod/removeMod`, `visitPlanet`, `recordBattle` |
| `quality.js` | Расчёт очков качества меча (`MAX = 87`), ступени, бросок `0..9` |
| `upgrades.js` | 7 улучшений мастерской × 3 уровня; `masterLevel`, `cost`, `canBuy`, `buy`, `value`, `sellMult`, `supplyMult`, `summary` |
| `orders.js` | Заказы: предложения, приём/отказ/сдача/просрочка, репутация мастерской, постоянные клиенты, поставщик |
| `derived.js` | Производные характеристики: `skillEffect`, `raceBonus`, `player()`, `sword()`, `modSlots`, `combatStats` |
| `save.js` | Debounce-сохранение (`schedule`, `flush`, `saveNow`, `init`), синхронизация вкладок |
| `inventory.js` | Инвентарь: добавление/удаление/подсчёт, экипировка, вместимость |
| `economy.js` | Торговля: цены покупки/продажи, лавки NPC, скидки |
| `crafting.js` | Крафт по рецептам, бонусные результаты, разборка предметов |
| `quests.js` | Задания: стадии, цели, прогресс, награды, провал |
| `progress.js` | Достижения (`checkAchievements`, `metrics`), коллекции (`collections.syncWorkshop`, `progress`) |
| `world.js` | Перелёты, исследование локаций, отдых, смена игрового дня |
| `explore.js` | POI, подземелья (детерминированная генерация), погода, время суток |
| `ship.js` | Корабль: 5 улучшений × 3 уровня, перелёты, события в пути |
| `codex.js` | Кодекс: `add`, `has`, `list`, `count`, `sync` |
| `story.js` | Сюжет: акты, шкала стороны, выборы, спутники, концовки |
| `minigames.js` | Мини-игры: запуск, результаты, дневной лимит наград (6/день) |
| `survival.js` | Выживание: волны, 3 сложности, лимит наград |
| `challenges.js` | Испытания: `status`, `progressOf`, `list`, `claim` |
| `guide.js` | Советы: `isSeen`, `markSeen`, `tipsFor`, `maybeTip`, `list`, `unseenCount` |

## Ключевые функции по модулям

### `state.js`

- `baseGame()` — полный дефолт состояния (`schemaVersion: 1`, `meta`, `player`,
  `progression`, `vitals`, `inventory`, `mods`, `crafting`, `quests`, `npcs`, `galaxy`,
  `exploration`, `combat`, `achievements`, `collections`, `reputation`, `orders`,
  `workshopUp`, `calendar`, `poi`, `dungeons`, `ship`, `journey`, `story`, `codex`,
  `minigames`, `survival`, `challenges`, `guide`, `flags`, `ledger`).
- Нормализаторы: `normalizeOrders`, `normalizeWorkshopUp`, `normalizeCalendar`,
  `normalizePoi`, `normalizeDungeons`, `normalizeShip`, `normalizeJourney`, `normalizeStory`,
  `normalizeCodex`, `normalizeMinigames`, `normalizeSurvival`, `normalizeChallenges`,
  `normalizeGuide`; экспортируются в `game.normalize`.
- `game.load()` — чтение, fallback на дефолты, нормализация.
- `game.create(options)` — раса/специализация/портрет, стартовый набор (medkit, scrap,
  fiber, chem, crystal-shard, durasteel), стартовый меч, расчёт HP/энергии.
- `game.reset()` — остановка боя, гула, очистка `localStorage`.
- `game.day.current()/next()` — игровой день (растёт от исследования, перелёта, отдыха,
  крафта); событие `calendar:day`.
- `game.addXp(amount)` — учёт расового бонуса `xp`, уровни, `+2` очка характеристик и
  `+1` очко навыков за уровень, событие `player:levelup`, проверка достижений.
- `game.addCredits(amount, reason)` — журнал `ledger` (до 60 записей).
- `game.addMod/removeMod` — модификации мечей, лимит слотов, событие `sword:mod`.
- `game.rep(factionId, delta)` — репутация −100..100; `repLevel` — текстовая ступень.

### `derived.js`

- `skillEffect` — суммарные эффекты навыков.
- `raceBonus` — расовые/специальные бонусы.
- `player()` — уровень, HP/энергия (максимумы), опыт, характеристики.
- `sword(id)` — статы меча с учётом качества (`statMult`), модов, расы/спека;
  крит и пробивание не масштабируются качеством.
- `modSlots(sword)` — слоты модификаций (базовые + навыки + улучшения мастерской).
- `combatStats()` — боевые параметры: щиты/орудия корабля, спутник.

### `quality.js`

- `MAX = 87`.
- Очки = детали (`PART_SCORE`) + навыки (`artificer × 8`, `crystal-lore × 5`) +
  инструмент × 0.5 + верстак (`bench`) + бросок `0..9`.
- 5 ступеней по порогам `0/18/34/50/68`.

### `upgrades.js`

- `TABLE = SW.data.workshop.UPGRADES`.
- `masterLevel() = clamp(floor(сумма уровней / 3), 1, 7)`.
- `cost(id)` — кредиты и материалы за следующий уровень.
- `canBuy/buy` — проверка и покупка; событие `workshop:upgrade`.
- `sellMult() = 1 + value('showcase')`, `supplyMult() = 1 − value('storage')`.

### `orders.js`

- Лимит активных заказов: `2 + desk` (улучшение «Договорной стол»).
- Репутация мастерской 0..100, 4 ступени (`REP_TIERS`).
- Предложения фиксируются на день (`offersDay`).
- Приём/отказ/сдача/просрочка (−2 репутации).
- Постоянные клиенты после 3 сдач.
- Поставщик: 3 позиции/день, скидки по репутации (≤25%).

### `save.js`

- `schedule()` — debounce `SW.config.saveDelay` (350 мс).
- `flush()` — `SW.storage.writeGame`, обработка `quota`.
- `saveNow(reason)` — немедленная запись, событие `game:saved`.
- `init()` — `pagehide`, `visibilitychange`, `storage` (revision).

### `progress.js`

- `metrics()` — сводные метрики для достижений.
- `checkAchievements()` — разблокировка, награды (кредиты/опыт), тост, событие
  `achievement:unlocked`; защита от рекурсии (`checking`).
- `collections.syncWorkshop()` — синхронизация коллекции мечей/деталей.
- `collections.progress(kind)` — прогресс коллекций.

### `world.js`

- Перелёты (стоимость кредитов, день), исследование локаций (день + 1), отдых.
- События `calendar:day`.

### `explore.js`

- POI (`poi[locationId][poiId] = { at, done, count }`).
- Подземелья: детерминированная генерация комнат по seed; `dungeons[id]`.
- Погода и время суток.

### `ship.js`

- 5 улучшений × 3 уровня (engine, shields, nav, cargo, weapon).
- Бонусы: travel, shield, weapon, cargo, nav.
- События в пути (7), журнал (`journey.log`, до 20).

### `story.js`

- 5 актов, шкала стороны −100..100, выборы (`choices`), 4 спутника, 4 концовки.

### `minigames.js`

- 4 мини-игры, `best`, `plays`, дневной лимит наград 6/день (`day`, `count`).

### `survival.js`

- Волны, 3 сложности, `best`, `runs`, лимит наград 6/день.

### `challenges.js`

- 10 испытаний; `status` → `unavailable/claimed/ready/in-progress`; `claim` выдаёт награду.

### `guide.js`

- 15 советов; `maybeTip(screen)` возвращает первый непросмотренный совет.

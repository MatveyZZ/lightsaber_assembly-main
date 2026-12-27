# Справочник: `js/data/`

Все файлы регистрируются в `SW.data` и не зависят от игровых модулей.

## `js/data/parts.js`

- `styles = ['steel','copper','neon','obsidian','frost']`.
- `handles` (5), `emitters` (5), `crystals` (7: diamond, prism, needle, quartz, rhombus, twin, classic).
- Геометрия: `handleGeometry`, `emitterGeometry`, `nozzleGeometry` (значения зафиксированы).
- Статы: `handleStats`, `emitterStats`, `crystalStats` (damage, speed, crit, pierce, energy,
  stability, effect).
- Пути: `assets/parts/handle-<style>-pixel.png`, `emitter-<style>-pixel.png`,
  `assets/parts/part-<8..14>.png`.

## `js/data/items.js`

- `list` — 40+ предметов: `material`, `crystal`, `component`, `consumable`, `armor`,
  `tool`, `artifact`, `key`, `mod`.
- Поля: `id`, `name`, `cat`, `rarity`, `price`, `icon`, `desc`, `effect`/`stats`/`mod`.
- `recipes` — 18 рецептов (`r-alloy`, `r-power-cell`, `r-medkit`, `r-focus-lens`,
  `r-saber-core`, `r-stim`, `r-energy-cell`, `r-armor-pad`, `r-scout-vest`, `r-tool-kit`,
  6 модов, `r-scanner`, `r-repair-kit`).
- Хелперы: `byId`, `recipeById`, `SW.data.item(id)`, `SW.data.recipe(id)`.

## `js/data/workshop.js`

- `QUALITY` — 5 ступеней (пороги очков 0/18/34/50/68; `statMult`, `priceMult`, `extraSlots`).
- `PART_SCORE` — вклад деталей в очки качества (handle/emitter/crystal).
- `UPGRADES` — 7 улучшений мастерской × 3 уровня (`bench`, `light`, `tools`, `lab`,
  `storage`, `showcase`, `desk`), `cost`, `mats`, `req`, `values`.
- `MASTER_MAX = 7`.
- `CLIENT_TYPES` — 6 категорий заказчиков (вес, награда, `minRep`, `minQuality`).
- `ORDER_TEMPLATES` — 5 шаблонов заказов (base, days, req).
- `ORDER_REWARD_POOL`, `REP_TIERS` (4), `SUPPLY` (3 пула), `SUPPLY_RULES`
  (`perDay: 3`, скидки 5%/10%, максимум 25%).
- `DISMANTLE_MAP` — возврат материалов при разборке; `dismantleOf(cat, index)`.
- `COMPAT_RULES = []` (совместимость деталей пока unrestricted).
- Хелперы: `supplyPool`, `supplyTierOf`, `clientType`, `orderTemplate`, `repTier`,
  `upgrade`, `qualityTier`.

## `js/data/world.js`

- `races` (4): human, miraluka, zabrak, droid — `stats`, `bonus`, `hp`, `portraits`.
- `specs` (3): guardian, sentinel, consular — `stats`, `hp`, `energy`.
- `planets` (6): tython, dantooine, nar-shaddaa, ilum, korriban, citadel — ресурсы,
  локации, NPC, задания, `unlock`.
- `locations` (18): ресурсы, враги, NPC, `secret`.
- `enemyAbilities` (12): slash, heavy, beam, heal, shield, frenzy, drain, poison, snipe,
  push, lightning, guard.
- `enemies` (17): 4 класса (`normal`, `elite`, `boss`, а также `defensive`, `ranged`,
  `force`), 4 босса с `phases`.
- `factions` (3): order, syndicate, dominion.
- `npcs` (8): master-vehn, explorer-sana, trader-mira, syndicate-voss, engineer-kex,
  archivist-orn, officer-drave, droid-echo; у части — `shop.stock` и `dialogue`.
- Хелперы: `planet`, `location`, `enemy`, `npc`, `faction`, `planetLocations`.

## `js/data/progress.js`

- `skillTrees` (6): saber, defense, speed, energy, craft, explore.
- `skills` (24) — с `max`, `req`, `effects`, `desc`.
- `quests` (8): q-awakening, q-first-blade, q-crystal-hunt, q-lost-signal,
  q-syndicate-debt, q-forge-master, q-tomb-of-echoes, q-galaxy-map; стадии и награды.
- `achievements` (22) — условия `cond` и награды `reward`.
- Хелперы: `skillById`, `questById`, `achievementById`, `skill`, `quest`, `achievement`.

## `js/data/explore.js`

- `POI` — 28 точек интереса.
- 5 типов подземелий и 5 подземелий.
- 5 улучшений корабля (engine, shields, nav, cargo, weapon).
- 7 событий путешествий.
- 5 погодных условий, 4 фазы суток.

## `js/data/story.js`

- 9 заданий кампании, 5 ключевых выборов, 4 концовки, 4 спутника.
- Хелпер: `companion(id)`, `endings`.

## `js/data/activities.js`

- 4 мини-игры, 10 испытаний (`challenges`), режим выживания, 15 советов (`tips`).
- Хелперы: `challenge(id)`, `tip(id)`.

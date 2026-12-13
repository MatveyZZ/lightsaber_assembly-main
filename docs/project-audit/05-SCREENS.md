# Экраны и маршруты

## 1. Сводная таблица маршрутов

| # | Route | Файл | Shell | Основные данные |
|---|---|---|---|---|
| 1 | `home` | `js/screens/home.js` | да | `game.data`, workshop catalog, quests, achievements |
| 2 | `create` | `js/screens/home.js` | да | `data/world.races`, `specs`, module draft |
| 3 | `profile` | `js/screens/profile.js` | да | derived player/armor/tool/sword, reputation, records |
| 4 | `galaxy` | `js/screens/galaxy.js` | да | `game.data`, `data/world.planets` |
| 5 | `planet` | `js/screens/planet.js` | да | current planet fallback |
| 6 | `planet/:planetId` | `js/screens/planet.js` | да | planet, locations, NPCs, boss, active quests |
| 7 | `inventory` | `js/screens/inventory.js` | да | inventory entries, workshop swords, mods |
| 8 | `catalog` | `js/screens/workshop.js` | да | workshop swords, derived last sword |
| 9 | `constructor/:step` | `js/screens/workshop.js` | **нет** | workshop draft, parts, derived sword |
| 10 | `preview/editor` | `js/screens/workshop.js` | **нет** | workshop draft, mods, inventory mods |
| 11 | `preview/:id` | `js/screens/workshop.js` | **нет** | stored sword by id, mods |
| 12 | `craft` | `js/screens/craft.js` | да | known recipes, inventory, credits, `craftUnlocked` |
| 13 | `skills` | `js/screens/skills.js` | да | skill trees, ranks, points |
| 14 | `quests` | `js/screens/quests.js` | да | active/available/completed quests |
| 15 | `achievements` | `js/screens/achievements.js` | да | achievement metrics and defs |
| 16 | `collections` | `js/screens/achievements.js` | да | game collections, workshop swords |
| 17 | `settings` | `js/screens/settings.js` | да | game save info, storage diagnostics, prefs |
| 18 | `dialogue/:npcId` | `js/screens/dialogue.js` | да | NPC definition and module dialogue node |
| 19 | `shop/:npcId` | `js/screens/dialogue.js` | да | NPC shop stock, inventory, credits |
| 20 | `battle/:enemyId` | `js/screens/battle.js` | да | `SW.combat.state`, derived combat stats |

Неизвестный hash → fallback на `home` в `router.render`.

## 2. Схема переходов

```mermaid
flowchart TD
  HOME[home] --> CREATE[create]
  HOME --> CATALOG[catalog]
  HOME --> GALAXY[galaxy]
  HOME --> PROFILE[profile]
  HOME --> INV[inventory]
  HOME --> CRAFT[craft]
  HOME --> SKILLS[skills]
  HOME --> QUESTS[quests]
  HOME --> ACH[achievements]
  HOME --> COL[collections]
  HOME --> SET[settings]
  HOME --> PLANET[planet/:id]
  CREATE --> HOME
  GALAXY --> PLANET
  GALAXY --> HOME
  PLANET --> GALAXY
  PLANET --> DIALOGUE[dialogue/:npc]
  PLANET --> BATTLE[battle/:enemy]
  PLANET --> QUESTS
  DIALOGUE --> PLANET
  DIALOGUE --> SHOP[shop/:npc]
  SHOP --> DIALOGUE
  BATTLE --> PLANET
  CATALOG --> CONSTRUCTOR[constructor/:step]
  CONSTRUCTOR --> PREVIEW_ED[preview/editor]
  CONSTRUCTOR --> CATALOG
  PREVIEW_ED --> CATALOG
  PREVIEW_ED --> CONSTRUCTOR
  CATALOG --> PREVIEW_ID[preview/:id]
  PREVIEW_ID --> CATALOG
  PREVIEW_ID --> CONSTRUCTOR
  INV --> PREVIEW_ID
  INV --> CATALOG
  PROFILE --> PREVIEW_ID
  PROFILE --> CATALOG
  PROFILE --> INV
  CRAFT --> INV
  QUESTS --> DIALOGUE
```

Все экраны кроме `constructor` и `preview` показывают HUD и dock. У `planet`, `galaxy`, `battle` и других стандартных экранов один `[data-nav]`-слой; у workshop-экранов есть дополнительный `ws-bar`.

## 3. Главная — `home`

Файл: `js/screens/home.js`. Class: `app game-app hub-app`, shell включён.

### Состояние без персонажа

Показывается hero-блок: заголовок, короткое описание, две кнопки:

- «Новый персонаж» → `data-nav="create"`;
- «Открыть мастерскую» → `data-nav="catalog"`.

Есть informational note про хранение прогресса и совместимость старых мечей.

### Состояние с персонажем

Данные: derived player, current planet, active quests, locations текущей планеты, equipped sword.

Интерактив:

| Элемент | Действие |
|---|---|
| «Продолжить» | `data-nav="planet/<current>"` |
| «Карта» | `data-nav="galaxy"` |
| 10 hub-карточек | profile / galaxy / inventory / catalog / craft / skills / quests / achievements / collections / planet |
| `loc-mini-card` | `data-nav="planet/<current>"`; конкретная локация не передаётся |
| HUD avatar | `data-nav="profile"` |

Изменения состояния: нет; экран только читает данные. Исключение — глобальный shell, который сам строит HUD.

Ограничения:

- HUD и dock остаются видимыми, поэтому hero и hub используют доступную область под них.
- Карточки всегда активны даже если нет персонажа? Нет: без персонажа экран возвращает только hero.
- `loc-mini-card` не открывает конкретную локацию, а ведёт на планету: это UX-упрощение, не баг логики.

## 4. Создание персонажа — `create`

Файл: `js/screens/home.js`. Shell включён.

### Данные

`createDraft` — module-scope: `{name:'Странник', race:'human', spec:'guardian', portrait:'', color:190}`. Значения сохраняются при уходе с экрана и возврате, пока не перезагружена страница.

### Интерактив

| Элемент | Handler | Эффект |
|---|---|---|
| name input | `onInput` `data-create="name"` | обновляет draft без rerender |
| color range | `onInput` `data-create="color"` | обновляет draft, swatch и tint портрета |
| race card | `data-act="race"` | смена расы, сброс портрета к первому портрету расы, rerender |
| spec card | `data-act="spec"` | смена специализации, rerender |
| portrait option | `data-act="portrait"` | смена портрета, rerender |
| «Начать приключение» | `data-act="start"` | валидация имени ≥ 2 символов; создание персонажа |
| «Назад» | `data-nav="home"` | возврат |

### Создание

`SW.game.create(createDraft)`:

- берёт выбранную расу/специализацию и их stat bonuses;
- выдаёт стартовую способность по specialization;
- выдаёт стартовый набор предметов;
- создаёт starter sword через `SW.workshop.save.createStarter()`;
- синхронизирует коллекции;
- сохраняет игру;
- вызывает `game.changed('create')`.

Если персонаж уже существует, `start` вызывает confirm «Начать заново?» и при подтверждении заменяет персонажа.

### Ограничения

- Имя ограничено `maxlength="20"` и проверяется по длине ≥ 2; пробельное имя отсекается.
- Расовые/спековые `hp`/`energy` бонусы учитываются в derived stats, но UI карточек показывает только stat-бонусы, не hp/energy.
- Портрет по умолчанию подставляется в `view`, если `createDraft.portrait` пуст.

## 5. Профиль — `profile`

Файл: `js/screens/profile.js`. Shell включён.

### Данные

derived player, race/spec, equipped sword stats, armor, tool, reputation, combat/quest/craft/exploration counters.

### Интерактив

| Элемент | Действие |
|---|---|
| `+` у характеристики | `data-act="stat"` → `game.addStat`, toast; при отсутствии очков — danger toast |
| «Открыть» у меча | `preview/<swordId>` |
| «Выбрать» без меча | `catalog` |
| «Инвентарь» для брони/инструмента | `inventory` |
| HUD avatar | `profile` (сам экран) |

Изменения состояния: только распределение `statPoints` через `game.addStat`. Сохранение отложенное.

Ограничения:

- Кнопка `+` показывается у каждой характеристики только при `statPoints > 0`; при нуле кнопок нет.
- Репутационная полоса строится как `value + 100` из 200; значение clamp’ится в `state.js` в диапазоне −100…100.
- `repLevel` имеет отдельную функцию `game.repLevel`, но профиль использует её; значения: Союзник/Друг/Знакомый/Нейтральный/Настороженный/Враг.

## 6. Галактика — `galaxy`

Файл: `js/screens/galaxy.js`. Shell включён.

### Данные

`game.data`, `data/world.planets`, derived `planetAvailable`, `visited`, `current`.

### Интерактив

| Элемент | Действие |
|---|---|
| «Перелететь» | `data-act="travel"` → `game.world.travel(id)` → `planet/:id` |
| «Подробнее» | `data-act="details"` → modal с описанием, локациями, NPC |
| «Текущая планета» | текст, не кнопка |
| locked planet | показывает `lock`+reason, без `data-act` |
| «Карта» в dock | повторный `galaxy` |

`travel`:

1. проверяет `planetAvailable`;
2. при необходимости вызывает `unlockPlanet`;
3. списывает `10 + danger*5` кредитов;
4. фиксирует visit и collection;
5. progress quest `travel`;
6. переходит на `planet/:id`.

Ограничения:

- Без персонажа возвращает `lockedPanel`.
- `details` показывает NPC только по `npc.planet`, а не по фактическому расположению; для нескольких локаций одной планеты это агрегированный список.
- Кнопка перелёта не показывает цену в карточке галактики, только в `planet` toolbar и диалогах; фактическая цена берётся из `world.travel`.

## 7. Планета — `planet` и `planet/:planetId`

Файл: `js/screens/planet.js`. Shell включён.

### Данные

planet, derived availability, locations, NPC, boss, derived player, active quests с giver на этой планете.

### Интерактив

| Элемент | Действие |
|---|---|
| «Перелететь (цена)» | `travel`, затем `planet/:id` |
| «Отдохнуть (15 кр.)» | `world.rest()`: восстановление при danger ≤ 2, иначе отказ |
| «Карта» | `galaxy` |
| «Босс: …» | confirm, затем `battle/<boss>` |
| «Исследовать (10 энергии)» | `world.explore`, результат в modal |
| NPC card | `dialogue/<npcId>` |
| quest-mini | `quests` |

### Исследование

`world.explore`:

- требует текущую планету и 10 энергии;
- увеличивает visits и collection;
- выдаёт 1–2 ресурса, кредиты, XP;
- один раз на локацию может выдать secret;
- quest progress `explore`;
- achievements check;
- с шансом `min(0.7, 0.18 + danger*0.07)` возвращает encounter.

Modal показывает outcomes; при encounter — кнопки «В бой»/«Отступить».

### Ограничения

- Если `!state.ok`, экран оборачивает `lockedPanel` в `.screen`.
- Исследование заблокировано, если игрок не на планете (disabled кнопка плюс проверка в `world.explore`).
- Отдых доступен только при `danger <= 2`; на Цитадели danger 0.
- Boss-кнопка показывается только если игрок на планете и boss найден по `planet` у enemy.
- NPC-кнопки показываются и disabled вне планеты.
- `active` quest list фильтруется по `giver.planet`, поэтому цепочки без NPC-giver не попадают в регион.

## 8. Инвентарь — `inventory`

Файл: `js/screens/inventory.js`. Shell включён.

### Локальное состояние

`viewState = {cat, sort, search, selected}` — module-scope, переживает уход с экрана.

### Категории

`all`, `sword`, `crystal`, `material`, `component`, `armor`, `tool`, `consumable`, `mod`, `artifact`, `key`.

### Интерактив

| Элемент | Действие |
|---|---|
| вкладка категории | смена `cat`, сброс выбранного |
| search input | `onChange` → `viewState.search` + rerender |
| sort select | `onChange` → `viewState.sort` + rerender |
| cell | выбор предмета или меча (`sword:<id>`) |
| «Использовать» | `inventory.use`, только consumable |
| «Экипировать» | armor/tool → `inventory.equip` |
| «Экипировать» у меча | `inventory.equipSword` |
| «Продать» | confirm и `economy.sell(uid,1)` |
| «Продать» у меча | confirm и `economy.sellSword` |
| «Разобрать» | confirm и `crafting.salvage` |
| «Установить» мод | `game.addMod`, требует слот и предмет |
| «Предпросмотр» | `preview/<id>` |

### Ограничения

- Capacity — число записей инвентаря, не суммарное количество.
- Stackable только `material`, `crystal`, `component`, `consumable`, `mod`; armor/tool/artifact/key создают отдельные стеки.
- `key` нельзя продать; `key` и `artifact` нельзя разобрать.
- Sword list в категории `sword` игнорирует search/sort (функция сразу возвращает workshop swords).
- Если выбранный предмет продан или разобран, `selected` сбрасывается.
- Установка мода доступна только при наличии `mod` в инвентаре и свободного слота.

## 9. Каталог — `catalog`

Файл: `js/screens/workshop.js`. Class `workbench`, shell включён.

### Данные

`workshop.save.list()`, `config.maxSwords=20`, `slotsPerPage=4`, derived stats последнего меча, `catalogPage`.

### Интерактив

| Элемент | Действие |
|---|---|
| «Новый меч» | `startNew`, при заполнении — modal; иначе `constructor/1` |
| rename icon | modal ввода имени |
| view icon | `preview/<id>` |
| delete icon | confirm, затем remove |
| empty slot new icon | `data-act="new"` |
| pagination prev/next | изменение `catalogPage`, rerender |
| `ws-bar` минимальная | у каталога нет дублирующих «Каталог/Хаб» |

### Ограничения

- Page clamp выполняется в `view`, но обработчики prev/next не clamp’ят значение; на границе кнопка `disabled`, поэтому фактическое зажатие зависит от disabled.
- После удаления меча каталог не пересчитывает `catalogPage`; при удалении последнего на странице возможен переход на пустую страницу до clamp в следующем `view`.
- `rename` валидирует 3–20 символов и уникальность имени.

## 10. Конструктор — `constructor/:step`

Файл: `js/screens/workshop.js`. Shell **выключен**.

### Шаги

1. рукоять;
2. эмиттер;
3. кристалл;
4. цвет.

### Локальное состояние

`workshop.save.offsets[step]` — карусель; `workshop.save.data.draft` — черновик. `draft.dirty` включается при выборе/изменении.

### Интерактив

| Элемент | Действие |
|---|---|
| step buttons 1–4 | `constructor/<step>` |
| previous/next part | сдвиг offsets, rerender |
| part card | `updateDraft`, rerender |
| hue range | `onInput`: draft.hue, dirty, persist, DOM update `--hue`/`--blade`/output |
| rename name button | modal |
| «Сохранить» | `commit`, toast, `catalog` |
| «Собрать меч» | `preview/editor` |
| «Каталог» в ws-bar | `catalog` (при наличии несохранённого draft сработает guard) |

### Ограничения

- Step ограничивается 1…4.
- Если draft отсутствует, `view` создаёт `fresh()`.
- Цветовой слайдер обновляет DOM без rerender, чтобы не терять drag; stats strip при этом не пересчитывается (stats от hue не зависят).
- Guard при уходе предлагает «Сохранить и выйти» / «Выйти» / «Отмена».
- `commit` требует валидное имя и свободный слот.

## 11. Предпросмотр — `preview/editor` и `preview/:id`

Файл: `js/screens/workshop.js`. Shell **выключен**.

### Режимы

- `editor` — работает с `workshop.save.data.draft`; есть «Сохранить».
- `:id` — работает с сохранённым sword по id; кнопка «Сохранить» отсутствует.

### Интерактив

| Элемент | Действие |
|---|---|
| «Включить/Выключить» | toggle `previewLit`, `audio.hum`, rerender |
| «Редактировать» | `save.edit(id)` или draft, `constructor/1` |
| «Сохранить» (editor) | `commit`, переход в `catalog` на страницу меча |
| rename | modal |
| «Установить» мод | `game.addMod` |
| «Экипировать меч» | `inventory.equipSword` |
| «Каталог» в ws-bar | `catalog` |

### Ограничения

- При отсутствии меча возвращается `lockedPanel('Меч не найден', ..., 'catalog')`.
- `previewLit` сбрасывается в `leave`.
- Отсутствие `id` у draft скрывает «Экипировать».
- Список доступных модов появляется только при наличии mod в инвентаре.

## 12. Крафт — `craft`

Файл: `js/screens/craft.js`. Shell включён.

### Локальное состояние

`filter` — module-scope; значения `all`, material, component, consumable, armor, tool, mod.

### Интерактив

| Элемент | Действие |
|---|---|
| filter tab | rerender |
| «Создать» | `crafting.craft(recipe.id)` |
| «Найти мастера» при закрытом craft | `dialogue/master-vehn` |
| «Инвентарь» | `inventory` |

### Логика

`crafting.craft` проверяет known/credits/inputs/space, списывает входы и credits, добавляет output + возможный бонус (skill `craft` и tool bonus), увеличивает `crafted`, progress quest `craft`, achievements, toast.

### Ограничения

- Показываются только known recipes.
- `known` стартово: 3 рецепта. `craftUnlocked` не блокирует базовые рецепты; он показывает notice и скрывает продвинутые? Нет: скрытие не реализовано — рецепт не будет доступен, пока не изучен через reward/unlock.
- Кнопка disabled, если `canCraft` false; title содержит reason.
- `craftUnlocked` flag выставляется квестом q-awakening / диалогом с мастером Веном.

## 13. Навыки — `skills`

Файл: `js/screens/skills.js`. Shell включён.

### Данные

6 деревьев, 24 навыка, ranks, availability, canBuy.

### Интерактив

| Элемент | Действие |
|---|---|
| «Изучить (1)» | `canBuySkill`, затем `skillPoints--`, `skills[id]++` |
| unlocked ability | push в `progression.abilities` и toast |
| disabled/max | кнопка disabled или «Максимум» |

### Ограничения

- Приобретение разрешено только при наличии requisites и points.
- Для ability-навыков запись abilities добавляется только один раз.
- `SW.game.changed('skill')` вызывает пересчёт и отложенное сохранение.
- Дерево показывает только визуальные requisites; неприобретённый prerequisite блокирует кнопку, но текст показывает имя требуемого навыка и ранг.

## 14. Задания — `quests`

Файл: `js/screens/quests.js`. Shell включён.

### Локальное состояние

`tab`: `active` | `available` | `completed`.

### Интерактив

| Элемент | Действие |
|---|---|
| tab | rerender |
| «Взять задание» | `quests.start(id)` |
| «К NPC» | `dialogue/<giver>` |

### Отображение

- active: stage, objectives с текущим/нужным count, reward text;
- available: giver, level requirement, причина блокировки;
- completed: дата выполнения.

### Ограничения

- Availability = `status === 'available'`, но кнопка старта появляется только если `requirements` пусты.
- Reward text не показывает все возможные награды: `unlockRecipe`, `unlockPlanet`, `rep`, `startQuest` отображаются как сокращения.
- Квесты с `failIf` существуют в данных, но `checkFailure` не вызывается; провал в реальной игре не срабатывает автоматически.

## 15. Достижения — `achievements`

Файл: `js/screens/achievements.js`. Shell включён.

### Данные

22 достижения, `progress.achievementList`, `metrics`.

### Отображение

- top stats: swords, wins, bosses, planets, quests, crafted, items, enemies, locations, crystals, mods, rep;
- карточки с прогресс-баром или датой открытия.

Интерактив: только навигация через shell; карточки не кликабельны.

### Ограничения

- `combo`-достижение показывает progress 0/1 до выполнения, затем 1/1.
- Даты форматируются `toLocaleDateString('ru')`.
- Награды выдаются только в `progress.checkAchievements`, а не при открытии экрана.

## 16. Коллекции — `collections`

Файл: `js/screens/achievements.js`. Shell включён.

### Локальное состояние

`colTab` — module-scope: swords, parts, crystals, items, enemies, planets, locations.

### Интерактив

| Элемент | Действие |
|---|---|
| tab с счётчиком | смена `colTab`, rerender |
| карточка | не кликабельна |

### Источники

- swords: workshop catalog;
- parts: `collections.parts`;
- crystals: parts crystals + crystal items из инвентаря;
- items: `collections.items`;
- enemies: `collections.enemies`;
- planets: `collections.planets`;
- locations: `collections.locations`.

### Ограничения

- Collection totals захардкожены частично: parts total = 10, crystals total = 10, тогда как crystals parts = 7 и crystal items = 2.
- Для parts показываются все handles/emitters; для crystals — все части плюс crystal items.
- Названия неизвестных записей скрываются как «Неизвестно», но арт некоторых записей виден всегда (parts/crystals показывают art независимо от `have`).

## 17. Настройки — `settings`

Файл: `js/screens/settings.js`. Shell включён.

### Блоки

1. Звук: music/sound rows, mute, range 0–100, number input.
2. Интерфейс: reduced motion, big UI.
3. Сохранения: game/swords/revision, save now, export, import, diagnostics, reset.

### Интерактив

| Элемент | Действие |
|---|---|
| mute | `audio.toggleMute`, persistAudio, sync row |
| volume slider/number | `audio.setVolume`, persistAudio, sync row |
| reduced motion | `settings.data`, apply, persist, toast |
| big UI | `settings.data`, apply, persist |
| «Сохранить сейчас» | `game.save.flush`, workshop persist, toast, rerender |
| «Экспорт» | JSON file download |
| «Импорт» | hidden file input, `storage.importAll`, workshop re-init, game load, `home` |
| «Сбросить прогресс» | confirm, `game.reset`, `home` |

### Ограничения

- `syncSoundRow` намеренно не делает rerender, чтобы не прервать drag.
- Импорт — глобальный `document.change` listener в этом файле; при повторном входе listener не дублируется, поскольку файл исполняется один раз.
- `reset-game` удаляет `saber-workshop.game.v1`, но не `sword-workshop.v2`.
- Diagnostics показывает ключи с backup/corrupt kinds.
- Экспорт содержит `app`, `version`, `exportedAt`, `workshop`, `game`; импорт валидирует `app` и основные структуры.

## 18. Диалог NPC — `dialogue/:npcId`

Файл: `js/screens/dialogue.js`. Shell включён.

### Локальное состояние

`node` — module-scope, сбрасывается в `enter` и `leave` на `root`.

### Данные

`data/world.npc`, `dialogue` graph, planet/location, faction color, `npc.shop`.

### Интерактив

| Элемент | Действие |
|---|---|
| option | `handleAction`, переход `next` или rerender |
| «Осмотреться» | `planet/<current>` |
| «Покинуть разговор» | `planet/<current>` |
| shop option action | `shop/<npc>` |

### Actions в данных

- `end` — закрыть и перейти на планету;
- `shop` — открыть лавку;
- `flag:<name>` — установить flag;
- `rep:<faction>:<delta>` — изменить репутацию;
- `quest:start:<id>` — начать квест, затем progress `talk` для giver.

### Побочные эффекты `enter`

- помечает NPC как встреченного (`npcs.met[id] = true`) и вызывает `changed`;
- progress quest `talk` на 1.

### Ограничения

- Если NPC не найден — locked panel.
- `current.options` отсутствие → пустой список кнопок.
- `next` на несуществующий node игнорируется (rerender без смены).
- `flag:craftUnlocked` устанавливает только flag через `game.flag`, не вызывает unlock recipes; recipes unlocks идут через quest rewards.

## 19. Лавка — `shop/:npcId`

Файл: `js/screens/dialogue.js`. Shell включён.

### Локальное состояние

`shopTab`: buy/sell, сбрасывается в `buy` при входе.

### Интерактив

| Элемент | Действие |
|---|---|
| «Купить» | `economy.buy(id,1)` |
| «Продать» | `economy.sell(uid,1)` |
| tab | rerender |
| «К разговору» | `dialogue/<npc>` |

### Ограничения

- Требуется `npc.shop`; иначе locked panel.
- Цены покупки учитывают репутацию: 10+ → 5% скидка, 40+ → 10%.
- Продажа 50% цены; ключевые предметы продавать нельзя.
- В sell-списке только non-sword items; мечи продаются из инвентаря/каталога.
- У NPC только 3 лавки: trader-mira, engineer-kex, archivist-orn.

## 20. Бой — `battle/:enemyId`

Файл: `js/screens/battle.js`. Shell включён.

### Данные

`SW.combat.state` должен соответствовать `enemyId`; derived combat stats; enemy definition.

### Интерактив

| Элемент | Условие | Действие |
|---|---|---|
| «Атака» | player turn | `combat.playerAttack` |
| «Тяжёлый (12)» | player turn | `combat.playerHeavy`; 12% промах |
| «Блок» | player turn | regen + block stance |
| «Уклон (6)» | player turn и energy ≥ 6 | потратить 6 энергии, следующий удар — промах |
| ability buttons | player turn, cd 0, energy enough | `combat.playerAbility` |
| tactic buttons | всегда | `combat.setTactic` |
| consumable mini-btn | player turn | `combat.playerItem` |
| «Отступить» | player turn, non-boss | 55% flee |
| «Продолжить» | finished | close и `planet/<current>` |
| «Ещё бой» | victory | close и `battle/<id>` |

### Поток `enter`

Если `SW.combat.state` отсутствует или enemyId не совпадает, вызывается `combat.start(enemyId)`. При ошибке — toast и `planet/<current>` с force.

### Поток victory

- XP и credits начисляются;
- drops проверяются;
- record battle, collection enemy, quest progress `kill`;
- `changed`, `saveNow`, событие `combat:end`.

### Поток defeat

- теряется 10% credits;
- HP восстанавливается до 35% max, energy до 40%;
- record loss, `saveNow`, событие.

### Ограничения и риски

- `battle-arena` показывает portrait игрока, не sword model.
- Player HP bar берёт `p.hp` из derived, enemy energy — из combat state.
- Отступление доступно только non-boss; босс не убегает.
- Кнопка «Ещё бой» делает `navigate` с force после `close`; это создаёт новый бой тем же enemy.
- Combat `setTimeout` на enemy turn продолжает работать после ухода; `leave` очищает только `watchGame` и hum, но не отменяет timer. При возврате в другой бой возможны гонки состояния (требует проверки, состояние перезаписывается).
- При `state.finished` actionBar заменяется result panel; battle log остаётся.

## 21. Общие UX-наблюдения по экранам

1. Почти все экраны используют `.screen` с `gap:16px` и внутренним padding; длинные экраны (inventory, craft, achievements, quests, battle) склонны к вертикальной прокрутке `.game-app`.
2. Workshop-экраны (`constructor`, `preview`) живут вне shell и позиционируются процентами/абсолютно; они наиболее чувствительны к aspect ratio.
3. Единая палитра и типографика не унифицированы: часть текста 9–12 px, часть 14–17 px, заголовки clamp.
4. Destructive actions подтверждаются dialog: удаление меча, продажа меча, reset, пересоздание персонажа. Продажа обычного предмета и salvage тоже подтверждаются.
5. Ошибки ввода показываются либо toast, либо `dlg-error` в rename dialog.
6. Навигация «назад» на большинстве экранов отсутствует; возврат идёт через dock или специализированные кнопки.
7. Dock-состояние «locked» реализовано как `aria-disabled` без `data-nav`, поэтому клик по locked-кнопке ничего не делает и не показывает объяснение кроме `title`.

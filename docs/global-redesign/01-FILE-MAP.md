# 01 — КАРТА ФАЙЛОВ

Все пути указаны от корня репозитория. Строки — фактические (замер на 2026-12-13).
Всего JS в проекте: 45 файлов, ≈9 600 строк; из них в runtime участвуют 44 файла (≈9 480 строк).
`js/app.js` (121 строка) — архив, в `index.html` не подключён.

## 1. Корень

| Файл | Роль |
|---|---|
| `index.html` | единственная точка входа; 44 `<script defer>` в фиксированном порядке, 2 CSS |
| `README.md` | краткое описание проекта |
| `catalog.html`, `constructor-1..4.html`, `preview-catalog.html`, `preview-editor.html`, `pages.html`, `settings.html` | статические демо-страницы оригинальной мастерской (в runtime SPA не используются) |
| `notice-*.html` | статические макеты уведомлений |
| `Dockerfile`, `docker-compose.yml`, `.dockerignore` | локальная раздача статики |
| `assets/`, `css/`, `js/`, `docs/`, `tools/` | см. ниже |

## 2. `css/`

| Файл | Строк | Содержание |
|---|---|---|
| `css/styles.css` | 144 | оригинальный слой мастерской: `.home`, `.room`, `.workbench`, каталог, конструктор (4 шага), предпросмотр, настройки, диалоги, физическая сборка меча, анимации клинка (`plasma-flow`, `core-shimmer`, `halo-breathe`, `emitter-shimmer`, `energy-travel`, `ignition-highlight`, `external-charge`), `prefers-reduced-motion` |
| `css/game.css` | 3985 | RPG-слой: токены `:root`, каркас `body[data-shell]`, `.game-app`, фоны экранов через `--sw-art`, HUD, полосы/чипы, панели, кнопки, экраны (старт, хаб, создание, профиль, галактика, планета, инвентарь, крафт, навыки, задания, достижения, коллекции, настройки, диалоги/лавка), бой (арена, HUD, журнал, способности, обучение, оверлеи), тосты, док, адаптив, reduced motion |

Порядок подключения: `styles.css` → `game.css`. Второй файл переопределяет часть базовых правил —
это существующее поведение, ломать его нельзя (см. `13-TECHNICAL-RISKS.md`).

## 3. `js/core/` — инфраструктура

| Файл | Строк | Роль |
|---|---|---|
| `namespace.js` | 164 | создаёт `window.SW`, `SW.util` (esc, clamp, uid, now, pct, url, format), `SW.events` (on/off/emit), спрайты, портреты |
| `storage.js` | 250 | безопасный доступ к `localStorage`: чтение/запись/удаление, JSON-обёртка, квоты, экспорт/импорт, бэкапы |
| `ui.js` | 330 | `SW.ui`: 44 SVG-иконки 12×12, `bar`, `chip`, `toast`, `dialog`, `confirm`, оболочка `shell` (HUD + док из 11 пунктов), `enemySprite`, `portrait` |
| `audio.js` | 288 | Web Audio: `init`, `hum` (гул клинка, один осциллятор), `click`, `swing`, `clash`, `hit`, `parry`, `ability`, `victory`, `defeat`, `melody`, громкости `music/sound/ambient`, mute, `load`, `reset` |
| `router.js` | 114 | hash-роутинг: `add`, `match`, `parse`, `render`, `navigate`, `rerender`, `guard`, `currentDef`, жизненный цикл `enter/leave/afterRender` |

## 4. `js/data/` — контент (только данные, без логики)

| Файл | Строк | Содержание |
|---|---|---|
| `parts.js` | 82 | 5 рукоятей, 5 излучателей, 7 кристаллов, геометрия сборки (`w/h/axis/port`), сопла, характеристики деталей |
| `items.js` | 93 | 40 предметов (material, crystal, component, consumable, armor, tool, artifact, key, mod), `rarity`, `stats`, `mod`, 18 рецептов |
| `world.js` | 467 | 4 расы, 3 специализации, 6 планет, 18 локаций, 8 способностей врагов, 12 противников (4 босса), 8 NPC, фракции, реплики, портреты |
| `progress.js` | 236 | 24 навыка в 6 деревьях (saber, defense, speed, energy, craft, explore), 8 квестов, 22 достижения, коллекции |

## 5. `js/game/` — игровая логика

| Файл | Строк | Роль |
|---|---|---|
| `state.js` | 342 | `SW.game`: создание персонажа, `data`, `changed`, подписчики, опыт/уровни, статы, кредиты, флаги, репутация, экипировка меча, моды, смена слушателей |
| `derived.js` | 278 | производные значения: `player()`, `combatStats()`, `equippedSword()`, `equippedStats()`, бонусы экипировки/расы/специализации, `skillRank`, `canBuySkill`, `xpToNext` |
| `save.js` | 62 | `init` (автосохранение), `save`, `load`, `reset`, экспорт/импорт, `baseGame()` |
| `inventory.js` | 239 | стеки, UID, `add/remove/removeUid`, `use`, `equip/unequip`, `equipSword`, `sorted`, `category`, вместимость 32, прогресс цели `collect` |
| `economy.js` | 89 | `price`, `buy`, `sell`, `shopStock`, скидки репутации, `repairSwordCost` (не используется) |
| `crafting.js` | 93 | `canCraft`, `craft`, `salvage`, бонусный результат, списание ресурсов |
| `quests.js` | 178 | `start`, `progress`, `status`, `requirements`, `claim`, награды, `checkFailure` (не вызывается) |
| `progress.js` | 137 | достижения (`checkAchievements`, рекурсия защищена), метрики, коллекции |
| `world.js` | 150 | `travel`, `explore`, `rest`, `explored`, случайные находки, встречи, открытие локаций |

## 6. `js/workshop/` — мастерская

| Файл | Строк | Роль |
|---|---|---|
| `model.js` | 80 | рендер меча в HTML/CSS: рукоять, излучатель, кристалл, клинок, `mini`, `lit`, `exploded`, `assembly`, формы клинка |
| `save.js` | 185 | каталог мечей (`sword-workshop.v2`), черновик, `startNew`, `commit`, `edit`, `rename`, `duplicate`, `remove`, `list`, `validateName`, миграция `partsVersion`, карусель `offsets` |

## 7. `js/combat/` — бой

| Файл | Строк | Роль |
|---|---|---|
| `combat.js` | 455 | пошаговый движок (fallback): старт, ходы, тактики, способности, блок, уклонение, победа/поражение, `close` |
| `physics.js` | 543 | константы `ARENA_W 960 / ARENA_H 540 / GROUND_Y 452 / BLADE_LEN 236 / BLADE_R 7 / BODY_R 30`; `makeParams`, `createFighter`, `stepHand`, `stepAngle`, `stepMove`, `stepSwing`, `stepTimers`, `bladeTip/Base`, `bladeHitsBody`, `bladesContact`, `resolveClash`, `clashKind` |
| `effects.js` | 277 | пул искр (`MAX_SPARKS`), кольца, всплывающие числа, след клинка, тряска, вспышка; `create({reduced})`, `update`, `draw*`, `clear` |
| `ai.js` | 307 | 8 архетипов (`training, fast, heavy, guardian, mixed, counter, tank, boss`), привязка `BY_ENEMY`, детерминированный ГСЧ `mulberry`, состояния, `notifyStagger/Blocked/Parry` |
| `abilities.js` | 193 | 6 способностей (`power-strike, quick-strike, force-push, heal, lightning, barrier`), `costFor` от интеллекта и меча, `check` с причиной, `use`, `resolve`, `interrupt`, `panel` |
| `rewards.js` | 85 | `settleVictory/settleDefeat/settleFlee`, защита от повторного начисления (`state.settled`) |
| `tutorial.js` | 145 | 6 шагов обучения, проверки по реальному состоянию, флаг `combatTutorial`, `skip`, `reset` |
| `input.js` | 183 | Pointer Events, `touchAction = none`, захват указателя, клавиши, `detach` |
| `realtime.js` | 1056 | сессия боя: `start`, `stop`, `rebind`, `togglePause`, `resume`, `setBlock`, `useAbilityAt`, `state`, `snapshot`, `isRunning`, `_session`; цикл, рендер арены, HUD-колбэк |

## 8. `js/screens/` — экраны (14 файлов)

| Файл | Строк | Маршруты |
|---|---|---|
| `common.js` | 72 | общие помощники экранов, `watchGame/unwatchGame`, форматирование |
| `home.js` | 169 | `home`, `create` |
| `profile.js` | 81 | `profile` |
| `galaxy.js` | 67 | `galaxy` |
| `planet.js` | 109 | `planet`, `planet/:planetId` |
| `inventory.js` | 193 | `inventory` |
| `workshop.js` | 369 | `catalog`, `constructor/:step`, `preview/editor`, `preview/:id` |
| `craft.js` | 62 | `craft` |
| `skills.js` | 63 | `skills` |
| `quests.js` | 102 | `quests` |
| `achievements.js` | 144 | `achievements`, `collections` |
| `settings.js` | 170 | `settings` |
| `dialogue.js` | 162 | `dialogue/:npcId`, `shop/:npcId` |
| `battle.js` | 546 | `battle/:enemyId` (арена по умолчанию, пошаговый fallback) |

## 9. `js/main.js` (74 строки)

Порядок загрузки в runtime:

1. `SW.settings` — ключ `saber-workshop.prefs`, поля `reducedMotion`, `bigUi`; `load()`.
2. `SW.ui.init()` — оболочка, диалог, тосты.
3. `SW.workshop.save.init()` — каталог мечей (сначала, чтобы старые мечи были доступны).
4. `SW.audio.load()` — восстановление громкостей.
5. `SW.settings.load()`.
6. `SW.game.load()` — с тостом при повреждённых данных.
7. `SW.game.save.init()` — автосохранение.
8. `SW.router.guard = SW.workshop.guard` — защита мастерских маршрутов.
9. Синхронизация `visibilitychange` и аудио.
10. Глобальный перехват ошибок → тост.
11. `SW.router.start()`.
12. Первый запуск: приветственные тосты.

## 10. `tools/` — проверки и генераторы

| Файл | Роль |
|---|---|
| `tools/smoke_test.js` | Node-смоук: минимальный DOM + `localStorage` + фейковый Web Audio; 335 проверок (загрузка, аудио/гул, мастерская, персонаж, исследование, крафт, бой, задания, навыки, достижения, экономика, инвентарь по UID, экипировка, экраны, обработчики, переходы, повторные действия, физика, эффекты, ИИ, способности, награды, реалтайм, сохранения, миграции, статические проверки `SW.*`) |
| `tools/check_assets.py` | проверяет существование всех `assets/**`, `js/**`, `css/**`, `*.ttf`, `*.json`, упомянутых в JS и `index.html` |
| `tools/check_css.py` | классы из `class="..."` в JS против описанных в CSS |
| `tools/make_assets.py`, `make_backgrounds.py` | генераторы исходных ассетов и фонов (не запускались) |
| `tools/browser-qa/` | Playwright-QA: `qa.js` (339 проверок), `serve.js`, `capture.js`, `layout.js`, `measure.js`, `bgcheck.js`, `results/`, `shots/` (90 PNG), `REPORT.md` |

## 11. `docs/` — существующая документация

- `docs/project-audit/` — 4 документа предыдущего аудита (`00-OVERVIEW`, `01-FILE-MAP`, `02-ARCHITECTURE`, `05-SCREENS`).
- `docs/combat-redesign/` — 10 документов по боевой системе (`00-COMBAT-CONCEPT` … `09-IMPLEMENTATION-ROADMAP`).
- `docs/global-redesign/` — **эта документация** (Этап 0 глобальной переработки).

Существующие документы не удаляются и не перезаписываются.

## 12. Правила изменения карты файлов

1. Порядок скриптов в `index.html` — фиксированный контракт. Новые файлы допускаются только
   **после** уже подключённых зависимостей и только с согласования (см. `13-TECHNICAL-RISKS.md`).
2. `js/app.js` остаётся архивом; восстанавливать его в runtime нельзя.
3. Новые данные — в `js/data/*`, новая логика — в `js/game/*`, новые экраны — в `js/screens/*`,
   новые боевые модули — в `js/combat/*`. Смешивать слои нельзя.
4. Каждый новый файл обязан попасть в `tools/smoke_test.js` (список `scripts`) и в `check_assets.py`
   через реальные ссылки.
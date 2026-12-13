# Карта файлов SABER WORKSHOP

## 1. Правила чтения карты

- **Критичность**: `critical` — без файла приложение не стартует или теряет ключевую подсистему; `high` — крупная механика/экран; `medium` — отдельная функция; `low` — архив, вспомогательный инструмент или redirect.
- **Независимость**: «нет» означает, что изменение затрагивает контракт данных, порядок подключения, route/API или сохранение. «Ограниченно» — файл можно менять внутри его слоя после проверки соседних контрактов.
- Указанные связи подтверждены подключениями в `index.html`, вызовами `SW.*`, route registration и использованием ресурсов. Для динамических путей отмечена функция-генератор.

## 2. Корень проекта

| Путь | Тип / назначение | Использует / используется | Критичность и безопасное изменение |
|---|---|---|---|
| `index.html` | Основной HTML shell: `#hud`, `#app`, `#dock`, `#toasts`, `#dialog`; фиксирует порядок defer-скриптов | Загружает оба CSS и 37 игровых JS; все экраны используют его контейнеры | `critical`; менять только вместе с bootstrap/UI проверками |
| `catalog.html` | redirect stub → `index.html#catalog` | Может использоваться старой внешней ссылкой | `low`, нельзя удалять без проверки deep links |
| `constructor-1.html` … `constructor-4.html` | redirect stubs → соответствующие constructor routes | Старые URL | `low`; сохранить до миграции ссылок |
| `preview-catalog.html` | redirect → `#catalog` | Старый URL предпросмотра | `low`; фактически не ведёт на `preview/:id` |
| `preview-editor.html` | redirect → `#preview/editor` | Старый URL | `low`, сохранять для совместимости |
| `settings.html` | redirect → `#settings` | Старый URL | `low` |
| `pages.html` | redirect → `#home` | Старый URL | `low` |
| `notice-delete.html`, `notice-duplicate.html`, `notice-full.html`, `notice-success.html`, `notice-unsaved.html` | redirect → `#home`; старые страницы уведомлений | Новым runtime не нужны | `low`, но удаление может сломать закладки |
| `js/app.js` | Архивная монолитная реализация старого приложения | Загружается только `tools/browser-qa/orig.html`; `index.html` не подключает | `low` для production, но не удалять без отдельной проверки legacy QA |
| `README.md` | Описание запуска, механик, ключей storage и инструментов | Не подключается приложением | `low`; сейчас текст отображается с проблемами кодировки в PowerShell-представлении, проверить фактическую UTF-8 кодировку перед правкой |
| `Dockerfile` | nginx image, копирование проекта, `EXPOSE 80` | Используется Docker build | `medium`; изменение влияет только контейнерный запуск |
| `docker-compose.yml` | сервис `web`, публикация `8080:80` | Docker Compose | `low/medium` |
| `.gitignore` | исключает tools и локальные артефакты, оставляя 4 разрешённых tool-файла | Git | `medium`; влияет на публикацию документации/QA |
| `.dockerignore` | исключает git, IDE и Docker-конфигурацию из build context | Docker | `low/medium` |

## 3. CSS и визуальная основа

| Путь | Содержание | Зависимости / потребители | Критичность |
|---|---|---|---|
| `css/styles.css` | Базовые reset, `@font-face`, legacy workshop geometry, sword model, legacy dialog/settings rules, часть duplicate selectors | `index.html`; применяется к общим DOM и мастерской | `high`; изменение размеров меча требует проверки геометрии |
| `css/game.css` | Современный game shell: variables, HUD/dock, screen cards/panels/buttons, backgrounds, battle, dialogue, workshop overrides, responsive rules, animations | `index.html`; классы генерируются всеми `js/screens/*.js` | `critical/high`; большая общая поверхность изменений |

## 4. Core (`js/core`)

| Путь | Объекты / функции | Использует / используется | Критичность |
|---|---|---|---|
| `js/core/namespace.js` | `SW`, `SW.config`, `SW.util` (`esc`, clamp, int, random, UID, parse, debounce, url, storageAvailable), `SW.events` | Загружается первым; используется почти всеми слоями | `critical`; изменение config/storage keys опасно для сохранений |
| `js/core/storage.js` | adapter localStorage, read/write/backup/corruption preservation, `loadWorkshop`, `saveWorkshop`, `readGame`, `writeGame`, export/import | `main`, workshop save, game save, settings | `critical`; независимое изменение нельзя без save/import тестов |
| `js/core/ui.js` | SVG-like pixel icons, image helpers, bars/panels, `<dialog>`, confirm, toasts, HUD/dock, delegated click/input/change | Все screen modules и `main`; DOM IDs из `index.html` | `critical`; меняет глобальное управление и shell |
| `js/core/audio.js` | Web Audio context, generated melody/click/hum, volume/mute, suspend/resume | `main`, workshop, battle, settings | `medium/high`; аудиофайлов не использует |
| `js/core/router.js` | route registry, pattern compile/match, hash navigation, guard, render/rerender lifecycle | все screen modules, `main`, UI shell | `critical`; route contracts нельзя менять изолированно |

## 5. Data (`js/data`)

| Путь | Данные | Потребители | Критичность |
|---|---|---|---|
| `js/data/parts.js` | 5 handles, 5 emitters, 7 crystals; geometry, stats, effects, asset src | workshop model/save, derived, collections, screens | `high`; индексы сохраняются и мигрируются |
| `js/data/items.js` | 40 items, 18 recipes, indexes `item`/`recipe` | inventory/economy/crafting, world rewards, screens | `high`; IDs и категории входят в saves/quests |
| `js/data/world.js` | 4 races, 3 specs, 6 planets, 18 locations, 12 enemies, enemy abilities, 8 NPC, 3 factions | state, derived, world, combat, dialogue and screens | `high`; изменение IDs ломает saves/data references |
| `js/data/progress.js` | 24 skills/6 trees, 8 quests, 22 achievements | derived, quests/progress services, skills/quests/achievements screens | `high`; IDs условий и effect keys — API механик |

## 6. Game services (`js/game`)

| Путь | Ответственность | Основные потребители | Критичность |
|---|---|---|---|
| `js/game/state.js` | `baseGame`, load/merge/create/reset, mutation helpers: flags, rep, credits, xp, stats, vitals, unlocks, mods, travel/battle record | main, all game services/screens | `critical`; схема состояния и save contract |
| `js/game/derived.js` | player/combat/sword/equipment derived stats, skill effects, planet/skill availability | HUD, profile, workshop, inventory, combat, world, skills | `critical`; центральный балансный слой |
| `js/game/save.js` | debounced save 350 ms, flush on pagehide/visibility, cross-tab revision check | main, state, settings, combat | `critical` для persistence |
| `js/game/inventory.js` | stacks, capacity, add/remove/removeUid, filters, equipment, consumables, sword equip | inventory, economy, crafting, world, combat, screens | `high` |
| `js/game/economy.js` | buy/sell, 50% sell price, sword sale, NPC stock/rep discount, ledger | shop/inventory/planet/travel/crafting | `high` |
| `js/game/crafting.js` | known recipes, canCraft, craft bonus, salvage | craft/inventory/quest progress | `high` |
| `js/game/quests.js` | requirements/start/progress/stages/rewards/fail/list | dialogue, screens, world, inventory, combat, workshop | `high`; objective event types are implicit API |
| `js/game/progress.js` | achievement metrics/checks, collections sync/progress | state, workshop, inventory, combat, screens | `medium/high` |
| `js/game/world.js` | travel costs/unlocks, exploration rewards/encounters, rest, boss lookup | galaxy/planet screens, combat routing | `high` |

## 7. Workshop and combat

| Путь | Назначение | Потребители | Критичность |
|---|---|---|---|
| `js/workshop/model.js` | pixel sword HTML model: handle/emitter/crystal placement, beam profiles, exploded/stage/mini/lit modes | catalog, constructor, preview, inventory/profile/collections/hub | `high`; geometry is explicitly preserved |
| `js/workshop/save.js` | CRUD catalog/draft, validation, commit/rename/delete/duplicate/starter, persistence and workshop events | workshop screens, state, economy, collections, quests | `high`; `sword-workshop.v2` contract |
| `js/combat/combat.js` | turn state, player actions, abilities/tactics, enemy AI, statuses, victory/defeat/flee/rewards | battle screen, derived/state/save | `critical` for combat |

## 8. Screens (`js/screens`)

All screen modules register routes at load time. They return HTML strings, define lifecycle hooks and route-local delegated actions. `common.js` provides `lockedPanel`, `empty`, `planetHeader`, media helpers and `watchGame`.

| Путь | Routes | Ответственность |
|---|---|---|
| `common.js` | — | shared screen rendering helpers and game subscription |
| `home.js` | `home`, `create` | landing/hub and character creation draft |
| `profile.js` | `profile` | derived character stats, equipment, reputation, statistics; stat point spending |
| `galaxy.js` | `galaxy` | planet cards, availability, travel and details dialog |
| `planet.js` | `planet`, `planet/:planetId` | planet header, locations, explore, rest, NPCs, boss entry |
| `inventory.js` | `inventory` | categories/search/sort, item/sword detail, use/equip/sell/salvage/mod install |
| `workshop.js` | `catalog`, `constructor/:step`, `preview/editor`, `preview/:id` | sword catalog, 4-step constructor, preview, CRUD, unsaved-draft guard |
| `craft.js` | `craft` | recipe filters and crafting |
| `skills.js` | `skills` | skill trees and rank purchase |
| `quests.js` | `quests` | active/available/completed journal and start |
| `achievements.js` | `achievements`, `collections` | achievement list/metrics and collection tabs |
| `settings.js` | `settings` | volume, preferences, save/export/import/reset |
| `dialogue.js` | `dialogue/:npcId`, `shop/:npcId` | NPC dialogue graph and merchant tabs |
| `battle.js` | `battle/:enemyId` | combat UI and actions |

## 9. QA and generation tools

| Путь | Назначение | Изменяет production? |
|---|---|---|
| `tools/smoke_test.js` | lightweight loading/mechanics/screen smoke checks | Нет |
| `tools/browser-qa/qa.js` | Playwright route, journey, responsive, save and workshop suites | Нет |
| `tools/browser-qa/serve.js` | local static server | Нет |
| `tools/browser-qa/orig.html` | loads legacy `js/app.js` for comparison/QA | Нет, но legacy-only |
| `tools/browser-qa/measure.js`, `layout.js`, `capture.js` | measurement/screenshot helpers | Нет |
| `tools/browser-qa/bgcheck.js`, `_aspect.js`, `_bgstretch.js`, `_final.js`, `_png.js`, `_portrait.js`, `_shots.js`, `_sweep.js`, `_thumbbox.js`, `_wscheck.js` | one-off QA diagnostics | Нет |
| `tools/browser-qa/_audit.js` | read-only asset inventory and dimensions; generated `results/assets.json` | Нет |
| `tools/browser-qa/_skillcheck.js` | read-only declared/consumed skill effect audit | Нет |
| `tools/browser-qa/_deadcode.js` | heuristic unused API report | Нет; results require manual review |
| `tools/check_assets.py` | checks literal asset/script paths | Нет |
| `tools/check_css.py` | reports JS-used classes absent from CSS | Нет |
| `tools/make_assets.py` | Pillow procedural game asset generator | Может перегенерировать assets; не запускать без согласования |
| `tools/make_backgrounds.py` | Pillow procedural background generator | Может перегенерировать assets; не запускать без согласования |

## 10. Устаревший и дублирующийся код

- `js/app.js` дублирует старые router/render/audio/workshop patterns и не участвует в production `index.html`.
- `css/styles.css` содержит legacy workshop rules, а `css/game.css` содержит современные overrides для тех же областей. Это намеренная совместимость, но создаёт каскадную сложность.
- Root HTML stubs дублируют старую URL-поверхность вместо server-side redirects.
- В `SW.events` есть события workshop/game/quest/combat/achievement, но статических подписчиков на них в runtime не найдено; шина остаётся расширяемой точкой для будущего tutorial.

## 11. Что нельзя считать безопасно независимым

1. `namespace.js`, `storage.js`, `state.js`, `derived.js`, `router.js`, `ui.js` — глобальные контракты.
2. `data/*.js` — IDs, индексы, asset paths и effect keys используются в сохранениях и квестах.
3. `workshop/model.js` — геометрия связана с исходными изображениями и CSS aspect ratio.
4. `styles.css`/`game.css` — общие классы используются на большинстве экранов.
5. `js/app.js`, redirect stubs и generator tools нельзя удалять только потому, что production не ссылается на них: сначала проверить legacy/внешние ссылки.

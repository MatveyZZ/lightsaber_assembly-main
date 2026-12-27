# Справочник: `css/`

4 таблицы стилей, подключаются в `index.html` в фиксированном порядке.

| Файл | Роль |
|---|---|
| `css/styles.css` | Базовые шрифты (`@font-face` Ithaca, Epilepsy), сброс, оформление мастерской, геометрия светового клинка |
| `css/game.css` | Игровой каркас: HUD, док, экраны, бой, фоны экранов (`--sw-art`), адаптация |
| `css/redesign.css` | Слой редизайна |
| `css/design-system.css` | Дизайн-система: CSS-переменные, компоненты, адаптивные разрешения (раздел 21) |

## `styles.css`

- Шрифты: `Ithaca` (`assets/fonts/Ithaca.ttf`), `Epilepsy` (`assets/fonts/EpilepsySans.ttf`),
  `font-display: swap`.
- Сброс `box-sizing`, `html/body` с `overflow: hidden`, фон `#111729`, шрифт Epilepsy.
- Оформление мастерской (`.sword`, `.sword-handle`, `.sword-emitter`, `.blade`, `.beam`,
  `.blade-aura`, `.blade-root`, `.electric-arc`, `.coupler`, `.sword-crystal` и др.).
- Геометрия клинка соответствует `js/workshop/model.js` и `js/data/parts.js`.

## `game.css`

- Каркас приложения: `#hud`, `#app`, `#dock`, `#toasts`, `#dialog`.
- Фоны экранов через `--sw-art` по `#app[data-route="..."]`:
  - `home`/`profile`/`ship` → `hub.png`;
  - `create` → `create.png`;
  - `galaxy`, `planet`, `dungeon/*` → `galaxy.png` (планеты — `planet-<id>.png`);
  - `inventory`, `craft`, `skills`, `quests`, `achievements`, `collections`, `settings`,
    `dialogue/*`, `shop/*`, `battle/*` → соответствующие фоны (`arena.png` для боя и т. д.);
  - `crew` → `dialogue.png`, `codex`/`guide` → `quests.png`, `activities` → `collections.png`.
- Компоненты экранов (`.screen`, `.gpanel`, `.gbar`, `.gchip`, `.gtoast`, `.game-dialog`,
  `.dock-btn`, `.hud-*`, боевые элементы).
- Адаптивные правила.

## `redesign.css`

- Слой визуального редизайна поверх `styles.css`/`game.css`.

## `design-system.css`

- Дизайн-токены (`--ds-font-head: Ithaca`, цвета, отступы, радиусы).
- Компоненты и состояния.
- Раздел 21 — адаптивные разрешения:
  - мобильный ландшафт 844×390 (HUD 48px, док 56px);
  - мобильная вертикаль 390×844 (`.hub-lower`, `.loc-mini`, карточка улучшений в одну колонку);
  - десктоп 1920×1080, 1440×900, 1366×768 (планета с боковой панелью, 6 колонок для
    галактики и достижений).

## Проверка классов

`python tools/check_css.py` сравнивает классы из `class="..."` в JS с описанными в CSS
и выводит список неописанных (структурные маркеры перечислены в `STRUCTURAL`).

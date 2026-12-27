# Анимации и арт

## Фоны экранов

Фон задаётся CSS-переменной `--sw-art` по `#app[data-route="..."]` в `css/game.css`.

| Маршрут | Фон |
|---|---|
| `home`, `profile`, `ship` | `assets/game/bg/hub.png` |
| `create` | `assets/game/bg/create.png` |
| `galaxy`, `planet`, `dungeon/*` | `assets/game/bg/galaxy.png` |
| `planet/tython` … `planet/citadel` | `assets/game/bg/planet-<id>.png` |
| `inventory` | `inventory.png` |
| `craft` | `craft.png` |
| `skills` | `skills.png` |
| `quests`, `codex`, `guide` | `quests.png` |
| `achievements` | `achievements.png` |
| `collections`, `activities` | `collections.png` |
| `settings` | `settings.png` |
| `dialogue/*`, `crew` | `dialogue.png` |
| `shop/*` | `shop.png` |
| `battle/*` | `arena.png` |

Всего 38 фонов в `assets/game/bg/`.

## Анимации

- `sw2-enter` — появление экрана.
- Параллакс фона (`initSceneMotion` в `main.js`), отключается при `prefers-reduced-motion`
  или `SW.settings.data.reducedMotion`.
- Анимации клинка: свечение, `electric-arc`, при включении — `.lit`.
- Тосты — плавное появление/исчезновение.
- Боевые эффекты на canvas (`effects.js`): искры, вспышки, тряска, следы клинка,
  всплывающие числа.

## Пиксель-арт

- Спрайты врагов, портреты, иконки, локации, планеты — пиксельные PNG.
- Детали мечей — пиксельные изображения (`assets/parts/*-pixel.png`).
- Стиль: тёмная научно-фантастическая палитра, акцент — цвет клинка.

## Геометрия модели меча

- `axis = 125`, `canvasH = 260`, `bladeLength = 1000`.
- Взорванный вид: `gap = 200`; собранный: `gap = -8`.
- Кристалл `twin` (индекс 5) — два луча.
- Профиль луча зависит от формы кристалла (`beamProfile`).

## Производительность

- Анимации на CSS-трансформациях/`clip-path`.
- Canvas-рендер боя с фиксированным шагом (1/120, до 5 подшагов).
- Параллакс отключается на слабых устройствах через настройку.

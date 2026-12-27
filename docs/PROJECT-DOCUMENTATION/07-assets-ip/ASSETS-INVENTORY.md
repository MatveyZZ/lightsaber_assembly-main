# Инвентарь ассетов

## Сводка

| Категория | Путь | Файлов | Примечание |
|---|---|---|---|
| UI-арты | `assets/asset-*.png` | 114 | `asset-001.png` … `asset-114.png` |
| Детали мечей | `assets/parts/` | 35 | 5 рукоятей, 5 эмиттеров, 7 кристаллов + вспомогательные |
| Фоны экранов | `assets/game/bg/` | 38 | `hub.png`, `create.png`, `galaxy.png`, `planet-<id>.png`, `arena.png` и др. |
| Противники | `assets/game/enemies/` | 12 | спрайты врагов |
| Иконки предметов | `assets/game/icons/` | 11 | категории предметов |
| Локации | `assets/game/locations/` | 19 | `loc-*.png` |
| Планеты | `assets/game/planets/` | 6 | `planet-<id>.png` |
| Портреты | `assets/game/portraits/` | 6 | 4 расы, 6 вариантов |
| Шрифты | `assets/fonts/` | 2 | `Ithaca.ttf`, `EpilepsySans.ttf` |
| **Итого PNG** | | **241** | |

## Происхождение

- Игровые ассеты `assets/game/` генерируются скриптами:
  - `tools/make_assets.py` — пиксельные ассеты (портреты, враги, локации, планеты, иконки);
  - `tools/make_backgrounds.py` — фоны `assets/game/bg/`.
- `assets/parts/` — детали мечей (пиксельные изображения и вспомогательные).
- `assets/asset-*.png` — UI-арты; часть могла быть сгенерирована или собрана вручную.
- Шрифты — сторонние (`Ithaca`, `Epilepsy Sans`).

## Размеры

- По истории git крупные файлы достигают ~2.5 МБ (в частности, фоны и UI-арты).
- Точный общий размер в рамках аудита не измерялся (команда подсчёта размера
  завершилась по таймауту); рекомендуется проверить локально:
  `Get-ChildItem assets -Recurse -File | Measure-Object Length -Sum`.

## Использование в коде

- `SW.ui.assetIcon(n, ...)` → `assets/asset-NNN.png`.
- `SW.ui.enemySprite`, `planetIcon`, `locationArt`, `portrait`, `itemIcon` → `assets/game/*`.
- `css/game.css` → `--sw-art: url('../assets/game/bg/...')`.
- `js/data/parts.js` → `assets/parts/*`.
- `css/styles.css` → `@font-face` для шрифтов.

## Проверка

- `python tools/check_assets.py` — проверяет существование путей.
- `tools/browser-qa/bgcheck.js` — проверка фонов в браузере.

## Рекомендации

- Добавить оптимизацию PNG (сжатие, WebP для фонов) — без потери пиксельного стиля.
- Зафиксировать происхождение каждого ассета (скрипт-генератор или источник) для
  лицензионной чистоты.
- Проверить размеры и удалить неиспользуемые файлы (кандидаты — `assets/asset-*.png`,
  если не используются в текущем UI).

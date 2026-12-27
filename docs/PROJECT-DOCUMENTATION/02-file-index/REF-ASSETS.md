# Справочник: ассеты

## Сводка

| Категория | Путь | Количество |
|---|---|---|
| UI-арты/иконки | `assets/asset-*.png` | 114 |
| Детали мечей | `assets/parts/` | 35 |
| Фоны экранов | `assets/game/bg/` | 38 |
| Противники | `assets/game/enemies/` | 12 |
| Иконки предметов | `assets/game/icons/` | 11 |
| Локации | `assets/game/locations/` | 19 |
| Планеты | `assets/game/planets/` | 6 |
| Портреты | `assets/game/portraits/` | 6 |
| Шрифты | `assets/fonts/` | 2 |
| **Итого PNG** | | **241** |

## Детали мечей (`assets/parts/`)

- Рукояти (5): `handle-steel-pixel.png`, `handle-copper-pixel.png`, `handle-neon-pixel.png`,
  `handle-obsidian-pixel.png`, `handle-frost-pixel.png`.
- Эмиттеры (5): `emitter-<style>-pixel.png`.
- Кристаллы (7): `part-8.png` … `part-14.png`.
- Остальные файлы в `assets/parts/` — вспомогательные/альтернативные изображения (всего 35).

## Игровые ассеты (`assets/game/`)

- `bg/` — 38 фонов; используются через CSS-переменную `--sw-art` в `css/game.css`.
- `enemies/` — 12 спрайтов (`enemy-<id>.png`); в `js/data/world.js` 17 врагов, часть
  использует общие/имеющиеся спрайты (см. `UI.enemySprite`).
- `icons/` — 11 иконок категорий: `icon-armor`, `icon-artifact`, `icon-crystal`, `icon-fiber`,
  `icon-key`, `icon-med`, `icon-mod`, `icon-ore`, `icon-saber`, `icon-tech`, `icon-tool`.
- `locations/` — 19 артов локаций (`loc-*.png`), включая `loc-forest`, `loc-plains`,
  `loc-city`, `loc-ice`, `loc-desert`, `loc-station`, `loc-temple`, `loc-ruins`, `loc-cave`,
  `loc-tomb`, `loc-forge`, `loc-hangar`, `loc-market`, `loc-undercity`, `loc-valley` и др.
- `planets/` — 6 иконок (`planet-<id>.png`).
- `portraits/` — 6 портретов: `portrait-human-1/2`, `portrait-miraluka-1/2`,
  `portrait-zabrak-1`, `portrait-droid-1`.

## UI-арты (`assets/asset-NNN.png`)

- 114 файлов `asset-001.png` … `asset-114.png`; используются `SW.ui.assetIcon(n, ...)` и
  ранними прототипами.
- Крупные файлы (по истории git — до ~2.5 МБ) — см. `../07-assets-ip/ASSETS-INVENTORY.md`.

## Шрифты

- `assets/fonts/Ithaca.ttf` — заголовки (`font-family: Ithaca`).
- `assets/fonts/EpilepsySans.ttf` — основной (`font-family: Epilepsy`).

## Правила работы с ассетами

- Пути к ассетам в коде относительные от корня (`assets/...`).
- В CSS `url('../assets/...')` — относительно `css/`.
- `tools/check_assets.py` проверяет существование путей, `tools/make_assets.py` и
  `tools/make_backgrounds.py` генерируют ассеты.
- При добавлении ассета проверяйте его размер: крупные PNG увеличивают время загрузки.

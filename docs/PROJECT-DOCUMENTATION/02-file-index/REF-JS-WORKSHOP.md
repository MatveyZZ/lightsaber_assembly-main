# Справочник: `js/workshop/`

## `js/workshop/model.js`

- `model.sprite(part, cls)` — HTML `<img>` детали.
- `model.beamProfile(crystal, nozzle, length, second)` — `clip-path` контур клинка;
  7 профилей по форме кристалла; для `crystal === 5` (двойной) — второй луч зеркалится.
- `model.render(sword, options)` — сборка HTML модели меча:
  - `options.exploded`, `lit`, `mini`, `stage` (1–4);
  - геометрия из `SW.data.parts` (`handleGeometry`, `emitterGeometry`, `nozzleGeometry`);
  - `gap = exploded ? 200 : -8`, `bladeLength = 1000` (если не stage/exploded/mini);
  - `axis = 125`, `canvasH = 260`;
  - CSS-переменные `--hue`, `--blade: hsl(hue 100% 65%)`;
  - элементы: `.sword-handle`, `.sword-emitter`, `.blade` (`.beam-one`, `.beam-two`),
    `.coupler`, `.electric-arc`.
- Значения геометрии зафиксированы и не должны «плыть» (см. комментарий в файле).

## `js/workshop/save.js`

- CRUD мечей поверх `SW.storage`:
  - `list()` — список мечей;
  - `find(id)` — поиск;
  - `create/update/rename/remove` — изменения;
  - `createStarter()` — стартовый меч для нового персонажа;
  - разборка с предпросмотром и блокировками;
  - `guard(path)` — защита несохранённого черновика.
- Валидация: имя 3–20 символов, уникальность имени (без учёта регистра), лимит
  `SW.config.maxSwords = 20`.
- `qualityRoll` фиксируется при создании меча.
- Данные хранятся в `sword-workshop.v2` (`swords`, `draft`, `audio`, `partsVersion`).

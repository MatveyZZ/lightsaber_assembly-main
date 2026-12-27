# Мастерская и конструктор мечей

Модули: `js/workshop/model.js` (рендер), `js/workshop/save.js` (хранение и CRUD),
`js/screens/workshop.js` (экраны), `js/data/parts.js` (детали).

## Детали

- Рукояти — 5 стилей (`steel`, `copper`, `neon`, `obsidian`, `frost`), у каждой
  `handleStats`: `power`, `speed`, `stability` и геометрия.
- Эмиттеры — 5 стилей, `emitterStats`: `power`, `focus`, `crit`, `pierce`, `energy`.
- Кристаллы — 7 форм (`diamond`, `prism`, `needle`, `quartz`, `rhombus`, `twin`,
  `classic`), `crystalStats`: `damage`, `speed`, `crit`, `pierce`, `energy`, `stability`,
  `effect`, `effectName`, `desc`.
- Цвет клинка — `hue` 0..360.

## Экран `catalog`

- Сетка сохранённых мечей, `slotsPerPage = 4` на страницу.
- Действия: создать (→ `constructor/1`), открыть (`preview/:id`), экипировать, снять,
  переименовать, удалить, продать, разобрать.
- Показывает качество (бейдж), статы, экипированный меч.
- Лимит `maxSwords = 20`; при заполнении создание и приём заказов блокируются.

## Конструктор `constructor/:step`

Шаги 1–4:

1. Рукоять.
2. Эмиттер.
3. Кристалл.
4. Цвет (hue) и имя.

- Черновик хранится в `sword-workshop.v2` (`draft`) и сохраняется при изменениях.
- На каждом шаге доступен предпросмотр модели (`model.render(draft, { exploded, stage })`).
- Прогноз качества: `quality.forecastLine(draft)` — та же функция `quality.score`, что и
  при сохранении.
- «Сохранить» вызывает `workshop.save.create/update` (в зависимости от режима),
  фиксирует `qualityRoll = quality.roll()` для нового меча и применяет ступень
  `quality.apply`.
- Защита от потери: `draft.dirty` + `SW.workshop.guard(path)` (диалог «Сохранить и выйти /
  Выйти / Отмена»).

## Предпросмотр

- `preview/editor` — предпросмотр черновика (до сохранения).
- `preview/:id` — сохранённый меч.
- Кнопка «Включить клинок» — переключает `lit`, включает гул (`SW.audio.hum`) и
  анимацию клинка; повторное нажатие выключает.
- Взорванный вид (`exploded`) разносит детали (`gap = 200`), собранный — сводит
  (`gap = -8`).
- Для двойного кристалла (`crystal === 5`) рисуются два луча (`.beam-one`, `.beam-two`).

## Геометрия и рендер (`model.js`)

- `model.sprite(part, cls)` — `<img>` детали.
- `model.beamProfile(crystal, nozzle, length, second)` — `clip-path` контура луча;
  7 профилей по форме кристалла.
- `model.render(sword, options)`:
  - `axis = 125`, `canvasH = 260`, `bladeLength = 1000` (если не stage/exploded/mini);
  - CSS-переменные `--hue`, `--blade: hsl(hue 100% 65%)`;
  - классы: `.sword`, `.sword-handle`, `.sword-emitter`, `.blade`, `.beam-one`,
    `.beam-two`, `.blade-aura`, `.blade-root`, `.electric-arc`, `.coupler`,
    `.sword-crystal`.
- Геометрия деталей зафиксирована и соответствует `css/styles.css`.

## Сохранение мечей (`workshop/save.js`)

- `list()`, `find(id)`, `create()`, `update()`, `rename()`, `remove()`, `createStarter()`.
- Валидация имени: 3–20 символов, уникальность без учёта регистра.
- `qualityRoll` (0..9) фиксируется при создании; `quality` (ступень) пересчитывается
  `quality.apply`.
- Разборка (`dismantle`): возврат материалов по `DISMANTLE_MAP`; заблокирована для
  экипированного меча, меча под активным заказом и последнего меча (если это ограничение
  задано в `save.js`).
- Продажа меча: `economy.sellSword` (нельзя продать последний меч).

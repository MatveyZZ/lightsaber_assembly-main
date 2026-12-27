# Система качества мечей

Модули: `js/game/quality.js`, `js/data/workshop.js` (`QUALITY`, `PART_SCORE`).

## Ступени качества

| # | id | Ступень | Порог | `statMult` | `priceMult` | `extraSlots` |
|---|---|---|---|---|---|---|
| 0 | `normal` | Обычное | 0 | 1.00 | 1.00 | 0 |
| 1 | `fine` | Хорошее | 18 | 1.02 | 1.10 | 0 |
| 2 | `great` | Отличное | 34 | 1.04 | 1.25 | 0 |
| 3 | `master` | Мастерское | 50 | 1.07 | 1.50 | 1 |
| 4 | `legend` | Легендарное | 68 | 1.12 | 2.00 | 2 |

Максимум очков: `quality.MAX = 87`.

## Расчёт очков (`quality.score(sword)`)

```
score = partScore + artificerRank * 8 + crystalLoreRank * 5 + toolCraft * 0.5
        + benchLevel + qualityRoll
```

- `partScore = PART_SCORE.handle[h] + PART_SCORE.emitter[e] + PART_SCORE.crystal[c]`.
  Значения: `handle [4,4,6,8,8]`, `emitter [3,3,5,7,7]`, `crystal [2,2,2,4,4,6,6]`.
- `toolCraft` — `stats.craft` экипированного инструмента.
- `benchLevel` — уровень улучшения «Верстак» (0..3).
- `qualityRoll` — сохранённый бросок меча `0..9` (`quality.roll()`).
- Итог: `max(0, min(87, round(score)))`.

Одна функция используется и для прогноза (`quality.forecast`), и для итога при сохранении
(`quality.apply`).

## Бросок и применение

- `quality.roll()` → `U.rand(0, 9)`; вызывается один раз при создании меча и сохраняется
  в `sword.qualityRoll`.
- `quality.apply(sword)` — вычисляет ступень и записывает `sword.quality` (индекс в
  `QUALITY`).
- `quality.forecast(sword)` — `{ score, tier, changed, downgrade }` для конструктора и
  предпросмотра.
- `quality.badge(sword, compact)` — HTML-бейдж для каталога/предпросмотра/инвентаря.
- `quality.forecastLine(sword)` — строка «Качество после сохранения: …».

## Влияние на характеристики

`statMult` умножает `damage`, `speed`, `stability` в `derived.sword()`.
`crit` и `pierce` качеством не масштабируются (решение STAGE-2-PLAN §4.3).
`extraSlots` увеличивает число слотов модификаций.

## Совместимость деталей

`quality.compatibility(cat, index, sword)` — сейчас правила пусты (`COMPAT_RULES = []`),
функция возвращает `{ ok: true, notes: [] }` для всех комбинаций. Предусмотрено для
будущих ограничений.

## Формула наград заказа

Итоговая награда за заказ (`orders.finalReward`):

```
credits = round(template.base * client.reward * (1 + tier * 0.25) * (permanent ? 1.2 : 1))
xp = round(credits * 0.6)
```

`tier` — индекс ступени качества сданного меча. Репутация на размер награды не влияет.

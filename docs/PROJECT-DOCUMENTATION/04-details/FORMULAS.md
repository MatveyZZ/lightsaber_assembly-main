# Формулы (сводно)

## Персонаж

| Параметр | Формула |
|---|---|
| `hpMax` | `round(70 + endurance*9 + level*6 + skillEffect('hp') + raceHp + specValue('hp'))` |
| `energyMax` | `round(35 + focus*6 + level*3 + skillEffect('energy') + raceBonus('energy') + specValue('energy') + eq.energy)` |
| `attack` | `round(6 + strength*1.6 + saber*1.2 + level*1.2)` |
| `defense` | `round(2 + endurance*0.9 + level*0.5)` |
| `crit` | `clamp(0.05 + agility*0.006 + focus*0.004 + skillEffect('crit'), 0, 0.75)` |
| `dodge` | `clamp(0.02 + agility*0.005 + skillEffect('dodge'), 0, 0.6)` |
| `block` | `clamp(0.2 + endurance*0.006 + skillEffect('block'), 0, 0.8)` |

## Опыт и уровни

| Параметр | Формула |
|---|---|
| `xpToNext(level)` | `round(100 * level^1.45)` |
| За уровень | `+2` очка характеристик, `+1` очко навыков |

## Меч

| Параметр | Формула |
|---|---|
| `damage` | `round(12 + crystal.damage*2 + handle.power + emitter.power)` |
| `speed` | `round(10 + crystal.speed + handle.speed + emitter.focus*0.3)` |
| `crit` | `0.05 + crystal.crit*0.01 + emitter.crit*0.008 + skillEffect('crit')` |
| `pierce` | `crystal.pierce*0.01 + emitter.pierce*0.008 + skillEffect('pierce')` |
| `energy` | `round(6 + crystal.energy + emitter.energy*0.4)` |
| `stability` | `round(40 + crystal.stability*4 + handle.stability*2 + emitter.focus)` |

Эффект кристалла (`labBoost = 1 + upgrades.value('lab')`): `fast` → `speed *= 1+0.2*lab`;
`heavy` → `damage *= 1+0.25*lab`; `balanced` → `damage *= 1+0.1*lab`, `stability +=
round(10*lab)`; `pierce` → `pierce += 0.25*lab`; `focus` → `crit += 0.08`; `stable` →
`energy *= 1−0.25*lab`.

Качество (`statMult`): `damage`, `speed`, `stability` умножаются на `statMult`;
`crit`/`pierce` не масштабируются.

## Качество

| Параметр | Формула |
|---|---|
| `score` | `partScore + artificer*8 + crystal-lore*5 + toolCraft*0.5 + bench + qualityRoll` |
| `MAX` | 87 |
| Ступени | пороги 0/18/34/50/68 |

## Экономика

| Параметр | Формула |
|---|---|
| Цена продажи предмета | `max(1, round(price * 0.5))` |
| Цена закупки материалов | `round(price * supplyMult())` |
| Продажа меча | `base = 40 + damage*3 + crit*100`; `total = round(base * tier.priceMult * showcaseMult)` |
| Скидка NPC | репутация ≥ 40 → ×0.9; ≥ 10 → ×0.95 |
| Перелёт | `max(1, round((10 + danger*5) * (1 − ship.travelDiscount())))` |
| Отдых | 15 кредитов |
| Разборка предмета | `base = max(3, round(price*0.35))`; `credits = round(base * (1 + skillEffect('salvage') + eq.salvage*0.01))` |
| Ремонт меча | `20 + (hue % 7)` |

## Заказы

| Параметр | Формула |
|---|---|
| Награда (предложение) | `credits = round(template.base * client.reward * (permanent ? 1.2 : 1))`; `xp = round(credits * 0.6)` |
| Награда (сдача) | `credits = round(template.base * client.reward * (1 + tier*0.25) * (permanent ? 1.2 : 1))`; `xp = round(credits * 0.6)` |
| Репутация | `+8` сюжетный, `+6` качество ≥ «Мастерское», иначе `+4`; просрочка `−2` |

## Поставщик

| Параметр | Формула |
|---|---|
| Скидка | репутация: `+5%` с 40, `+10%` с 70; склад `+5/10/15%`; итого ≤ 25% |
| Цена | `max(1, round(price * (1 − total)))` |

## Мастерская

| Параметр | Формула |
|---|---|
| `masterLevel` | `clamp(floor(сумма уровней / 3), 1, 7)` |
| `sellMult` | `1 + value('showcase')` |
| `supplyMult` | `1 − value('storage')` |
| Слоты модов | `1 + floor(skillEffect('modSlots')) + value('tools') + tier.extraSlots` |

## Корабль

| Параметр | Формула |
|---|---|
| Скидка перелёта | `0.20/0.35/0.50` (engine 1/2/3) |
| Защита щитов | `0.05/0.10/0.15` |
| Урон орудий | `0.05/0.10/0.15` |
| Бонус добычи | `0.25/0.50/0.75` |
| Навигация | `+0.15/+0.30/+0.50` к базовым 0.35 |

## Исследование

| Параметр | Формула |
|---|---|
| Кредиты | `round((rand(4,12) + danger*3) * exploreBonus * (1 + skillEffect('credits')))` |
| Опыт | `round((6 + danger*4) * (1 + skillEffect('xp')))` |
| Шанс встречи | `min(0.85, max(0.05, 0.18 + danger*0.07 + env.encounter))` |
| POI кредиты | `round(rand(min,max) * (1 + skillEffect('credits')))` |
| POI опыт | `10 + danger*5` |

## Бой

| Параметр | Формула |
|---|---|
| Стоимость способности | `max(1, round(base * (1 − min(0.3, intellect*0.01)) * (swordEnergy/8)))` |
| Исцеление | `round(hpMax * 0.30 * (1 + intellect*0.012))` |
| Поражение | потеря 10% кредитов, HP → 35% максимума, энергия → 40% |

## Мини-игры

| Параметр | Формула |
|---|---|
| Множитель наград | `difficulty.mult * (1 + level * 0.1)`, `level = clamp(floor(playerLevel/3), 0, 6)` |
| Кредиты | `round(rand(min,max) * mult * (1 + companionBonus('minigame')))` |
| Опыт | `round(rand(min,max) * mult)` |
| Реакция | `score = max(0, round(1000 − avg*100))` |

## Выживание

| Параметр | Формула |
|---|---|
| Пул врагов | `maxIndex = min(pool.length−1, 1 + floor(wave/2))` |
| Боссы | каждые `bossEvery` волн |
| Восстановление | `hpRegenPerWave` (доля), `energyPerWave` |

# Производные характеристики

Модуль: `js/game/derived.js`.

## Источники бонусов

- Навыки: `skillEffect(key)` — сумма `skill.effects[key] * rank` по всем навыкам.
- Раса: `raceBonus(key)` из `SW.data.world.races[].bonus`; `raceHp()` из `race.hp`.
- Специализация: `specValue(key)` из `SW.data.world.specs[]`.
- Экипировка: `equipmentBonus()` — сумма `stats` надетой брони и инструмента
  (`def`, `energy`, `dodge`, `speed`, `craft`, `explore`, `salvage`, `crit`, `xp`).
- Корабль: `ship.shieldBonus()`, `ship.weaponBonus()`.
- Спутник: `story.companionBonus('shield')`.

## Персонаж (`derived.player()`)

| Параметр | Формула |
|---|---|
| `hpMax` | `round(70 + endurance*9 + level*6 + skillEffect('hp') + raceHp + specValue('hp'))` |
| `energyMax` | `round(35 + focus*6 + level*3 + skillEffect('energy') + raceBonus('energy') + specValue('energy') + eq.energy)` |
| `attack` | `round(6 + strength*1.6 + saber*1.2 + level*1.2)` |
| `defense` | `round(2 + endurance*0.9 + level*0.5)` |
| `crit` | `clamp(0.05 + agility*0.006 + focus*0.004 + skillEffect('crit'), 0, 0.75)` |
| `dodge` | `clamp(0.02 + agility*0.005 + skillEffect('dodge'), 0, 0.6)` |
| `block` | `clamp(0.2 + endurance*0.006 + skillEffect('block'), 0, 0.8)` |
| `damageBonus` | `skillEffect('damage')` |
| `speedBonus` | `skillEffect('speed')` |
| `pierceBonus` | `skillEffect('pierce')` |
| `energyRegen` | `skillEffect('energyRegen')` |
| `damageTaken` | `skillEffect('damageTaken')` |

## Меч (`derived.sword(sword)`)

База из деталей (`handleStats`, `emitterStats`, `crystalStats`):

| Параметр | База |
|---|---|
| `damage` | `round(12 + crystal.damage*2 + handle.power + emitter.power)` |
| `speed` | `round(10 + crystal.speed + handle.speed + emitter.focus*0.3)` |
| `crit` | `0.05 + crystal.crit*0.01 + emitter.crit*0.008 + skillEffect('crit')` |
| `pierce` | `crystal.pierce*0.01 + emitter.pierce*0.008 + skillEffect('pierce')` |
| `energy` | `round(6 + crystal.energy + emitter.energy*0.4)` |
| `stability` | `round(40 + crystal.stability*4 + handle.stability*2 + emitter.focus)` |

Эффект кристалла (`labBoost = 1 + upgrades.value('lab')`):

| Эффект | Изменение |
|---|---|
| `fast` | `speed *= 1 + 0.2 * labBoost` |
| `heavy` | `damage *= 1 + 0.25 * labBoost` |
| `balanced` | `damage *= 1 + 0.1 * labBoost`, `stability += round(10 * labBoost)` |
| `pierce` | `pierce += 0.25 * labBoost` |
| `focus` | `crit += 0.08` (лаборатория не усиливает) |
| `stable` | `energy *= 1 - 0.25 * labBoost` |

Далее:
- `damage *= 1 + skillEffect('damage')`, `speed *= 1 + skillEffect('speed')`;
- качество (`tier.statMult`): умножает `damage`, `speed`, `stability`; `crit` и `pierce`
  не масштабируются;
- модификации (`SW.game.modsFor`): `damage`/`speed`/`stability`/`energy` — множители
  `1 + value`; `crit`/`pierce` — аддитивно с ограничениями;
- `crit` clamp `0.01..0.8`, `pierce` clamp `0..0.9`, `energy >= 1`.

## Слоты модификаций

`modSlots(sword) = 1 + floor(skillEffect('modSlots')) + upgrades.value('tools') +
tier.extraSlots`.

## Боевые параметры (`derived.combatStats()`)

| Параметр | Формула |
|---|---|
| `attack` | `round(p.attack + power * 0.5)`, `power = sword ? sword.damage : round(p.attack*0.6)` |
| `damage` | `round((sword ? sword.damage : 8) * (1 + shipWeapon))` |
| `speed` | `(sword ? sword.speed : 10) + eq.speed` |
| `crit` | `clamp(p.crit + sword.crit + eq.crit*0.01, 0, 0.85)` |
| `pierce` | `clamp(p.pierceBonus + sword.pierce, 0, 0.95)` |
| `defense` | `round(p.defense + eq.def)` |
| `dodge` | `clamp(p.dodge + eq.dodge*0.01, 0, 0.6)` |
| `damageTaken` | `clamp(p.damageTaken - shipShield - compShield, -0.6, 1)` |
| `energyCost` | `sword ? sword.energy : 5` |
| `stability` | `sword ? sword.stability : 50` |

## Доступность

- `skillAvailable(skill)` — проверка `req {id, rank}`.
- `canBuySkill(skill)` — доступность, не максимальный ранг, есть очко навыков.
- `planetAvailable(planet)` — открыта ли планета; иначе причина (уровень/задание).

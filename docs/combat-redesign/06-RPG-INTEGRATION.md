# Интеграция с RPG-системой и наградами

> Этап 1. Проектирование. Код не изменялся.

## 1. Источники характеристик

Используются существующие функции, без дублирования формул:

```js
const s = SW.game.derived.combatStats(); // hp, energy, attack, damage, speed, crit, pierce, defense, dodge, block, energyRegen, damageTaken, energyCost, stability, sword
const p = SW.game.derived.player();      // level, stats, hpMax, energyMax, ...
const sword = SW.game.derived.equippedStats();
const armor = SW.game.derived.armor();
const eq = SW.game.derived.equipmentBonus();
const skill = SW.game.derived.skillEffect;
```

Если меч не экипирован, `derived.combatStats()` уже подставляет `damage: 8`, `speed: 10`, `stability: 50`. Это поведение сохраняется.

## 2. Урон игрока по противнику

```text
tipSpeed   = |vTip| в момент попадания
refSpeed   = 900 + sword.speed * 10
swing      = clamp(tipSpeed / refSpeed, 0.25, 1.8)
phaseMult  = active: 1.0, windup: 0.0 (урон не наносится), ability: по способности
base       = s.damage * swing * phaseMult
strength   = 1 + (stats.strength - 5) * 0.015
heavyBonus = тяжёлый удар/способность ? 1 + (stats.strength - 5) * 0.02 : 1
raw        = base * strength * heavyBonus * abilityMult
crit       = random() < s.crit
raw       *= crit ? 1.6 : 1
mitigation = 100 / (100 + enemyDef * (1 - clamp(s.pierce, 0, 0.95)))
damage     = max(1, round(raw * mitigation * variance))
```

`variance = 0.9 + random() * 0.2` — как в текущем `dealToEnemy`.

Ограничения:

- урон не наносится в `windup` и `recovery`;
- один удар не может нанести урон дважды;
- попадание по клинку не равно попаданию по телу;
- способности используют свои множители, но проходят ту же защиту и крит.

## 3. Урон противника по игроку

```text
base       = enemy.atk * abilityPower
mitigation = 100 / (100 + s.defense * (1 - enemyPierce))
damage     = base * mitigation * variance
block      = игрок в блоке ? (1 - s.block * 0.75) : 1
barrier    = активен ? (1 - 0.45) : 1
damage    *= (1 + s.damageTaken)
damage     = max(1, round(damage))
```

Дополнительно:

- `dodge` и `lowHpDodge` дают шанс полного избегания (как в текущем `enemyTurn`);
- `invuln` после попадания;
- `stagger` при сильном ударе, если не хватило стабильности/энергии.

Формулы согласованы с текущим пошаговым боем, чтобы баланс не «прыгнул».

## 4. Влияние характеристик

| Характеристика | Влияние |
|---|---|
| Сила | урон, эффективность тяжёлых ударов, масса клинка |
| Ловкость | скорость руки, угловая скорость, восстановление, уклонение |
| Выносливость | HP, защита, стабильность |
| Интеллект | сила способностей, снижение расхода энергии |
| Концентрация | энергия, крит, регенерация |
| Мастерство | атака, скорость, качество меча |
| Меч | базовый урон, скорость, крит, пробивание, расход, стабильность |
| Кристалл | эффект: fast/heavy/pierce/focus/stable/double |
| Броня | защита, энергия, уклонение, скорость (включая штрафы) |
| Моды | урон/скорость/крит/пробивание/стабильность/энергия |
| Навыки | все числовые эффекты из `skillEffect` |

Ключевой принцип: характеристики дают преимущество, но не заменяют управление. Игрок с хорошей техникой может победить более сильного противника, потому что попадания и парирования зависят от реального движения.

## 5. Энергия

- Стартовое значение — `data.vitals.energy`.
- Регенерация: `energyRegen` из derived пересчитывается в секунду (например, `energyRegen / 2` в секунду, точная настройка в прототипе).
- Замах стоит энергию; блок и парирование — тоже.
- При нуле энергии блок слабеет, способности недоступны, но игрок не парализован.
- Расход способности: `cost * (1 - min(0.3, intellect * 0.01)) * sword.energy / referenceEnergy`.
- Навык `energyOnBlock` возвращает энергию при парировании.
- Энергия не сохраняется в live-состоянии отдельно: авторитет — `SW.game.data.vitals.energy`.

## 6. HP и запись в состояние

Авторитет HP — `SW.game.data.vitals.hp`.

- При попадании: `vitals.hp = clamp(hp - damage, 0, hpMax)`.
- Вызов `SW.game.changed('combat-hit')` — не чаще 4 раз в секунду (throttle), чтобы не перерисовывать HUD и не сохранять игру каждый кадр.
- `SW.game.save.schedule()` срабатывает из `changed`.
- При смерти игрока — `realtime` фиксирует поражение и вызывает общий расчёт итогов.

## 7. Награды за победу — ровно один раз

Из текущего `victory()` выносится единая функция:

```js
SW.combat.rewards.settleVictory(enemy, state)
```

Порядок сохраняется:

1. `SW.game.addXp(enemy.xp)`;
2. `SW.game.addCredits(enemy.credits, 'Победа: ' + enemy.name)`;
3. дропы по `chance` с `inventory.add(..., { silent: true })`;
4. `SW.game.recordBattle(true, enemy.id, enemy.boss)`;
5. `SW.game.quests.progress('kill', enemy.id, 1)`;
6. `state.rewards = rewards`;
7. `SW.game.changed('combat-victory')`;
8. `SW.game.save.saveNow('combat-victory')`;
9. `SW.events.emit('combat:end', { result: 'victory', enemy, rewards })`.

Защита от повторов:

```js
if (state.settled) return state.rewards;
state.settled = true;
```

Дополнительно:

- `settleVictory` не вызывается из `view()`;
- повторный `rerender` не начисляет награды;
- повторный `enter` того же боя не начисляет награды, потому что это новый `state`, но старый результат уже закрыт;
- кнопка «Ещё бой» создаёт новый бой через `combat.close()` + `navigate(..., { force: true })` (как сейчас), награды нового боя начисляются один раз.

## 8. Поражение

Поведение сохраняется:

1. потеря 10% кредитов;
2. HP = 35% максимума;
3. энергия = 40% максимума;
4. `recordBattle(false, enemy.id, enemy.boss)`;
5. `changed('combat-defeat')`;
6. `saveNow('combat-defeat')`;
7. `events.emit('combat:end', { result: 'defeat', enemy })`.

Защита: `state.settled`.

## 9. Отступление

- Доступно только не-боссу.
- Вероятность 55%, как в текущем `flee()`.
- При успехе: `result: 'flee'`, `changed`, событие, возврат на планету.
- При неудаче: игрок получает штраф — короткий `stagger`/потеря энергии, бой продолжается.
- В паузе есть кнопка «Отступить» с подтверждением.

## 10. Квесты, достижения, коллекции

Все существующие точки вызываются без изменений:

- `quests.progress('kill', enemyId, 1)` — один раз за победу;
- `recordBattle` обновляет `combat.record` и `collections.enemies`;
- `progress.checkAchievements()` вызывается внутри `recordBattle` и `addXp`;
- `collections.syncWorkshop` не затрагивается;
- задания на исследование/крафт не затрагиваются.

## 11. Сохранения

Не меняются:

- `saber-workshop.game.v1` — та же схема, `schemaVersion: 1`;
- `sword-workshop.v2` — не затрагивается;
- `saber-workshop.prefs` — не затрагивается.

Живой бой не сохраняется. При перезагрузке страницы бой не восстанавливается — это соответствует текущему поведению.

Единственные необходимые правки вне нового модуля:

1. `game.reset()` — остановить realtime-движок.
2. `battle.js` — использовать новый движок.
3. `index.html` — подключить новые скрипты.
4. `tools/smoke_test.js` — добавить скрипты и Canvas-заглушку.

## 12. Риски для других систем

| Риск | Мера |
|---|---|
| Двойное начисление наград | `settled` + единая функция |
| Перерисовка Canvas через `game.changed` | экран боя не подписан на `watchGame` |
| Частые сохранения | throttle `changed` |
| Сброс игры во время боя | `realtime.stop('reset')` |
| Изменение баланса старого боя | старые формулы и API не меняются |
| Потеря совместимости импорта | схема не меняется |

## 13. Критерии готовности

1. Урон зависит от характеристик и меча.
2. Броня и навыки реально снижают урон.
3. Энергия расходуется и восстанавливается.
4. Победа/поражение дают те же последствия, что раньше.
5. Награды начисляются ровно один раз.
6. Квесты, достижения и коллекции обновляются.
7. Сохранения и импорт не ломаются.

# Мини-игры и выживание

Модули: `js/game/minigames.js`, `js/game/survival.js`; данные: `js/data/activities.js`.

## Мини-игры

- 4 мини-игры (`activities.minigame(id)`): у каждой `reward { credits [min,max],
  xp [min,max], items [[id,qty]] }`.
- Сложности (`DIFFICULTIES`): `easy` ×1.0, `normal` ×1.5, `hard` ×2.2.
- Уровень сессии: `clamp(floor(playerLevel / 3), 0, 6)`.
- Логика чистая (отделена от экрана, тестируется в Node):
  - `hackSequence(level, rng)` — последовательность `3 + level` сигналов (0..5);
  - `repairZone(level, t)` — положение движка `0..1`;
  - `repairHit(position, zone, zoneWidth)` — `perfect`/`good`/`miss`;
  - `assembleRound(bank, index)` — вопрос-варианты;
  - `reactionScore(times)` — `score = max(0, round(1000 − avg*100))`, промах = +1.5 с.
- `start(id, difficultyId)` — создание сессии.
- `finish(session, success)`:
  - дневной лимит наград: `DAILY_CAP = 6` начислений в игровой день
    (`minigames.day`, `minigames.count`);
  - награды: `credits = round(rand(min,max) * mult * (1 + companionBonus('minigame')))`,
    `xp = round(rand(min,max) * mult)`, предметы;
  - `mult = difficulty.mult * (1 + level * 0.1)`;
  - рекорд: `minigames.best[id] = max(best, credits)`;
  - `plays++`, событие `minigame`, сохранение.
- `playsLeftToday()` — остаток лимита.

## Выживание

- Режим волн; баланс основной кампании не меняется.
- Конфигурация: `activities.survival` — `bossEvery`, `bossPool`, `enemyPool`,
  `waveScale(wave)`, `waveReward(wave)`, `hpRegenPerWave`, `energyPerWave`,
  `milestoneItem(wave)`.
- Сессия эфемерная (не сохраняется; забег можно прервать).
- `start()` — проверка HP > 0, `survival.runs++`.
- `nextEnemyId(wave)` — каждые `bossEvery` волн босс из `bossPool`; иначе пул расширяется
  с волной (`maxIndex = min(pool.length−1, 1 + floor(w/2))`).
- `waveScale(wave)` — множитель силы врагов (передаётся в `realtime` как `options.waveScale`).
- `onVictory()` — `wave++`, награды (`waveReward`), частичное восстановление
  (`hpRegenPerWave`, `energyPerWave`), вехи (предметы каждые 5 волн), рекорд
  (`survival.best`).
- `onDefeat()` — конец забега, возврат итогов (волна, кредиты, опыт, рекорд).
- `finish()` — принудительное завершение.

## Ограничение наград

- И мини-игры, и выживание используют дневной лимит? — Мини-игры: да (6/день).
  Выживание: награды за волны не ограничены дневным лимитом (ограничен только рекорд
  и баланс).

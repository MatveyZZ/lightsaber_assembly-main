'use strict';
/* Этап 7: режим выживания — волны врагов с постепенным усложнением.
   Баланс основной кампании не меняется; рекорд сохраняется в state.survival.
   Бои идут через обычный движок арены (options.waveScale в realtime). */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const survival = SW.game.survival = {};

  function data() { return SW.game.data; }

  /* Эфемерная сессия забега (не сохраняется: забег можно прервать). */
  let run = null;

  survival.config = function () { return SW.data.activities.survival; };

  survival.active = function () { return !!run && run.active; };

  survival.run = function () { return run; };

  survival.start = function () {
    const d = data();
    if (!d) return { ok: false, reason: 'Нет персонажа.' };
    const p = SW.game.derived.player();
    if (p.hp <= 0) return { ok: false, reason: 'Вы без сознания. Восстановите здоровье.' };
    run = {
      active: true,
      wave: 0,
      startedAt: Date.now(),
      totalCredits: 0,
      totalXp: 0
    };
    d.survival.runs++;
    SW.game.changed('survival-start');
    return { ok: true, run: run };
  };

  /* Следующий противник волны. Боссы — каждые bossEvery волн. */
  survival.nextEnemyId = function (wave) {
    const cfg = survival.config();
    const w = wave || (run ? run.wave + 1 : 1);
    if (w % cfg.bossEvery === 0) {
      const idx = Math.min(Math.floor(w / cfg.bossEvery) - 1, cfg.bossPool.length - 1);
      return cfg.bossPool[Math.max(0, idx)];
    }
    /* Пул расширяется с волной: ранние волны — слабые враги. */
    const maxIndex = Math.min(cfg.enemyPool.length - 1, 1 + Math.floor(w / 2));
    const pool = cfg.enemyPool.slice(0, maxIndex + 1);
    return U.pick(pool);
  };

  survival.waveScale = function (wave) {
    return survival.config().waveScale(wave || (run ? run.wave : 1));
  };

  /* Вызывается экраном боя при победе в активном забеге. */
  survival.onVictory = function () {
    if (!run || !run.active) return null;
    run.wave++;
    const d = data();
    const cfg = survival.config();
    const reward = cfg.waveReward(run.wave);
    SW.game.addCredits(reward.credits, 'Выживание: волна ' + run.wave);
    SW.game.addXp(reward.xp);
    run.totalCredits += reward.credits;
    run.totalXp += reward.xp;

    /* Между волнами: частичное восстановление. */
    const p = SW.game.derived.player();
    d.vitals.hp = Math.min(p.hpMax, d.vitals.hp + Math.round(p.hpMax * cfg.hpRegenPerWave));
    d.vitals.energy = Math.min(p.energyMax, d.vitals.energy + cfg.energyPerWave);

    /* Вехи: предметы каждые 5 волн. */
    const milestone = cfg.milestoneItem(run.wave);
    if (milestone) SW.game.inventory.add(milestone.id, milestone.qty, { silent: true, toast: true });

    /* Рекорд. */
    if (d.survival.best < run.wave) d.survival.best = run.wave;

    SW.game.changed('survival-wave');
    SW.game.save.schedule();
    return { wave: run.wave, reward: reward, milestone: milestone };
  };

  /* Поражение завершает забег. */
  survival.onDefeat = function () {
    if (!run || !run.active) return null;
    const result = { wave: run.wave, credits: run.totalCredits, xp: run.totalXp, best: data().survival.best };
    run.active = false;
    SW.game.changed('survival-end');
    SW.game.save.schedule();
    return result;
  };

  survival.finish = function () {
    if (!run) return null;
    const result = survival.onDefeat() || { wave: run.wave, credits: run.totalCredits, xp: run.totalXp, best: data().survival.best };
    run = null;
    return result;
  };

  survival.best = function () {
    const d = data();
    return d ? d.survival.best : 0;
  };
})();
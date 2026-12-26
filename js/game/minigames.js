'use strict';
/* Этап 7: мини-игры — чистая логика + выдача наград с дневным лимитом.
   Логика отделена от экрана, чтобы тестировать в Node. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const mg = SW.game.minigames = {};

  function data() { return SW.game.data; }

  const DAILY_CAP = 6; /* начислений наград в игровой день */

  mg.DIFFICULTIES = [
    { id: 'easy', name: 'Лёгкая', mult: 1 },
    { id: 'normal', name: 'Средняя', mult: 1.5 },
    { id: 'hard', name: 'Сложная', mult: 2.2 }
  ];

  mg.def = function (id) { return SW.data.activities.minigame(id); };

  /* ---------- Логика мини-игр (чистые функции) ---------- */

  /* Взлом: последовательность из N сигналов. */
  mg.hackSequence = function (level, rng) {
    const rand = rng || Math.random;
    const len = 3 + level;
    const seq = [];
    for (let i = 0; i < len; i++) seq.push(Math.floor(rand() * 6));
    return seq;
  };

  mg.checkSequence = function (input, target) {
    for (let i = 0; i < target.length; i++) {
      if (input[i] !== target[i]) return false;
    }
    return input.length >= target.length;
  };

  /* Ремонт: положение движка и качество удара (0..1 — расстояние до зоны). */
  mg.repairZone = function (level, t) {
    const speed = 0.6 + level * 0.25;
    return (Math.sin(t * speed * Math.PI) + 1) / 2;
  };

  mg.repairHit = function (position, zone, zoneWidth) {
    const dist = Math.abs(position - zone);
    if (dist <= (zoneWidth || 0.12)) return 'perfect';
    if (dist <= (zoneWidth || 0.12) * 2.2) return 'good';
    return 'miss';
  };

  /* Сборка: вопрос-варианты. bank — пул { q, options, answer }. */
  mg.assembleRound = function (bank, index) {
    return bank[index % bank.length];
  };

  /* Реакция: среднее время по попаданиям; промах = +1.5 с штраф. */
  mg.reactionScore = function (times) {
    if (!times.length) return { score: 0, avg: 0 };
    const avg = times.reduce(function (a, b) { return a + b; }, 0) / times.length;
    const score = Math.max(0, Math.round(1000 - avg * 100));
    return { score: score, avg: Math.round(avg * 100) / 100 };
  };

  /* ---------- Сессии ---------- */

  mg.start = function (id, difficultyId) {
    const def = mg.def(id);
    if (!def) return { ok: false, reason: 'Мини-игра не найдена.' };
    const diff = mg.DIFFICULTIES.filter(function (d) { return d.id === (difficultyId || 'easy'); })[0] || mg.DIFFICULTIES[0];
    const d = data();
    const level = d ? U.clamp(Math.floor(d.progression.level / 3), 0, 6) : 0;
    return {
      ok: true,
      session: { id: id, difficulty: diff.id, mult: diff.mult, level: level, step: 0, mistakes: 0, done: false, data: {} }
    };
  };

  /* Завершение сессии: награды с учётом дневного лимита и бонуса спутника. */
  mg.finish = function (session, success) {
    const d = data();
    if (!d || !session) return { ok: false, reason: 'Нет сессии.' };
    d.minigames.plays++;

    const result = { ok: true, success: !!success, rewards: null, capped: false };

    /* Дневной лимит наград. */
    if (d.minigames.day !== d.calendar.day) {
      d.minigames.day = d.calendar.day;
      d.minigames.count = 0;
    }
    const capped = d.minigames.count >= DAILY_CAP;
    result.capped = capped;

    if (success && !capped) {
      const def = mg.def(session.id);
      const mult = session.mult * (1 + session.level * 0.1);
      const compBonus = SW.game.story.companionBonus('minigame');
      const credits = Math.round(U.rand(def.reward.credits[0], def.reward.credits[1]) * mult * (1 + compBonus));
      const xp = Math.round(U.rand(def.reward.xp[0], def.reward.xp[1]) * mult);
      d.minigames.count++;
      SW.game.addCredits(credits, 'Мини-игра: ' + def.name);
      SW.game.addXp(xp);
      const items = [];
      (def.reward.items || []).forEach(function (pair) {
        SW.game.inventory.add(pair[0], pair[1], { silent: true });
        items.push({ id: pair[0], qty: pair[1] });
      });
      result.rewards = { credits: credits, xp: xp, items: items };
      /* Рекорд: очки = кредиты за забег. */
      if ((d.minigames.best[session.id] || 0) < credits) d.minigames.best[session.id] = credits;
    }

    SW.game.changed('minigame');
    SW.game.save.schedule();
    return result;
  };

  mg.best = function (id) {
    const d = data();
    return d ? (d.minigames.best[id] || 0) : 0;
  };

  mg.playsLeftToday = function () {
    const d = data();
    if (!d) return DAILY_CAP;
    if (d.minigames.day !== d.calendar.day) return DAILY_CAP;
    return Math.max(0, DAILY_CAP - d.minigames.count);
  };
})();
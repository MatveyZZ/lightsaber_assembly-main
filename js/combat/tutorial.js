'use strict';
/*
 * SABER WORKSHOP — interactive combat tutorial.
 *
 * A short guided sequence for the first duel. Each step waits for the player
 * to actually perform the action, so the tutorial teaches by doing instead of
 * by scrolling through text. Completion is stored in save flags.
 */
(function () {
  const SW = window.SW;
  const P = SW.combatPhysics;
  const T = SW.combatTutorial = SW.combatTutorial || {};

  const FLAG = 'combatTutorial';
  const HOLD = 3; /* consecutive HUD updates before a step is accepted */

  const STEPS = [
    {
      id: 'grip',
      title: 'Хват клинка',
      text: 'Курсор или палец задаёт цель для руки. Клинок идёт за ней с инерцией — это не прыжок, а тяга.',
      hint: 'Поднесите кончик клинка к противнику.',
      check: function (s) {
        const tip = P.bladeTip(s.player);
        return Math.abs(tip.x - s.enemy.x) < 170 && Math.abs(tip.y - (s.enemy.y - 100)) < 190;
      }
    },
    {
      id: 'swing',
      title: 'Замах',
      text: 'Резкое движение разгоняет кончик клинка. Медленное движение безопаснее,но не наносит урона.',
      hint: 'Сделайте быстрый замах в сторону противника.',
      check: function (s) { return s.player.swingPhase !== 'none'; }
    },
    {
      id: 'hit',
      title: 'Попадание',
      text: 'Урон считается из скорости клинка в момент касания корпуса.',
      hint: 'Нанесите противнику удар.',
      check: function (s) { return s.enemy.hp < s.enemy.hpMax; }
    },
    {
      id: 'clash',
      title: 'Стычка',
      text: 'Клинки сталкиваются по-настоящему: сильный удар сбивает противника с подготовки.',
      hint: 'Сталкнитесь с клинком противника.',
      check: function (s) { return (s.clashes || 0) > 0; }
    },
    {
      id: 'ability',
      title: 'Способность',
      text: 'Нижняя панель — способности. Они тратят энергию и имеют перезарядку.',
      hint: 'Примените любую способность (клавиши 1–4).',
      check: function (s) { return (s.abilitiesUsed || 0) > 0; }
    },
    {
      id: 'win',
      title: 'Основы пройдены',
      text: 'Победите противника — и арена останется только вашей.',
      hint: 'Одолейте противника.',
      check: function (s) { return s.phase === 'victory'; }
    }
  ];

  T.STEPS = STEPS;
  T.FLAG = FLAG;

  T.isDone = function () {
    return !!(SW.game.data && SW.game.data.flags && SW.game.data.flags[FLAG]);
  };

  T.complete = function () {
    if (!SW.game.data) return false;
    if (SW.game.data.flags[FLAG]) return false;
    SW.game.flag(FLAG, true);
    SW.game.changed('tutorial');
    return true;
  };

  T.reset = function () {
    if (!SW.game.data) return false;
    SW.game.flag(FLAG, false);
    SW.game.changed('tutorial');
    return true;
  };

  /* Only the first duel against a non-boss starts the lesson. */
  T.shouldRun = function (state) {
    if (!state || !state.def) return false;
    if (!SW.game.data) return false;
    if (state.def.boss) return false;
    if (T.isDone()) return false;
    return true;
  };

  T.create = function (state) {
    if (!T.shouldRun(state)) return null;
    let index = 0;
    let hold = 0;
    let active = true;
    let finished = false;

    function current() {
      return active && index < STEPS.length ? STEPS[index] : null;
    }

    return {
      total: STEPS.length,
      index: function () { return index; },
      step: current,
      isActive: function () { return active; },
      isFinished: function () { return finished; },

      /* Called from the HUD callback; returns an event when something changed. */
      update: function (state) {
        if (!active || !state) return null;
        const step = STEPS[index];
        if (!step) return null;

        let passed = false;
        try { passed = !!step.check(state); } catch (e) { passed = false; }

        if (!passed) { hold = 0; return null; }
        hold++;
        if (hold < HOLD) return null;
        hold = 0;
        index++;

        if (index >= STEPS.length) {
          active = false;
          finished = true;
          T.complete();
          return { advanced: true, done: true, step: null };
        }
        return { advanced: true, done: false, step: STEPS[index] };
      },

      skip: function () {
        active = false;
        finished = true;
        T.complete();
      }
    };
  };
})();

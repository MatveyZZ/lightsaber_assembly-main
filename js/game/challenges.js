'use strict';
/* Этап 7: испытания — разовые проверки прогресса с наградами.
   Награды выдаются один раз (state.challenges.done). */
(function () {
  const SW = window.SW;

  const challenges = SW.game.challenges = {};

  function data() { return SW.game.data; }

  challenges.def = function (id) { return SW.data.activities.challenge(id); };

  challenges.status = function (id) {
    const d = data();
    const def = challenges.def(id);
    if (!d || !def) return 'unavailable';
    if (d.challenges.done[id]) return 'claimed';
    return def.check(d) ? 'ready' : 'in-progress';
  };

  challenges.progressOf = function (id) {
    const d = data();
    const def = challenges.def(id);
    if (!d || !def) return [0, 1];
    return def.progress(d);
  };

  challenges.list = function (cat) {
    return SW.data.activities.challenges
      .filter(function (c) { return !cat || cat === 'all' || c.cat === cat; })
      .map(function (c) {
        const st = challenges.status(c.id);
        const pr = challenges.progressOf(c.id);
        return { def: c, status: st, current: pr[0], target: pr[1] };
      });
  };

  challenges.readyCount = function () {
    return challenges.list('all').filter(function (row) { return row.status === 'ready'; }).length;
  };

  challenges.claim = function (id) {
    const d = data();
    const def = challenges.def(id);
    if (!d || !def) return { ok: false, reason: 'Испытание не найдено.' };
    if (d.challenges.done[id]) return { ok: false, reason: 'Награда уже получена.' };
    if (!def.check(d)) return { ok: false, reason: 'Условия ещё не выполнены.' };
    d.challenges.done[id] = { at: SW.util.now() };
    const reward = def.reward || {};
    if (reward.credits) SW.game.addCredits(reward.credits, 'Испытание: ' + def.name);
    if (reward.xp) SW.game.addXp(reward.xp);
    (reward.items || []).forEach(function (pair) {
      SW.game.inventory.add(pair[0], pair[1], { silent: true, toast: true });
    });
    SW.ui.toast('Испытание пройдено: ' + def.name, 'reward', 3200);
    SW.game.changed('challenge');
    SW.game.progress.checkAchievements();
    SW.game.save.schedule();
    return { ok: true, id: id };
  };
})();
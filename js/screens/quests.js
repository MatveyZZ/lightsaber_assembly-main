'use strict';
/* Quest journal. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  let tab = 'active';

  function objectiveRows(quest, active) {
    const stage = quest.stages[active.stage];
    if (!stage) return '';
    return stage.objectives.map(function (objective, index) {
      const current = active.objectives[index] || 0;
      return '<li class="obj ' + (current >= objective.count ? 'done' : '') + '">' + UI.icon(current >= objective.count ? 'check' : 'dot') +
        '<span>' + U.esc(objective.label) + '</span><b>' + current + '/' + objective.count + '</b></li>';
    }).join('');
  }

  function rewardText(rewards) {
    if (!rewards) return '';
    const bits = [];
    if (rewards.xp) bits.push('+' + rewards.xp + ' опыта');
    if (rewards.credits) bits.push('+' + rewards.credits + ' кредитов');
    if (rewards.items) rewards.items.forEach(function (i) {
      const item = SW.data.item(i.id);
      bits.push((item ? item.name : i.id) + (i.qty > 1 ? ' ×' + i.qty : ''));
    });
    if (rewards.unlockRecipe) bits.push('рецепт');
    if (rewards.unlockPlanet) bits.push('новый маршрут');
    if (rewards.rep) bits.push('репутация');
    return bits.join(' · ');
  }

  SW.router.add('quests', {
    name: 'quests', title: 'Задания', className: 'app game-app fixed-scene', shell: true,
    view: function () {
      const d = SW.game.data;
      if (!d) return S.frame('quests-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы открыть журнал заданий.', 'create'));
      const active = SW.game.quests.activeList();
      const completed = SW.game.quests.completedList();
      const available = SW.data.progress.quests.filter(function (q) {
        return SW.game.quests.status(q.id) === 'available';
      });

      let body = '';
      if (tab === 'active') {
        body = active.length ? active.map(function (row) {
          const quest = row.quest;
          const stage = quest.stages[row.active.stage];
          return '<article class="quests-card">' +
            '<div class="quests-card-head">' +
            '<span class="quests-type ' + (quest.type === 'main' ? 'quests-type-main' : '') + '">' + 
            (quest.type === 'main' ? 'Сюжет' : quest.type === 'side' ? 'Побочное' : quest.type === 'craft' ? 'Ремесло' : 'Исследование') + '</span>' +
            '<h3 class="quests-card-title">' + U.esc(quest.name) + '</h3>' +
            '<p class="quests-card-desc">' + U.esc(quest.desc) + '</p>' +
            '</div>' +
            '<div class="quests-stage"><b>Этап ' + (row.active.stage + 1) + '/' + quest.stages.length + ':</b> ' + U.esc(stage ? stage.text : '') + '</div>' +
            '<ul class="quests-objectives">' + objectiveRows(quest, row.active) + '</ul>' +
            '<div class="quests-card-foot"><span class="quests-reward">Награда: ' + U.esc(rewardText(stage && stage.rewards)) + '</span></div>' +
            '</article>';
        }).join('') : S.empty('Нет активных заданий', 'Поговорите с NPC на планетах или откройте вкладку «Доступные».');
      } else if (tab === 'available') {
        body = available.length ? available.map(function (quest) {
          const issues = SW.game.quests.requirements(quest);
          const giver = SW.data.world.npc(quest.giver);
          return '<article class="quests-card quests-card-available">' +
            '<div class="quests-card-head">' +
            '<span class="quests-type">' + (quest.type === 'main' ? 'Сюжет' : quest.type === 'side' ? 'Побочное' : 'Задание') + '</span>' +
            '<h3 class="quests-card-title">' + U.esc(quest.name) + '</h3>' +
            '<p class="quests-card-desc">' + U.esc(quest.desc) + '</p>' +
            '</div>' +
            '<div class="quests-meta"><span>Выдаёт: <b>' + U.esc(giver ? giver.name : '—') + '</b></span>' +
            (quest.requires && quest.requires.level ? '<span>Нужен уровень: <b>' + quest.requires.level + '</b></span>' : '') + '</div>' +
            '<div class="quests-card-foot">' + (issues.length
              ? '<span class="quests-lock">' + UI.icon('lock') + U.esc(issues[0]) + '</span>'
              : '<button class="metal primary" data-act="start" data-id="' + quest.id + '">Взять задание</button>' +
                (giver ? '<button class="metal" data-nav="dialogue/' + giver.id + '">К NPC</button>' : '')) +
            '</div></article>';
        }).join('') : S.empty('Нет доступных заданий', 'Сюжет откроется по мере роста уровня и общения с NPC.');
      } else {
        body = completed.length ? completed.map(function (row) {
          return '<article class="quests-card quests-card-completed"><div class="quests-card-head">' +
            '<span class="quests-type quests-type-done">Выполнено</span>' +
            '<h3 class="quests-card-title">' + U.esc(row.quest.name) + '</h3>' +
            '<p class="quests-card-desc">' + U.esc(row.quest.desc) + '</p>' +
            '</div><div class="quests-card-foot"><span class="quests-date">' + (row.at ? new Date(row.at).toLocaleDateString('ru') : '') + '</span></div></article>';
        }).join('') : S.empty('Пока пусто', 'Выполненные задания появятся здесь.');
      }

      return '<div class="screen quests-screen"><div class="screen-body">' +
        '<header class="quests-header">' +
        '<div class="quests-header-main">' +
        '<span class="eyebrow">Журнал</span>' +
        '<h1 class="quests-title">Задания</h1>' +
        '<p class="quests-desc">Активные цели, доступные контракты и завершённые истории.</p>' +
        '</div>' +
        '<div class="quests-header-stats">' +
        '<span class="quests-stat">' + UI.icon('scroll') + active.length + ' активных</span>' +
        '<span class="quests-stat">' + UI.icon('star') + available.length + ' доступно</span>' +
        '<span class="quests-stat">' + UI.icon('check') + completed.length + ' выполнено</span>' +
        '</div>' +
        '</header>' +
        '<nav class="quests-tabs" role="tablist">' +
        '<button class="inv-tab ' + (tab === 'active' ? 'active' : '') + '" data-act="tab" data-id="active">Активные (' + active.length + ')</button>' +
        '<button class="inv-tab ' + (tab === 'available' ? 'active' : '') + '" data-act="tab" data-id="available">Доступные (' + available.length + ')</button>' +
        '<button class="inv-tab ' + (tab === 'completed' ? 'active' : '') + '" data-act="tab" data-id="completed">Выполненные (' + completed.length + ')</button>' +
        '</nav>' +
        '<div class="quests-list">' + body + '</div></div></div>';
    },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      tab: function (el) { tab = el.dataset.id; SW.router.rerender(); },
      start: function (el) {
        const result = SW.game.quests.start(el.dataset.id);
        if (!result.ok) { SW.ui.toast(result.reason, 'danger', 3200); return; }
        SW.ui.toast('Задание взято.', 'success');
        SW.router.rerender();
      }
    }
  });
})();

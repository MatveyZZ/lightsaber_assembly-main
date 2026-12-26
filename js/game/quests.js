'use strict';
/* Quest engine: activation, objective tracking, stage rewards and failure. */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const quests = SW.game.quests = {};

  function data() { return SW.game.data; }

  /* Кампания (этап 4) хранится в SW.data.story и ищется как резерв. */
  quests.def = function (id) {
    return SW.data.progress.quest(id) ||
      (SW.data.story ? SW.data.story.campaignQuest(id) : null);
  };

  quests.isActive = function (id) { return !!(data() && data().quests.active[id]); };

  quests.isDone = function (id) { return !!(data() && data().quests.completed[id]); };

  quests.status = function (id) {
    if (!data()) return 'unavailable';
    if (data().quests.completed[id]) return 'completed';
    if (data().quests.failed[id]) return 'failed';
    if (data().quests.active[id]) return 'active';
    return 'available';
  };

  quests.requirements = function (quest) {
    const issues = [];
    if (!data()) return ['Нет персонажа'];
    if (quest.requires) {
      if (quest.requires.level && data().progression.level < quest.requires.level) {
        issues.push('Нужен ' + quest.requires.level + ' уровень');
      }
      if (quest.requires.flag && !data().flags[quest.requires.flag]) {
        issues.push('Нужен прогресс по сюжету');
      }
      if (quest.requires.quest && !data().quests.completed[quest.requires.quest]) {
        const req = quests.def(quest.requires.quest);
        issues.push('Сначала: «' + (req ? req.name : quest.requires.quest) + '»');
      }
    }
    return issues;
  };

  quests.start = function (id) {
    const quest = quests.def(id);
    if (!quest || !data()) return { ok: false, reason: 'Задание недоступно.' };
    if (quests.isDone(id)) return { ok: false, reason: 'Задание уже выполнено.' };
    if (quests.isActive(id)) return { ok: true, already: true };
    const issues = quests.requirements(quest);
    if (issues.length) return { ok: false, reason: issues[0] };

    data().quests.active[id] = { stage: 0, objectives: {}, startedAt: U.now() };
    SW.ui.toast('Новое задание: ' + quest.name, 'reward', 3000);
    SW.game.changed('quest-start');
    SW.events.emit('quest:start', { id: id });
    return { ok: true, quest: quest };
  };

  function stageOf(active, quest) {
    return quest.stages[active.stage] || null;
  }

  function stageComplete(active, stage) {
    return stage.objectives.every(function (objective, index) {
      return (active.objectives[index] || 0) >= objective.count;
    });
  }

  function applyRewards(rewards) {
    if (!rewards || !data()) return;
    if (rewards.xp) SW.game.addXp(rewards.xp);
    if (rewards.credits) SW.game.addCredits(rewards.credits, 'Награда за задание');
    if (rewards.items) SW.game.inventory.addRewards(rewards.items, { silent: true, toast: true });
    if (rewards.unlockRecipe) SW.game.unlockRecipe(rewards.unlockRecipe);
    if (rewards.unlockPlanet) SW.game.unlockPlanet(rewards.unlockPlanet);
    if (rewards.flag) data().flags[rewards.flag] = true;
    if (rewards.rep) SW.game.rep(rewards.rep.faction, rewards.rep.value);
    if (rewards.startQuest) quests.start(rewards.startQuest);
  }

  quests.progress = function (type, id, count) {
    if (!data()) return;
    const activeMap = data().quests.active;
    Object.keys(activeMap).forEach(function (questId) {
      const quest = quests.def(questId);
      const active = activeMap[questId];
      if (!quest || !active) return;
      const stage = stageOf(active, quest);
      if (!stage) return;
      let touched = false;
      stage.objectives.forEach(function (objective, index) {
        if (objective.type !== type) return;
        if (objective.id && id && objective.id !== id) return;
        if (objective.id && !id) return;
        const current = active.objectives[index] || 0;
        if (current >= objective.count) return;
        active.objectives[index] = Math.min(objective.count, current + (count || 1));
        touched = true;
      });
      if (!touched) return;

      if (!stageComplete(active, stage)) {
        SW.game.changed('quest-progress');
        return;
      }

      applyRewards(stage.rewards);
      SW.events.emit('quest:stage', { id: questId, stage: active.stage });

      if (active.stage + 1 >= quest.stages.length) {
        delete activeMap[questId];
        data().quests.completed[questId] = { at: U.now() };
        SW.ui.toast('Задание выполнено: ' + quest.name, 'success', 3600);
        SW.events.emit('quest:completed', { id: questId });
        SW.game.progress.checkAchievements();
      } else {
        active.stage++;
        active.objectives = {};
        SW.ui.toast('Новый этап: ' + quest.name, 'success', 3000);
      }
      SW.game.changed('quest-stage');
    });
  };

  quests.fail = function (id, reason) {
    if (!data() || !data().quests.active[id]) return false;
    delete data().quests.active[id];
    data().quests.failed[id] = { at: U.now(), reason: reason || '' };
    const quest = quests.def(id);
    SW.ui.toast('Задание провалено: ' + (quest ? quest.name : id), 'danger', 3600);
    SW.game.changed('quest-fail');
    return true;
  };

  quests.checkFailure = function () {
    if (!data()) return;
    Object.keys(data().quests.active).forEach(function (id) {
      const quest = quests.def(id);
      if (!quest || !quest.failIf) return;
      if (quest.failIf.type === 'rep') {
        if (SW.game.rep(quest.failIf.faction) < quest.failIf.below) quests.fail(id, 'Репутация упала слишком низко');
      }
    });
  };

  quests.activeList = function () {
    if (!data()) return [];
    return Object.keys(data().quests.active).map(function (id) {
      const quest = quests.def(id);
      const active = data().quests.active[id];
      return quest ? { quest: quest, active: active } : null;
    }).filter(Boolean);
  };

  quests.completedList = function () {
    if (!data()) return [];
    return Object.keys(data().quests.completed).map(function (id) {
      const quest = quests.def(id);
      return quest ? { quest: quest, at: data().quests.completed[id].at } : null;
    }).filter(Boolean);
  };

  quests.availableFor = function (npcId) {
    const campaign = SW.data.story ? SW.data.story.campaign : [];
    const all = SW.data.progress.quests.concat(campaign);
    return all.filter(function (quest) {
      if (quest.giver !== npcId) return false;
      if (quests.status(quest.id) !== 'available') return false;
      return quests.requirements(quest).length === 0;
    });
  };

  quests.objectiveText = function (quest, active, index) {
    const stage = quest.stages[active.stage];
    if (!stage) return '';
    const objective = stage.objectives[index];
    if (!objective) return '';
    const current = active.objectives[index] || 0;
    return objective.label + ' (' + current + '/' + objective.count + ')';
  };
})();

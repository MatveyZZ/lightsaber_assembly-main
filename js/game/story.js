'use strict';
/* Этап 4: движок сюжета — акты, выборы с последствиями, спутники,
   шкала стороны Силы, концовки. Задания кампании живут в SW.data.story
   и используются общим движком заданий (js/game/quests.js). */
(function () {
  const SW = window.SW;
  const U = SW.util;

  const story = SW.game.story = {};

  function data() { return SW.game.data; }

  story.quest = function (id) { return SW.data.story.campaignQuest(id); };

  /* ---------- Акты ----------
     Акт = 1 + число завершённых заданий кампании (без задания-концовки). */
  story.act = function () {
    const d = data();
    if (!d) return 1;
    let done = 0;
    SW.data.story.campaign.forEach(function (quest) {
      if (quest.type === 'ending') return;
      if (d.quests.completed[quest.id]) done++;
    });
    return U.clamp(1 + done, 1, 5);
  };

  story.isCampaignComplete = function () {
    const d = data();
    return !!(d && d.quests.completed['q-c-ending']);
  };

  /* ---------- Сторона Силы ---------- */
  story.side = function () {
    const d = data();
    return d ? d.story.side : 0;
  };

  story.sideLabel = function () {
    return SW.data.story.sideLabel(story.side());
  };

  story.changeSide = function (delta) {
    const d = data();
    if (!d || !delta) return;
    d.story.side = U.clamp(d.story.side + delta, -100, 100);
    SW.game.changed('side');
  };

  /* ---------- Выборы ---------- */

  /* Выбор доступен, если активировано задание кампании, чей этап содержит
     цель story-choice с данным id, и цель ещё не достигнута. */
  story.choiceAvailable = function (choiceId) {
    const d = data();
    if (!d || d.story.choices[choiceId]) return false;
    const active = d.quests.active;
    return Object.keys(active).some(function (questId) {
      const quest = story.quest(questId) || SW.data.progress.quest(questId);
      if (!quest) return false;
      const stage = quest.stages[active[questId].stage];
      if (!stage) return false;
      return stage.objectives.some(function (obj) {
        return obj.type === 'story-choice' && obj.id === choiceId;
      });
    });
  };

  /* Применяет выбор: сторона, репутация, флаг, прогресс задания, концовка. */
  story.choose = function (choiceId, optionId) {
    const d = data();
    const choice = SW.data.story.choices[choiceId];
    if (!d || !choice) return { ok: false, reason: 'Выбор не найден.' };
    if (d.story.choices[choiceId]) return { ok: false, reason: 'Решение уже принято.' };
    const option = choice.options.filter(function (o) { return o.id === optionId; })[0];
    if (!option) return { ok: false, reason: 'Вариант не найден.' };

    d.story.choices[choiceId] = true;
    if (option.side) story.changeSide(option.side);
    if (option.rep) SW.game.rep(option.rep.faction, option.rep.value);
    if (option.flag) d.flags[option.flag] = true;

    /* Финальный выбор фиксирует концовку и завершает кампанию. */
    if (choiceId === 'c5-final') {
      d.story.ending = option.id;
      SW.game.codex.add('ending:' + option.id, 'ending',
        (SW.data.story.endings[option.id] || {}).name || option.id);
    }

    /* Прогресс задания кампании по типу цели story-choice. */
    SW.game.quests.progress('story-choice', choiceId, 1);

    /* Чертежи: некоторые выборы дают технологию. */
    if (choiceId === 'c1-trace' && option.id === 'tech') story.addBlueprint(1);
    if (choiceId === 'c4-archive' && option.id === 'study') story.addBlueprint(1);

    SW.events.emit('story:choice', { id: choiceId, option: optionId });
    SW.game.changed('story-choice');
    SW.game.progress.checkAchievements();
    return { ok: true, choice: choice, option: option };
  };

  story.availableChoices = function () {
    const out = [];
    Object.keys(SW.data.story.choices).forEach(function (id) {
      if (story.choiceAvailable(id)) out.push({ id: id, choice: SW.data.story.choices[id] });
    });
    return out;
  };

  /* ---------- Чертежи (для задания акта V) ---------- */
  story.addBlueprint = function (qty) {
    const d = data();
    if (!d) return;
    d.story.blueprints = U.clamp(d.story.blueprints + (qty || 1), 0, 99);
    SW.game.quests.progress('collect-blueprints', null, qty || 1);
    SW.game.changed('blueprints');
  };

  /* ---------- Спутники ---------- */

  story.companionUnlocked = function (id) {
    const d = data();
    const comp = SW.data.story.companion(id);
    if (!d || !comp) return false;
    return d.story.companions.indexOf(id) > -1;
  };

  /* Открытие спутников по флагам сюжета. Вызывается после каждого выбора/задания. */
  story.syncUnlocks = function () {
    const d = data();
    if (!d) return;
    SW.data.story.companions.forEach(function (comp) {
      if (d.story.companions.indexOf(comp.id) > -1) return;
      if (comp.unlock && comp.unlock.flag && d.flags[comp.unlock.flag]) {
        d.story.companions.push(comp.id);
        SW.ui.toast('Спутник доступен: ' + comp.name, 'reward', 3600);
        SW.game.codex.add('companion:' + comp.id, 'companion', comp.name);
      }
    });
  };

  story.activeCompanion = function () {
    const d = data();
    if (!d || !d.story.companion) return null;
    return SW.data.story.companion(d.story.companion);
  };

  story.setCompanion = function (id) {
    const d = data();
    if (!d) return { ok: false, reason: 'Нет персонажа.' };
    if (id === null) {
      d.story.companion = null;
      SW.game.changed('companion');
      return { ok: true, companion: null };
    }
    if (!story.companionUnlocked(id)) return { ok: false, reason: 'Спутник ещё не открыт.' };
    d.story.companion = id;
    SW.game.changed('companion');
    SW.ui.toast('Спутник: ' + SW.data.story.companion(id).name, 'success', 2600);
    return { ok: true, companion: SW.data.story.companion(id) };
  };

  /* Числовой бонус активного спутника по ключу (loot, explore, xp, travel, event). */
  story.companionBonus = function (key) {
    const comp = story.activeCompanion();
    if (!comp || !comp.bonuses || comp.bonuses[key] == null) return 0;
    return comp.bonuses[key];
  };

  story.eventBonus = function () {
    return story.companionBonus('travel') + story.companionBonus('event');
  };

  /* ---------- Концовки ---------- */
  story.ending = function () {
    const d = data();
    if (!d || !d.story.ending) return null;
    return SW.data.story.endings[d.story.ending] || null;
  };

  /* Проверка концовки по шкале стороны и репутации (для подсказки игроку). */
  story.suggestedEnding = function () {
    const d = data();
    if (!d) return null;
    const side = story.side();
    const rep = d.reputation || {};
    if (side >= 40 && (rep.order || 0) >= 40) return 'ending-light';
    if (side <= -40 && (rep.syndicate || 0) >= 40) return 'ending-dark';
    if ((rep.order || 0) <= 20 && (rep.syndicate || 0) <= 20 && (rep.dominion || 0) <= 20) return 'ending-free';
    return 'ending-tech';
  };
})();
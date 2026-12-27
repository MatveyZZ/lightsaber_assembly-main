'use strict';
/* Skill trees with real mechanical effects. */
(function () {
  const SW = window.SW;
  const U = SW.util;
  const UI = SW.ui;
  const S = SW.screens;

  /* Выбранное дерево навыков: все шесть деревьев сразу не помещаются на экран,
     поэтому показывается одно дерево, выбор сохраняется между переходами. */
  let tree = 'saber';

  function treeStats(list) {
    let rank = 0;
    let max = 0;
    list.forEach(function (skill) {
      rank += SW.game.derived.skillRank(skill.id);
      max += skill.max;
    });
    return { rank: rank, max: max };
  }

  SW.router.add('skills', {
    name: 'skills', title: 'Навыки', className: 'app game-app fixed-scene', shell: true,
    view: function () {
      const d = SW.game.data;
      if (!d) return S.frame('skills-screen', S.lockedPanel('Нет персонажа', 'Создайте персонажа, чтобы развивать навыки.', 'create'));
      const points = d.progression.skillPoints;
      const trees = SW.data.progress.skillTrees;
      if (!trees.some(function (t) { return t.id === tree; })) tree = trees[0].id;
      const active = trees.filter(function (t) { return t.id === tree; })[0];
      const list = SW.data.progress.skills.filter(function (s) { return s.tree === tree; });
      const stats = treeStats(list);

      return '<div class="screen skills-screen"><div class="screen-body">' +
        '<header class="skills-header">' +
        '<div class="skills-header-main">' +
        '<span class="eyebrow">Развитие</span>' +
        '<h1 class="skills-title">Дерево навыков</h1>' +
        '<p class="skills-desc">Каждый ранг даёт реальный эффект в бою, крафте или исследовании.</p>' +
        '</div>' +
        '<div class="skills-header-stats">' +
        '<span class="skills-stat primary">' + UI.icon('star') + '<b>' + points + '</b> очков</span>' +
        '<span class="skills-stat">' + UI.icon('user') + 'Уровень ' + d.progression.level + '</span>' +
        '<span class="skills-stat">' + UI.icon('check') + stats.rank + '/' + stats.max + '</span>' +
        '</div>' +
        '</header>' +
        '<nav class="skills-tabs" role="tablist" aria-label="Деревья навыков">' +
        trees.map(function (t) {
          const s = treeStats(SW.data.progress.skills.filter(function (sk) { return sk.tree === t.id; }));
          return '<button class="skills-tab ' + (t.id === tree ? 'active' : '') + '" role="tab" ' +
            'aria-selected="' + (t.id === tree) + '" data-act="tree" data-id="' + t.id + '" style="--tree:' + t.color + '">' +
            UI.icon(t.icon) + '<span>' + U.esc(t.name) + '</span>' +
            '<span class="skills-tab-count">' + s.rank + '/' + s.max + '</span></button>';
        }).join('') + '</nav>' +
        '<div class="skills-content"><section class="skills-tree" style="--tree:' + active.color + '">' +
        '<h2 class="skills-tree-title">' + UI.icon(active.icon) + U.esc(active.name) + '</h2>' +
        '<div class="skills-list">' + list.map(function (skill) {
          const rank = SW.game.derived.skillRank(skill.id);
          const available = SW.game.derived.skillAvailable(skill);
          const canBuy = SW.game.derived.canBuySkill(skill);
          const reqSkill = skill.req ? SW.data.progress.skill(skill.req.id) : null;
          return '<article class="skills-card ' + (rank >= skill.max ? 'maxed' : '') + ' ' + (!available ? 'locked' : '') + '">' +
            '<div class="skills-card-head"><b class="skills-card-name">' + U.esc(skill.name) + '</b><span class="skills-pips">' +
            Array.from({ length: skill.max }).map(function (x, i) { return '<i class="' + (i < rank ? 'on' : '') + '"></i>'; }).join('') +
            '</span></div>' +
            '<p class="skills-card-desc">' + U.esc(skill.desc) + '</p>' +
            (!available ? '<small class="skills-card-req">Нужно: ' + U.esc(reqSkill ? reqSkill.name : '') + ' ' + (skill.req ? skill.req.rank : '') + '</small>' : '') +
            '<div class="skills-card-foot"><span class="skills-rank">Ранг ' + rank + '/' + skill.max + '</span>' +
            '<button class="skills-buy" data-act="buy" data-id="' + skill.id + '" ' + (canBuy ? '' : 'disabled') + '>' + 
            (rank >= skill.max ? 'Максимум' : 'Изучить (1)') + '</button></div>' +
            '</article>';
        }).join('') + '</div></section></div></div></div>';
    },
    enter: function () { S.watchGame(); },
    leave: function () { S.unwatchGame(); },
    actions: {
      tree: function (el) {
        tree = el.dataset.id;
        SW.router.rerender();
      },
      buy: function (el) {
        const d = SW.game.data;
        const skill = SW.data.progress.skill(el.dataset.id);
        if (!d || !skill) return;
        if (!SW.game.derived.canBuySkill(skill)) { SW.ui.toast('Навык недоступен или нет очков.', 'danger'); return; }
        d.progression.skillPoints--;
        d.progression.skills[skill.id] = (d.progression.skills[skill.id] || 0) + 1;
        if (skill.effects.ability && d.progression.abilities.indexOf(skill.effects.ability) < 0) {
          d.progression.abilities.push(skill.effects.ability);
          SW.ui.toast('Открыта способность: ' + skill.name, 'reward', 3000);
        }
        SW.game.changed('skill');
        SW.ui.toast('Навык изучен: ' + skill.name, 'success');
        SW.router.rerender();
      }
    }
  });
})();
